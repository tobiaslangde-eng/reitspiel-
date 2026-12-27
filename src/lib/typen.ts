export type Ebene = 'skelett' | 'muskeln' | 'organe' | 'gefaesse' | 'nerven' | 'haut' | 'lymphe';
export interface Detail { lage?: string; arterie?: string; vene?: string; lymphe?: string; nerv?: string; nachbarn?: string; notfall?: string; quelle?: string }
export interface Struktur { id: string; k: string; e: Ebene; s: '' | 'L' | 'R'; de: string; lat: string; v: string; f: string; c: string; n: number; t: number; b: number[]; pa?: number[]; schema?: 1 }
export interface Antwort { t: string; r: boolean; e: string }
export interface Frage {
  id: string; m: string; l: string; art: 'mc' | 'luecke' | 'reihe' | 'fehler'; st: number; q: string; e: string;
  a?: Antwort[]; loesung?: string[]; reihe?: string[]; wahr?: boolean; korrekt?: string; bild?: string;
}
export interface Begriff { id: string; fach: string; de: string; lat: string; def: string; klinik: string; l: string; m: string }
export interface Absatz { st: number; art: 'p' | 'li' | 'warn' | 'norm'; t: string }
export interface Lektion { id: string; m: string; titel: string; st: number; min: number; bild: string; modell: string; vor: string[]; intro: string; teile: Record<string, Absatz[]>; fragen: Frage[]; begriffe: Begriff[] }
export interface LektionKurz { id: string; m: string; titel: string; st: number; min: number; bild: string; modell: string; intro: string; nf: number }
export interface Modul { id: string; titel: string; lat: string; bild: string; intro: string; gruppe: string; vor: string[]; quellen: string[]; lektionen: LektionKurz[]; nf: number }
export interface Index { stand: string; module: Modul[]; quellen: Record<string, { t: string; u?: string }> }
