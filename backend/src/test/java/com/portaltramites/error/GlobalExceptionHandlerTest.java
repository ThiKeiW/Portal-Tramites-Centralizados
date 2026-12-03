package com.portaltramites.error;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private static MockHttpServletRequest request(String uri) {
        return new MockHttpServletRequest("GET", uri);
    }

    @Test
    void recursoNoEncontradoDevuelve404() {
        ResponseEntity<ErrorResponse> respuesta = handler.recursoNoEncontrado(
                new RecursoNoEncontradoException("no existe"), request("/api/tramites/99"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(respuesta.getBody()).isNotNull();
        assertThat(respuesta.getBody().status()).isEqualTo(404);
        assertThat(respuesta.getBody().mensaje()).isEqualTo("no existe");
        assertThat(respuesta.getBody().ruta()).isEqualTo("/api/tramites/99");
    }

    @Test
    void solicitudInvalidaDevuelve400() {
        ResponseEntity<ErrorResponse> respuesta = handler.solicitudInvalida(
                new SolicitudInvalidaException("modalidad invalida"), request("/api/tramites"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(respuesta.getBody()).isNotNull();
        assertThat(respuesta.getBody().status()).isEqualTo(400);
    }

    @Test
    void parametroFaltanteDevuelve400() {
        ResponseEntity<ErrorResponse> respuesta = handler.parametroFaltante(
                new MissingServletRequestParameterException("limite", "Integer"),
                request("/api/tramites/1/relacionados"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(respuesta.getBody().mensaje()).contains("limite");
    }

    @Test
    void cuerpoIlegibleDevuelve400() {
        ResponseEntity<ErrorResponse> respuesta = handler.cuerpoInvalido(
                new org.springframework.http.converter.HttpMessageNotReadableException(
                        "json invalido", new MockHttpInputMessage(new byte[0])),
                request("/api/voz/transcribir"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void accesoDenegadoDevuelve403() {
        ResponseEntity<ErrorResponse> respuesta = handler.accesoDenegado(
                new AccessDeniedException("denegado"), request("/api/privado"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void rutaInexistenteDevuelve404() {
        ResponseEntity<ErrorResponse> respuesta = handler.rutaInexistente(
                new NoResourceFoundException(org.springframework.http.HttpMethod.GET, "/nada"),
                request("/nada"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(respuesta.getBody().mensaje()).isEqualTo("La ruta solicitada no existe");
    }

    @Test
    void errorDeepgramDevuelve502() {
        ResponseEntity<ErrorResponse> respuesta = handler.errorDeepgram(
                new DeepgramException("fallo externo"), request("/api/voz/transcribir"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY);
        assertThat(respuesta.getBody().mensaje()).isEqualTo("fallo externo");
    }

    @Test
    void violacionDeIntegridadDevuelve409() {
        ResponseEntity<ErrorResponse> respuesta = handler.integridadDatos(
                new DataIntegrityViolationException("dup", new RuntimeException("cause")),
                request("/api/tramites"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void errorInternoDevuelve500SinFiltrarDetalles() {
        ResponseEntity<ErrorResponse> respuesta = handler.errorInterno(
                new IllegalStateException("detalle interno"), request("/api/tramites"));

        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(respuesta.getBody().mensaje()).isEqualTo("Error interno del servidor");
    }
}
