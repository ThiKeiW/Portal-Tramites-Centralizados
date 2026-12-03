import { browser } from 'k6/browser'
import { check } from 'k6'
import { SITE_URL, BROWSER_THRESHOLDS, SUMMARY_TREND_STATS } from './lib/config.js'
import { handleSummaryPara } from './lib/report.js'

export const options = {
  summaryTrendStats: SUMMARY_TREND_STATS,
  scenarios: {
    navegacion: {
      executor: 'constant-vus',
      vus: 3,
      duration: '2m',
      options: { browser: { type: 'chromium' } },
    },
  },
  thresholds: BROWSER_THRESHOLDS,
}

export default async function () {
  const page = await browser.newPage()
  try {
    await page.goto(SITE_URL, { waitUntil: 'networkidle' })
    await page.waitForSelector('h1')

    const titulo = await page.locator('h1').textContent()
    check(titulo, {
      'inicio: titulo visible': (t) => typeof t === 'string' && t.trim().length > 0,
    })

    const buscador = page.locator('input[type="search"]')
    await buscador.fill('dni')
    await buscador.press('Enter')
    await page.waitForLoadState('networkidle')

    await page.waitForSelector('article', { timeout: 15000 })
    const tarjetas = await page.$$('article')
    check(tarjetas.length, {
      'resultados: devuelve tarjetas': (n) => n > 0,
    })
  } finally {
    await page.close()
  }
}

export const handleSummary = handleSummaryPara('navegador')
