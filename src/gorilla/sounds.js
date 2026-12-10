// Klänge des Gorillas: schwere, weiche Schritte mit dem Untergrund darunter, Schnauben, zufriedenes Brummen,
// Schnüffeln, Kauen, das dumpfe Aufsetzen beim Hinsetzen, dazu Grunzen (seine Warnung), Brüllen, Keuchen
// im Galopp, das Bellen beim Ausholen, die sausende Faust und die Landung nach dem Sprung. Alles kommt aus seiner Richtung und Entfernung (räumlicher Klang, mit Kopfhörern auch vorn und
// hinten); je weiter weg, desto dumpfer – Bäume und Luft schlucken die Höhen. Alles entsteht im Code und
// läuft über den Kanal „Effekte“.
import { FootstepSounds, groundGain } from '../game/footsteps.js';

// Gemessen und nach dem Gehör gewichtet (Wind 45 % als Bezug): Ein Fußtritt auf Moos ist in 10 m etwa so
// laut wie der Wind und in 25 m so gut zu hören wie der eigene Schritt beim Gehen – man hört ihn, bevor
// man ihn im Licht der Lampe sieht. Rufe tragen weiter: Das Brüllen ist bis 25 m deutlich lauter als der
// Wind und auf 60 m noch etwa so laut wie er, das Grunzen auf 40 m. Weil sie tönen statt zu rauschen, hört
// man sie auch noch etwas leiser heraus.
const NEAR = { distance: 5, half: 12, min: 450 }; // Schritte und leise Laute: volle Lautstärke bis distance (m), danach umgekehrt proportional leiser; alle half Meter eine Oktave weniger Höhen, nie unter min (Hz)
const CALL = { distance: 15, half: 30, min: 700 }; // Rufe: bis 15 m voll laut, verlieren ihre Höhen langsamer
const AIR_OPEN = 14000; // Höhen ganz nah (Hz)
const STEP_LEVEL = { foot: 1, hand: 0.55 }; // Fäuste setzen leichter auf als Füße
// Brüllen: Länge (s), Lautstärke, Anschwellen und Abbrechen (s), Tonhöhe der Stimme am Anfang, auf dem
// Höhepunkt (nach rise Sekunden) und am Ende (Hz), zwei Formanten des offenen Rachens (Hz) und das Grollen
// darunter (Hz). Bellen beim Ausholen: dieselbe Stimme, kurz und scharf.
const ROAR = { length: [1.25, 1.5], peak: 0.7, attack: 0.12, release: 0.3, rise: 0.35, pitch: [95, 150, 85], formants: [480, 1150], sub: [55, 70, 45] };
const BARK = { length: [0.32, 0.4], peak: 0.75, attack: 0.025, release: 0.12, rise: 0.06, pitch: [120, 185, 105], formants: [560, 1300], sub: [60, 75, 55] };

export class GorillaSounds {
  constructor(audio) {
    this.audio = audio;
    this.input = null; // Eingang für Schritte und leise Laute, sobald der Ton läuft …
    this.calls = null; // … und für Rufe
    this.synth = new FootstepSounds(audio); // Bausteine aus den Schritten des Spielers: Untergrund, Rauschstöße
    audio.whenReady(() => this.build());
  }

  /**
   * Zwei Wege in einen gemeinsamen Raumklang (Richtung, auch vorn und hinten): leise Laute und Rufe, jeder
   * mit eigener Abnahme über die Entfernung (Lautstärke und Höhen). Die rechnet update() – der Raumklang
   * selbst dämpft nichts.
   */
  build() {
    const ctx = this.audio.ctx;
    this.panner = ctx.createPanner();
    this.panner.panningModel = 'HRTF';
    this.panner.distanceModel = 'inverse';
    this.panner.refDistance = 1;
    this.panner.rolloffFactor = 0;
    this.panner.connect(this.audio.bus('effects'));
    const path = () => {
      const input = ctx.createGain();
      const level = ctx.createGain();
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = AIR_OPEN;
      input.connect(level).connect(air).connect(this.panner);
      return { input, level, air };
    };
    this.nearPath = path();
    this.callPath = path();
    this.input = this.nearPath.input;
    this.calls = this.callPath.input;
  }

