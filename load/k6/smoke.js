import { consultarCatalogo } from './lib/flow.js'
import { SUMMARY_TREND_STATS } from './lib/config.js'
import { handleSummaryPara } from './lib/report.js'

export const options = {
  vus: 1,
  duration: '20s',
  summaryTrendStats: SUMMARY_TREND_STATS,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
}

export default function () {
  consultarCatalogo()
}

export const handleSummary = handleSummaryPara('smoke')
