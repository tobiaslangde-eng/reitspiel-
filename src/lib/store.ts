import { useEffect, useState } from 'preact/hooks';
import type { Index } from './typen';
import { bonus, neuesProfil, pruefeAbzeichen, verbuche, type Eintrag, type Note, type Profil } from './lernen';
export type Grafik = 'auto' | 'hoch' | 'mittel' | 'sparsam';
interface Alles { v: 1; aktiv: string; profile: Record<string, Profil>; thema: 'system' | 'light' | 'dark'; latein: boolean; ruhig: boolean; grafik: Grafik; sprache: 'de' | 'lat' | 'en' }
const S = 'anatomie-physiologie-v1';
const leer = (): Alles => ({ v: 1, aktiv: '', profile: {}, thema: 'system', latein: false, ruhig: false, grafik: 'auto', sprache: 'de' });
export let speicherOk = true;
function lies(): Alles { try { const t = localStorage.getItem(S); if (t) { const a = JSON.parse(t) as Alles; if (a?.v === 1 && a.profile) return { ...leer(), ...a }; } } catch { speicherOk = false; } return leer(); }
let alles = lies(); const hoerer = new Set<() => void>(); let timer = 0;
export let index: Index | null = null; export const setzeIndex = (i: Index) => (index = i);
const sichere = () => { clearTimeout(timer); timer = 0; try { localStorage.setItem(S, JSON.stringify(alles)); speicherOk = true; } catch { speicherOk = false; } };
function setze(n: Alles) { alles = n; if (!timer) timer = window.setTimeout(sichere, 150); hoerer.forEach((h) => h()); }
addEventListener('pagehide', sichere); document.addEventListener('visibilitychange', () => document.hidden && sichere());
// Zweites Fenster: dessen Stand übernehmen
addEventListener('storage', (e) => { if (e.key === S && e.newValue && !timer) { try { alles = { ...leer(), ...JSON.parse(e.newValue) }; hoerer.forEach((h) => h()); } catch { /* fremder Inhalt: eigenen Stand behalten */ } } });
export function useAlles() { const [, n] = useState(0); useEffect(() => { const h = () => n((x) => x + 1); hoerer.add(h); return () => { hoerer.delete(h); }; }, []); return alles; }
export const usePr = () => { const a = useAlles(); return a.profile[a.aktiv]; };
export const profil = () => alles.profile[alles.aktiv];
export const einstellung = (t: Partial<Pick<Alles, 'thema' | 'latein' | 'ruhig' | 'grafik' | 'sprache'>>) => setze({ ...alles, ...t });
export const einstellungen = () => alles;
export const lege = (name: string, stufe: number, ziel: number) => { const p = neuesProfil(name.trim() || 'Ich', stufe, ziel); setze({ ...alles, aktiv: p.id, profile: { ...alles.profile, [p.id]: p } }); };
export const wechsle = (id: string) => setze({ ...alles, aktiv: id });
export function loesche(id: string) { const { [id]: _, ...rest } = alles.profile; setze({ ...alles, profile: rest, aktiv: alles.aktiv === id ? (Object.keys(rest)[0] ?? '') : alles.aktiv }); }
export interface Hinweis { id: number; t: string; art: 'xp' | 'abz' | 'info' }
let hinweise: Hinweis[] = []; const hh = new Set<(h: Hinweis[]) => void>(); let hid = 0;
export function melde(t: string, art: Hinweis['art'] = 'info') { const h = { id: ++hid, t, art }; hinweise = [...hinweise, h].slice(-3); hh.forEach((f) => f(hinweise)); setTimeout(() => { hinweise = hinweise.filter((x) => x !== h); hh.forEach((f) => f(hinweise)); }, art === 'abz' ? 6000 : 3200); }
export const useHinweise = () => { const [h, s] = useState(hinweise); useEffect(() => { hh.add(s); return () => { hh.delete(s); }; }, []); return h; };
export function aendere(f: (p: Profil) => Profil) {
  const p = profil(); if (!p) return; let n = f(p);
  if (index) { const a = pruefeAbzeichen(n, index); n = a.p; a.neu.forEach((x) => melde(`Abzeichen erhalten: ${x.titel}`, 'abz')); }
  setze({ ...alles, profile: { ...alles.profile, [p.id]: n } });
}
export function antworte(f: Eintrag, richtig: boolean, modus: string, note?: Note) { let xp = 0; aendere((p) => { const e = verbuche(p, f, richtig, modus, note); xp = e.xp; return e.p; }); return xp; }
export const gibXp = (n: number, grund: string) => { aendere((p) => bonus(p, n)); melde(`+${n} XP · ${grund}`, 'xp'); };
export const favorit = (id: string) => aendere((p) => ({ ...p, favoriten: p.favoriten.includes(id) ? p.favoriten.filter((x) => x !== id) : [id, ...p.favoriten] }));
export const sicherung = () => JSON.stringify({ app: S, profil: profil() });
export function stelleHer(text: string): string | null {
  try { const o = JSON.parse(text); const p = o?.profil; if (o?.app !== S || !p?.id || typeof p.karten !== 'object' || typeof p.name !== 'string' || !Array.isArray(p.versuche)) return 'Das ist keine Sicherung dieser App.'; const voll = { ...neuesProfil(p.name, 1, 10), ...p }; setze({ ...alles, aktiv: p.id, profile: { ...alles.profile, [p.id]: voll } }); return null; } catch { return 'Der Text ist unvollständig oder beschädigt.'; }
}
