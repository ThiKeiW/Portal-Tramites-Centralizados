import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoDir = resolve(frontendDir, '..')
const loadDir = join(repoDir, 'load')
const composeFile = join(loadDir, 'docker-compose.yml')
const k6Dir = join(loadDir, 'k6')
const reportsDir = join(repoDir, 'reports', 'carga')
const network = 'portal-carga_default'

const ESCENARIOS = {
  smoke: { archivo: 'smoke.js', imagen: 'grafana/k6:0.54.0' },
  carga: { archivo: 'load.js', imagen: 'grafana/k6:0.54.0' },
  estres: { archivo: 'stress.js', imagen: 'grafana/k6:0.54.0' },
  pico: { archivo: 'spike.js', imagen: 'grafana/k6:0.54.0' },
  resistencia: { archivo: 'soak.js', imagen: 'grafana/k6:0.54.0' },
  navegador: { archivo: 'browser.js', imagen: 'grafana/k6:0.54.0-with-browser', navegador: true },
}

function ejecutar(comando, args, opciones = {}) {
  const resultado = spawnSync(comando, args, { stdio: 'inherit', ...opciones })
  return resultado.status ?? 1
}

function dockerDisponible() {
  const resultado = spawnSync('docker', ['info'], { stdio: 'ignore' })
  return resultado.status === 0
}

