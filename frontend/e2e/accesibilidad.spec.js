import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { interceptarApi } from './fixtures';

const DIR = path.resolve(process.cwd(), '..', 'reports', 'accesibilidad');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const resumen = [];

test.beforeEach(async ({ page }) => {
  await interceptarApi(page);
});

async function analizar(page, nombre) {
  const resultado = await new AxeBuilder({ page }).withTags(TAGS).analyze();

  await mkdir(DIR, { recursive: true });
  await writeFile(
    path.join(DIR, `${nombre}.json`),
    JSON.stringify(resultado, null, 2),
    'utf8',
  );

  resumen.push({
    pagina: nombre,
    url: page.url(),
    reglasAprobadas: resultado.passes.length,
    reglasIncompletas: resultado.incomplete.length,
    violaciones: resultado.violations.map((v) => ({
      id: v.id,
      impacto: v.impact ?? 'sin impacto',
      ayuda: v.help,
      nodos: v.nodes.length,
    })),
  });

  return resultado;
}

test.afterAll(async () => {
  await mkdir(DIR, { recursive: true });
  await writeFile(
    path.join(DIR, 'resumen.json'),
    JSON.stringify({ fecha: new Date().toISOString(), etiquetas: TAGS, paginas: resumen }, null, 2),
    'utf8',
  );
});

function asegurarSinGraves(resultado) {
  const graves = resultado.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
  expect(
    graves.map((v) => `${v.id} (${v.impact}): ${v.help}`),
    'No debe haber violaciones críticas ni serias de WCAG 2.2 A/AA',
  ).toEqual([]);
}

test('WCAG 2.2: página de inicio', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trámites', exact: true })).toBeVisible();

  const resultado = await analizar(page, 'inicio');
  asegurarSinGraves(resultado);
});

test('WCAG 2.2: listado de resultados', async ({ page }) => {
  await page.goto('/resultados');
  await expect(page.getByText(/Se encontraron/)).toBeVisible();

  const resultado = await analizar(page, 'resultados');
  asegurarSinGraves(resultado);
});

test('WCAG 2.2: detalle de trámite', async ({ page }) => {
  await page.goto('/tramite/1');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const resultado = await analizar(page, 'detalle');
  asegurarSinGraves(resultado);
});

test('WCAG 2.2: panel de accesibilidad', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menú de accesibilidad' }).click();
  await expect(page.getByRole('dialog', { name: 'Menú de accesibilidad' })).toBeVisible();

  const resultado = await analizar(page, 'panel-accesibilidad');
  asegurarSinGraves(resultado);
});

test('WCAG 2.2: modal de voz', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Buscar por voz' }).click();
  await expect(page.getByRole('dialog', { name: 'Búsqueda por voz' })).toBeVisible();

  const resultado = await analizar(page, 'modal-voz');
  asegurarSinGraves(resultado);
});
