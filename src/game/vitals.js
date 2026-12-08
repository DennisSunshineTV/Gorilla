// Gesundheit und Ausdauer des Spielers, dazu Atem und Herzschlag.
// Reine Spiellogik ohne Grafik und Ton: Das Spiel liest die Werte und Ereignisse (beat,
// breathStart) und macht daraus HUD, Bildeffekte und Geräusche.
//
// Ausdauer: Sprinten und Springen kosten sie, nach einer Pause kommt sie zurück. Ist sie leer,
// ist man erschöpft – Sprinten und Springen gehen erst wieder ab RECOVER_AT.
// Gesundheit: Schaden durch Stürze (später durch den Gorilla). Wunden heilen langsam von selbst,
// aber nur bis HEAL_LIMIT. Den Rest bringen später Verbandszeug und Erste-Hilfe-Kasten (Schritt 3.4).
import { clamp, damp } from '../core/math.js';

export const MAX_HEALTH = 100;
export const MAX_STAMINA = 100;

const SPRINT_COST = 12; // Ausdauer pro Sekunde Sprint: volle Ausdauer reicht für gut 8 Sekunden
const JUMP_COST = 8;
const STAMINA_DELAY = 1; // so lange nach Sprint oder Sprung, bis die Ausdauer zurückkommt (s)
const STAMINA_REGEN = { idle: 22, moving: 14 }; // pro Sekunde: im Stehen schneller als beim Gehen
const RECOVER_AT = 30; // erschöpft: erst ab diesem Wert wieder sprinten und springen

const SAFE_FALL_SPEED = 11; // Aufprall bis zu diesem Tempo (m/s, gut 3 m Fallhöhe) schadet nicht
const FALL_DAMAGE = 6; // Schaden je m/s darüber: 5 m Sturz ≈ 15, 10 m ≈ 48, 20 m ≈ 95
const HEAL_DELAY = 10; // Sekunden ohne Schaden, bevor Wunden zu heilen beginnen
const HEAL_RATE = 0.5; // Gesundheit pro Sekunde
const HEAL_LIMIT = 60; // weiter heilt es nicht von selbst
const LOW_HEALTH = 35; // darunter: Herzschlag zu hören, Bild blasser, roter Rand
const CRITICAL_HEALTH = 10; // ab hier wirken diese Warnzeichen voll
const HURT_FADE = 1.6; // so schnell klingt der Treffer-Effekt ab (pro Sekunde)

const HEART_REST = 68; // Puls in Ruhe (Schläge pro Minute)
const HEART_STOP = 25; // unter diesem Puls schlägt das Herz nach dem Tod nicht mehr
const BREATH_REST = 0.25; // Atemzüge pro Sekunde in Ruhe …
const BREATH_FAST = 1.05; // … und bei größter Atemnot

export class Vitals {
  constructor() {
    this.invulnerable = false; // Admin: kein Schaden
    this.infiniteStamina = false; // Admin: Ausdauer wird nicht verbraucht
    this.onDamage = null; // (schaden, ursache) => {}
    this.onDeath = null; // (ursache) => {}
    this.reset();
  }

  /** Alles wie beim Spielbeginn: gesund, ausgeruht, lebendig. */
  reset() {
    this.health = MAX_HEALTH;
    this.stamina = MAX_STAMINA;
    this.exhausted = false;
    this.dead = false;
    this.cause = ''; // Todesursache als Text für den Bildschirm
    this.sinceDamage = Infinity; // Sekunden seit dem letzten Schaden
    this.sinceExertion = Infinity; // Sekunden seit dem letzten Sprint oder Sprung
    this.hurt = 0; // 0 … 1: frischer Treffer, klingt schnell ab
    this.breathless = 0; // 0 … 1: Atemnot nach Anstrengung
    this.breathRate = BREATH_REST;
    this.breathPhase = 0; // 0 … 1 innerhalb eines Atemzugs, 0 = einatmen beginnt
    this.breathStart = false; // in diesem Bild beginnt ein Atemzug
    this.heartRate = HEART_REST;
    this.heartPhase = 0;
    this.sinceBeat = Infinity;
    this.beat = false; // in diesem Bild schlägt das Herz
  }

  get canSprint() {
    return !this.dead && !this.exhausted && this.stamina > 0;
  }

  get canJump() {
    return !this.dead && !this.exhausted && this.stamina >= JUMP_COST;
  }

