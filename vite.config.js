import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Projektordner als Wurzel. Unter Windows kommt der Pfad manchmal mit kleinem
// Laufwerksbuchstaben an (c:\ statt C:\). Damit kommt Vite beim Verarbeiten der
// HTML-Datei durcheinander, deshalb wird der Buchstabe großgeschrieben (wie bei Abyssal).
const root = fileURLToPath(new URL('.', import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase());

export default defineConfig({
  root,
  // Relative Pfade: Der Build läuft auf jedem Webspace, auch in einem Unterordner.
  base: './',
  build: {
    // Three.js allein ist größer als Vites Standard-Warngrenze von 500 KB.
    chunkSizeWarningLimit: 1500,
  },
});
