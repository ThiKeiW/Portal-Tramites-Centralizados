import http from 'k6/http'
import { check, sleep } from 'k6'
import { BASE_URL } from './config.js'

function json(respuesta) {
  try {
    return respuesta.json()
  } catch {
    return null
  }
}

export function consultarCatalogo() {
  const entidades = http.get(`${BASE_URL}/api/entidades`, { tags: { endpoint: 'entidades' } })
  const listaEntidades = json(entidades)
  check(entidades, {
    'entidades: status 200': (r) => r.status === 200,
    'entidades: respuesta no vacia': () => Array.isArray(listaEntidades) && listaEntidades.length > 0,
  })

  const tipos = http.get(`${BASE_URL}/api/tipos`, { tags: { endpoint: 'tipos' } })
  const listaTipos = json(tipos)
  check(tipos, {
    'tipos: status 200': (r) => r.status === 200,
    'tipos: respuesta no vacia': () => Array.isArray(listaTipos) && listaTipos.length > 0,
  })

  const listado = http.get(`${BASE_URL}/api/tramites`, { tags: { endpoint: 'listado' } })
  const tramites = json(listado)
  check(listado, {
    'listado: status 200': (r) => r.status === 200,
    'listado: devuelve tramites': () => Array.isArray(tramites) && tramites.length > 0,
  })

  const busqueda = http.get(`${BASE_URL}/api/tramites?q=dni`, { tags: { endpoint: 'busqueda' } })
  const resultados = json(busqueda)
  check(busqueda, {
    'busqueda: status 200': (r) => r.status === 200,
    'busqueda: devuelve resultados': () => Array.isArray(resultados) && resultados.length > 0,
  })

  if (Array.isArray(tramites) && tramites.length > 0) {
    const id = tramites[0].id

    const detalle = http.get(`${BASE_URL}/api/tramites/${id}`, { tags: { endpoint: 'detalle' } })
    const cuerpoDetalle = json(detalle)
    check(detalle, {
      'detalle: status 200': (r) => r.status === 200,
      'detalle: coincide el id': () => cuerpoDetalle !== null && cuerpoDetalle.id === id,
    })

    const requisitos = http.get(`${BASE_URL}/api/tramites/${id}/requisitos`, {
      tags: { endpoint: 'requisitos' },
    })
    const listaRequisitos = json(requisitos)
    check(requisitos, {
      'requisitos: status 200': (r) => r.status === 200,
      'requisitos: devuelve arreglo': () => Array.isArray(listaRequisitos),
    })

    const relacionados = http.get(`${BASE_URL}/api/tramites/${id}/relacionados?limite=3`, {
      tags: { endpoint: 'relacionados' },
    })
    const listaRelacionados = json(relacionados)
    check(relacionados, {
      'relacionados: status 200': (r) => r.status === 200,
      'relacionados: respeta el limite': () =>
        Array.isArray(listaRelacionados) && listaRelacionados.length <= 3,
    })
  }

  sleep(1)
}
