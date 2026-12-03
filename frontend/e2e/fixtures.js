export const entidades = [
  { id: 1, nombre: 'Superintendencia Nacional de Aduanas y de Administración Tributaria', siglas: 'SUNAT', activo: true },
  { id: 2, nombre: 'Registro Nacional de Identificación y Estado Civil', siglas: 'RENIEC', activo: true },
  { id: 3, nombre: 'Superintendencia Nacional de los Registros Públicos', siglas: 'SUNARP', activo: true },
  { id: 4, nombre: 'Seguro Social de Salud', siglas: 'ESSALUD', activo: true },
];

export const tipos = [
  { id: 1, nombre: 'TRAMITE', descripcion: 'Trámites oficiales', activo: true },
  { id: 2, nombre: 'SERVICIO', descripcion: 'Servicios públicos', activo: true },
  { id: 3, nombre: 'REPORTE', descripcion: 'Reportes y constancias', activo: true },
  { id: 4, nombre: 'GUIA', descripcion: 'Guías paso a paso', activo: true },
];

const base = [
  { nombre: 'Obtener DNI electrónico', entidad: 'RENIEC', tipo: 'TRAMITE', costo: 41 },
  { nombre: 'Declarar impuesto a la renta', entidad: 'SUNAT', tipo: 'TRAMITE', costo: 0 },
  { nombre: 'Consultar aportes de Essalud', entidad: 'ESSALUD', tipo: 'SERVICIO', costo: 0 },
  { nombre: 'Reporte de historial crediticio', entidad: 'SUNAT', tipo: 'REPORTE', costo: 12.9 },
  { nombre: 'Guía para matrícula escolar', entidad: 'SUNARP', tipo: 'GUIA', costo: 0 },
];

export const tramites = Array.from({ length: 20 }, (_, i) => {
  const dato = base[i % base.length];
  const entidad = entidades.find((e) => e.siglas === dato.entidad);
  return {
    id: i + 1,
    nombre: i < base.length ? dato.nombre : `${dato.nombre} ${i + 1}`,
    descripcion: `Descripción del recurso ${i + 1}`,
    urlOficial: `https://example.gob.pe/tramite/${i + 1}`,
    modalidad: i % 2 === 0 ? 'VIRTUAL' : 'PRESENCIAL',
    costo: dato.costo,
    entidadSiglas: dato.entidad,
    entidadNombre: entidad.nombre,
    tipoNombre: dato.tipo,
  };
});

export function detalleDe(id) {
  const tramite = tramites.find((t) => t.id === Number(id)) ?? tramites[0];
  return {
    ...tramite,
    requisitos: [
      { id: 1, orden: 1, descripcion: 'Contar con clave de acceso' },
      { id: 2, orden: 2, descripcion: 'Presentar el formulario correspondiente' },
    ],
  };
}

export const relacionados = [tramites[2], tramites[3], tramites[4]];

export async function interceptarApi(page) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const ruta = url.pathname;

    if (ruta === '/api/entidades') return route.fulfill({ json: entidades });
    if (ruta === '/api/tipos') return route.fulfill({ json: tipos });

    if (ruta === '/api/tramites') {
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const encontrados = q
        ? tramites.filter((t) => `${t.nombre} ${t.descripcion} ${t.entidadSiglas}`.toLowerCase().includes(q))
        : tramites;
      return route.fulfill({ json: encontrados });
    }

    const rel = ruta.match(/^\/api\/tramites\/(\d+)\/relacionados$/);
    if (rel) return route.fulfill({ json: relacionados });

    const det = ruta.match(/^\/api\/tramites\/(\d+)$/);
    if (det) return route.fulfill({ json: detalleDe(det[1]) });

    return route.fulfill({ status: 404, json: { mensaje: 'Recurso no encontrado' } });
  });
}
