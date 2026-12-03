package com.portaltramites.service;

import com.portaltramites.model.Entidad;
import com.portaltramites.model.Modalidad;
import com.portaltramites.model.RequisitoDe;
import com.portaltramites.model.TipoContenido;
import com.portaltramites.model.TramiteEtiqueta;
import com.portaltramites.model.TramiteLista;
import com.portaltramites.repository.EntidadRepository;
import com.portaltramites.repository.TipoContenidoRepository;
import com.portaltramites.repository.TramiteRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CatalogoServiceTest {

    private TramiteRepository tramiteRepository;
    private EntidadRepository entidadRepository;
    private TipoContenidoRepository tipoContenidoRepository;
    private CatalogoService service;

    @BeforeEach
    void setUp() {
        tramiteRepository = mock(TramiteRepository.class);
        entidadRepository = mock(EntidadRepository.class);
        tipoContenidoRepository = mock(TipoContenidoRepository.class);
        service = new CatalogoService(tramiteRepository, entidadRepository, tipoContenidoRepository);
    }

    private static Entidad entidad(int id, String siglas) {
        Entidad entidad = new Entidad();
        entidad.setId(id);
        entidad.setSiglas(siglas);
        entidad.setNombre("Entidad " + siglas);
        entidad.setActivo(true);
        return entidad;
    }

    private static TipoContenido tipo(int id, String nombre) {
        TipoContenido tipo = new TipoContenido();
        tipo.setId(id);
        tipo.setNombre(nombre);
        tipo.setActivo(true);
        return tipo;
    }

    private static TramiteLista tramite(int id) {
        return new TramiteLista(id, "Tramite " + id, "Descripcion", "https://example.org/" + id,
                Modalidad.VIRTUAL, new BigDecimal("1.00"), "RENIEC", "Registro", "Tramite");
    }

    @Test
    void construyeElSnapshotConEtiquetasYRequisitosIndexados() {
        when(tramiteRepository.listarActivos()).thenReturn(List.of(tramite(1), tramite(2)));
        when(tramiteRepository.listarParesEtiqueta()).thenReturn(List.of(
                new TramiteEtiqueta(1, "dni"),
                new TramiteEtiqueta(1, "identidad"),
                new TramiteEtiqueta(2, "pasaporte")));
        when(tramiteRepository.listarParesRequisito()).thenReturn(List.of(
                new RequisitoDe(1, 12, 2, "Segundo"),
                new RequisitoDe(1, 11, 1, "Primero")));
        when(entidadRepository.findByActivoTrueOrderByNombreAsc())
                .thenReturn(List.of(entidad(1, "RENIEC")));
        when(tipoContenidoRepository.findByActivoTrueOrderByNombreAsc())
                .thenReturn(List.of(tipo(1, "Tramite")));

        CatalogoService.Snapshot snapshot = service.snapshot();

        assertThat(snapshot.activos()).extracting(TramiteLista::id).containsExactly(1, 2);
        assertThat(snapshot.etiquetasPor().get(1)).containsExactly("dni", "identidad");
        assertThat(snapshot.requisitosPor().get(1)).extracting(RequisitoDe::orden)
                .containsExactly(1, 2);
        assertThat(snapshot.entidades()).extracting(Entidad::getSiglas).containsExactly("RENIEC");
        assertThat(snapshot.tipos()).extracting(TipoContenido::getNombre).containsExactly("Tramite");
    }

    @Test
    void reutilizaElSnapshotMientrasNoVenzaElTtl() {
        when(tramiteRepository.listarActivos()).thenReturn(List.of(tramite(1)));
        when(tramiteRepository.listarParesEtiqueta()).thenReturn(List.of());
        when(tramiteRepository.listarParesRequisito()).thenReturn(List.of());
        when(entidadRepository.findByActivoTrueOrderByNombreAsc()).thenReturn(List.of());
        when(tipoContenidoRepository.findByActivoTrueOrderByNombreAsc()).thenReturn(List.of());

        CatalogoService.Snapshot primero = service.snapshot();
        CatalogoService.Snapshot segundo = service.snapshot();

        assertThat(segundo).isSameAs(primero);
        verify(tramiteRepository, times(1)).listarActivos();
    }
}