  /** Einmal pro Bild: wo der Gorilla ist (Mitte des Körpers) und wo die Ohren des Spielers sind. */
  update(position, listener) {
    if (!this.input) return;
    const t = this.audio.time;
    const p = this.panner;
    if (p.positionX) {
      p.positionX.setTargetAtTime(position.x, t, 0.02);
      p.positionY.setTargetAtTime(position.y, t, 0.02);
      p.positionZ.setTargetAtTime(position.z, t, 0.02);
    } else {
      p.setPosition(position.x, position.y, position.z);
    }
    const distance = Math.hypot(position.x - listener.x, position.y - listener.y, position.z - listener.z);
    for (const [path, range] of [[this.nearPath, NEAR], [this.callPath, CALL]]) {
      path.level.gain.setTargetAtTime(range.distance / Math.max(distance, range.distance), t, 0.05);
      path.air.frequency.setTargetAtTime(Math.max(range.min, AIR_OPEN * 0.5 ** (distance / range.half)), t, 0.05);
    }
  }

  /**
   * Hand oder Fuß setzt auf: ein tiefer, weicher Aufprall von viel Gewicht, dazu der Untergrund, der unter
   * 200 kg deutlich lauter raschelt als unter dem Spieler. Der zweite, höhere Ton macht den Aufprall auch
   * über kleine Lautsprecher hörbar. loudness: im Galopp mehr als 1, beim Anschleichen weniger.
   */
  step(hand, surface, loudness = 1) {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    const level = STEP_LEVEL[hand ? 'hand' : 'foot'] * loudness * (0.85 + Math.random() * 0.3);
    this.thump(t, 58 + Math.random() * 10, 32, 0.5 * level, 0.012, 0.09);
    this.thump(t, 115 + Math.random() * 20, 60, 0.35 * level, 0.006, 0.05);
    this.synth.burst(t, 'brown', 'lowpass', 400, 0.7, 0.9 * level, 0.01, 0.07, this.input);
    this.synth.ground(surface, t + 0.01, 1.4 * level * groundGain(surface), true, this.input);
  }

  /** Er setzt sich: das schwere Gesäß auf dem Boden. */
  settle(surface) {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    this.thump(t, 50, 30, 1, 0.03, 0.14);
    this.synth.burst(t, 'brown', 'lowpass', 200, 0.7, 0.9, 0.03, 0.12, this.input);
    this.synth.ground(surface, t + 0.02, 0.9 * groundGain(surface), true, this.input);
  }

  /** Schnauben: kräftiges Ausatmen durch die Nase, darunter ein kurzes Grunzen. */
  huff() {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    this.synth.burst(t, 'pink', 'bandpass', 650, 1.1, 0.55, 0.02, 0.09, this.input);
    this.synth.burst(t + 0.02, 'white', 'highpass', 2500, 0.7, 0.12, 0.015, 0.06, this.input);
    this.voice(t, 88, 70, 0.4, 0.03, 0.05, 0.1, 420);
  }

  /** Zufriedenes Brummen beim Fressen und Ruhen: zwei tiefe, raue Silben („mm – hmm“). */
  rumble() {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    const base = 62 + Math.random() * 12;
    this.voice(t, base, base * 1.12, 0.45, 0.08, 0.2, 0.12, 300);
    this.voice(t + 0.45, base * 1.1, base * 0.88, 0.55, 0.06, 0.3, 0.18, 320);
  }

