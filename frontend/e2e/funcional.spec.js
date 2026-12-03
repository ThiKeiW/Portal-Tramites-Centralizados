import { expect, test } from '@playwright/test';
import { interceptarApi } from './fixtures';

test.beforeEach(async ({ page }) => {
  await interceptarApi(page);
});

test('inicio: carga categorías, entidades y busca por texto', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    '¿Qué necesitas resolver hoy',
  );
  await expect(page.getByRole('heading', { name: 'Trámites', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Servicios', exact: true })).toBeVisible();
  await expect(page.locator('.entidad-logo').first()).toBeVisible();

  await page
    .getByRole('searchbox', { name: 'Buscar trámite, servicio, reporte o guía' })
    .fill('DNI');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();

  await expect(page).toHaveURL(/\/resultados\?q=DNI/);
  await expect(page.getByText(/Se encontraron/)).toBeVisible();
  await expect(page.getByRole('article').first()).toContainText('Obtener DNI electrónico');
});

test('resultados: pagina, filtra y abre el detalle', async ({ page }) => {
  await page.goto('/resultados');
  await expect(page.getByText(/Se encontraron/)).toContainText('20 resultados');
  await expect(page.locator('article.resultado')).toHaveCount(15);

  await page.getByRole('button', { name: 'Pagina 2' }).click();
  await expect(page.locator('article.resultado')).toHaveCount(5);

  await page.locator('article.resultado .btn-texto').first().click();
  await expect(page).toHaveURL(/\/tramite\/\d+/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Requisitos' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('link', { name: /Ir al sitio oficial/ })).toHaveAttribute(
    'href',
    /example\.gob\.pe/,
  );
  await expect(page.getByRole('heading', { name: 'Trámites relacionados' })).toBeVisible();

  await page.getByRole('link', { name: /Inicio/ }).click();
  await expect(page).toHaveURL('http://localhost:4173/');
});

test('resultados: filtra por tipo y entidad', async ({ page }) => {
  await page.goto('/resultados');
  await expect(page.locator('article.resultado')).toHaveCount(15);

  await page.getByRole('checkbox', { name: /Servicios/ }).check();
  await expect(page.getByText(/Se encontraron/)).toContainText('4 resultados');

  await page.getByRole('checkbox', { name: /Servicios/ }).uncheck();
  await page.getByRole('checkbox', { name: /RENIEC/ }).check();
  await expect(page.getByText(/Se encontraron/)).toContainText('4 resultados');

  await page.getByRole('button', { name: 'Limpiar todo' }).click();
  await expect(page.getByText(/Se encontraron/)).toContainText('20 resultados');
});

test('accesibilidad: aplica preferencias y las conserva al recargar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menú de accesibilidad' }).click();

  const dialogo = page.getByRole('dialog', { name: 'Menú de accesibilidad' });
  await expect(dialogo).toBeVisible();
  await dialogo
    .getByRole('region', { name: 'Tamaño de texto' })
    .getByRole('button', { name: 'Grande', exact: true })
    .click();
  await dialogo
    .getByRole('region', { name: 'Contrastes' })
    .getByRole('button', { name: 'Alto' })
    .click();

  await expect(page.locator('html')).toHaveAttribute('data-texto', 'grande');
  await expect(page.locator('html')).toHaveAttribute('data-contraste', 'alto');

  await dialogo.getByRole('button', { name: 'Cerrar menú de accesibilidad' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-texto', 'grande');
  await expect(page.locator('html')).toHaveAttribute('data-contraste', 'alto');

  await page.getByRole('button', { name: 'Abrir menú de accesibilidad' }).click();
  await page.getByRole('button', { name: 'Restablecer valores' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-texto', 'normal');
  await expect(page.locator('html')).toHaveAttribute('data-contraste', 'normal');
});

test('accesibilidad: Shift abre el panel y Escape lo cierra', async ({ page }) => {
  await page.goto('/');
  const dialogo = page.getByRole('dialog', { name: 'Menú de accesibilidad' });

  await page.keyboard.press('Shift');
  await expect(dialogo).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
});

test('voz: el modal abre en espera, no graba solo y se cierra con Escape', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Buscar por voz' }).click();

  const dialogo = page.getByRole('dialog', { name: 'Búsqueda por voz' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByText('LISTO PARA ESCUCHAR')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Comenzar a escuchar' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
});

test('ruta inexistente muestra la página 404', async ({ page }) => {
  await page.goto('/ruta-que-no-existe');
  await expect(page.getByRole('heading', { name: 'Pagina no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Volver al inicio/ })).toBeVisible();
});
