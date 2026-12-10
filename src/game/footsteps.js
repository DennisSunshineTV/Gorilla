// Klang der Füße: Schritte mit einem eigenen Klang je Untergrund, dazu Absprung, Landung und ein
// knackender Ast. Linker und rechter Fuß klingen leicht aus ihrer Richtung. Alles entsteht im Code aus
// Rauschen und einfachen Tönen und läuft über den Kanal „Effekte“. Vorbild sind die Schritte in Abyssal,
// hier für den Waldboden erweitert. Wie weit die KI die Schritte hört, regelt game/noise.js.
import { SURFACES } from '../data/surfaces.js';

// Lautstärke je Gangart. Die Abstände folgen den Reichweiten in data/noise.js: Sprinten ist gut doppelt
// so laut wie Gehen, Schleichen ein Drittel davon (zusammen mit dem weicheren Klang).
const GAIT_LEVEL = { sneak: 0.22, crouch: 0.19, walk: 0.6, sprint: 1.33 };
const JUMP_LEVEL = 0.25; // Absprung: leiser als ein Schritt
const STEP_PAN = 0.12; // so weit links bzw. rechts klingt ein Fuß (−1 … 1)
const HEEL = { moss: 0.22, grass: 0.32, litter: 0.32, soil: 0.45, rock: 0.5 }; // Ferse: auf hartem Boden kräftiger

// Abgleich des Bodenklangs: Damit klingt jeder Untergrund bei Lautheit 1 gleich laut (gemessen und nach
// dem Gehör gewichtet, Wind als Bezug). Die Lautheit selbst steht in data/surfaces.js – dieselbe Zahl
// bestimmt, wie weit die KI einen Schritt hört. Was man hört, passt so zu dem, was der Gorilla hört.
const GROUND_TRIM = { moss: 3.76, grass: 2.6, litter: 3.96, soil: 5.7, rock: 2.49 };

/** Verstärkung des Bodenklangs auf diesem Untergrund. Auch für die Schritte des Gorillas. */
export const groundGain = (surface) => GROUND_TRIM[surface] * SURFACES[surface].loudness;

export class FootstepSounds {
  constructor(audio) {
    this.audio = audio;
    this.out = null; // Kanal „Effekte“, sobald der Ton läuft
    this.side = 1; // 1 = rechter Fuß, −1 = linker
    audio.whenReady(() => {
      this.out = audio.bus('effects');
    });
  }

  /** Ein Schritt. surface: Untergrund (data/surfaces.js); gait: 'sneak', 'crouch', 'walk' oder 'sprint'. */
  step(surface, gait) {
    if (!this.out) return;
    const t = this.audio.time + 0.005;
    const level = GAIT_LEVEL[gait] * (0.88 + Math.random() * 0.24);
    // Schleichend wird der Fuß abgerollt: weicher Anfang, dunklerer Klang
    const soft = gait === 'sneak' || gait === 'crouch';
    this.side = -this.side;
    const out = this.panned(this.side * STEP_PAN);
    this.heel(t, level * HEEL[surface] * (soft ? 0.6 : 1), soft ? 0.02 : 0.004, out);
    this.ground(surface, t, level * groundGain(surface), soft, out);
  }

  /** Absprung: der Boden unter dem Fuß, der sich abstößt. */
  jump(surface) {
    if (!this.out) return;
    this.ground(surface, this.audio.time + 0.005, JUMP_LEVEL * groundGain(surface), false, this.panned(0));
  }

  /** Landung: beide Füße kurz nacheinander, dazu raschelt die Kleidung. strength 0 … 1 nach Aufprall. */
  land(surface, strength) {
    if (!this.out) return;
    const t = this.audio.time + 0.005;
    const out = this.panned(0);
    const level = (0.6 + 0.5 * strength) * groundGain(surface);
    this.heel(t, (0.45 + 0.55 * strength) * Math.max(HEEL[surface], 0.35) * 1.6, 0.003, out);
    this.ground(surface, t, level, false, out);
    this.ground(surface, t + 0.045 + Math.random() * 0.03, level * 0.6, false, out);
    this.burst(t + 0.01, 'pink', 'bandpass', 1200, 0.7, 0.35 * strength, 0.012, 0.08, out);
  }

