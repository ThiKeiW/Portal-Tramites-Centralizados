import { consultarCatalogo } from './lib/flow.js'
import { SUMMARY_TREND_STATS } from './lib/config.js'
import { handleSummaryPara } from './lib/report.js'

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  stages: [
    { duration: '30s', target: 5 },
    { duration: '3m', target: 5 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1500'],
    checks: ['rate>0.98'],
  },
}

export default function () {
  consultarCatalogo()
}

export const handleSummary = handleSummaryPara('resistencia')
