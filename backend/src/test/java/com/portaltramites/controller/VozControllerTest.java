package com.portaltramites.controller;

import com.portaltramites.error.DeepgramException;
import com.portaltramites.error.GlobalExceptionHandler;
import com.portaltramites.model.Modalidad;
import com.portaltramites.model.TramiteLista;
import com.portaltramites.service.VozService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class VozControllerTest {

    private VozService vozService;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        vozService = mock(VozService.class);
        mvc = MockMvcBuilders.standaloneSetup(new VozController(vozService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void transcribeAudioYDevuelveSugerencias() throws Exception {
        TramiteLista tramite = new TramiteLista(1, "Pasaporte", "Documento", "https://example.org/1",
                Modalidad.VIRTUAL, new BigDecimal("10.00"), "RENIEC", "Registro", "Tramite");
        when(vozService.transcribir(any(), any())).thenReturn(
                new VozService.VozResultado("quiero renovar mi pasaporte", 0.97, List.of(tramite)));

        mvc.perform(post("/api/voz/transcribir")
                        .contentType("audio/wav")
                        .content(new byte[]{1, 2, 3}))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transcripcion").value("quiero renovar mi pasaporte"))
                .andExpect(jsonPath("$.confianza").value(0.97))
                .andExpect(jsonPath("$.tramites[0].id").value(1));
    }

    @Test
    void devuelve502CuandoDeepgramFalla() throws Exception {
        when(vozService.transcribir(any(), any()))
                .thenThrow(new DeepgramException("DeepGram respondió 400: audio inválido"));

        mvc.perform(post("/api/voz/transcribir")
                        .contentType(MediaType.APPLICATION_OCTET_STREAM)
                        .content(new byte[]{1}))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502));
    }
}
