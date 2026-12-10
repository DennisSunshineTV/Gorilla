// Geräusche für die KI: Jede Aktion meldet ein Geräusch mit Ort und Reichweite – so weit (Meter) ist
// es bei Windstille zu hören. Wind überdeckt Geräusche (später auch Regen und Gewitter): Ihre
// Reichweite schrumpft dann um denselben Anteil, leise wie laute. Ab Phase 2 hört der Gorilla zu; bis
// dahin zeigen die Debug-Anzeige den Pegel und der Admin-Bereich die Geräusche als Ringe.
// Reine Spiellogik ohne Grafik und Ton.
import { clamp } from '../core/math.js';

const KEEP = 2; // so lange (s) bleiben Geräusche in der Liste – die KI muss nicht jedes Bild nachsehen
const LEVEL_FALL = 8; // so schnell sinkt der Pegel des Spielers nach einem Geräusch (Meter pro Sekunde)
const WIND_MASKING = 0.25; // Anteil, um den Wind der Stärke 1 die Reichweite verkürzt
const MAX_MASKING = 0.4;

export class NoiseField {
  constructor() {
    this.events = []; // { x, y, z, radius, label, source, time }, nach Zeit sortiert
    this.time = 0;
    this.masking = 0; // 0 … MAX_MASKING: um diesen Anteil schrumpft gerade jede Reichweite
    this.level = 0; // Pegel des Spielers (Meter): springt bei jedem Geräusch hoch und sinkt dann
    this.last = null; // letztes Geräusch des Spielers
    this.silent = false; // Admin: Der Spieler macht keine Geräusche für die KI
    this.listeners = new Set();
  }

  /**
   * Meldet ein Geräusch an der Stelle position ({ x, y, z }). radius: Reichweite bei Windstille (Meter),
   * label: kurzer Text für die Anzeige, source: wer es macht. Gibt das Geräusch zurück (oder null).
   */
  emit(position, radius, label, source = 'player') {
    if (source === 'player' && this.silent) return null;
    const event = { x: position.x, y: position.y, z: position.z, radius, label, source, time: this.time };
    this.events.push(event);
    if (source === 'player') {
      this.level = Math.max(this.level, radius);
      this.last = event;
    }
    for (const fn of this.listeners) fn(event);
    return event;
  }

  /** Wie weit ein Geräusch bei der aktuellen Überdeckung wirklich zu hören ist (Meter). */
  reach(event) {
    return event.radius * (1 - this.masking);
  }

  /** Pegel des Spielers, wie weit er gerade zu hören ist (Meter). */
  get heard() {
    return this.level * (1 - this.masking);
  }

  /** Meldet jedes neue Geräusch als fn(geräusch). Gibt eine Funktion zum Abmelden zurück. */
  onNoise(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Einmal pro Bild. windStrength: aktuelle Windstärke mit Böen (0 … 1,5). */
  update(dt, windStrength = 0) {
    this.time += dt;
    this.masking = clamp(windStrength * WIND_MASKING, 0, MAX_MASKING);
    this.level = Math.max(0, this.level - LEVEL_FALL * dt);
    let old = 0;
    while (old < this.events.length && this.time - this.events[old].time > KEEP) old++;
    if (old) this.events.splice(0, old);
  }

  /** Wie beim Spielbeginn: keine Geräusche. Unhörbar bleibt, wie es ist. */
  reset() {
    this.events.length = 0;
    this.level = 0;
    this.last = null;
  }
}
