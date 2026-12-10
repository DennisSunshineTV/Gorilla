// Schwierigkeitsgrade (Plan 9.8). Startwerte – sie werden im Test angepasst. Bis zum Hauptmenü (Phase 6)
// gilt „Normal“; der Admin-Bereich kann zum Testen umschalten. Schaden, Ressourcen, Lernen und sichere
// Orte kommen mit den Schritten, die sie brauchen.
//
// senses: Faktor auf Sicht- und Hörweite. reaction: Faktor auf die Reaktionszeit – je kleiner, desto
// schneller erkennt er dich und dreht sich zu Geräuschen um. pursuit: Faktor auf die Verfolgungsdauer –
// so viel länger sucht er, und so viel länger verliert er dich nicht aus den Augen.
export const DIFFICULTY = {
  leicht: { label: 'Leicht', senses: 0.7, reaction: 1.4, pursuit: 0.6 },
  normal: { label: 'Normal', senses: 1, reaction: 1, pursuit: 1 },
  schwer: { label: 'Schwer', senses: 1.25, reaction: 0.7, pursuit: 1.5 },
  albtraum: { label: 'Albtraum', senses: 1.5, reaction: 0.5, pursuit: 2 },
};

export const DEFAULT_DIFFICULTY = 'normal';
