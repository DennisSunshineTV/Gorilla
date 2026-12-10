// Geräusche des Spielers für die KI: wie weit sie bei Windstille zu hören sind (Meter). Es sind
// Startwerte – abgestimmt wird mit dem Gorilla in Phase 2. Bei Schritten, Absprung und Landung
// kommt der Faktor des Untergrunds dazu (data/surfaces.js).

/** Schritte je Gangart. */
export const STEP_NOISE = { sneak: 3, crouch: 2.5, walk: 9, sprint: 20 };

/** Gangart als Wort für die Debug-Anzeige. */
export const GAIT_LABEL = { sneak: 'Schleichen', crouch: 'Geduckt', walk: 'Gehen', sprint: 'Sprinten' };

/** Faktor auf die Ast-Chance des Untergrunds. Wer schleicht oder sich duckt, tritt nie auf einen Ast. */
export const TWIG_GAIT = { sneak: 0, crouch: 0, walk: 1, sprint: 2.5 };

/** Einzelne Aktionen. */
export const ACTION_NOISE = {
  twig: 18, // ein Ast knackt unter dem Fuß
  jump: 4, // Absprung
  flashlight: 2, // Schalter der Taschenlampe
  crate: 12, // Kiste öffnen: Riegel, knarrender Deckel, Anschlag
  batteries: 3, // Batterien einlegen
  match: 4, // Streichholz anreißen
  douse: 3, // Laterne löschen
  breath: 5, // Keuchen bei größter Atemnot
};

/** Unter diesem Aufpralltempo (m/s) ist eine Landung nicht lauter als ein Schritt. */
export const LANDING_MIN_SPEED = 2.5;

/** Landung: je härter der Aufprall (m/s), desto weiter zu hören. Ein normaler Sprung ≈ 11 m, 3 m Sturz ≈ 19 m. */
export function landingNoise(impactSpeed) {
  return Math.min(30, 4 + impactSpeed * 1.4);
}
