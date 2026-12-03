import { consultarCatalogo } from './lib/flow.js'
import { THRESHOLDS, SUMMARY_TREND_STATS } from './lib/config.js'
import { handleSummaryPara } from './lib/report.js'

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  stages: [
    { duration: '30s', target: 10 },
    { duration: '1m', target: 10 },
    { duration: '30s', target: 0 },
  ],
  thresholds: THRESHOLDS,
}

export default function () {
  consultarCatalogo()
}

export const handleSummary = handleSummaryPara('carga')