  /** 0 … 1: wie bedrohlich wenig Gesundheit bleibt (0 = mehr als LOW_HEALTH, 1 = kritisch oder tot). */
  get lowHealth() {
    if (this.dead) return 1;
    return clamp((LOW_HEALTH - this.health) / (LOW_HEALTH - CRITICAL_HEALTH), 0, 1);
  }

  /** Einmal pro Bild. activity: { sprinting, moving, jumped } – was der Spieler gerade tut. */
  update(dt, { sprinting = false, moving = false, jumped = false } = {}) {
    this.beat = false;
    this.breathStart = false;
    this.sinceDamage += dt;
    this.hurt = Math.max(0, this.hurt - HURT_FADE * dt);

    if (!this.dead) {
      this.sinceExertion += dt;
      if (jumped) this.spend(JUMP_COST);
      if (sprinting) this.spend(SPRINT_COST * dt);
      if (this.sinceExertion >= STAMINA_DELAY) {
        const regen = moving ? STAMINA_REGEN.moving : STAMINA_REGEN.idle;
        this.stamina = Math.min(MAX_STAMINA, this.stamina + regen * dt);
      }
      if (this.exhausted && this.stamina >= RECOVER_AT) this.exhausted = false;

      if (this.sinceDamage >= HEAL_DELAY && this.health < HEAL_LIMIT) {
        this.health = Math.min(HEAL_LIMIT, this.health + HEAL_RATE * dt);
      }
    }

    // Atemnot folgt der Anstrengung: Sie kommt schnell und vergeht langsam.
    const strain = this.dead ? 0 : this.exhausted ? 1 : 1 - this.stamina / MAX_STAMINA;
    this.breathless = damp(this.breathless, strain, strain > this.breathless ? 2 : 0.4, dt);
    this.breathRate = BREATH_REST + (BREATH_FAST - BREATH_REST) * this.breathless;
    this.breathPhase += this.breathRate * dt;
    if (this.breathPhase >= 1) {
      this.breathPhase -= 1;
      this.breathStart = true;
    }

    // Puls: steigt mit Atemnot, wenig Gesundheit und Schreck. Nach dem Tod wird er langsamer und hört auf.
    const pulse = this.dead ? 0 : HEART_REST + 55 * this.breathless + 45 * this.lowHealth + 30 * this.hurt;
    this.heartRate = damp(this.heartRate, pulse, this.dead ? 0.5 : 1.2, dt);
    this.sinceBeat += dt;
    if (this.heartRate > HEART_STOP) {
      this.heartPhase += (this.heartRate / 60) * dt;
      if (this.heartPhase >= 1) {
        this.heartPhase -= 1;
        this.beat = true;
        this.sinceBeat = 0;
      }
    }
  }

  spend(amount) {
    this.sinceExertion = 0;
    if (this.infiniteStamina) return;
    this.stamina = Math.max(0, this.stamina - amount);
    if (this.stamina === 0) this.exhausted = true;
  }

  /** Zieht Gesundheit ab und gibt zurück, wie viel es wirklich war. cause: Text für den Todesbildschirm. */
  damage(amount, cause = '') {
    if (this.dead || this.invulnerable || !(amount > 0)) return 0;
    const dealt = Math.min(this.health, amount);
    this.health -= dealt;
    this.sinceDamage = 0;
    this.hurt = Math.max(this.hurt, clamp(0.35 + amount / 40, 0, 1));
    this.onDamage?.(dealt, cause);
    if (this.health <= 1e-6) {
      this.health = 0;
      this.dead = true;
      this.exhausted = false;
      this.cause = cause;
      this.onDeath?.(cause);
    }
    return dealt;
  }

  /** Nach einer Landung: Ab SAFE_FALL_SPEED tut der Aufprall weh. */
  fall(impactSpeed) {
    const excess = impactSpeed - SAFE_FALL_SPEED;
    return excess > 0 ? this.damage(excess * FALL_DAMAGE, 'Aus großer Höhe gestürzt') : 0;
  }

  /** Admin: Gesundheit und Ausdauer auf voll. Tote erweckt das nicht. */
  heal() {
    if (this.dead) return false;
    this.health = MAX_HEALTH;
    this.stamina = MAX_STAMINA;
    this.exhausted = false;
    return true;
  }
}
