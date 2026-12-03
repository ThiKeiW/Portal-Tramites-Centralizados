import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const API = 'http://localhost:8080';

let fetchMock;

async function cargarApi() {
  vi.resetModules();
  const modulo = await import('../api/portalApi');
  return modulo.api;
}

function respuestaJson(cuerpo, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => cuerpo,
  };
}

describe('portalApi', () => {
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('consulta entidades y reutiliza la caché entre llamadas', async () => {
    fetchMock.mockResolvedValue(respuestaJson([{ id: 1, siglas: 'SUNAT' }]));
    const api = await cargarApi();

    const primera = await api.entidades();
    const segunda = await api.entidades();

    expect(primera).toEqual([{ id: 1, siglas: 'SUNAT' }]);
    expect(segunda).toEqual(primera);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${API}/api/entidades`);
  });

  it('consulta tipos y detalle con las rutas correctas', async () => {
    fetchMock.mockResolvedValue(respuestaJson([]));
    const api = await cargarApi();

    await api.tipos();
    await api.tramite(7);
    await api.relacionados(7, 5);

    expect(fetchMock).toHaveBeenNthCalledWith(1, `${API}/api/tipos`);
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${API}/api/tramites/7`);
    expect(fetchMock).toHaveBeenNthCalledWith(3, `${API}/api/tramites/7/relacionados?limite=5`);
  });

  it('recorta la búsqueda y codifica el texto libre', async () => {
    fetchMock.mockResolvedValue(respuestaJson([]));
    const api = await cargarApi();

    await api.buscarTramites('  dni electrónico  ');
    await api.buscarTramites('   ');

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `${API}/api/tramites?q=dni%20electr%C3%B3nico`,
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${API}/api/tramites`);
  });

  it('usa el mensaje de error que devuelve la API', async () => {
    fetchMock.mockResolvedValue(
      respuestaJson({ mensaje: 'La API respondió con error 500.' }, false, 500),
    );
    const api = await cargarApi();

    await expect(api.entidades()).rejects.toThrow('La API respondió con error 500.');
  });

  it('informa cuando no hay conexión con el backend', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const api = await cargarApi();

    await expect(api.entidades()).rejects.toThrow(/No se pudo conectar con la API/);
  });

  it('descarta la caché cuando una petición falla y permite reintentar', async () => {
    fetchMock
      .mockResolvedValueOnce(respuestaJson({ mensaje: 'caído' }, false, 503))
      .mockResolvedValueOnce(respuestaJson([{ id: 1 }]));
    const api = await cargarApi();

    await expect(api.entidades()).rejects.toThrow('caído');
    await expect(api.entidades()).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('envía el audio por POST con su Content-Type', async () => {
    fetchMock.mockResolvedValue(
      respuestaJson({ transcripcion: 'pasaporte', confianza: 0.9, tramites: [] }),
    );
    const api = await cargarApi();
    const audio = new Blob(['audio'], { type: 'audio/wav' });

    const resultado = await api.transcribirVoz(audio);

    expect(resultado.transcripcion).toBe('pasaporte');
    expect(fetchMock).toHaveBeenCalledWith(`${API}/api/voz/transcribir`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: audio,
    });
  });

  it('usa audio/wav si el blob no declara tipo y propaga el error de voz', async () => {
    fetchMock
      .mockResolvedValueOnce(respuestaJson({ transcripcion: 'ok' }))
      .mockResolvedValueOnce(respuestaJson({ mensaje: 'DeepGram respondió 500' }, false, 502));
    const api = await cargarApi();

    await api.transcribirVoz(new Blob(['audio']));
    expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBe('audio/wav');

    await expect(api.transcribirVoz(new Blob(['audio']))).rejects.toThrow(
      'DeepGram respondió 500',
    );
  });
});
