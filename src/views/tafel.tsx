import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { aendere, melde, usePr } from '../lib/store';
import { Icon, Kopf } from '../lib/ui';

/**
 * Virtuelles Whiteboard: freies Zeichnen, Haftnotizen und Modulkarten auf einer
 * Fläche. Alles wird im Profil gespeichert und bleibt nach dem Neuladen erhalten.
 */
export interface Strich { f: string; b: number; d: string }
export interface Zettel { x: number; y: number; t: string; f: string }
export interface TafelDaten { striche: Strich[]; zettel: Zettel[] }

const FARBEN = ['#2f3a46', '#b05154', '#2f6fb0', '#3f7d4e', '#b07d20'];
const ZETTELFARBEN = ['#fdf3c7', '#dceefb', '#e4f3df', '#fbe3df'];
const BREITE = 1200, HOEHE = 760;

export function TafelSeite({ ix }: SeitenProps) {
  const p = usePr();
  const daten: TafelDaten = p?.tafel ?? { striche: [], zettel: [] };
  const [werkzeug, setWerkzeug] = useState<'stift' | 'radierer' | 'zettel'>('stift');
  const [farbe, setFarbe] = useState(FARBEN[0]);
  const [staerke, setStaerke] = useState(3);
  const [laufend, setLaufend] = useState<string>('');
  const flaeche = useRef<SVGSVGElement>(null);
  const zieht = useRef(false);
  const [zieh, setZieh] = useState<number | null>(null);

  const speichere = (d: TafelDaten) => aendere((pr) => ({ ...pr, tafel: d }));
  const punkt = (e: PointerEvent): [number, number] => {
    const r = flaeche.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * BREITE), Math.round(((e.clientY - r.top) / r.height) * HOEHE)];
  };
  const runter = (e: PointerEvent) => {
    const [x, y] = punkt(e);
    if (werkzeug === 'zettel') { speichere({ ...daten, zettel: [...daten.zettel, { x: Math.min(x, BREITE - 180), y: Math.min(y, HOEHE - 120), t: '', f: ZETTELFARBEN[daten.zettel.length % ZETTELFARBEN.length] }] }); return; }
    if (werkzeug === 'radierer') { radiere(x, y); zieht.current = true; return; }
    zieht.current = true; setLaufend(`M${x} ${y}`);
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const bewegt = (e: PointerEvent) => {
    if (!zieht.current) return;
    const [x, y] = punkt(e);
    if (werkzeug === 'radierer') { radiere(x, y); return; }
    setLaufend((l) => `${l}L${x} ${y}`);
  };
  const hoch = () => {
    if (!zieht.current) return;
    zieht.current = false;
    if (werkzeug === 'stift' && laufend.includes('L')) speichere({ ...daten, striche: [...daten.striche, { f: farbe, b: staerke, d: laufend }] });
    setLaufend('');
  };
  /** Entfernt Striche, die nahe am Zeiger verlaufen */
  const radiere = (x: number, y: number) => {
    const bleibt = daten.striche.filter((s) => !nah(s.d, x, y, 14));
    if (bleibt.length !== daten.striche.length) speichere({ ...daten, striche: bleibt });
  };
  useEffect(() => {
    const f = () => hoch();
    window.addEventListener('pointerup', f);
    return () => window.removeEventListener('pointerup', f);
  });
  const zettelText = (i: number, t: string) => speichere({ ...daten, zettel: daten.zettel.map((z, j) => (j === i ? { ...z, t } : z)) });
  const leeren = () => { speichere({ striche: [], zettel: [] }); melde('Tafel geleert', 'info'); };

  return <>
    <Kopf nr="Persönlicher Teil" titel="Tafel" text="Platz zum Mitdenken: zeichnen, beschriften, Zusammenhänge festhalten. Alles bleibt in diesem Profil gespeichert." zurueck={['netz', 'Wissensnetz']} />
    <div class="tafelleiste">
      <div class="wahl" role="group" aria-label="Werkzeug">
        {([['stift', 'Stift'], ['radierer', 'Radierer'], ['zettel', 'Notizzettel']] as const).map(([k, n]) => <button aria-pressed={werkzeug === k} onClick={() => setWerkzeug(k)}>{n}</button>)}
      </div>
      <div class="farbwahl" role="group" aria-label="Farbe">{FARBEN.map((f) => <button class={`farbpunkt${farbe === f ? ' aktiv' : ''}`} style={{ background: f }} aria-label={`Farbe ${f}`} aria-pressed={farbe === f} onClick={() => { setFarbe(f); setWerkzeug('stift'); }} />)}</div>
      <label class="staerke">Strich
        <input type="range" min="1" max="10" value={staerke} onInput={(e) => setStaerke(+(e.target as HTMLInputElement).value)} />
      </label>
      <button class="knopf" onClick={() => speichere({ ...daten, striche: daten.striche.slice(0, -1) })} disabled={!daten.striche.length}><Icon n="zurueck" s={16} /> Letzten Strich zurück</button>
      <button class="knopf" onClick={leeren} disabled={!daten.striche.length && !daten.zettel.length}>Alles löschen</button>
    </div>
    <div class="tafelbox">
      <svg ref={flaeche} class="tafel" viewBox={`0 0 ${BREITE} ${HOEHE}`} role="application" aria-label="Zeichenfläche"
        onPointerDown={runter} onPointerMove={bewegt} onPointerUp={hoch}>
        <rect width={BREITE} height={HOEHE} fill="var(--flaeche)" />
        {daten.striche.map((s) => <path d={s.d} stroke={s.f} stroke-width={s.b} fill="none" stroke-linecap="round" stroke-linejoin="round" />)}
        {laufend && <path d={laufend} stroke={farbe} stroke-width={staerke} fill="none" stroke-linecap="round" stroke-linejoin="round" />}
      </svg>
      {daten.zettel.map((z, i) => <div class="zettel" style={{ left: `${(z.x / BREITE) * 100}%`, top: `${(z.y / HOEHE) * 100}%`, background: z.f }}
        onPointerDown={(e) => { if ((e.target as HTMLElement).tagName !== 'TEXTAREA') setZieh(i); }}>
        <textarea value={z.t} placeholder="Notiz" aria-label={`Notizzettel ${i + 1}`} onInput={(e) => zettelText(i, (e.target as HTMLTextAreaElement).value)} />
        <button class="zettelweg" aria-label="Zettel entfernen" onClick={() => speichere({ ...daten, zettel: daten.zettel.filter((_, j) => j !== i) })}><Icon n="zu" s={14} /></button>
      </div>)}
      {zieh !== null && <div class="ziehflaeche" onPointerMove={(e) => {
        const r = flaeche.current!.getBoundingClientRect();
        const x = Math.max(0, Math.min(BREITE - 180, Math.round(((e.clientX - r.left) / r.width) * BREITE) - 70));
        const y = Math.max(0, Math.min(HOEHE - 110, Math.round(((e.clientY - r.top) / r.height) * HOEHE) - 20));
        speichere({ ...daten, zettel: daten.zettel.map((z, j) => (j === zieh ? { ...z, x, y } : z)) });
      }} onPointerUp={() => setZieh(null)} onPointerLeave={() => setZieh(null)} />}
    </div>
    <p class="klein">{daten.striche.length} Striche, {daten.zettel.length} Notizzettel · Gespeichert im Profil {p?.name}. Module zum Nachschlagen: {ix.module.length}.</p>
  </>;
}

/** Prüft, ob ein Pfad nahe an einem Punkt vorbeiläuft (für den Radierer) */
export function nah(d: string, x: number, y: number, r: number): boolean {
  for (const teil of d.slice(1).split(/[ML]/)) {
    const [a, b] = teil.trim().split(/\s+/).map(Number);
    if (Number.isFinite(a) && Number.isFinite(b) && Math.hypot(a - x, b - y) <= r) return true;
  }
  return false;
}
