import { REPORT_DIR } from './config.js'

function valor(metricas, nombreOpciones, clave) {
  const nombres = Array.isArray(nombreOpciones) ? nombreOpciones : [nombreOpciones]
  for (const nombre of nombres) {
    const metrica = metricas[nombre]
    if (metrica && metrica.values && metrica.values[clave] !== undefined) {
      return metrica.values[clave]
    }
  }
  return 'n/d'
}

function estadoThreshold(metrica) {
  if (!metrica || !metrica.thresholds) return 'sin umbral'
  const fallidos = Object.values(metrica.thresholds).filter((t) => t.ok === false)
  return fallidos.length === 0 ? 'OK' : 'FALLO'
}

export function resumenMarkdown(data, escenario) {
  const m = data.metrics
  const lineas = [
    `# Reporte de carga - ${escenario}`,
    '',
    `Generado: ${new Date().toISOString()}`,
    '',
    '| Métrica | Valor |',
    '| --- | --- |',
    `| Solicitudes totales | ${valor(m, ['http_reqs', 'browser_http_reqs'], 'count')} |`,
    `| Tasa de solicitudes | ${valor(m, ['http_reqs', 'browser_http_reqs'], 'rate')} req/s |`,
    `| Fallos HTTP | ${valor(m, ['http_req_failed', 'browser_http_req_failed'], 'rate')} |`,
    `| Duración media | ${valor(m, ['http_req_duration', 'browser_http_req_duration'], 'avg')} ms |`,
    `| Duración p90 | ${valor(m, ['http_req_duration', 'browser_http_req_duration'], 'p(90)')} ms |`,
    `| Duración p95 | ${valor(m, ['http_req_duration', 'browser_http_req_duration'], 'p(95)')} ms |`,
    `| Duración p99 | ${valor(m, ['http_req_duration', 'browser_http_req_duration'], 'p(99)')} ms |`,
    `| Checks correctos | ${valor(m, 'checks', 'rate')} |`,
    `| VUs máximos | ${valor(m, 'vus_max', 'max')} |`,
    '',
    '## Umbrales',
    '',
    '| Métrica | Estado | Umbrales |',
    '| --- | --- | --- |',
    `| http_req_failed | ${estadoThreshold(m.http_req_failed)} | ${JSON.stringify(m.http_req_failed?.thresholds ?? {})} |`,
    `| http_req_duration | ${estadoThreshold(m.http_req_duration)} | ${JSON.stringify(m.http_req_duration?.thresholds ?? {})} |`,
    `| checks | ${estadoThreshold(m.checks)} | ${JSON.stringify(m.checks?.thresholds ?? {})} |`,
    `| browser_web_vital_lcp | ${estadoThreshold(m.browser_web_vital_lcp)} | ${JSON.stringify(m.browser_web_vital_lcp?.thresholds ?? {})} |`,
    `| browser_web_vital_cls | ${estadoThreshold(m.browser_web_vital_cls)} | ${JSON.stringify(m.browser_web_vital_cls?.thresholds ?? {})} |`,
    `| browser_web_vital_ttfb | ${estadoThreshold(m.browser_web_vital_ttfb)} | ${JSON.stringify(m.browser_web_vital_ttfb?.thresholds ?? {})} |`,
    '',
  ]
  return lineas.join('\n')
}

export function handleSummaryPara(escenario) {
  return (data) => {
    const markdown = resumenMarkdown(data, escenario)
    return {
      [`${REPORT_DIR}/${escenario}-resumen.json`]: JSON.stringify(data, null, 2),
      [`${REPORT_DIR}/${escenario}-resumen.md`]: markdown,
      stdout: `\n${markdown}\n`,
    }
  }
}
