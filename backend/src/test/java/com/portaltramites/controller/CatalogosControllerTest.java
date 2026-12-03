package com.portaltramites.controller;

import com.portaltramites.error.GlobalExceptionHandler;
import com.portaltramites.error.RecursoNoEncontradoException;
import com.portaltramites.model.Entidad;
import com.portaltramites.model.TipoContenido;
import com.portaltramites.service.EntidadService;
import com.portaltramites.service.TipoContenidoService;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CatalogosControllerTest {

    private static Entidad entidad() {
        Entidad entidad = new Entidad();
        entidad.setId(1);
        entidad.setSiglas("RENIEC");
        entidad.setNombre("Registro Nacional");
        entidad.setActivo(true);
        return entidad;
    }

    @Test
    void listaEntidadesActivas() throws Exception {
        EntidadService service = mock(EntidadService.class);
        when(service.listar()).thenReturn(List.of(entidad()));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new EntidadController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        mvc.perform(get("/api/entidades"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].siglas").value("RENIEC"));
    }

    @Test
    void devuelve404SiLaEntidadNoExiste() throws Exception {
        EntidadService service = mock(EntidadService.class);
        when(service.obtenerPorId(99))
                .thenThrow(new RecursoNoEncontradoException("Entidad no encontrada"));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new EntidadController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        mvc.perform(get("/api/entidades/99"))
                .andExpect(status().isNotFound());
    }

    @Test
    void listaTiposDeContenido() throws Exception {
        TipoContenidoService service = mock(TipoContenidoService.class);
        TipoContenido tipo = new TipoContenido();
        tipo.setId(1);
        tipo.setNombre("Tramite");
        tipo.setActivo(true);
        when(service.listar()).thenReturn(List.of(tipo));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new TipoContenidoController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        mvc.perform(get("/api/tipos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Tramite"));
    }
}
