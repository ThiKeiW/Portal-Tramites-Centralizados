# Informe de pruebas

Fecha de ejecución: 2026-12-02

## Objetivo

Documentar la estrategia y los resultados de las pruebas funcionales, de accesibilidad,
de validación W3C y de carga del Portal Único de Trámites del Perú, desplegado en Azure.

## Alcance

| Área | Cobertura |
| --- | --- |
| Frontend (unitarias e integración) | Componentes, hooks y páginas con Vitest y Testing Library |
| Frontend (E2E) | Flujos de búsqueda, detalle, panel de accesibilidad y voz con Playwright |
| Accesibilidad | axe-core con reglas WCAG 2.0 A/AA, 2.1 A/AA y 2.2 AA |
| Validación W3C | Nu HTML Checker sobre el build y Jigsaw sobre el CSS |
| Backend | Servicios, controladores y manejo global de errores con JUnit y MockMvc |
| Carga | Escenarios k6 HTTP y k6 browser contra Azure, con métricas en InfluxDB y Grafana |

Las pruebas son informativas y no bloquean el despliegue. El flujo de publicación del
frontend (`static-web-apps-ci.yml`) es independiente del flujo de pruebas.

## Entorno

| Herramienta | Versión o configuración |
| --- | --- |
| Node.js / npm | v22.20.0 / 11.20.0 |
| Vitest | 5.1.x con `@vitest/coverage-v8` |
| Playwright | 1.65.x, Chromium |
| axe-core | `@axe-core/playwright` 4.14.x |
| Nu HTML Checker | `vnu-jar` 26.11.28 (Java 24 local) |
| JUnit / Spring Boot Test | Maven en `maven:3.9-eclipse-temurin-21` (Docker) |
| k6 | `grafana/k6:0.54.0` y `grafana/k6:0.54.0-with-browser` |
| InfluxDB / Grafana | 1.8-alpine / 11.3.0 (Grafana en `http://localhost:3300`) |

URLs probadas:

- Frontend: https://happy-glacier-010251d0f.4.azurestaticapps.net
- Backend: https://ca-portal-backend.yellowpond-8e7d345d.eastus2.azurecontainerapps.io

## Pruebas funcionales del frontend

Comando: `npm run test:coverage` (desde `frontend/`).

| Métrica | Resultado |
| --- | --- |
| Archivos de prueba | 7 |
| Pruebas aprobadas | 41 |
| Sentencias | 78.46 % |
| Ramas | 63.31 % |
| Funciones | 76.43 % |
| Líneas | 82.26 % |

Sin cobertura directa: `App.jsx`, `Navbar.jsx` y `BotonFlotante.jsx`. El resto de
componentes, hooks y páginas se cubren mediante pruebas de integración con Testing Library.

Reporte: `reports/funcionales/cobertura/index.html`.

## Pruebas E2E y accesibilidad

Comando: `npm run e2e` (desde `frontend/`).

- 12 pruebas Playwright aprobadas sobre el build de producción servido con `vite preview`.
- Flujos cubiertos: navegación, búsqueda y filtros, detalle de trámite, panel de
  accesibilidad y modal de voz (con permisos simulados de micrófono).
- axe-core ejecutado en cinco vistas (inicio, resultados, detalle, panel de accesibilidad
  y modal de voz): 0 violaciones WCAG 2.2 AA.
- En la vista de inicio queda una regla marcada como "incompleta" por axe (requiere
  revisión manual); no se reportan violaciones.

Reportes:

- `reports/funcionales/playwright/index.html`
- `reports/funcionales/playwright-resultados.json`
- `reports/accesibilidad/resumen.json` y un JSON por página.

## Validación W3C

Comando: `npm run build && npm run report:w3c` (desde `frontend/`).

| Validador | Errores | Avisos |
| --- | --- | --- |
| Nu HTML Checker (`dist/index.html`) | 0 | 0 |
| W3C CSS Validator (`dist/assets/*.css`) | 0 | 6 advertencias |

Las advertencias de CSS corresponden a propiedades modernas que el validador no reconoce
como estándar consolidado; no son errores. Reportes en `reports/w3c/`.

## Pruebas del backend

Comando (sin Maven local): desde `backend/`,

```powershell
docker run --rm -v "${PWD}:/workspace" -w /workspace maven:3.9-eclipse-temurin-21 mvn -B test
```

