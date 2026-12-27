export type Qual = 1 | 2 | 3 | 4 | 5;
export interface Vital { hf: number; sys: number; dia: number; af: number; spo2: number; bz?: number; temp?: number; gcs: [number, number, number] /* Augen 1–4, verbal 1–5, motorisch 1–6 */; pupillen: string; haut: string; ekg: string; auskultation: string; co2?: number; rekap?: number }
export interface Aktion { id: string; t: string; gruppe: 'abcde' | 'anamnese' | 'messen' | 'massnahme' | 'medikament' | 'transport'; qual: Qual; hinweis?: string; dauer?: number }
export interface Zustand { t: number; flags: Record<string, number>; log: { t: number; id: string; text: string; art: 'gut' | 'neutral' | 'schlecht' }[]; vital: Vital; ende?: 'gut' | 'schlecht'; text: string[] }
export interface Schritt { id: string; t: string; punkte: number; bis?: number; wenn?: (z: Zustand) => boolean }
export interface Fall {
  id: string; titel: string; stufe: number; modul: string; melde: string; lage: string; ersterEindruck: string; alter: number; geschlecht: 'm' | 'w'; gewicht: number;
  start: Vital; sampler: Partial<Record<'s' | 'a' | 'm' | 'p' | 'l' | 'e' | 'r', string>>; opqrst?: Partial<Record<'o' | 'p' | 'q' | 'r' | 's' | 't', string>>;
  befunde?: Record<string, string>; verlauf: (z: Zustand, f: Fall) => Vital; antwort?: Record<string, { text: string; art?: 'gut' | 'schlecht' | 'neutral'; flag?: string; wert?: number }>;
  schritte: Schritt[]; fehler?: Record<string, string>; diagnosen: string[]; richtig: string; debrief: { anatomie: string; patho: string; kritisch: string[] }; quellen: string[];
}
export const GCS_SUMME = (g: [number, number, number]) => g[0] + g[1] + g[2];
export const AVPU = (g: [number, number, number]) => { const s = GCS_SUMME(g); return s >= 14 ? 'A (wach)' : s >= 11 ? 'V (reagiert auf Ansprache)' : s >= 8 ? 'P (reagiert auf Schmerz)' : 'U (keine Reaktion)'; };
/**
 * Endtidales CO₂. Ist im Fall kein Wert hinterlegt, wird er aus Atemfrequenz und
 * Kreislauf geschätzt: schnelle Atmung wäscht CO₂ aus, ohne Auswurf fällt es gegen null.
 */
export function etco2(v: Vital): number {
  if (v.co2 !== undefined) return v.co2;
  if (!v.hf || v.sys < 50) return 8;
  return Math.max(18, Math.min(50, 40 - (v.af - 14) * 0.9));
}
