export const BASE_URL = (__ENV.BASE_URL || 'https://ca-portal-backend.yellowpond-8e7d345d.eastus2.azurecontainerapps.io').replace(/\/+$/, '')

export const SITE_URL = (__ENV.SITE_URL || 'https://happy-glacier-010251d0f.4.azurestaticapps.net').replace(/\/+$/, '')

export const REPORT_DIR = __ENV.REPORT_DIR || '/reports'

export const SUMMARY_TREND_STATS = ['avg', 'min', 'max', 'p(90)', 'p(95)', 'p(99)']

export const THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<1200', 'p(99)<2500'],
  checks: ['rate>0.99'],
}

export const BROWSER_THRESHOLDS = {
  browser_web_vital_lcp: ['p(95)<3000'],
  browser_web_vital_cls: ['p(95)<0.1'],
  browser_web_vital_ttfb: ['p(95)<800'],
  checks: ['rate>0.99'],
}
