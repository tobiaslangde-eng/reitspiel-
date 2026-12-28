// Aufbau und Anordnung des Wissensnetzes: Module als Knoten, Voraussetzungen als Kanten.
// Die Anordnung ist deterministisch, damit das Netz bei jedem Aufruf gleich aussieht.
import type { Index } from './typen.ts';

export interface Knoten { id: string; titel: string; gruppe: string; schicht: number; x: number; y: number; lektionen: number }
export interface Kante { von: string; zu: string; eigen?: boolean; text?: string }
export interface Netz { knoten: Knoten[]; kanten: Kante[]; breite: number; hoehe: number }

/** Schicht eines Moduls: Null ohne Voraussetzung, sonst eine mehr als die tiefste Voraussetzung */
export function schichten(module: { id: string; vor: string[] }[]): Record<string, number> {
  const vor = new Map(module.map((m) => [m.id, m.vor.filter((v) => module.some((x) => x.id === v))]));
  const tiefe: Record<string, number> = {};
  const offen = new Set(module.map((m) => m.id));
  // Wiederholt alle Module auflösen, deren Voraussetzungen schon eine Schicht haben.
  for (let runde = 0; runde < module.length + 1 && offen.size; runde++) {
    for (const id of [...offen]) {
      const v = vor.get(id) ?? [];
      if (v.every((x) => tiefe[x] !== undefined)) { tiefe[id] = v.length ? Math.max(...v.map((x) => tiefe[x])) + 1 : 0; offen.delete(id); }
    }
  }
  // Ein Ring in den Voraussetzungen bliebe offen; diese Module kommen ans Ende.
  for (const id of offen) tiefe[id] = module.length;
  return tiefe;
}

const SPALTE = 258, ZEILE = 104;

export function baueNetz(ix: Index, eigene: Kante[] = []): Netz {
  const module = ix.module.map((m) => ({ id: m.id, vor: m.vor ?? [] }));
  const tiefe = schichten(module);
  const proSchicht = new Map<number, string[]>();
  for (const m of ix.module) { const s = tiefe[m.id]; proSchicht.set(s, [...(proSchicht.get(s) ?? []), m.id]); }
  const maxBreite = Math.max(...[...proSchicht.values()].map((l) => l.length));
  // Innerhalb einer Schicht nach der mittleren Höhe der Voraussetzungen sortieren.
  // Das hält zusammengehörige Stränge beieinander und spart Überkreuzungen.
  const reihenfolge = new Map<string, number>();
  const schichtZahl = Math.max(...Object.values(tiefe)) + 1;
  for (let s = 0; s < schichtZahl; s++) {
    const reihe = proSchicht.get(s) ?? [];
    const gewicht = (id: string) => {
      const vor = (ix.module.find((m) => m.id === id)?.vor ?? []).map((v) => reihenfolge.get(v)).filter((x): x is number => x !== undefined);
      return vor.length ? vor.reduce((a, b) => a + b, 0) / vor.length : reihe.indexOf(id);
    };
    const sortiert = [...reihe].sort((a, b) => gewicht(a) - gewicht(b) || reihe.indexOf(a) - reihe.indexOf(b));
    proSchicht.set(s, sortiert);
    sortiert.forEach((id, i) => reihenfolge.set(id, i - (sortiert.length - 1) / 2));
  }
  const knoten: Knoten[] = ix.module.map((m) => {
    const s = tiefe[m.id], reihe = proSchicht.get(s)!, i = reihe.indexOf(m.id);
    // In jeder Schicht mittig verteilen, damit das Netz symmetrisch bleibt.
    const y = 80 + (i - (reihe.length - 1) / 2) * ZEILE + (maxBreite * ZEILE) / 2;
    return { id: m.id, titel: m.titel, gruppe: m.gruppe, schicht: s, x: 130 + s * SPALTE, y, lektionen: m.lektionen.length };
  });
  const kanten: Kante[] = [];
  for (const m of ix.module) for (const v of m.vor ?? []) if (knoten.some((k) => k.id === v)) kanten.push({ von: v, zu: m.id });
  for (const e of eigene) if (knoten.some((k) => k.id === e.von) && knoten.some((k) => k.id === e.zu)) kanten.push({ ...e, eigen: true });
  return { knoten, kanten, breite: 130 + schichtZahl * SPALTE, hoehe: maxBreite * ZEILE + 160 };
}

/** Alle Module, die von diesem aus erreichbar sind (es baut auf ihm auf) */
export function folgen(ix: Index, id: string): string[] {
  const raus = new Set<string>();
  const lauf = (x: string) => { for (const m of ix.module) if ((m.vor ?? []).includes(x) && !raus.has(m.id)) { raus.add(m.id); lauf(m.id); } };
  lauf(id);
  return [...raus];
}
/** Alle Module, die diesem vorausgehen */
export function wurzeln(ix: Index, id: string): string[] {
  const raus = new Set<string>();
  const lauf = (x: string) => { for (const v of ix.module.find((m) => m.id === x)?.vor ?? []) if (!raus.has(v)) { raus.add(v); lauf(v); } };
  lauf(id);
  return [...raus];
}
