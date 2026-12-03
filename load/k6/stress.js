import { consultarCatalogo } from './lib/flow.js'
import { SUMMARY_TREND_STATS } from './lib/config.js'
import { handleSummaryPara } from './lib/report.js'

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 40 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    checks: ['rate>0.95'],
  },
}

export default function () {
  consultarCatalogo()
}

export const handleSummary = handleSummaryPara('estres')
