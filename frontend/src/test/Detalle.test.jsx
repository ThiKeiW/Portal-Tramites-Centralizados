import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { api } from '../api/portalApi';
import Detalle from '../pages/Detalle';
import { detalle, relacionados, tramite } from './fixtures';

vi.mock('../api/portalApi', () => ({
  api: { tramite: vi.fn(), relacionados: vi.fn() },
}));

function montar(id = 2, onInicio = vi.fn()) {
  const utilidades = render(
    <MemoryRouter initialEntries={[`/tramite/${id}`]}>
      <Routes>
        <Route path="/tramite/:id" element={<Detalle onInicio={onInicio} />} />
        <Route path="*" element={<div>OTRA PAGINA</div>} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...utilidades, onInicio };
}

describe('Detalle', () => {
  beforeEach(() => {
    api.tramite.mockReset();
    api.relacionados.mockReset();
    api.tramite.mockResolvedValue(detalle);
    api.relacionados.mockResolvedValue(relacionados);
  });

  it('muestra los datos, requisitos ordenados y relacionados', async () => {
    montar();

    expect(screen.getByText('Cargando detalle…')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: detalle.nombre })).toBeInTheDocument();
    expect(screen.getByText('S/ 25.00')).toBeInTheDocument();
    expect(screen.getByText('Virtual')).toBeInTheDocument();
    expect(within(screen.getByRole('article')).getByText(/Superintendencia Nacional de Aduanas/)).toBeInTheDocument();

    const requisitos = screen.getAllByRole('listitem');
    expect(requisitos).toHaveLength(2);
    expect(requisitos[0]).toHaveTextContent('Contar con clave SOL');
    expect(requisitos[1]).toHaveTextContent('Presentar el formulario 621');

    expect(screen.getByRole('link', { name: /Ir al sitio oficial/ })).toHaveAttribute(
      'href',
      detalle.urlOficial,
    );
    expect(screen.getByRole('button', { name: /Consultar aportes de Essalud/ })).toBeInTheDocument();
    expect(api.tramite).toHaveBeenCalledWith('2');
    expect(api.relacionados).toHaveBeenCalledWith('2', 3);
  });

  it('indica cuando no hay requisitos ni relacionados', async () => {
    api.tramite.mockResolvedValue({ ...tramite(9), requisitos: [] });
    api.relacionados.mockResolvedValue([]);
    montar(9);

    expect(
      await screen.findByText('Este recurso no registra requisitos.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Sin documentos relacionados por etiquetas.')).toBeInTheDocument();
    expect(screen.getByText('Gratuito')).toBeInTheDocument();
  });

  it('muestra el error si el trámite no se puede cargar', async () => {
    api.tramite.mockRejectedValue(new Error('Trámite no encontrado con id: 99'));
    montar(99);

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('No se pudo cargar el detalle');
    expect(alerta).toHaveTextContent('Trámite no encontrado con id: 99');
    expect(screen.getByRole('button', { name: /Volver al inicio/ })).toBeInTheDocument();
  });
});
