// Tastatur und Maus.
// Tasten werden über ihre Position erkannt (e.code), damit WASD auf deutschen und
// englischen Tastaturen gleich liegt. Zum Umsehen wird die Maus im Spiel „gefangen“
// (Pointer Lock). Klappt das wiederholt nicht, geht es ersatzweise mit gedrückter Maustaste.
// Die linke Maustaste im Spielbild zählt wie eine Taste: 'MouseLeft'.
import { clamp } from './math.js';

// Tasten des Spiels, bei denen der Browser nichts eigenes tun soll: F3 öffnet sonst die Suche,
// Alt (Schleichen) in manchen Browsern die Menüleiste.
const GAME_KEYS = new Set(['F2', 'F3', 'F4', 'AltLeft', 'AltRight']);

// Tasten, mit denen der Browser sonst scrollt oder den Fokus wechselt. Hat ein Bedienelement
// den Fokus (Regler, Häkchen, Knopf), bekommt es diese Tasten wie gewohnt.
const PAGE_KEYS = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// Manche Browser melden beim Einfangen der Maus einzelne riesige Sprünge.
const MAX_MOUSE_STEP = 250;

// Nach so vielen fehlgeschlagenen Versuchen, die Maus einzufangen, gilt der Ersatzmodus.
const LOCK_FAILURES_FOR_DRAG = 2;

// Eingabefelder ohne Text: Tasten zählen dort weiter fürs Spiel.
const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color']);

/** Hier wird gerade Text eingegeben – dann gehören die Tasten nicht dem Spiel. */
function isTyping(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === 'INPUT') return !NON_TEXT_INPUTS.has(target.type);
  return target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

const isControl = (target) => target instanceof HTMLElement && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(target.tagName);

export class Input {
  constructor(element) {
    this.element = element;
    this.held = new Set(); // gerade gedrückte Tasten
    this.justPressed = new Set(); // in diesem Bild neu gedrückte Tasten
    this.mouseX = 0; // Mausbewegung seit dem letzten Bild in Pixeln
    this.mouseY = 0;
    this.locked = false; // Maus ist eingefangen
    this.dragMode = false; // Ersatzmodus: Umsehen mit gedrückter linker Maustaste
    this.dragging = false;
    this.lockFailures = 0;
    this.lockPending = false; // Einfangen angefragt, Antwort steht noch aus

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      this.dragging = false;
      this.held.delete('MouseLeft');
    });
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('pointerlockchange', () => this.onLockChange());
    document.addEventListener('pointerlockerror', () => this.onLockFailed());
    element.addEventListener('mousedown', (e) => this.onMouseDown(e));
    element.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Taste wird gerade gehalten. */
  down(code) {
    return this.held.has(code);
  }

  /** Taste wurde in diesem Bild neu gedrückt. */
  pressed(code) {
    return this.justPressed.has(code);
  }

  /** Verbraucht einen Tastendruck: pressed(code) meldet ihn in diesem Bild nicht noch einmal. */
  consume(code) {
    this.justPressed.delete(code);
  }

  requestLock() {
    if (this.locked || typeof this.element.requestPointerLock !== 'function') return;
    this.lockPending = true;
    try {
      // Neuere Browser liefern ein Promise, ältere nicht.
      const result = this.element.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => this.onLockFailed());
    } catch {
      this.onLockFailed();
    }
  }

  /** Gibt die Maus wieder frei, z. B. wenn sich ein Fenster mit Bedienelementen öffnet. */
  exitLock() {
    if (document.pointerLockElement === this.element) document.exitPointerLock();
  }

  /** Am Ende jedes Bildes aufrufen. */
  endFrame() {
    this.justPressed.clear();
    this.mouseX = 0;
    this.mouseY = 0;
  }

  reset() {
    this.held.clear();
    this.justPressed.clear();
    this.dragging = false;
    this.mouseX = 0;
    this.mouseY = 0;
  }

  onKeyDown(e) {
    if (isTyping(e.target)) return;
    if (GAME_KEYS.has(e.code) || (PAGE_KEYS.has(e.code) && !isControl(e.target))) e.preventDefault();
    if (!e.repeat) this.justPressed.add(e.code);
    this.held.add(e.code);
  }

  onKeyUp(e) {
    this.held.delete(e.code);
    // Firefox öffnet die Menüleiste erst beim Loslassen von Alt – auch das abfangen.
    if (GAME_KEYS.has(e.code) && !isTyping(e.target)) e.preventDefault();
  }

  onMouseDown(e) {
    if (e.button !== 0) return;
    this.justPressed.add('MouseLeft');
    this.held.add('MouseLeft');
    if (this.locked) return;
    if (this.dragMode) this.dragging = true;
    this.requestLock();
  }

  onMouseMove(e) {
    if (!this.locked && !this.dragging) return;
    this.mouseX += clamp(e.movementX || 0, -MAX_MOUSE_STEP, MAX_MOUSE_STEP);
    this.mouseY += clamp(e.movementY || 0, -MAX_MOUSE_STEP, MAX_MOUSE_STEP);
  }

  onLockChange() {
    this.lockPending = false;
    this.locked = document.pointerLockElement === this.element;
    if (this.locked) {
      this.lockFailures = 0;
      this.dragMode = false;
      this.dragging = false;
    }
    this.mouseX = 0;
    this.mouseY = 0;
  }

  onLockFailed() {
    // Eine Ablehnung kommt teils doppelt an (als Ereignis und als Promise) – nur einmal zählen.
    if (!this.lockPending) return;
    this.lockPending = false;
    this.lockFailures++;
    if (this.lockFailures >= LOCK_FAILURES_FOR_DRAG) this.dragMode = true;
  }
}