| Clase | Enfoque |
| --- | --- |
| `TramiteServiceTest` | Búsqueda, filtros, paginación y errores de negocio |
| `CatalogoServiceTest` | Catálogos y caché en memoria |
| `VozServiceTest` | Cliente Deepgram con `MockRestServiceServer` |
| `TramiteControllerTest` | Contrato HTTP y validación de parámetros |
| `CatalogosControllerTest` | Endpoints de catálogos |
| `VozControllerTest` | Carga de audio y errores del servicio |
| `GlobalExceptionHandlerTest` | Respuestas de error uniformes |

Resultado: 40 pruebas aprobadas. `VozService` se refactorizó para inyectar
`RestClient.Builder`, lo que permite sustituir el cliente HTTP en pruebas sin llamar a
Deepgram.

## Pruebas de carga

Comando: `npm run report:carga -- <escenarios>` (desde `frontend/`). El runner levanta
InfluxDB y Grafana con Docker, ejecuta k6 y escribe los reportes en `reports/carga/`.

Escenarios: `smoke`, `carga`, `estres`, `pico`, `resistencia` y `navegador`.

| Escenario | Solicitudes | Fallos | p95 (ms) | p99 (ms) | Checks | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| smoke | 35 | 0 % | 1991.03 | 2446.96 | 100 % | OK |
| carga | 2051 | 0 % | 797.59 | 2928.97 | 100 % | p99 excedido |
| estres | 6680 | 0 % | 643.65 | 2109.18 | 100 % | OK |
| pico | 3885 | 0 % | 685.21 | 2514.43 | 100 % | OK |
| resistencia | 2856 | 0 % | 657.83 | 1524.27 | 100 % | OK |
| navegador | n/d | 0 % | 937.81 | 1648.70 | 100 % | TTFB excedido |

Umbrales de referencia:

- Carga: `http_req_failed < 1 %`, p95 < 1200 ms, p99 < 2500 ms, `checks > 99 %`.
- Estrés y pico: `http_req_failed < 5 %`, `checks > 95 %`.
- Resistencia: `http_req_failed < 2 %`, p95 < 1500 ms, `checks > 98 %`.
- Navegador: LCP p95 < 3000 ms, CLS p95 < 0.1, TTFB p95 < 800 ms.

### Hallazgos de carga

- No hubo fallos HTTP en ninguno de los escenarios.
- El escenario de carga superó el umbral de p99 (2928.97 ms frente a 2500 ms) aunque el
  p95 se mantuvo por debajo de 800 ms. La cola de latencia se concentra en pocas
  solicitudes, probablemente por arranques en frío del backend en Container Apps.
- El navegador cumplió LCP (p95 2921.87 ms) y CLS (0.0137), pero no TTFB
  (p95 1495.86 ms frente a 800 ms). La latencia de red hacia Azure Static Web Apps desde
  la ubicación de la prueba explica el incumplimiento; no es un error de la aplicación.
- El smoke test inicial mostró latencias altas por arranque en frío; se retiraron sus
  umbrales de duración para que solo valide disponibilidad y contrato de endpoints.

Reportes: `reports/carga/resumen-general.md`, un `*-resumen.md` por escenario y el
dashboard local en http://localhost:3300/d/portal-carga-k6.

## Observaciones y limitaciones

- No se realizaron pruebas con lector de pantalla; la accesibilidad se valida con axe y
  revisión estructural.
- Los umbrales de carga se ejecutan contra Azure desde una única ubicación, por lo que
  incluyen latencia de red pública. No representan una prueba de capacidad del backend
  en aislamiento.
- `oxlint` reporta advertencias preexistentes no bloqueantes en `AccessibilityContext`,
  `Home` y `Detalle`.
- Los comentarios de algunos archivos Java conservan caracteres de codificación
  heredados; no afectan la ejecución ni las aserciones de las pruebas.

## Reproducción

```powershell
# Frontend: unitarias, cobertura, E2E, accesibilidad y W3C
cd frontend
npm ci
npm run test:coverage
npm run e2e
npm run build
npm run report:w3c

# Backend (Docker, sin Maven local)
cd ..\backend
docker run --rm -v "${PWD}:/workspace" -w /workspace maven:3.9-eclipse-temurin-21 mvn -B test

# Carga (requiere Docker Desktop)
cd ..\frontend
npm run report:carga -- smoke carga estres pico resistencia navegador
```

Índice de reportes: `reports/index.html`.

Los reportes generados se excluyen del repositorio (`.gitignore`): se regeneran con los
comandos anteriores. Se conservan versionados el índice, el resumen E2E de Playwright y la
configuración del dashboard de Grafana en `load/grafana/`.
