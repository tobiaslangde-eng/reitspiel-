/**
 * Bewertung der mündlichen Antworten.
 *
 * Wichtig und in der Oberfläche auch so benannt: Dies ist ein Abgleich mit
 * hinterlegten Stichwörtern, kein Sprachverständnis. Der Prüfer erkennt, ob
 * erwartete Begriffe vorkommen, nicht, ob der Satz inhaltlich stimmt.
 */
export interface Punkt { name: string; syn: string[]; nach: string }
export interface Frage { id: string; modul: string; stufe: number; q: string; frage: string; punkte: Punkt[]; muster: string }

/** Vereinheitlicht Groß- und Kleinschreibung, Umlaute, Bindestriche und Satzzeichen */
export function normal(t: string): string {
  return ` ${t.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
}
const schluessel = (s: string) => normal(s).trim();

/** Ist der Begriff (oder eines seiner Synonyme) in der Antwort enthalten? */
export function trifft(antwort: string, p: Punkt): boolean {
  const a = normal(antwort);
  // Teiltreffer sind gewollt: "hypoglyk" findet auch "Hypoglykämie"
  return p.syn.some((s) => { const k = schluessel(s); return k.length > 1 && a.includes(k); });
}

export interface Bewertung { getroffen: number[]; fehlend: number[]; anteil: number }
/** Wertet eine Antwort (samt der Antworten auf Nachfragen) gegen alle Punkte aus */
export function bewerte(frage: Frage, antworten: string[]): Bewertung {
  const text = antworten.join(' ');
  const getroffen: number[] = [], fehlend: number[] = [];
  frage.punkte.forEach((p, i) => (trifft(text, p) ? getroffen : fehlend).push(i));
  return { getroffen, fehlend, anteil: frage.punkte.length ? getroffen.length / frage.punkte.length : 0 };
}

export const NOTEN: [number, string][] = [[0.9, 'sehr gut'], [0.75, 'gut'], [0.6, 'befriedigend'], [0.45, 'ausreichend'], [0, 'nicht ausreichend']];
export const note = (anteil: number) => NOTEN.find(([g]) => anteil >= g)![1];

/** Wählt Fragen für eine Prüfung: bevorzugt die eigene Stufe, nie zweimal dasselbe Modul */
export function waehle(alle: Frage[], stufe: number, anzahl: number, zufall = Math.random): Frage[] {
  const bewertet = alle.map((f) => ({ f, w: zufall() + (Math.abs(f.stufe - stufe) <= 1 ? 1 : 0) })).sort((a, b) => b.w - a.w);
  const raus: Frage[] = [], module = new Set<string>();
  for (const { f } of bewertet) { if (raus.length >= anzahl) break; if (module.has(f.modul)) continue; module.add(f.modul); raus.push(f); }
  for (const { f } of bewertet) { if (raus.length >= anzahl) break; if (!raus.includes(f)) raus.push(f); }
  return raus;
}
