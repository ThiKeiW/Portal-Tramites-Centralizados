package com.portaltramites.service;

import com.portaltramites.error.RecursoNoEncontradoException;
import com.portaltramites.error.SolicitudInvalidaException;
import com.portaltramites.model.Modalidad;
import com.portaltramites.model.RequisitoDe;
import com.portaltramites.model.RequisitoVista;
import com.portaltramites.model.TramiteDetalle;
import com.portaltramites.model.TramiteLista;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TramiteServiceTest {

    private CatalogoService catalogoService;
    private TramiteService service;

    @BeforeEach
    void setUp() {
        catalogoService = mock(CatalogoService.class);

        List<TramiteLista> activos = List.of(
                tramite(1, "Renovacion de pasaporte", "Documento de viaje", "RENIEC",
                        "Registro Nacional de Identificacion", "Tramite", Modalidad.VIRTUAL),
                tramite(2, "DNI electronico", "Identificacion digital", "RENIEC",
                        "Registro Nacional de Identificacion", "Servicio", Modalidad.PRESENCIAL),
                tramite(3, "Declaracion de impuestos", "Tributos anuales", "SUNAT",
                        "Superintendencia Nacional de Aduanas", "Tramite", Modalidad.VIRTUAL),
                tramite(4, "Partida de nacimiento", "Registro civil", "RENIEC",
                        "Registro Nacional de Identificacion", "Servicio", Modalidad.SEMIPRESENCIAL),
                tramite(5, "Licencia de conducir", "Brevetes", "MTC",
                        "Ministerio de Transportes", "Tramite", Modalidad.VIRTUAL));

        Map<Integer, List<String>> etiquetas = Map.of(
                1, List.of("pasaporte", "viaje"),
                2, List.of("dni", "identidad"),
                3, List.of("impuestos", "tributos"),
                4, List.of("nacimiento", "identidad"),
                5, List.of("licencia", "transporte"));

        Map<Integer, List<RequisitoDe>> requisitos = Map.of(
                1, List.of(
                        new RequisitoDe(1, 11, 1, "DNI vigente"),
                        new RequisitoDe(1, 12, 2, "Comprobante de pago")));

        CatalogoService.Snapshot snapshot = new CatalogoService.Snapshot(
                activos, etiquetas, requisitos, List.of(), List.of());
        when(catalogoService.snapshot()).thenReturn(snapshot);

        service = new TramiteService(catalogoService);
    }

    private static TramiteLista tramite(int id, String nombre, String descripcion,
                                        String siglas, String entidad, String tipo,
                                        Modalidad modalidad) {
        return new TramiteLista(id, nombre, descripcion, "https://example.org/" + id,
                modalidad, new BigDecimal("10.00"), siglas, entidad, tipo);
    }

    @Test
    void sinFiltrosDevuelveTodosLosActivosEnElOrdenDelCatalogo() {
        List<TramiteLista> resultado = service.buscar(null, null, null, null);

        assertThat(resultado).extracting(TramiteLista::id).containsExactly(1, 2, 3, 4, 5);
    }

    @Test
    void buscaPorTextoYColocaPrimeroLaCoincidenciaEnElNombre() {
        List<TramiteLista> resultado = service.buscar("pasaporte", null, null, null);

        assertThat(resultado).extracting(TramiteLista::id).containsExactly(1);
    }

    @Test
    void ignoraMuletillasYBuscaSoloLasPalabrasRelevantes() {
        List<TramiteLista> resultado = service.buscar(
                "quisiera saber donde tramitar pasaporte", null, null, null);

        assertThat(resultado).extracting(TramiteLista::id).containsExactly(1);
    }

    @Test
    void empataPorPuntajeYOrdenaPorNombre() {
        List<TramiteLista> resultado = service.buscar("identidad", null, null, null);

        assertThat(resultado).extracting(TramiteLista::id).containsExactly(2, 4);
    }

    @Test
    void aplicaFiltrosDeEntidadTipoYModalidad() {
        assertThat(service.buscar(null, "reniec", "servicio", null))
                .extracting(TramiteLista::id).containsExactly(2, 4);
        assertThat(service.buscar(null, null, null, "virtual"))
                .extracting(TramiteLista::id).containsExactly(1, 3, 5);
        assertThat(service.buscar(null, "SUNAT", "Servicio", null)).isEmpty();
    }

    @Test
    void rechazaModalidadDesconocida() {
        assertThatThrownBy(() -> service.buscar(null, null, null, "telepatia"))
                .isInstanceOf(SolicitudInvalidaException.class);
    }

    @Test
    void detalleIncluyeRequisitosOrdenados() {
        TramiteDetalle detalle = service.detalle(1);

        assertThat(detalle.nombre()).isEqualTo("Renovacion de pasaporte");
        assertThat(detalle.requisitos()).extracting(RequisitoVista::id).containsExactly(11, 12);
        assertThat(service.requisitos(1)).hasSize(2);
    }

    @Test
    void detalleInexistenteLanzaNoEncontrado() {
        assertThatThrownBy(() -> service.detalle(99))
                .isInstanceOf(RecursoNoEncontradoException.class);
    }

    @Test
    void relacionadosSoloDevuelveTramitesConEtiquetasEnComun() {
        assertThat(service.relacionados(2, null))
                .extracting(TramiteLista::id).containsExactly(4);
        assertThat(service.relacionados(5, null)).isEmpty();
    }

    @Test
    void relacionadosRespetaElLimiteSolicitado() {
        List<TramiteLista> relacionados = service.relacionados(2, 1);

        assertThat(relacionados).hasSize(1);
        assertThat(relacionados.get(0).id()).isEqualTo(4);
    }
}