  /** Schnüffeln: zwei, drei kurze Atemzüge durch die Nase. */
  sniff() {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      this.synth.burst(t + i * 0.16, 'white', 'bandpass', 2200 + Math.random() * 600, 1.4, 0.44, 0.03, 0.04, this.input);
    }
  }

  /** Kauen: feuchtes Knacken von Blättern und Stängeln. */
  chew() {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    this.synth.burst(t, 'white', 'bandpass', 1400 + Math.random() * 1200, 2, 0.28, 0.004, 0.03, this.input);
    this.synth.burst(t + 0.02, 'pink', 'lowpass', 500, 0.7, 0.19, 0.01, 0.05, this.input);
  }

  /**
   * Grunzen: zwei kurze, tiefe Laute aus der Brust („hm – hm“) – seine Warnung, wenn er etwas bemerkt.
   * Ein Ruf: trägt weiter als Schritte.
   */
  grunt() {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    const base = 78 + Math.random() * 10;
    this.voice(t, base * 1.05, base, 0.6, 0.02, 0.1, 0.05, 520, this.calls);
    this.voice(t + 0.28, base * 1.1, base * 0.92, 0.7, 0.02, 0.12, 0.06, 560, this.calls);
    this.synth.burst(t, 'brown', 'lowpass', 300, 0.7, 0.35, 0.02, 0.08, this.calls);
    this.synth.burst(t + 0.28, 'brown', 'lowpass', 300, 0.7, 0.4, 0.02, 0.09, this.calls);
  }

  /**
   * Brüllen: ein tiefer, rauer Schrei, der anschwillt und abbricht. Zwei leicht verstimmte Stimmen und
   * Rauschen aus der Kehle werden übersteuert (wie eine Kehle, die an ihre Grenze geht) und durch zwei
   * Formanten des offenen Rachens geformt; darunter grollt ein tiefer Ton. Die Lautstärke zittert schnell.
   * Ein Ruf: trägt weit durch den Wald. shape: ROAR (Brüllen) oder BARK (Bellen).
   */
  roar(shape = ROAR) {
    if (!this.input) return;
    const ctx = this.audio.ctx;
    const t = this.audio.time + 0.01;
    const length = shape.length[0] + Math.random() * (shape.length[1] - shape.length[0]);
    const end = t + length;
    const stop = end + 0.6;
    const [low, high, last] = shape.pitch;

    // Hüllkurve: schnell da, hält, bricht am Ende ab
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(shape.peak, t + shape.attack);
    envelope.gain.setValueAtTime(shape.peak, end - shape.release);
    envelope.gain.setTargetAtTime(0, end - shape.release, shape.release / 3);
    // Rauheit: Die Lautstärke zittert 30-mal pro Sekunde um ±35 %
    const rough = ctx.createGain();
    rough.gain.value = 0.65;
    const tremor = ctx.createOscillator();
    tremor.frequency.value = 30;
    const depth = ctx.createGain();
    depth.gain.value = 0.35;
    tremor.connect(depth).connect(rough.gain);
    envelope.connect(rough).connect(this.calls);

    // Übersteuerung, dann Formanten und ein breiter Tiefpass für den Körper des Klangs
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.saturation();
    shaper.oversample = '2x';
    const bands = [
      { type: 'bandpass', freq: shape.formants[0], q: 2, gain: 1 },
      { type: 'bandpass', freq: shape.formants[1], q: 3, gain: 0.6 },
      { type: 'lowpass', freq: 900, q: 0.7, gain: 0.5 },
    ];
    for (const band of bands) {
      const filter = ctx.createBiquadFilter();
      filter.type = band.type;
      filter.frequency.value = band.freq;
      filter.Q.value = band.q;
      const gain = ctx.createGain();
      gain.gain.value = band.gain;
      shaper.connect(filter).connect(gain).connect(envelope);
    }

    // Zwei Stimmen: steigen zum Höhepunkt und fallen wieder, leicht gegeneinander verstimmt
    for (const detune of [1, 1.025]) {
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(low * detune, t);
      voice.frequency.linearRampToValueAtTime(high * detune, t + shape.rise);
      voice.frequency.linearRampToValueAtTime(last * detune, end);
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      voice.connect(gain).connect(shaper);
      voice.start(t);
      voice.stop(stop);
    }
    // Rauschen aus der Kehle
    const breath = ctx.createGain();
    breath.gain.value = 0.6;
    this.audio.noiseShot('pink', t, stop - t).connect(breath).connect(shaper);
    // Grollen darunter (am Übersteuern vorbei, damit es tief und rund bleibt)
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(shape.sub[0], t);
    sub.frequency.linearRampToValueAtTime(shape.sub[1], t + shape.rise);
    sub.frequency.linearRampToValueAtTime(shape.sub[2], end);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.45;
    sub.connect(subGain).connect(envelope);
    sub.start(t);
    tremor.start(t);
    sub.stop(stop);
    tremor.stop(stop);
  }

  /** Bellen: kurz, scharf und laut – er holt zum Angriff aus. Ein Ruf. */
  bark() {
    this.roar(BARK);
  }

  /** Die Faust saust durch die Luft: ein kurzes, tiefes Rauschen, das schnell steigt. */
  swoosh() {
    if (!this.input) return;
    const ctx = this.audio.ctx;
    const t = this.audio.time + 0.005;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(1400, t + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.9, t + 0.07);
    gain.gain.setTargetAtTime(0, t + 0.1, 0.05);
    this.audio.noiseShot('pink', t, 0.45).connect(filter).connect(gain).connect(this.input);
  }

  /** Landung nach dem Sprung: das ganze Gewicht auf einmal, dazu der Untergrund. */
  land(surface) {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    this.thump(t, 48, 28, 1, 0.01, 0.16);
    this.thump(t, 100, 50, 0.6, 0.006, 0.07);
    this.synth.burst(t, 'brown', 'lowpass', 350, 0.7, 1.2, 0.01, 0.12, this.input);
    this.synth.ground(surface, t + 0.01, 2 * groundGain(surface), true, this.input);
  }

  /** Keuchen im Galopp: kurzes, heiseres Ausatmen bei jedem Sprung. strength 0 … 1. */
  pant(strength = 1) {
    if (!this.input) return;
    const t = this.audio.time + 0.005;
    this.synth.burst(t, 'pink', 'bandpass', 700 + Math.random() * 150, 1.2, 0.45 * strength, 0.025, 0.07, this.input);
    this.voice(t, 70, 60, 0.18 * strength, 0.02, 0.04, 0.05, 380);
  }

  // --- Bausteine ----------------------------------------------------------------------------

  /** Tiefer Ton, der von from nach to Hz fällt: das Gewicht beim Aufsetzen. */
  thump(at, from, to, peak, attack, decay) {
    const ctx = this.audio.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setTargetAtTime(0, at + attack, decay);
    gain.connect(this.input);
    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + attack + decay * 2);
    tone.connect(gain);
    tone.start(at);
    tone.stop(at + attack + decay * 8);
  }

  /**
   * Stimme: Sägezahn durch einen Tiefpass (cutoff), gleitet von from nach to Hz, schwillt in attack an,
   * hält hold Sekunden und klingt mit decay ab. Ein schnelles Zittern der Lautstärke macht sie rau.
   * out: leiser Laut (Standard) oder Ruf (this.calls).
   */
  voice(at, from, to, peak, attack, hold, decay, cutoff, out = this.input) {
    const ctx = this.audio.ctx;
    const end = at + attack + hold + decay * 6;
    const tone = ctx.createOscillator();
    tone.type = 'sawtooth';
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.linearRampToValueAtTime(to, at + attack + hold);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.9;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(peak, at + attack);
    envelope.gain.setValueAtTime(peak, at + attack + hold);
    envelope.gain.setTargetAtTime(0, at + attack + hold, decay);
    // Rauheit: Die Lautstärke zittert 26-mal pro Sekunde um ±30 % – hinter der Hüllkurve, damit Stille still bleibt
    const rough = ctx.createGain();
    rough.gain.value = 0.7;
    const tremor = ctx.createOscillator();
    tremor.frequency.value = 26;
    const depth = ctx.createGain();
    depth.gain.value = 0.3;
    tremor.connect(depth).connect(rough.gain);
    tone.connect(filter).connect(envelope).connect(rough).connect(out);
    tone.start(at);
    tremor.start(at);
    tone.stop(end);
    tremor.stop(end);
  }

  /** Kennlinie für das Übersteuern: weich begrenzt (tanh), einmal berechnet. */
  saturation() {
    if (!this.curve) {
      const n = 1024;
      this.curve = new Float32Array(n);
      for (let i = 0; i < n; i++) this.curve[i] = Math.tanh(3 * ((i / (n - 1)) * 2 - 1));
    }
    return this.curve;
  }
}
