export const entidades = [
  {
    id: 1,
    nombre: 'Superintendencia Nacional de Aduanas y de Administración Tributaria',
    siglas: 'SUNAT',
    sector: 'Economía',
    descripcion: 'Administración tributaria y aduanera',
    sitioWeb: 'https://www.sunat.gob.pe',
    activo: true,
  },
  {
    id: 2,
    nombre: 'Registro Nacional de Identificación y Estado Civil',
    siglas: 'RENIEC',
    sector: 'Interior',
    descripcion: 'Identificación de las personas',
    sitioWeb: 'https://www.reniec.gob.pe',
    activo: true,
  },
  {
    id: 3,
    nombre: 'Superintendencia Nacional de los Registros Públicos',
    siglas: 'SUNARP',
    sector: 'Justicia',
    descripcion: 'Registros públicos',
    sitioWeb: 'https://www.sunarp.gob.pe',
    activo: true,
  },
  {
    id: 4,
    nombre: 'Seguro Social de Salud',
    siglas: 'ESSALUD',
    sector: 'Salud',
    descripcion: 'Seguridad social en salud',
    sitioWeb: 'https://www.essalud.gob.pe',
    activo: true,
  },
];

export const tipos = [
  { id: 1, nombre: 'TRAMITE', descripcion: 'Trámites oficiales', activo: true },
  { id: 2, nombre: 'SERVICIO', descripcion: 'Servicios públicos', activo: true },
  { id: 3, nombre: 'REPORTE', descripcion: 'Reportes y constancias', activo: true },
  { id: 4, nombre: 'GUIA', descripcion: 'Guías paso a paso', activo: true },
];

export function tramite(i, extra = {}) {
  return {
    id: i,
    nombre: `Trámite ${i}`,
    descripcion: `Descripción del trámite ${i}`,
    urlOficial: `https://example.gob.pe/tramite/${i}`,
    modalidad: 'VIRTUAL',
    costo: 0,
    entidadSiglas: 'SUNAT',
    entidadNombre: entidades[0].nombre,
    tipoNombre: 'TRAMITE',
    ...extra,
  };
}

export const tramites = [
  tramite(1, { nombre: 'Obtener DNI electrónico', entidadSiglas: 'RENIEC', tipoNombre: 'TRAMITE' }),
  tramite(2, { nombre: 'Declarar impuesto a la renta', entidadSiglas: 'SUNAT', tipoNombre: 'TRAMITE', costo: 25 }),
  tramite(3, { nombre: 'Consultar aportes de Essalud', entidadSiglas: 'ESSALUD', tipoNombre: 'SERVICIO' }),
  tramite(4, { nombre: 'Reporte de historial crediticio', entidadSiglas: 'SUNAT', tipoNombre: 'REPORTE' }),
  tramite(5, { nombre: 'Guía para matrícula escolar', entidadSiglas: 'SUNAT', tipoNombre: 'GUIA' }),
];

export const tramitesPaginados = Array.from({ length: 20 }, (_, i) =>
  tramite(i + 1, {
    tipoNombre: i % 2 === 0 ? 'TRAMITE' : 'SERVICIO',
    entidadSiglas: i % 2 === 0 ? 'SUNAT' : 'RENIEC',
  }),
);

export const detalle = {
  ...tramites[1],
  requisitos: [
    { id: 1, orden: 2, descripcion: 'Presentar el formulario 621' },
    { id: 2, orden: 1, descripcion: 'Contar con clave SOL' },
  ],
};

export const relacionados = [tramites[2], tramites[3], tramites[4]];