async function esperarGrafana() {
  for (let intento = 0; intento < 30; intento += 1) {
    try {
      const respuesta = await fetch('http://localhost:3300/api/health', {
        signal: AbortSignal.timeout(3000),
      })
      if (respuesta.ok) return true
    } catch {
      // Grafana todavía no responde
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  return false
}

if (!dockerDisponible()) {
  console.error('Docker no está disponible. Inicia Docker Desktop y vuelve a ejecutar npm run report:carga.')
  process.exit(1)
}

mkdirSync(reportsDir, { recursive: true })

console.log('Levantando InfluxDB y Grafana...')
if (ejecutar('docker', ['compose', '-f', composeFile, 'up', '-d', 'influxdb', 'grafana']) !== 0) {
  console.error('No se pudo levantar el stack de carga.')
  process.exit(1)
}

const grafanaListo = await esperarGrafana()
if (!grafanaListo) {
  console.warn('Grafana no respondió a tiempo; las pruebas continuarán sin panel en vivo.')
}

const seleccionados = process.argv.slice(2)
const nombres = seleccionados.length > 0
  ? seleccionados.filter((n) => ESCENARIOS[n])
  : Object.keys(ESCENARIOS)

if (nombres.length === 0) {
  console.error(`Escenarios válidos: ${Object.keys(ESCENARIOS).join(', ')}`)
  process.exit(1)
}

const resultados = []
for (const nombre of nombres) {
  const { archivo, imagen, navegador } = ESCENARIOS[nombre]
  const args = [
    'run', '--rm', '--network', network,
    '-v', `${k6Dir}:/scripts`,
    '-v', `${reportsDir}:/reports`,
    '-e', 'REPORT_DIR=/reports',
  ]
  if (process.env.BASE_URL) args.push('-e', `BASE_URL=${process.env.BASE_URL}`)
  if (process.env.SITE_URL) args.push('-e', `SITE_URL=${process.env.SITE_URL}`)
  if (navegador) args.push('-e', 'K6_BROWSER_ENABLED=true', '-e', 'K6_BROWSER_ARGS=no-sandbox')
  args.push(imagen, 'run', '--out', 'influxdb=http://influxdb:8086/k6', `/scripts/${archivo}`)

  console.log(`\n=== Escenario: ${nombre} (${archivo}) ===`)
  const codigo = ejecutar('docker', args)
  resultados.push({ nombre, codigo })
  console.log(codigo === 0 ? `Escenario ${nombre}: OK` : `Escenario ${nombre}: revisar umbrales (código ${codigo})`)
}

function generarResumenGeneral() {
  const archivos = readdirSync(reportsDir).filter((f) => f.endsWith('-resumen.json'))
  const filas = archivos.map((archivo) => {
    const data = JSON.parse(readFileSync(join(reportsDir, archivo), 'utf8'))
    const m = data.metrics
    const valor = (nombreOpciones, clave) => {
      const nombres = Array.isArray(nombreOpciones) ? nombreOpciones : [nombreOpciones]
      for (const nombre of nombres) {
        const metrica = m[nombre]
        if (metrica && metrica.values && metrica.values[clave] !== undefined) {
          return metrica.values[clave]
        }
      }
      return 'n/d'
    }
    const umbrales = Object.values(m)
      .filter((metrica) => metrica.thresholds)
      .flatMap((metrica) => Object.values(metrica.thresholds))
    const estado = umbrales.length === 0
      ? 'sin umbral'
      : umbrales.every((u) => u.ok !== false) ? 'OK' : 'Umbral excedido'
    const escenario = archivo.replace('-resumen.json', '')
    return {
      escenario,
      estado,
      solicitudes: valor(['http_reqs', 'browser_http_reqs'], 'count'),
      fallos: valor(['http_req_failed', 'browser_http_req_failed'], 'rate'),
      p95: valor(['http_req_duration', 'browser_http_req_duration'], 'p(95)'),
      p99: valor(['http_req_duration', 'browser_http_req_duration'], 'p(99)'),
      checks: valor('checks', 'rate'),
    }
  })
  const lineas = [
    '# Resumen general de pruebas de carga',
    '',
    `Generado: ${new Date().toISOString()}`,
    `Backend: ${process.env.BASE_URL || 'https://ca-portal-backend.yellowpond-8e7d345d.eastus2.azurecontainerapps.io'}`,
    `Frontend: ${process.env.SITE_URL || 'https://happy-glacier-010251d0f.4.azurestaticapps.net'}`,
    '',
    '| Escenario | Solicitudes | Fallos HTTP | p95 (ms) | p99 (ms) | Checks | Estado |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...filas.map((f) =>
      `| ${f.escenario} | ${f.solicitudes} | ${f.fallos} | ${f.p95} | ${f.p99} | ${f.checks} | ${f.estado} |`),
    '',
    'Los umbrales de referencia y el detalle por escenario están en cada archivo `*-resumen.md`.',
    '',
  ]
  writeFileSync(join(reportsDir, 'resumen-general.md'), lineas.join('\n'), 'utf8')
}

generarResumenGeneral()

const lineas = [
  '# Ejecución de pruebas de carga',
  '',
  `Generado: ${new Date().toISOString()}`,
  `Backend: ${process.env.BASE_URL || 'https://ca-portal-backend.yellowpond-8e7d345d.eastus2.azurecontainerapps.io'}`,
  `Frontend: ${process.env.SITE_URL || 'https://happy-glacier-010251d0f.4.azurestaticapps.net'}`,
  '',
  '| Escenario | Archivo | Estado |',
  '| --- | --- | --- |',
  ...resultados.map((r) => `| ${r.nombre} | ${ESCENARIOS[r.nombre].archivo} | ${r.codigo === 0 ? 'OK' : `Umbral excedido (${r.codigo})`} |`),
  '',
  grafanaListo ? 'Dashboard Grafana: http://localhost:3300/d/portal-carga-k6' : 'Grafana no disponible durante la ejecución.',
  '',
]
writeFileSync(join(reportsDir, 'ejecucion.md'), lineas.join('\n'), 'utf8')

const fallidos = resultados.filter((r) => r.codigo !== 0)
console.log('\nReportes en reports/carga/')
if (grafanaListo) console.log('Dashboard Grafana: http://localhost:3300/d/portal-carga-k6')
console.log(fallidos.length === 0 ? 'Todos los escenarios cumplieron sus umbrales.' : `${fallidos.length} escenario(s) con umbrales excedidos.`)
process.exitCode = fallidos.length === 0 ? 0 : 1
