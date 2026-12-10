// Schwierigkeitsgrade (Plan 9.8). Startwerte – sie werden im Test angepasst. Bis zum Hauptmenü (Phase 6)
// gilt „Normal“; der Admin-Bereich kann zum Testen umschalten. Ressourcen, Lernen und sichere Orte kommen
// mit den Schritten, die sie brauchen.
//
// senses: Faktor auf Sicht- und Hörweite. reaction: Faktor auf die Reaktionszeit – je kleiner, desto
// schneller erkennt er dich und dreht sich zu Geräuschen um. pursuit: Faktor auf die Verfolgungsdauer –
// so viel länger sucht er, und so viel länger verliert er dich nicht aus den Augen. damage: Faktor auf
// den Schaden seiner Angriffe. rank: Reihenfolge – ein Angriff ist ab dem Grad erlaubt, den ATTACKS nennt.
export const DIFFICULTY = {
  leicht: { label: 'Leicht', rank: 0, senses: 0.7, reaction: 1.4, pursuit: 0.6, damage: 0.6 },
  normal: { label: 'Normal', rank: 1, senses: 1, reaction: 1, pursuit: 1, damage: 1 },
  schwer: { label: 'Schwer', rank: 2, senses: 1.25, reaction: 0.7, pursuit: 1.5, damage: 1.3 },
  albtraum: { label: 'Albtraum', rank: 3, senses: 1.5, reaction: 0.5, pursuit: 2, damage: 1.6 },
};

export const DEFAULT_DIFFICULTY = 'normal';