  /** Ein trockener Ast bricht: scharfer Knack, kurzes Nachklingen von Holz, Splittern. */
  twig() {
    if (!this.out) return;
    const ctx = this.audio.ctx;
    const t = this.audio.time + 0.005;
    const out = this.panned((Math.random() - 0.5) * 0.3);
    this.burst(t, 'white', 'highpass', 2200, 0.7, 0.85, 0.0008, 0.005, out); // Knack
    this.burst(t, 'white', 'bandpass', 1300 + Math.random() * 900, 7, 0.9, 0.001, 0.03, out); // Holz klingt nach
    const pieces = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pieces; i++) {
      const at = t + 0.015 + Math.random() * 0.08;
      this.burst(at, 'white', 'bandpass', 2500 + Math.random() * 3000, 3, 0.2 + Math.random() * 0.25, 0.001, 0.005, out);
    }
    // Der Ast selbst: kurzer, hohler Ton, der nach unten rutscht
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.35, t + 0.002);
    gain.gain.setTargetAtTime(0, t + 0.002, 0.025);
    gain.connect(out);
    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(240, t);
    tone.frequency.exponentialRampToValueAtTime(140, t + 0.06);
    tone.connect(gain);
    tone.start(t);
    tone.stop(t + 0.2);
  }

  // --- Bausteine ----------------------------------------------------------------------------

  /** Der Boden unter dem Fuß. soft: abgerollt beim Schleichen – setzt weicher ein und klingt dunkler. */
  ground(surface, t, level, soft, out) {
    const dark = soft ? 0.75 : 1;
    const attack = soft ? 2.5 : 1;
    switch (surface) {
      case 'moss':
        // gedämpftes Rascheln
        this.burst(t, 'pink', 'lowpass', 650 * dark, 0.5, 0.35 * level, 0.012 * attack, 0.05, out);
        break;
      case 'grass':
        // Halme streifen den Schuh: zwei weiche Wischer
        this.burst(t, 'white', 'bandpass', (2600 + Math.random() * 1000) * dark, 0.7, 0.2 * level, 0.03 * attack, 0.06, out);
        this.burst(t + 0.035, 'pink', 'bandpass', 1500 * dark, 0.8, 0.14 * level, 0.02 * attack, 0.05, out);
        break;
      case 'litter': {
        // trockenes Laub und Nadeln: viele kleine Knackser über einem Rascheln
        this.burst(t, 'pink', 'bandpass', 1800 * dark, 0.8, 0.18 * level, 0.01 * attack, 0.05, out);
        const crackles = soft ? 2 + Math.floor(Math.random() * 2) : 4 + Math.floor(Math.random() * 4);
        const spread = soft ? 0.16 : 0.09;
        for (let i = 0; i < crackles; i++) {
          const at = t + Math.random() * spread;
          this.burst(at, 'white', 'bandpass', (2000 + Math.random() * 4000) * dark, 2.5, (0.25 + Math.random() * 0.25) * level, 0.001, 0.004, out);
        }
        break;
      }
      case 'soil':
        // dumpfes Scharren mit etwas Sand
        this.burst(t, 'pink', 'bandpass', 900 * dark, 0.9, 0.3 * level, 0.006 * attack, 0.04, out);
        this.burst(t + 0.008, 'white', 'bandpass', 3000 * dark, 1.5, 0.08 * level, 0.003, 0.02, out);
        break;
      case 'rock':
        // harter Tritt: kurzes Klacken, ein heller Klick und Körner auf dem Stein
        this.burst(t, 'white', 'bandpass', (1100 + Math.random() * 400) * dark, 1.4, 0.45 * level, 0.002 * attack, 0.025, out);
        if (!soft) this.burst(t, 'white', 'highpass', 3500, 0.7, 0.2 * level, 0.001, 0.006, out);
        this.burst(t + 0.01, 'white', 'bandpass', 4500 * dark, 1, 0.1 * level, 0.004, 0.03, out);
        break;
    }
  }

  /** Die Ferse setzt auf: ein tiefer, schnell fallender Ton und ein dumpfer Stoß. */
  heel(at, peak, attack, out) {
    const ctx = this.audio.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setTargetAtTime(0, at + attack, 0.035);
    gain.connect(out);
    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(95 + Math.random() * 20, at);
    tone.frequency.exponentialRampToValueAtTime(50, at + 0.1);
    tone.connect(gain);
    tone.start(at);
    tone.stop(at + 0.3);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 320;
    this.audio.noiseShot('brown', at, 0.15).connect(low).connect(gain);
  }

  /** Rauschstoß durch einen Filter: steigt in attack Sekunden auf peak und klingt mit decay ab. */
  burst(at, kind, type, freq, q, peak, attack, decay, out) {
    const ctx = this.audio.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setTargetAtTime(0, at + attack, decay);
    this.audio.noiseShot(kind, at, Math.min(attack + decay * 7, 1)).connect(filter).connect(gain).connect(out);
  }

  /** Ausgang mit Richtung: −1 = ganz links, 1 = ganz rechts. */
  panned(pan) {
    const node = this.audio.ctx.createStereoPanner();
    node.pan.value = pan;
    node.connect(this.out);
    return node;
  }
}
