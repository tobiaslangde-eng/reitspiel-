import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ebene, Struktur } from '../lib/typen';
import { EBENEN, Koerper } from './koerper';
import { stufeRaten } from './material';
import { einstellungen } from '../lib/store';

/** Grafikstufe aus den Einstellungen, sonst nach Geräteleistung */
export const grafikStufe = () => { const g = einstellungen().grafik; return g === 'auto' ? stufeRaten() : g; };
export const EBENEN_NAMEN: Record<Ebene, string> = { haut: 'Haut', muskeln: 'Muskeln', gefaesse: 'Gefäße', nerven: 'Nerven und Gehirn', lymphe: 'Lymphsystem', organe: 'Organe', skelett: 'Skelett' };
/** Startet die 3D-Ansicht im übergebenen Canvas und räumt beim Verlassen auf */
export function useKoerper(ebenen: Ebene[], bereit?: (k: Koerper) => void) {
  const canvas = useRef<HTMLCanvasElement>(null), [k, setK] = useState<Koerper | null>(null), [fehler, setF] = useState(''), [laedt, setL] = useState(true), [versuch, setV] = useState(0);
  useEffect(() => {
    let an = true, x: Koerper | null = null;
    try { x = new Koerper(canvas.current!, { stufe: grafikStufe() }); } catch { setF('Dieses Gerät kann die 3D-Ansicht nicht darstellen (WebGL fehlt oder ist abgeschaltet).'); setL(false); return; }
    setF(''); setL(true); ebenen.forEach((e) => x!.sichtbar.add(e));
    x.lade(ebenen).then(() => { if (an) { setL(false); setK(x); bereit?.(x!); } }, (e) => { if (an) { setL(false); setF(`${e.message}. Prüfe die Verbindung.`); } });
    return () => { an = false; x!.ende(); setK(null); };
  }, [versuch]);
  return { canvas, k, fehler, laedt, nochmal: () => setV(versuch + 1) };
}
/** Muster aus Lektionen: Ebenennamen oder Teile des Strukturschlüssels, durch Komma getrennt */
export function passend(muster: string, alle: Struktur[]): Struktur[] {
  const m = muster.split(',').map((x) => x.trim()).filter(Boolean); if (!m.length) return [];
  return alle.filter((s) => m.some((x) => ((EBENEN as string[]).includes(x) ? s.e === x : s.k.includes(x))));
}
