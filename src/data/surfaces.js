// Untergründe: wie laut Schritte darauf sind und wie oft ein Ast unter dem Fuß knackt. Wo welcher
// Boden liegt, zeigen die Farben des Geländes (world/terrain.js) – der Boden klingt, wie er aussieht.
// Später kommen Holzboden (Hütten), Kies und Wasser dazu.
//
// loudness: Faktor auf die Reichweite von Schritten, Absprung und Landung (Moos dämpft, Fels hallt)
// twigs: Chance je Schritt beim Gehen, dass ein Ast knackt (beim Sprinten öfter, siehe data/noise.js)
export const SURFACES = {
  moss: { label: 'Moos', loudness: 0.7, twigs: 0.005 },
  grass: { label: 'Gras', loudness: 1, twigs: 0.01 },
  litter: { label: 'Laub', loudness: 1.25, twigs: 0.04 }, // altes Laub und Nadeln, darin trockene Zweige
  soil: { label: 'Erde', loudness: 0.9, twigs: 0.015 },
  rock: { label: 'Fels', loudness: 1.3, twigs: 0 },
};
