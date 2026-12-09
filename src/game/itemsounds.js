// Geräusche von Gegenständen: Schalter der Taschenlampe, Kiste, Batterien, Laterne. Alles entsteht im
// Code aus Rauschen und einfachen Tönen und läuft über den Kanal „Effekte“. Die Gegenstände sind
// immer in Griffweite, darum klingen sie (noch) nicht aus einer Richtung – das kommt mit Phase 7.

export class ItemSounds {
  constructor(audio) {
    this.audio = audio;
    this.out = null; // Kanal „Effekte“, sobald der Ton läuft
    audio.whenReady(() => {
      this.out = audio.bus('effects');
    });
  }

  /** Schalter der Taschenlampe: drücken und einrasten, zwei kurze Klicks. Ausschalten klingt etwas tiefer. */
  click(on = true) {
    if (!this.out) return;
    const t = this.audio.time + 0.005;
    this.tick(t, 0.45, on ? 3300 : 2700);
    this.tick(t + 0.05, 0.28, on ? 2300 : 1900);
  }

  /** Kiste: Riegel klackt, der Deckel knarrt beim Aufklappen und schlägt nach `duration` Sekunden hinten an. */
  crateOpen(duration) {
    if (!this.out) return;
    const t = this.audio.time + 0.01;
    this.tick(t, 0.5, 1800);
    this.knock(t + 0.02, 0.25, 260, 0.04);
    this.creak(t + 0.08, duration * 0.85);
    this.knock(t + duration, 0.7, 120, 0.09);
    this.knock(t + duration + 0.12, 0.15, 140, 0.05); // federt kurz nach
  }

  /** Batterien aus der Kiste nehmen und einlegen: Klappern, dann der Deckel des Batteriefachs. */
  pickup() {
    if (!this.out) return;
    const t = this.audio.time + 0.01;
    let at = t;
    for (let i = 0; i < 4; i++) {
      this.tick(at, 0.25 + Math.random() * 0.15, 1900 + Math.random() * 900);
      at += 0.035 + Math.random() * 0.04;
    }
    this.tick(t + 0.45, 0.4, 2600);
    this.tick(t + 0.5, 0.3, 3100);
  }

  /** Laterne anzünden: Streichholz reißt an, dann fängt der Docht mit einem weichen Fauchen Feuer. */
  ignite() {
    if (!this.out) return;
    const ctx = this.audio.ctx;
    const t = this.audio.time + 0.01;
    // Anreißen: helles Kratzen, das nach oben streicht
    const scratch = ctx.createBiquadFilter();
    scratch.type = 'bandpass';
    scratch.Q.value = 1.5;
    scratch.frequency.setValueAtTime(2200, t);
    scratch.frequency.exponentialRampToValueAtTime(4200, t + 0.16);
    const scratchGain = ctx.createGain();
    scratchGain.gain.setValueAtTime(0, t);
    scratchGain.gain.linearRampToValueAtTime(0.35, t + 0.02);
    scratchGain.gain.setTargetAtTime(0, t + 0.12, 0.04);
    this.audio.noiseShot('white', t, 0.4).connect(scratch).connect(scratchGain).connect(this.out);
    // Flamme: dumpfes Fauchen, das an- und langsam abschwillt
    this.whoosh(t + 0.18, 0.5, 700, 0.12, 0.5);
  }

  /** Laterne löschen: kurzes Pusten, dann klappert das Glas. */
  douse() {
    if (!this.out) return;
    const t = this.audio.time + 0.01;
    this.whoosh(t, 0.4, 500, 0.04, 0.12);
    this.tick(t + 0.18, 0.2, 4200);
  }

  // --- Bausteine ----------------------------------------------------------------------------

  /** Sehr kurzer, heller Klick: ein Rauschstoß durch einen Bandpass. freq bestimmt die Tonlage. */
  tick(at, peak, freq) {
    const ctx = this.audio.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, at);
    gain.gain.setTargetAtTime(0, at + 0.002, 0.008);
    this.audio.noiseShot('white', at, 0.06).connect(filter).connect(gain).connect(this.out);
  }

  /** Holzschlag: kurzer tiefer Ton mit fallender Höhe, dazu ein dumpfer Rauschstoß. */
  knock(at, peak, pitch, decay) {
    const ctx = this.audio.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.004);
    gain.gain.setTargetAtTime(0, at + 0.01, decay);
    gain.connect(this.out);
    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(pitch, at);
    tone.frequency.exponentialRampToValueAtTime(pitch * 0.6, at + decay * 3);
    tone.connect(gain);
    tone.start(at);
    tone.stop(at + decay * 8);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    this.audio.noiseShot('pink', at, Math.min(decay * 5, 0.4)).connect(filter).connect(gain);
  }

  /**
   * Knarren: Holz rutscht stockend über Holz. Ein rauer Ton (Sägezahn) wird in schnellem Takt an- und
   * abgeschaltet, Tonhöhe und Takt schwanken; ein enger Bandpass gibt den hohlen Holzklang.
   */
  creak(at, duration) {
    const ctx = this.audio.ctx;
    const end = at + duration;
    const tone = ctx.createOscillator();
    tone.type = 'sawtooth';
    const pulse = ctx.createOscillator(); // Takt des Stockens
    pulse.type = 'square';
    const steps = 7;
    for (let i = 0; i <= steps; i++) {
      const time = at + (duration * i) / steps;
      tone.frequency.linearRampToValueAtTime(110 + Math.random() * 70, time);
      pulse.frequency.linearRampToValueAtTime(18 + Math.random() * 20, time);
    }
    const chop = ctx.createGain(); // pendelt zwischen 0 und 1
    chop.gain.value = 0.5;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    pulse.connect(depth).connect(chop.gain);
    const body = ctx.createBiquadFilter();
    body.type = 'bandpass';
    body.frequency.value = 1150;
    body.Q.value = 3.5;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.32, at + 0.06);
    env.gain.setValueAtTime(0.32, end - 0.12);
    env.gain.linearRampToValueAtTime(0, end);
    tone.connect(chop).connect(body).connect(env).connect(this.out);
    tone.start(at);
    pulse.start(at);
    tone.stop(end + 0.05);
    pulse.stop(end + 0.05);
  }

  /** Weiches Fauchen: tiefes Rauschen, das in `rise` Sekunden anschwillt und mit `fall` abklingt. */
  whoosh(at, peak, cutoff, rise, fall) {
    const ctx = this.audio.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + rise);
    gain.gain.setTargetAtTime(0, at + rise, fall);
    this.audio.noiseShot('pink', at, Math.min(rise + fall * 6, 2.5)).connect(filter).connect(gain).connect(this.out);
  }
}
