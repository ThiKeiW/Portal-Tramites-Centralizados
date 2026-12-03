package com.portaltramites.service;

import com.portaltramites.error.DeepgramException;
import com.portaltramites.error.SolicitudInvalidaException;
import com.portaltramites.model.Busqueda;
import com.portaltramites.model.Entidad;
import com.portaltramites.model.Modalidad;
import com.portaltramites.model.OrigenBusqueda;
import com.portaltramites.model.Tramite;
import com.portaltramites.model.TramiteLista;
import com.portaltramites.repository.BusquedaRepository;
import com.portaltramites.repository.TramiteRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class VozServiceTest {

    private static final String RESPUESTA_OK = """
            {"results":{"channels":[{"alternatives":[
              {"transcript":"Quiero renovar mi pasaporte","confidence":0.98}
            ]}]}}
            """;

    private TramiteService tramiteService;
    private TramiteRepository tramiteRepository;
    private BusquedaRepository busquedaRepository;
    private CatalogoService catalogoService;
    private MockRestServiceServer server;
    private VozService service;

    @BeforeEach
    void setUp() {
        tramiteService = mock(TramiteService.class);
        tramiteRepository = mock(TramiteRepository.class);
        busquedaRepository = mock(BusquedaRepository.class);
        catalogoService = mock(CatalogoService.class);

        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();

        Entidad reniec = new Entidad();
        reniec.setSiglas("RENIEC");
        CatalogoService.Snapshot snapshot = new CatalogoService.Snapshot(
                List.of(), Map.of(1, List.of("pasaporte")), Map.of(), List.of(reniec), List.of());
        when(catalogoService.snapshot()).thenReturn(snapshot);

        service = new VozService(tramiteService, tramiteRepository, busquedaRepository,
                catalogoService, builder);
        ReflectionTestUtils.setField(service, "apiKey", "test-key");
        ReflectionTestUtils.setField(service, "model", "nova-3");
        ReflectionTestUtils.setField(service, "language", "es-419");
    }

    private static TramiteLista tramite(int id) {
        return new TramiteLista(id, "Tramite " + id, "Descripcion", "https://example.org/" + id,
                Modalidad.VIRTUAL, new BigDecimal("1.00"), "RENIEC", "Registro", "Tramite");
    }

    private static List<TramiteLista> tramites(int cantidad) {
        return IntStream.rangeClosed(1, cantidad).mapToObj(VozServiceTest::tramite).toList();
    }

    @Test
    void transcribeYRegistraLaConsultaDeVoz() {
        when(tramiteService.buscar(any(), isNull(), isNull(), isNull())).thenReturn(tramites(6));
        when(tramiteRepository.getReferenceById(1)).thenReturn(new Tramite());
        server.expect(requestTo(startsWith("https://api.deepgram.com/v1/listen")))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Token test-key"))
                .andRespond(withSuccess(RESPUESTA_OK, MediaType.APPLICATION_JSON));

        VozService.VozResultado resultado = service.transcribir(new byte[]{1, 2, 3}, "audio/wav");

        assertThat(resultado.transcripcion()).isEqualTo("Quiero renovar mi pasaporte");
        assertThat(resultado.confianza()).isEqualTo(0.98);
        assertThat(resultado.tramites()).hasSize(5);
        assertThat(resultado.tramites().get(0).id()).isEqualTo(1);

        ArgumentCaptor<Busqueda> captor = ArgumentCaptor.forClass(Busqueda.class);
        verify(busquedaRepository).save(captor.capture());
        Busqueda registro = captor.getValue();
        assertThat(registro.getOrigen()).isEqualTo(OrigenBusqueda.VOZ);
        assertThat(registro.getTextoTranscrito()).isEqualTo("Quiero renovar mi pasaporte");
        assertThat(registro.getIntencionDetectada()).isEqualTo("Tramite 1");
        assertThat(registro.getTramiteRedirect()).isNotNull();
        server.verify();
    }

    @Test
    void exigeLaApiKeyConfigurada() {
        ReflectionTestUtils.setField(service, "apiKey", " ");

        assertThatThrownBy(() -> service.transcribir(new byte[]{1}, "audio/wav"))
                .isInstanceOf(DeepgramException.class);
        verifyNoInteractions(tramiteService, busquedaRepository);
    }

    @Test
    void rechazaAudioVacioONulo() {
        assertThatThrownBy(() -> service.transcribir(null, "audio/wav"))
                .isInstanceOf(SolicitudInvalidaException.class);
        assertThatThrownBy(() -> service.transcribir(new byte[0], "audio/wav"))
                .isInstanceOf(SolicitudInvalidaException.class);
    }

    @Test
    void rechazaAudioMayorAlLimite() {
        byte[] enorme = new byte[10 * 1024 * 1024 + 1];

        assertThatThrownBy(() -> service.transcribir(enorme, "audio/wav"))
                .isInstanceOf(SolicitudInvalidaException.class);
    }

    @Test
    void fallaCuandoDeepgramNoDetectaVoz() {
        server.expect(requestTo(startsWith("https://api.deepgram.com/v1/listen")))
                .andRespond(withSuccess(
                        "{\"results\":{\"channels\":[{\"alternatives\":[{\"transcript\":\"\",\"confidence\":0}]}]}}",
                        MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> service.transcribir(new byte[]{1}, "audio/wav"))
                .isInstanceOf(DeepgramException.class);
        verify(busquedaRepository, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void propagaElErrorHttpDeDeepgram() {
        server.expect(requestTo(startsWith("https://api.deepgram.com/v1/listen")))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST).body("corrupt or unsupported data"));

        assertThatThrownBy(() -> service.transcribir(new byte[]{1}, "audio/wav"))
                .isInstanceOf(DeepgramException.class)
                .hasMessageContaining("400");
    }

    @Test
    void envuelveLosFallosDeConexion() {
        server.expect(requestTo(startsWith("https://api.deepgram.com/v1/listen")))
                .andRespond(withException(new IOException("sin red")));

        assertThatThrownBy(() -> service.transcribir(new byte[]{1}, "audio/wav"))
                .isInstanceOf(DeepgramException.class)
                .hasMessageContaining("DeepGram");
    }
}
