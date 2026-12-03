package com.portaltramites.controller;

import com.portaltramites.error.GlobalExceptionHandler;
import com.portaltramites.error.RecursoNoEncontradoException;
import com.portaltramites.model.Modalidad;
import com.portaltramites.model.RequisitoVista;
import com.portaltramites.model.TramiteDetalle;
import com.portaltramites.model.TramiteLista;
import com.portaltramites.service.TramiteService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class TramiteControllerTest {

    private TramiteService tramiteService;
    private MockMvc mvc;

    private static final TramiteLista TRAMITE = new TramiteLista(
            1, "Renovacion de pasaporte", "Documento de viaje", "https://example.org/1",
            Modalidad.VIRTUAL, new BigDecimal("10.00"), "RENIEC", "Registro", "Tramite");

    @BeforeEach
    void setUp() {
        tramiteService = mock(TramiteService.class);
        mvc = MockMvcBuilders.standaloneSetup(new TramiteController(tramiteService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void listaTramitesConFiltros() throws Exception {
        when(tramiteService.buscar("dni", "RENIEC", null, null)).thenReturn(List.of(TRAMITE));

        mvc.perform(get("/api/tramites").param("q", "dni").param("entidad", "RENIEC"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].nombre").value("Renovacion de pasaporte"))
                .andExpect(jsonPath("$[0].modalidad").value("VIRTUAL"));
    }

    @Test
    void devuelveElDetalleConRequisitos() throws Exception {
        when(tramiteService.detalle(1)).thenReturn(new TramiteDetalle(
                1, "Renovacion de pasaporte", "Documento de viaje", "https://example.org/1",
                Modalidad.VIRTUAL, new BigDecimal("10.00"), "RENIEC", "Registro", "Tramite",
                List.of(new RequisitoVista(11, 1, "DNI vigente"))));

        mvc.perform(get("/api/tramites/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.requisitos[0].id").value(11));
    }

    @Test
    void devuelve404CuandoElTramiteNoExiste() throws Exception {
        when(tramiteService.detalle(99))
                .thenThrow(new RecursoNoEncontradoException("Trámite no encontrado"));

        mvc.perform(get("/api/tramites/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.ruta").value("/api/tramites/99"));
    }

    @Test
    void devuelve400ConLimiteNoNumerico() throws Exception {
        mvc.perform(get("/api/tramites/1/relacionados").param("limite", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void devuelveLosRequisitosDeUnTramite() throws Exception {
        when(tramiteService.requisitos(1))
                .thenReturn(List.of(new RequisitoVista(11, 1, "DNI vigente")));

        mvc.perform(get("/api/tramites/1/requisitos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].descripcion").value("DNI vigente"));
    }

    @Test
    void devuelveRelacionadosConLimite() throws Exception {
        when(tramiteService.relacionados(1, 2)).thenReturn(List.of(TRAMITE));

        mvc.perform(get("/api/tramites/1/relacionados").param("limite", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1));
    }

    @Test
    void aceptaPeticionSinParametros() throws Exception {
        when(tramiteService.buscar(isNull(), isNull(), isNull(), isNull()))
                .thenReturn(List.of(TRAMITE));

        mvc.perform(get("/api/tramites"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)));
    }
}
