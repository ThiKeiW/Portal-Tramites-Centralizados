import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { api } from '../api/portalApi';
import Resultados from '../pages/Resultados';
import { entidades, tipos, tramitesPaginados } from './fixtures';

vi.mock('../api/portalApi', () => ({
  api: { buscarTramites: vi.fn(), entidades: vi.fn(), tipos: vi.fn() },
}));

function Probe() {
  const { pathname, search } = useLocation();
  return <div data-testid="ruta">{`${pathname}${search}`}</div>;
}

function montar(ruta = '/resultados', onInicio = vi.fn(), onVoz = vi.fn()) {
  const utilidades = render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route
          path="/resultados"
          element={<Resultados onVoz={onVoz} onInicio={onInicio} />}
        />
      </Routes>
      <Probe />
    </MemoryRouter>,
  );
  return { ...utilidades, onInicio, onVoz };
}

describe('Resultados', () => {
  beforeEach(() => {
    api.buscarTramites.mockReset();
    api.entidades.mockReset();
    api.tipos.mockReset();
    api.buscarTramites.mockResolvedValue(tramitesPaginados);
    api.entidades.mockResolvedValue(entidades);
    api.tipos.mockResolvedValue(tipos);
  });

  it('lista los resultados y muestra el total', async () => {
    montar();

    expect(await screen.findByText(/Se encontraron/)).toHaveTextContent(
      'Se encontraron 20 resultados',
    );
    expect(screen.getAllByRole('article')).toHaveLength(15);
    expect(api.buscarTramites).toHaveBeenCalledWith('');
  });

  it('pagina los resultados de 15 en 15', async () => {
    const user = userEvent.setup();
    montar();

    await screen.findByText(/Se encontraron/);
    const paginacion = screen.getByRole('navigation', { name: 'Paginacion de resultados' });
    await user.click(within(paginacion).getByRole('button', { name: 'Pagina 2' }));

    expect(screen.getAllByRole('article')).toHaveLength(5);
    expect(screen.getByTestId('ruta')).toHaveTextContent('/resultados?page=2');
  });

  it('filtra por tipo de recurso desde la barra lateral', async () => {
    const user = userEvent.setup();
    montar();

    await screen.findByText(/Se encontraron/);
    await user.click(screen.getByRole('checkbox', { name: /Servicios/ }));

    expect(await screen.findByText(/Se encontraron/)).toHaveTextContent(
      'Se encontraron 10 resultados',
    );
  });

  it('busca texto y lo refleja en la URL y el encabezado', async () => {
    const user = userEvent.setup();
    montar();

    await screen.findByText(/Se encontraron/);
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar trámite, servicio o documento' }),
      'dni',
    );
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => {
      expect(api.buscarTramites).toHaveBeenLastCalledWith('dni');
    });
    expect(screen.getByTestId('ruta')).toHaveTextContent('/resultados?q=dni');
    expect(await screen.findByText(/para “dni”/)).toBeInTheDocument();
  });

  it('muestra el estado vacío y vuelve al inicio', async () => {
    const user = userEvent.setup();
    api.buscarTramites.mockResolvedValue([]);
    const { onInicio } = montar();

    expect(await screen.findByText('¿No encontraste lo que buscabas?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Volver al inicio/ }));

    expect(onInicio).toHaveBeenCalledTimes(1);
  });

  it('muestra el error y permite reintentar', async () => {
    const user = userEvent.setup();
    api.buscarTramites.mockRejectedValueOnce(new Error('API caída'));
    montar();

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('No se pudo cargar la búsqueda');
    expect(alerta).toHaveTextContent('API caída');

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/Se encontraron/)).toBeInTheDocument();
  });

  it('abre la búsqueda por voz', async () => {
    const user = userEvent.setup();
    const { onVoz } = montar();

    await screen.findByText(/Se encontraron/);
    await user.click(screen.getByRole('button', { name: 'Buscar por voz' }));

    expect(onVoz).toHaveBeenCalledTimes(1);
  });
});
