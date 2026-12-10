// Klang-Engine (Web Audio): Alle Geräusche entstehen im Code, es gibt keine Tondateien.
// Browser erlauben Ton erst nach einer Eingabe – darum startet die Engine beim ersten Klick oder
// Tastendruck. Signalweg: Quellen → Kanal (z. B. Umgebung) → [Dämpfer] → Gesamtlautstärke → Begrenzer
// → Lautsprecher. Der Dämpfer macht die Welt dumpf (nach Treffern, im Tod); Geräusche aus dem eigenen
// Körper bleiben dabei klar. Der Begrenzer fängt Spitzen ab, damit nichts übersteuert. Im
// Hintergrund-Tab pausiert der Ton.
import { clamp } from './math.js';

const NOISE_SECONDS = 6; // Länge der Rausch-Schleifen; deutlich kürzer wäre die Wiederholung hörbar
const VOLUME_FADE = 0.05; // Zeitkonstante (s) für Lautstärkewechsel – ohne Knacken
const START_FADE = 0.6; // beim allerersten Start schwillt der Ton sanft an
const MUFFLE_OPEN = 20000; // Grenzfrequenz des Dämpfers bei klarem Ton (Hz) …
const MUFFLE_CLOSED = 320; // … und ganz dumpf
const LISTENER_SMOOTH = 0.02; // Zeitkonstante (s), mit der die Ohren der Kamera folgen – ohne Knacken

// Kanäle: welche Einstellung ihre Lautstärke bestimmt und ob der Dämpfer sie dumpf macht
const BUSES = {
  ambience: { volume: 'volumeAmbience', muffled: true }, // Umgebung: Wind, später Regen, Vögel, Gewitter
  effects: { volume: 'volumeEffects', muffled: true }, // Welt: Schritte, Gegenstände, der Gorilla, später Türen
  body: { volume: 'volumeEffects', muffled: false }, // eigener Körper: Atem, Herzschlag, Pfeifen im Ohr
};

