import { useEffect, useRef, useState } from 'react';
import { api } from '../api/portalApi';
import { Check, Mic, X } from './iconos';

// Búsqueda por voz real: el usuario presiona el micrófono para empezar, se
// captura PCM con Web Audio API, se empaqueta como WAV en el cliente y se
// envía al backend (DeepGram es-419 + keyterms). La captura se detiene sola
// cuando el usuario deja de hablar (silencio de 400 ms) y lanza la búsqueda.
// Se usa WAV en lugar de MediaRecorder/webm porque algunos navegadores
// generan un stream webm que DeepGram rechaza como "corrupt or unsupported".
const MAX_SEGUNDOS = 15;
const SILENCIO_MS = 1400;
const ESPERA_INICIAL_MS = 4000;
const UMBRAL_VOZ = 0.02;
const MIN_MUESTRAS_SEG = 0.3;

function codificarWav(muestras, tasa) {
  const n = muestras.length;
  const total = 44 + n * 2;
  const buf = new ArrayBuffer(total);
  const v = new DataView(buf);
  const texto = (off, s) => {
    for (let i = 0; i < s.length; i += 1) v.setUint8(off + i, s.charCodeAt(i));
  };
  texto(0, 'RIFF');
  v.setUint32(4, total - 8, true);
  texto(8, 'WAVE');
  texto(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, tasa, true);
  v.setUint32(28, tasa * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, 'data');
  v.setUint32(40, n * 2, true);
  let off = 44;
  for (let i = 0; i < n; i += 1, off += 2) {
    const m = Math.max(-1, Math.min(1, muestras[i]));
    v.setInt16(off, m < 0 ? m * 0x8000 : m * 0x7FFF, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export default function ModalVoz({ onCerrar, onResultado }) {
  const [fase, setFase] = useState('listo'); // listo | permiso | grabando | enviando | confirmando | error
  const [texto, setTexto] = useState('');
  const [segundos, setSegundos] = useState(0);
  const [progreso, setProgreso] = useState(0);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const inicioRef = useRef(0);
  const timersRef = useRef([]);
  const vivoRef = useRef(true);
  const grabandoRef = useRef(false);
  const iniciandoRef = useRef(false);
  const habloRef = useRef(false);
  const silencioRef = useRef(0);
  const muestrasRef = useRef(0);
  const ctxRef = useRef(null);
  const streamRef = useRef(null);
  const procRef = useRef(null);
  const pcmRef = useRef([]);
  const tasaRef = useRef(16000);

  const apagarAudio = () => {
    grabandoRef.current = false;
    try { procRef.current?.disconnect(); } catch { /* ya desconectado */ }
    try { streamRef.current?.getTracks().forEach((tr) => tr.stop()); } catch { /* ya detenido */ }
    procRef.current = null;
    streamRef.current = null;
    const ctx = ctxRef.current;
    ctxRef.current = null;
    if (ctx && ctx.state !== 'closed') {
      try { ctx.close(); } catch { /* ya cerrado */ }
    }
  };

  const limpiar = () => {
    timersRef.current.forEach((t) => { clearTimeout(t); clearInterval(t); });
    timersRef.current = [];
    apagarAudio();
  };

  // El modal no inicia la captura solo: espera a que el usuario presione el
  // botón del micrófono. Escape cierra el diálogo sin salir del teclado.
  useEffect(() => {
    vivoRef.current = true;
    const key = (e) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', key);
    return () => {
      vivoRef.current = false;
      window.removeEventListener('keydown', key);
      limpiar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fallar = (mensaje) => {
    if (!vivoRef.current) return;
    iniciandoRef.current = false;
    limpiar();
    setError(mensaje);
    setFase('error');
  };

  const iniciar = async () => {
    if (iniciandoRef.current || grabandoRef.current) return;
    iniciandoRef.current = true;
    setError('');
    setTexto('');
    setSegundos(0);
    setProgreso(0);
    setAviso('');
    setFase('permiso');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      fallar('No se pudo acceder al micrófono. Revisa los permisos del navegador.');
      return;
    }
    if (!vivoRef.current) {
      iniciandoRef.current = false;
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    let ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') await ctx.resume();
    } catch {
      stream.getTracks().forEach((tr) => tr.stop());
      fallar('No se pudo iniciar el audio del navegador.');
      return;
    }
    if (!vivoRef.current || ctx.state === 'closed') {
      iniciandoRef.current = false;
      stream.getTracks().forEach((tr) => tr.stop());
      if (ctx.state !== 'closed') ctx.close();
      return;
    }
    const fuente = ctx.createMediaStreamSource(stream);
    // El sink con ganancia 0 mantiene vivo el ScriptProcessor sin escuchar
    // la propia voz por los altavoces.
    const silencio = ctx.createGain();
    silencio.gain.value = 0;
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    pcmRef.current = [];
    muestrasRef.current = 0;
    habloRef.current = false;
    silencioRef.current = 0;
    tasaRef.current = ctx.sampleRate;
    const maxMuestras = (MAX_SEGUNDOS + 5) * tasaRef.current;
    proc.onaudioprocess = (e) => {
      if (!grabandoRef.current) return;
      if (muestrasRef.current >= maxMuestras) return;
      const datos = e.inputBuffer.getChannelData(0);
      pcmRef.current.push(new Float32Array(datos));
      muestrasRef.current += datos.length;
      // Detección simple de actividad de voz: cuando ya hubo voz y luego
      // pasan 400 ms seguidos por debajo del umbral, se cierra la captura.
      let suma = 0;
      for (let i = 0; i < datos.length; i += 1) suma += datos[i] * datos[i];
      const rms = Math.sqrt(suma / datos.length);
      if (rms > UMBRAL_VOZ) {
        habloRef.current = true;
        silencioRef.current = 0;
      } else if (habloRef.current) {
        silencioRef.current += (datos.length / ctx.sampleRate) * 1000;
        if (silencioRef.current >= SILENCIO_MS) finalizar();
      }
    };
    fuente.connect(proc);
    proc.connect(silencio);
    silencio.connect(ctx.destination);
    procRef.current = proc;
    streamRef.current = stream;
    ctxRef.current = ctx;
    grabandoRef.current = true;
    iniciandoRef.current = false;
    inicioRef.current = Date.now();
    setFase('grabando');

    const tick = setInterval(() => {
      const transcurridos = Date.now() - inicioRef.current;
      setSegundos(Math.floor(transcurridos / 1000));
      if (!habloRef.current && transcurridos >= ESPERA_INICIAL_MS) {
        finalizar('No se detectó voz en 4 segundos. Presiona el micrófono y vuelve a intentarlo.');
        return;
      }
      if (transcurridos >= MAX_SEGUNDOS * 1000) finalizar();
    }, 250);
    timersRef.current.push(tick);
  };

  const finalizar = (motivo) => {
    if (!grabandoRef.current) return;
    grabandoRef.current = false;
    timersRef.current.forEach((t) => { clearTimeout(t); clearInterval(t); });
    timersRef.current = [];
    const partes = pcmRef.current;
    const tasa = tasaRef.current;
    const huboVoz = habloRef.current;
    apagarAudio();
    const total = muestrasRef.current;
    pcmRef.current = [];
    muestrasRef.current = 0;
    if (!huboVoz || total < tasa * MIN_MUESTRAS_SEG) {
      setAviso(motivo || 'No se detectó voz. Presiona el micrófono y vuelve a intentarlo.');
      setFase('listo');
      return;
    }
    const muestras = new Float32Array(total);
    let off = 0;
    for (const p of partes) {
      muestras.set(p, off);
      off += p.length;
    }
    setFase('enviando');
    enviar(codificarWav(muestras, tasa));
  };

  const enviar = async (blob) => {
    if (!vivoRef.current) return;
    if (!blob || blob.size === 0) {
      fallar('La grabación quedó vacía. Inténtalo de nuevo.');
      return;
    }
    setFase('enviando');
    try {
      const r = await api.transcribirVoz(blob);
      if (!vivoRef.current) return;
      setTexto(r.transcripcion);
      setFase('confirmando');
      const inicio = Date.now();
      const avance = setInterval(() => {
        const p = Math.min(100, ((Date.now() - inicio) / 2200) * 100);
        setProgreso(p);
        if (p >= 100) {
          clearInterval(avance);
          timersRef.current.push(setTimeout(() => {
            if (vivoRef.current) onResultado(r.transcripcion);
          }, 450));
        }
      }, 100);
      timersRef.current.push(avance);
    } catch (e) {
      fallar(e.message);
    }
  };

  const grabando = fase === 'grabando';
  const listo = fase === 'listo';

  return (
    <div className="velo" role="dialog" aria-modal="true" aria-label="Búsqueda por voz" onClick={onCerrar}>
      <div className="modal-voz" onClick={(e) => e.stopPropagation()}>
        <div className="modal-voz-cab">
          <h2>Búsqueda por Voz</h2>
          <button className="btn-cerrar" onClick={onCerrar} aria-label="Cerrar búsqueda por voz">
            <X size={18} />
          </button>
        </div>

        <div className={`ondas ${grabando ? 'activa' : ''}`}>
          <div className="onda">
            <div className="onda onda-2">
              {grabando ? (
                <button type="button" className="mic-centro" onClick={finalizar} aria-label="Detener y buscar ahora">
                  <Mic size={30} />
                </button>
              ) : listo ? (
                <button type="button" className="mic-centro" onClick={iniciar} aria-label="Comenzar a escuchar">
                  <Mic size={30} />
                </button>
              ) : (
                <span className="mic-centro" aria-hidden="true">
                  <Mic size={30} />
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="transcripcion" aria-live="polite">
          {listo && (
            <>
              <span className="estado">LISTO PARA ESCUCHAR</span>
              <span className="pista">Presiona el botón del micrófono y habla. La búsqueda se hará sola cuando dejes de hablar.</span>
            </>
          )}
          {fase === 'permiso' && <span className="estado">SOLICITANDO MICRÓFONO…</span>}
          {grabando && (
            <>
              <span className="estado">ESCUCHANDO… {segundos}s</span>
              <span className="pista">Empieza a hablar en los primeros 4 s. La búsqueda se hará sola tras 1,4 s de silencio.</span>
            </>
          )}
          {aviso && <span className="estado" role="status">{aviso}</span>}
          {fase === 'enviando' && <span className="estado">TRANSCRIBIENDO…</span>}
          {fase === 'confirmando' && <span className="estado">ENTENDIDO</span>}
          {texto && <blockquote>“{texto}”</blockquote>}
          {fase === 'error' && <span className="estado">ERROR</span>}
        </div>

        {fase === 'confirmando' && (
          <div className="tarjeta-confirmacion" role="status">
            <Check size={20} />
            <span>Entendido: {texto} → Redirigiendo</span>
          </div>
        )}
        {(fase === 'confirmando') && (
          <div className="barra-progreso" aria-hidden="true"><div style={{ width: `${progreso}%` }} /></div>
        )}

        {fase === 'error' && (
          <div className="tarjeta-confirmacion" role="alert" style={{ display: 'block' }}>
            {error}
            <div className="acciones-modal" style={{ marginTop: '0.75rem' }}>
              <button className="btn-primario" onClick={iniciar}>Reintentar</button>
            </div>
          </div>
        )}

        <div className="acciones-modal">
          {listo && (
            <button className="btn-primario" onClick={iniciar}>Empezar a hablar</button>
          )}
          {grabando && (
            <button className="btn-primario" onClick={finalizar}>Buscar ahora</button>
          )}
          <button className="btn-texto" onClick={onCerrar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
