import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { api } from '../api/portalApi';
import ModalVoz from '../components/ModalVoz';

vi.mock('../api/portalApi', () => ({
  api: { transcribirVoz: vi.fn() },
}));

class FakeGain {
  constructor() {
    this.gain = { value: 1 };
  }

  connect() {}
}

class FakeProcessor {
  constructor() {
    this.onaudioprocess = null;
  }

  connect() {}

  disconnect() {}
}

class FakeSource {
  connect() {}
}

class FakeAudioContext {
  static instances = [];

  constructor() {
    this.state = 'running';
    this.sampleRate = 16000;
    this.destination = {};
    this.proc = null;
    FakeAudioContext.instances.push(this);
  }

  createMediaStreamSource() {
    return new FakeSource();
  }

  createGain() {
    return new FakeGain();
  }

  createScriptProcessor() {
    this.proc = new FakeProcessor();
    return this.proc;
  }

  resume() {
    this.state = 'running';
    return Promise.resolve();
  }

  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
}

let getUserMedia;
let audioOriginal;

function montar(onCerrar = vi.fn(), onResultado = vi.fn()) {
  const utilidades = render(<ModalVoz onCerrar={onCerrar} onResultado={onResultado} />);
  return { ...utilidades, onCerrar, onResultado };
}

function eventoAudio(valor) {
  return { inputBuffer: { getChannelData: () => new Float32Array(4096).fill(valor) } };
}

async function comenzar() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar a escuchar' }));
  });
}

describe('ModalVoz', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeAudioContext.instances = [];
    getUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn() }],
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });
    audioOriginal = window.AudioContext;
    window.AudioContext = FakeAudioContext;
    api.transcribirVoz.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.AudioContext = audioOriginal;
  });

  it('abre en espera y no activa el micrófono hasta pulsar el botón', () => {
    montar();

    expect(screen.getByRole('dialog', { name: 'Búsqueda por voz' })).toBeInTheDocument();
    expect(screen.getByText('LISTO PARA ESCUCHAR')).toBeInTheDocument();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('pide permiso y detecta que no hubo voz en los primeros 4 segundos', async () => {
    montar();
    await comenzar();

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/ESCUCHANDO…/)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(screen.getByText(/No se detectó voz en 4 segundos/)).toBeInTheDocument();
    expect(screen.getByText(/Presiona el micrófono y vuelve a intentarlo/)).toBeInTheDocument();
    expect(screen.getByText('LISTO PARA ESCUCHAR')).toBeInTheDocument();
    expect(api.transcribirVoz).not.toHaveBeenCalled();
  });

  it('graba voz, envía el WAV y redirige con la transcripción', async () => {
    api.transcribirVoz.mockResolvedValue({
      transcripcion: 'necesito sacar pasaporte',
      confianza: 0.94,
      tramites: [],
    });
    const { onResultado } = montar();
    await comenzar();

    const ctx = FakeAudioContext.instances[0];
    act(() => {
      for (let i = 0; i < 3; i += 1) ctx.proc.onaudioprocess(eventoAudio(0.5));
    });
    act(() => {
      for (let i = 0; i < 8; i += 1) ctx.proc.onaudioprocess(eventoAudio(0));
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(api.transcribirVoz).toHaveBeenCalledTimes(1);
    const blob = api.transcribirVoz.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBeGreaterThan(44);
    expect(screen.getByText('ENTENDIDO')).toBeInTheDocument();
    expect(screen.getByText(/Entendido: necesito sacar pasaporte/)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onResultado).toHaveBeenCalledWith('necesito sacar pasaporte');
  });

  it('muestra error si el usuario niega el micrófono', async () => {
    getUserMedia.mockRejectedValueOnce(new Error('permiso denegado'));
    montar();
    await comenzar();

    expect(screen.getByText('ERROR')).toBeInTheDocument();
    expect(
      screen.getByText(/No se pudo acceder al micrófono/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('muestra el error del backend al transcribir', async () => {
    api.transcribirVoz.mockRejectedValue(new Error('DeepGram respondió 502'));
    montar();
    await comenzar();

    const ctx = FakeAudioContext.instances[0];
    act(() => {
      for (let i = 0; i < 3; i += 1) ctx.proc.onaudioprocess(eventoAudio(0.5));
    });
    act(() => {
      for (let i = 0; i < 8; i += 1) ctx.proc.onaudioprocess(eventoAudio(0));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByRole('alert')).toHaveTextContent('DeepGram respondió 502');
  });

  it('se cierra con Escape y con Cancelar', () => {
    const { onCerrar } = montar();

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onCerrar).toHaveBeenCalledTimes(2);
  });
});