export class AudioEngine {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.unsupported = false;
    this.waiting = []; // Aufgaben, die auf den Start des Tons warten
    this.noiseBuffers = new Map();
    this.buses = new Map();
    this.muffleAmount = 0;
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    document.addEventListener('visibilitychange', () => this.onVisibilityChange());
  }

  /** Kurzer Zustand für die Debug-Anzeige. */
  get status() {
    if (this.unsupported) return 'nicht verfügbar';
    if (!this.ctx) return 'startet nach Klick';
    if (this.ctx.state !== 'running') return 'pausiert';
    return this.settings.get('muted') ? 'aus (M)' : 'läuft';
  }

  /** Uhr des Tons in Sekunden (für Zeitpunkte von Lautstärke- und Tonhöhenänderungen). */
  get time() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Ruft fn auf, sobald der Ton gestartet ist – sofort, wenn das schon geschehen ist. */
  whenReady(fn) {
    if (this.ctx) fn();
    else this.waiting.push(fn);
  }

  /** Startet den Ton (das erlauben Browser nur nach einer Eingabe) oder setzt ihn nach einer Pause fort. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
      return;
    }
    if (this.unsupported) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      // 'playback': etwas größerer Puffer, damit nichts knackt, wenn der Rechner kurz ausgelastet ist
      this.ctx = new AudioContextClass({ latencyHint: 'playback' });
    } catch {
      this.unsupported = true;
      return;
    }
    const ctx = this.ctx;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -6;
    this.limiter.knee.value = 4;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.25;
    this.limiter.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.limiter);
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = this.muffleFrequency(this.muffleAmount);
    this.muffle.connect(this.master);
    // Pegelmesser für die Debug-Anzeige: hört hinter der Gesamtlautstärke mit
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    this.meterData = new Float32Array(this.meter.fftSize);
    this.master.connect(this.meter);
    this.applyVolumes(START_FADE);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    for (const fn of this.waiting.splice(0)) fn();
  }

  /** Kanal mit eigener Lautstärke, z. B. 'ambience' (Umgebung). Wird beim ersten Abruf angelegt. */
  bus(name) {
    if (!Object.hasOwn(BUSES, name)) throw new Error(`Unbekannter Klangkanal: ${name}`);
    if (!this.buses.has(name)) {
      const gain = this.ctx.createGain();
      gain.gain.value = this.busLevel(name);
      gain.connect(BUSES[name].muffled ? this.muffle : this.master);
      this.buses.set(name, gain);
    }
    return this.buses.get(name);
  }

  /** Überträgt die Lautstärken aus den Einstellungen (nach jeder Änderung aufrufen). */
  applyVolumes(fade = VOLUME_FADE) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const master = this.settings.get('muted') ? 0 : volumeToGain(this.settings.get('volumeMaster'));
    this.master.gain.setTargetAtTime(master, now, fade);
    for (const [name, gain] of this.buses) gain.gain.setTargetAtTime(this.busLevel(name), now, fade);
  }

  busLevel(name) {
    return volumeToGain(this.settings.get(BUSES[name].volume));
  }

  /**
   * Ohren des Spielers für Klänge mit Richtung (z. B. der Gorilla): Position, Blickrichtung und „oben“ der
   * Kamera, jedes Bild. Ältere Browser kennen nur setPosition und setOrientation.
   */
  setListener(position, forward, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(position.x, t, LISTENER_SMOOTH);
      l.positionY.setTargetAtTime(position.y, t, LISTENER_SMOOTH);
      l.positionZ.setTargetAtTime(position.z, t, LISTENER_SMOOTH);
      l.forwardX.setTargetAtTime(forward.x, t, LISTENER_SMOOTH);
      l.forwardY.setTargetAtTime(forward.y, t, LISTENER_SMOOTH);
      l.forwardZ.setTargetAtTime(forward.z, t, LISTENER_SMOOTH);
      l.upX.setTargetAtTime(up.x, t, LISTENER_SMOOTH);
      l.upY.setTargetAtTime(up.y, t, LISTENER_SMOOTH);
      l.upZ.setTargetAtTime(up.z, t, LISTENER_SMOOTH);
    } else {
      l.setPosition(position.x, position.y, position.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  /** Macht die Welt dumpf (nicht den eigenen Körper): 0 = klar, 1 = wie benommen. Darf jedes Bild aufgerufen werden. */
  setMuffle(amount) {
    amount = clamp(amount, 0, 1);
    if (Math.abs(amount - this.muffleAmount) < 0.02 && (amount > 0 || this.muffleAmount === 0)) return;
    this.muffleAmount = amount;
    if (this.ctx) this.muffle.frequency.setTargetAtTime(this.muffleFrequency(amount), this.ctx.currentTime, 0.06);
  }

  muffleFrequency(amount) {
    const open = Math.min(MUFFLE_OPEN, this.ctx.sampleRate / 2);
    return open * (MUFFLE_CLOSED / open) ** amount; // gleichmäßig über die Oktaven
  }

  noiseBuffer(kind) {
    if (!this.noiseBuffers.has(kind)) this.noiseBuffers.set(kind, createNoiseBuffer(this.ctx, kind));
    return this.noiseBuffers.get(kind);
  }

  /** Endlos laufende Rauschquelle: 'white' (hell, zischend), 'pink' (ausgewogen) oder 'brown' (dumpf). */
  noiseSource(kind) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer(kind);
    source.loop = true;
    // Zufälliger Startpunkt: Mehrere Quellen derselben Art klingen so nicht gleich.
    source.start(0, Math.random() * NOISE_SECONDS);
    return source;
  }

  /** Kurzer Rauschstoß, der zur Ton-Zeit `at` beginnt und nach `duration` Sekunden endet. */
  noiseShot(kind, at, duration) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer(kind);
    source.start(at, Math.random() * (NOISE_SECONDS - duration), duration);
    return source;
  }

  /** Aktueller Pegel am Ausgang in dB (−Infinity = still), für die Debug-Anzeige. */
  levelDb() {
    if (!this.meter) return -Infinity;
    this.meter.getFloatTimeDomainData(this.meterData);
    let sum = 0;
    for (const v of this.meterData) sum += v * v;
    const rms = Math.sqrt(sum / this.meterData.length);
    return rms > 1e-6 ? 20 * Math.log10(rms) : -Infinity;
  }

  onVisibilityChange() {
    if (!this.ctx) return;
    if (document.hidden) this.ctx.suspend().catch(() => {});
    else this.ctx.resume().catch(() => {});
  }
}

/** Reglerwert 0 … 1 → Verstärkung. Quadratisch, weil das Ohr leise Stufen feiner unterscheidet. */
const volumeToGain = (value) => value * value;

/**
 * Rauschen als nahtlose Schleife. Rosa und braunes Rauschen entstehen durch Filtern von weißem.
 * Der Filter läuft zweimal durch, damit Ende und Anfang zusammenpassen – sonst knackt es bei jeder Wiederholung.
 */
function createNoiseBuffer(ctx, kind) {
  const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  if (kind !== 'white') {
    const filter = kind === 'pink' ? pinkFilter() : brownFilter();
    const white = data.slice();
    for (let i = 0; i < length; i++) filter(white[i]); // erster Durchlauf: Filter einschwingen lassen
    for (let i = 0; i < length; i++) data[i] = filter(white[i]);
  }
  normalize(data, 0.9);
  return buffer;
}

/** Rosa Rauschen nach Paul Kellet: jede Oktave gleich laut, klingt natürlicher als weißes. */
function pinkFilter() {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return (white) => {
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const out = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    return out;
  };
}

/** Braunes Rauschen: aufsummiertes weißes Rauschen, das langsam zur Mitte zurückkehrt – tief und dumpf. */
function brownFilter() {
  let last = 0;
  return (white) => {
    last = (last + 0.02 * white) / 1.02;
    return last;
  };
}

function normalize(data, peak) {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < data.length; i++) data[i] *= peak / max;
}
