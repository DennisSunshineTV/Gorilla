// Sicherer Zugriff auf den Speicher des Browsers (localStorage). Ist der Speicher gesperrt
// oder voll (z. B. in manchen privaten Fenstern), läuft das Spiel trotzdem weiter.

export function loadJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
