// Spieleinstellungen: werden im Browser gespeichert und beim nächsten Start wieder geladen.
import { loadJSON, saveJSON } from './storage.js';
import { clamp } from './math.js';
import { QUALITY } from './renderer.js';

const STORAGE_KEY = 'gorilla.settings';

const isBool = (v) => (typeof v === 'boolean' ? v : undefined);
const inRange = (min, max) => (v) => (Number.isFinite(v) ? clamp(v, min, max) : undefined);

// Jede Einstellung hat einen Standardwert und eine Prüfung. Die Prüfung gibt einen gültigen
// Wert zurück oder undefined – so stören kaputte oder veraltete gespeicherte Werte nicht.
const SCHEMA = {
  quality: { value: 'mittel', check: (v) => (typeof v === 'string' && Object.hasOwn(QUALITY, v) ? v : undefined) },
  mouseSensitivity: { value: 1, check: inRange(0.1, 5) },
  invertY: { value: false, check: isBool },
  fov: { value: 75, check: inRange(50, 100) },
  showDebug: { value: false, check: isBool },
  volumeMaster: { value: 0.8, check: inRange(0, 1) }, // Gesamtlautstärke
  volumeAmbience: { value: 1, check: inRange(0, 1) }, // Umgebung: Wind, später Regen und Tiere
  volumeEffects: { value: 1, check: inRange(0, 1) }, // Effekte: Schritte, Atem, Herzschlag, Treffer, Gegenstände, Gorilla
  muted: { value: false, check: isBool }, // Ton aus (Taste M)
};

export class Settings {
  constructor() {
    const stored = loadJSON(STORAGE_KEY, {});
    this.values = {};
    this.listeners = new Set();
    for (const [key, def] of Object.entries(SCHEMA)) {
      const value = stored && typeof stored === 'object' ? def.check(stored[key]) : undefined;
      this.values[key] = value === undefined ? def.value : value;
    }
  }

  get(key) {
    return this.values[key];
  }

  set(key, value) {
    const def = SCHEMA[key];
    if (!def) throw new Error(`Unbekannte Einstellung: ${key}`);
    const checked = def.check(value);
    if (checked === undefined || checked === this.values[key]) return;
    this.values[key] = checked;
    saveJSON(STORAGE_KEY, this.values);
    for (const fn of this.listeners) fn(key, checked);
  }

  /** Meldet jede Änderung als fn(key, value). */
  onChange(fn) {
    this.listeners.add(fn);
  }
}
