// Geräusche aus dem eigenen Körper: Keuchen nach Anstrengung, Herzschlag bei wenig Gesundheit,
// ein dumpfer Schlag bei Treffern und danach ein Pfeifen im Ohr. Alles entsteht im Code und läuft
// über den Kanal „Körper“, der klar bleibt, wenn die Welt nach einem Treffer dumpf klingt.
// Schritte folgen in Schritt 1.4.

const BREATH_LEVEL = 0.8; // Lautstärke des Keuchens bei größter Atemnot
const HEART_LEVEL = 0.8; // Herzschlag bei kritischer Gesundheit
const HIT_LEVEL = 0.9; // dumpfer Schlag bei vollem Treffer
const RING_LEVEL = 0.035; // Pfeifen im Ohr – leise, aber unangenehm hoch
const MIN_LEVEL = 0.04; // leiser bleibt still

export class PlayerSounds {
  constructor(audio) {
    this.audio = audio;
    this.out = null; // Kanal „Körper“, sobald der Ton läuft
    audio.whenReady(() => this.build());
  }

  build() {
    const ctx = this.audio.ctx;
    this.out = this.audio.bus('body');
    // Atem: Rauschen durch einen Bandpass. Lage und Lautstärke plant jeder Atemzug selbst.
    this.breathFilter = ctx.createBiquadFilter();
    this.breathFilter.type = 'bandpass';
    this.breathFilter.frequency.value = 1000;
    this.breathFilter.Q.value = 1.1;
    this.breathGain = ctx.createGain();
    this.breathGain.gain.value = 0;
    this.audio.noiseSource('white').connect(this.breathFilter);
    this.breathFilter.connect(this.breathGain);
    this.breathGain.connect(this.out);
  }

  /** Ein Atemzug von `duration` Sekunden: einatmen (heller, leiser), ausatmen (dunkler, kräftiger). level 0 … 1. */
  breath(duration, level) {
    if (!this.out || level < MIN_LEVEL) return;
    const t = this.audio.time + 0.02;
    const gain = this.breathGain.gain;
    const freq = this.breathFilter.frequency;
    const peak = BREATH_LEVEL * level;
    const inhale = duration * 0.36;
    const exhale = duration * 0.5;
    const out = t + inhale + duration * 0.04; // kurze Pause zwischen ein- und ausatmen
    // Zeitkonstanten statt harter Sprünge: So knackt nichts, auch wenn sich Atemzüge überlappen.
    freq.setTargetAtTime(1900, t, 0.03);
    gain.setTargetAtTime(peak * 0.5, t, inhale * 0.3);
    gain.setTargetAtTime(0, t + inhale * 0.7, inhale * 0.12);
    freq.setTargetAtTime(1150, out - 0.03, 0.02);
    freq.setTargetAtTime(700, out, exhale * 0.5); // beim Ausatmen sinkt die Lage
    gain.setTargetAtTime(peak, out, exhale * 0.1);
    gain.setTargetAtTime(0, out + exhale * 0.3, exhale * 0.25);
  }

  /** Herzschlag „bum-bum“, der zweite Schlag leiser. level 0 … 1. */
  heartbeat(level) {
    if (!this.out || level < MIN_LEVEL) return;
    const t = this.audio.time + 0.02;
    this.thump(t, HEART_LEVEL * level, 68, 0.055);
    this.thump(t + 0.21, HEART_LEVEL * level * 0.6, 68, 0.055);
  }

  /** Treffer: dumpfer Schlag, bei hartem Treffer (strength ab 0,5) dazu ein Pfeifen im Ohr. strength 0 … 1. */
  hurt(strength) {
    if (!this.out) return;
    const ctx = this.audio.ctx;
    const t = this.audio.time + 0.01;
    this.thump(t, HIT_LEVEL * strength, 100, 0.09, 650);
    if (strength < 0.5) return;
    const ring = ctx.createGain();
    ring.gain.setValueAtTime(0, t);
    ring.gain.linearRampToValueAtTime(RING_LEVEL * strength, t + 0.15);
    ring.gain.setTargetAtTime(0, t + 0.5, 0.9); // verklingt über einige Sekunden
    ring.connect(this.out);
    const whine = ctx.createOscillator();
    whine.frequency.value = 3100 + Math.random() * 400;
    whine.connect(ring);
    whine.start(t);
    whine.stop(t + 5);
  }

  /** Aufprall des eigenen Körpers, z. B. wenn man tot zu Boden sinkt. strength 0 … 1. */
  bodyFall(strength) {
    if (!this.out) return;
    this.thump(this.audio.time + 0.01, HIT_LEVEL * strength, 80, 0.12, 400);
  }

  /**
   * Dumpfer Schlag: ein tiefer Ton, dessen Höhe schnell fällt, dazu ein Rauschstoß als Klopfen. Tiefe Töne
   * geben kleine Lautsprecher kaum wieder – das Klopfen macht den Schlag auch dort hörbar.
   * pitch: Anfangshöhe in Hz, decay: Zeitkonstante des Abklingens, knock: Grenzfrequenz des Klopfens.
   */
  thump(at, peak, pitch, decay, knock = 190) {
    const ctx = this.audio.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.008);
    gain.gain.setTargetAtTime(0, at + 0.025, decay);
    gain.connect(this.out);
    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(pitch, at);
    tone.frequency.exponentialRampToValueAtTime(pitch * 0.4, at + decay * 3);
    tone.connect(gain);
    tone.start(at);
    tone.stop(at + decay * 8);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = knock;
    this.audio.noiseShot('brown', at, Math.min(decay * 4, 0.5)).connect(filter).connect(gain);
  }
}
