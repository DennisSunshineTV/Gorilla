// Einstiegspunkt: prüft WebGL 2, startet das Spiel und zeigt Fehler im Ladebildschirm an.
import './style.css';
import { Game } from './game/game.js';

const loading = document.getElementById('loading');
const loadBar = document.getElementById('load-bar');
const loadText = document.getElementById('load-text');

function setProgress(fraction, text) {
  if (loadBar) loadBar.style.width = `${Math.round(fraction * 100)}%`;
  if (loadText && text) loadText.textContent = text;
}

function showError(err) {
  console.error(err);
  if (!loadText) return;
  const message = String(err?.message ?? err);
  loadText.classList.add('err');
  loadText.textContent = /webgl/i.test(message)
    ? 'Dein Browser oder deine Grafikkarte unterstützt kein WebGL 2. Aktiviere in den Browser-Einstellungen die Hardwarebeschleunigung oder nutze einen aktuellen Chrome, Edge oder Firefox.'
    : `Das Spiel konnte nicht starten: ${message}`;
}

function supportsWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // Testkontext sofort wieder freigeben
    return !!gl;
  } catch {
    return false;
  }
}

async function start() {
  if (!supportsWebGL2()) throw new Error('WebGL 2 nicht verfügbar');
  const game = new Game({
    canvas: document.getElementById('game'),
    ui: document.getElementById('ui'),
    onProgress: setProgress,
  });
  await game.init();
  game.start();
  // Nur beim Entwickeln: Zugriff auf das Spiel für Test-Skripte und die Browser-Konsole.
  // Die veröffentlichte Fassung enthält diese Zeile nicht.
  if (import.meta.env.DEV) window.gorilla = game;
  loading?.classList.add('done');
  setTimeout(() => loading?.remove(), 1000);
}

start().catch(showError);
