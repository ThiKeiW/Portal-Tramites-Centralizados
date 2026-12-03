import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { api } from '../api/portalApi';
import Home from '../pages/Home';
import { entidades, tipos } from './fixtures';

vi.mock('../api/portalApi', () => ({
  api: { entidades: vi.fn(), tipos: vi.fn() },
}));

function Probe() {
  const { pathname, search } = useLocation();
  return <div data-testid="ruta">{`${pathname}${search}`}</div>;
}

function montar(onVoz = vi.fn()) {
  const utilidades = render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Home onVoz={onVoz} />} />
        <Route path="*" element={<Probe />} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...utilidades, onVoz };
}

describe('Home', () => {
  beforeEach(() => {
    api.entidades.mockReset();
    api.tipos.mockReset();
    api.entidades.mockResolvedValue(entidades);
    api.tipos.mockResolvedValue(tipos);
  });

  it('muestra las categorías y las entidades destacadas', async () => {
    montar();

    expect(screen.getByText(/Cargando categorías/)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Trámites' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Servicios' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reportes' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Guías' })).toBeInTheDocument();

    expect(screen.getByText('SUNAT')).toBeInTheDocument();
    expect(screen.getByText('RENIEC')).toBeInTheDocument();
    expect(screen.getByText('SUNARP')).toBeInTheDocument();
    expect(screen.getByText('ESSALUD')).toBeInTheDocument();
    expect(api.entidades).toHaveBeenCalledTimes(1);
    expect(api.tipos).toHaveBeenCalledTimes(1);
  });

  it('navega a resultados al pulsar una categoría', async () => {
    const user = userEvent.setup();
    montar();

    await user.click(await screen.findByRole('button', { name: /Servicios/ }));

    expect(screen.getByTestId('ruta')).toHaveTextContent('/resultados?tipo=servicio');
  });

  it('navega a resultados al buscar texto libre', async () => {
    const user = userEvent.setup();
    montar();

    await screen.findByRole('heading', { name: 'Trámites' });
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar trámite, servicio, reporte o guía' }),
      '  pasaporte  ',
    );
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(screen.getByTestId('ruta')).toHaveTextContent('/resultados?q=pasaporte');
  });

  it('abre la búsqueda por voz', async () => {
    const user = userEvent.setup();
    const { onVoz } = montar();

    await user.click(screen.getByRole('button', { name: 'Buscar por voz' }));

    expect(onVoz).toHaveBeenCalledTimes(1);
  });

  it('muestra el error del catálogo y permite reintentar', async () => {
    const user = userEvent.setup();
    api.entidades.mockRejectedValueOnce(new Error('fallo de red'));
    montar();

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('No se pudo cargar el catálogo');
    expect(alerta).toHaveTextContent('fallo de red');

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Trámites' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
