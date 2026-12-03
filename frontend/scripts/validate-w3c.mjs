import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoDir = resolve(frontendDir, '..')
const distDir = join(frontendDir, 'dist')
const outDir = join(repoDir, 'reports', 'w3c')
const vnuJar = join(frontendDir, 'node_modules', 'vnu-jar', 'build', 'dist', 'vnu.jar')
const CSS_VALIDATOR = 'https://jigsaw.w3.org/css-validator/validator'

function walk(dir, predicate) {
  const found = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) found.push(...walk(full, predicate))
    else if (predicate(full)) found.push(full)
  }
  return found
}

function buildIfNeeded() {
  if (existsSync(join(distDir, 'index.html'))) return
  console.log('dist/ no existe, ejecutando build...')
  const result = spawnSync('npm', ['run', 'build'], { cwd: frontendDir, shell: true, stdio: 'inherit' })
  if (result.status !== 0) throw new Error('El build falló; no se puede validar W3C')
}

function parseVnuOutput(text) {
  const trimmed = text.trim()
  if (!trimmed) return []
  try {
    const parsed = JSON.parse(trimmed)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    return trimmed
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  }
}

function validateHtml(htmlFiles) {
  const args = ['-jar', vnuJar, '--format', 'json', '--skip-non-html', ...htmlFiles]
  const result = spawnSync('java', args, { cwd: frontendDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (result.error) {
    return { disponible: false, motivo: `No se pudo ejecutar Java/Nu: ${result.error.message}`, archivos: [] }
  }
  const stdout = (result.stdout ?? '').trim()
  const stderr = (result.stderr ?? '').trim()
  const raw = stdout || stderr
  if (!raw) {
    return { disponible: false, motivo: 'Nu no devolvió resultados', archivos: [] }
  }
  let chunks = []
  try {
    chunks = parseVnuOutput(raw)
  } catch (error) {
    return { disponible: false, motivo: `Salida JSON inválida de Nu: ${error.message}`, archivos: [] }
  }
  const porArchivo = new Map()
  for (const chunk of chunks) {
    const messages = Array.isArray(chunk.messages) ? chunk.messages : []
    for (const message of messages) {
      const url = message.url ?? chunk.url ?? 'desconocido'
      if (!porArchivo.has(url)) porArchivo.set(url, [])
      porArchivo.get(url).push(message)
    }
  }
  const archivos = [...porArchivo.entries()].map(([url, messages]) => ({
    url,
    errores: messages.filter((m) => m.type === 'error').length,
    infos: messages.filter((m) => m.type !== 'error').length,
    mensajes: messages,
  }))
  return {
    disponible: true,
    archivos,
    errores: archivos.reduce((total, a) => total + a.errores, 0),
    infos: archivos.reduce((total, a) => total + a.infos, 0),
  }
}

async function fetchCss(css, nombre, intento = 1) {
  const body = new FormData()
  body.append('file', new Blob([css], { type: 'text/css' }), nombre)
  body.append('output', 'json')
  body.append('profile', 'css3svg')
  body.append('warning', '0')
  try {
    const response = await fetch(CSS_VALIDATOR, {
      method: 'POST',
      headers: { 'User-Agent': 'portal-tramites-ci/1.0' },
      body,
      signal: AbortSignal.timeout(45000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json()
  } catch (error) {
    if (intento < 3) {
      await new Promise((r) => setTimeout(r, 2000 * intento))
      return fetchCss(css, nombre, intento + 1)
    }
    throw error
  }
}

async function validateCss(cssFiles) {
  const archivos = []
  for (const file of cssFiles) {
    const css = readFileSync(file, 'utf8')
    const nombre = relative(distDir, file).replaceAll('\\', '/')
    try {
      const json = await fetchCss(css, nombre)
      const result = json?.cssvalidation?.result ?? {}
      archivos.push({
        archivo: nombre,
        valido: json?.cssvalidation?.validity ?? result.validity ?? null,
        errores: result.errorcount ?? 0,
        advertencias: result.warningcount ?? 0,
        mensajes: (result.errors ?? []).map((e) => ({
          nivel: e.level,
          linea: e.line,
          mensaje: e.message,
          contexto: e.context,
        })),
      })
    } catch (error) {
      archivos.push({ archivo: nombre, disponible: false, motivo: error.message })
    }
  }
  const disponibles = archivos.filter((a) => a.disponible !== false)
  return {
    disponible: disponibles.length > 0,
    archivos,
    errores: disponibles.reduce((total, a) => total + (a.errores ?? 0), 0),
  }
}

buildIfNeeded()
mkdirSync(outDir, { recursive: true })

const htmlFiles = walk(distDir, (f) => f.endsWith('.html'))
const cssFiles = walk(distDir, (f) => f.endsWith('.css'))

const html = validateHtml(htmlFiles)
const css = await validateCss(cssFiles)

const resumen = {
  generadoEn: new Date().toISOString(),
  html: {
    disponible: html.disponible,
    motivo: html.motivo ?? null,
    errores: html.errores ?? null,
    infos: html.infos ?? null,
    archivos: (html.archivos ?? []).map(({ url, errores, infos }) => ({ url, errores, infos })),
  },
  css: {
    disponible: css.disponible,
    errores: css.errores,
    archivos: css.archivos.map(({ archivo, valido, errores, advertencias, disponible, motivo }) => ({
      archivo,
      valido,
      errores,
      advertencias,
      disponible,
      motivo,
    })),
  },
}

writeFileSync(join(outDir, 'html.json'), JSON.stringify(html, null, 2), 'utf8')
writeFileSync(join(outDir, 'css.json'), JSON.stringify(css, null, 2), 'utf8')
writeFileSync(join(outDir, 'resumen.json'), JSON.stringify(resumen, null, 2), 'utf8')

console.log('\nValidación W3C')
console.log(`Informe HTML : ${join(outDir, 'html.json')}`)
console.log(`Informe CSS  : ${join(outDir, 'css.json')}`)
console.log(`Resumen      : ${join(outDir, 'resumen.json')}`)
if (html.disponible) console.log(`HTML: ${html.errores} error(es), ${html.infos} aviso(s)`)
else console.log(`HTML: no disponible (${html.motivo})`)
if (css.disponible) console.log(`CSS : ${css.errores} error(es)`)
else console.log('CSS : no disponible (revisar conectividad con jigsaw.w3.org)')
