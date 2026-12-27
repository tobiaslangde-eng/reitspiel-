import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Frage } from '../lib/typen';
import { eingabePasst, mische } from '../lib/lernen';
import { antworte } from '../lib/store';
import { Balken, Favorit, FehlerMelden, Icon, Text } from '../lib/ui';

export interface Ergebnis { f: Frage; r: boolean; gab: string }
interface Kp { f: Frage; ab: (richtig: boolean, gab: string) => void; still?: boolean }
export const loesungText = (f: Frage) => f.art === 'mc' ? f.a!.find((a) => a.r)!.t : f.art === 'luecke' ? f.loesung![0] : f.art === 'reihe' ? f.reihe!.join(' → ') : f.wahr ? 'Die Aussage stimmt.' : f.korrekt!;

function Mc({ f, ab, still }: Kp) {
  const a = useMemo(() => mische(f.a!), [f]), [w, setW] = useState(-1);
  const nimm = (i: number) => { if (w >= 0 || !a[i]) return; setW(i); ab(a[i].r, a[i].t); };
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,dialog')) return; const n = +e.key; if (n >= 1 && n <= 4) nimm(n - 1); }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); });
  return <ol class="antworten">{a.map((x, i) => { const auf = w >= 0 && !still, k = still ? (w === i ? 'gewaehlt' : '') : !auf ? '' : x.r ? 'richtig' : w === i ? 'falsch' : 'rest'; return <li><button class={`antwort ${k}`} onClick={() => nimm(i)} disabled={w >= 0} aria-pressed={w === i}><span class="nr">{auf && x.r ? <Icon n="haken" s={18} /> : auf && w === i ? <Icon n="zu" s={18} /> : i + 1}</span><span><Text t={x.t} />{auf && <small><span class="nurleser">{x.r ? 'Richtig: ' : 'Falsch: '}</span><Text t={x.e} /></small>}</span></button></li>; })}</ol>;
}
function Luecke({ f, ab, still }: Kp) {
  const [t, setT] = useState(''), [z, setZ] = useState<null | boolean>(null), [vor, nach] = f.q.split('____');
  return <form class="luecke" onSubmit={(e) => { e.preventDefault(); if (z !== null || !t.trim()) return; const r = eingabePasst(t, f.loesung!); setZ(r); ab(r, t.trim()); }}><p><Text t={vor} /><input aria-label="Fehlendes Wort" class={z === null || still ? '' : z ? 'richtig' : 'falsch'} value={t} readOnly={z !== null} onInput={(e) => setT(e.currentTarget.value)} autocomplete="off" autocapitalize="off" spellcheck={false} size={Math.max(8, f.loesung![0].length + 1)} /><Text t={nach ?? ''} /></p>{z === null && <button class="haupt" disabled={!t.trim()}>Prüfen</button>}{z === false && !still && <p class="loesung">Gesucht war: <b>{f.loesung![0]}</b></p>}</form>;
}
function Reihe({ f, ab, still }: Kp) {
  const start = useMemo(() => { let m = mische(f.reihe!); for (let i = 0; i < 9 && m.join() === f.reihe!.join(); i++) m = mische(f.reihe!); return m; }, [f]);
  const [l, setL] = useState(start), [z, setZ] = useState<null | boolean>(null), [zieh, setZ2] = useState(-1), ol = useRef<HTMLOListElement>(null);
  const versetze = (v: number, n: number) => { if (z !== null || n < 0 || n >= l.length || v === n) return; const k = [...l]; k.splice(n, 0, k.splice(v, 1)[0]); setL(k); };
  const bewege = (e: PointerEvent) => { if (zieh < 0) return; const zeilen = [...ol.current!.children] as HTMLElement[]; const n = zeilen.findIndex((x) => { const b = x.getBoundingClientRect(); return e.clientY >= b.top && e.clientY <= b.bottom; }); if (n >= 0 && n !== zieh) { versetze(zieh, n); setZ2(n); } };
  return <div class="reihenspiel"><p class="klein">Ziehe die Schritte in die richtige Reihenfolge oder nutze die Pfeile.</p><ol ref={ol} onPointerMove={bewege} onPointerUp={() => setZ2(-1)} onPointerCancel={() => setZ2(-1)}>{l.map((x, i) => <li key={x} class={`${zieh === i ? 'zieht' : ''} ${z === null || still ? '' : x === f.reihe![i] ? 'richtig' : 'falsch'}`}><span class="griff" onPointerDown={(e) => { if (z !== null) return; ol.current!.setPointerCapture(e.pointerId); setZ2(i); }}><b>{i + 1}</b><Text t={x} /></span>{z === null && <><button class="rund" aria-label={`${x} nach oben`} disabled={i === 0} onClick={() => versetze(i, i - 1)}>↑</button><button class="rund" aria-label={`${x} nach unten`} disabled={i === l.length - 1} onClick={() => versetze(i, i + 1)}>↓</button></>}</li>)}</ol>
    {z === null ? <button class="haupt" onClick={() => { const r = l.join('|') === f.reihe!.join('|'); setZ(r); ab(r, l.join(' → ')); }}>Reihenfolge prüfen</button> : !z && !still && <div class="loesung"><p>Richtig ist:</p><ol>{f.reihe!.map((x) => <li><Text t={x} /></li>)}</ol></div>}</div>;
}
function Aussage({ f, ab, still }: Kp) {
  const [w, setW] = useState<null | boolean>(null); const nimm = (x: boolean) => { if (w !== null) return; setW(x); ab(x === f.wahr, x ? 'Stimmt' : 'Stimmt nicht'); };
  const k = (x: boolean) => (w === null ? '' : still ? (w === x ? 'gewaehlt' : '') : x === f.wahr ? 'richtig' : w === x ? 'falsch' : 'rest');
  return <div class="aussage"><blockquote><Text t={f.q} /></blockquote><div class="zwei"><button class={`antwort ${k(true)}`} disabled={w !== null} onClick={() => nimm(true)}>Stimmt</button><button class={`antwort ${k(false)}`} disabled={w !== null} onClick={() => nimm(false)}>Stimmt nicht</button></div>{w !== null && !still && f.korrekt && <p class="loesung">Richtig ist: <b><Text t={f.korrekt} /></b></p>}</div>;
}
export function FrageKarte(p: Kp) {
  const { f, still } = p, [r, setR] = useState<null | boolean>(null); const ab = (x: boolean, g: string) => { setR(x); p.ab(x, g); };
  const K = { mc: Mc, luecke: Luecke, reihe: Reihe, fehler: Aussage }[f.art];
  return <div class="frage">{f.art === 'mc' && <h2 class="fq"><Text t={f.q} /></h2>}{f.art === 'reihe' && <h2 class="fq"><Text t={f.q} /></h2>}{f.art === 'luecke' && <h2 class="fq kleiner">Welches Wort fehlt?</h2>}{f.art === 'fehler' && <h2 class="fq kleiner">Stimmt diese Aussage?</h2>}
    <K f={f} ab={ab} still={still} />{r !== null && !still && f.e && <p class={`erklaerung ${r ? 'gut' : 'schlecht'}`} role="status"><b>{r ? 'Richtig.' : 'Nicht richtig.'}</b> <Text t={f.e} /></p>}</div>;
}

/** Eine Übungsrunde: Aufgaben nacheinander, sofortige Rückmeldung, Auswertung am Ende */
export function Runde({ fragen, modus, titel, ende, zurueck, fertigInhalt }: { fragen: Frage[]; modus: string; titel: string; ende?: (e: Ergebnis[]) => void; zurueck: string; fertigInhalt?: (e: Ergebnis[], nochmal: () => void) => ComponentChildren }) {
  const [liste, setListe] = useState(fragen), [i, setI] = useState(0), [e, setE] = useState<Ergebnis[]>([]), [xp, setXp] = useState(0), weiter = useRef<HTMLButtonElement>(null), gemeldet = useRef(false);
  const f = liste[i], beantwortet = e.length > i, fertig = i >= liste.length;
  useEffect(() => { if (beantwortet) weiter.current?.focus({ preventScroll: true }); }, [beantwortet]);
  useEffect(() => { if (fertig && !gemeldet.current && e.length) { gemeldet.current = true; ende?.(e); } }, [fertig]);
  if (!liste.length) return <div class="leer"><h2>Keine Aufgaben</h2><p>Für diese Auswahl gibt es gerade keine Aufgaben.</p><a class="haupt" href={`#${zurueck}`}>Zurück</a></div>;
  if (fertig) {
    const r = e.filter((x) => x.r).length, falsch = e.filter((x) => !x.r).map((x) => x.f), neu = (l: Frage[]) => { gemeldet.current = false; setListe(mische(l)); setE([]); setXp(0); setI(0); };
    return <section class="auswertung"><h1>{r} von {e.length} richtig</h1><Balken w={r / e.length} label="Ergebnis" /><p>{xp > 0 ? `+${xp} XP. ` : ''}{falsch.length ? 'Die falschen Aufgaben sind morgen wieder fällig.' : 'Alles richtig. Die Aufgaben kommen in größeren Abständen wieder.'}</p>
      {fertigInhalt?.(e, () => neu(fragen))}
      <div class="reihe">{falsch.length > 0 && <button class="haupt" onClick={() => neu(falsch)}>Falsche wiederholen</button>}<a class={falsch.length ? 'knopf' : 'haupt'} href={`#${zurueck}`}>Fertig</a></div>
      {falsch.length > 0 && <><h2>Zum Nachlesen</h2><ul class="nachlesen">{e.filter((x) => !x.r).map((x) => <li><p><Text t={x.f.q.replace('____', '…')} /></p><p class="klein">Richtig: <b><Text t={loesungText(x.f)} /></b></p><a href={`#lektion-${x.f.l}`}>Zur Lektion</a></li>)}</ul></>}</section>;
  }
  return <section class="runde"><header><a class="rund" href={`#${zurueck}`} aria-label="Übung beenden"><Icon n="zu" /></a><Balken w={(i + (beantwortet ? 1 : 0)) / liste.length} label={`${titel}: Fortschritt`} /><span class="zaehler">{i + 1} / {liste.length}</span></header>
    <FrageKarte key={`${i}-${f.id}`} f={f} ab={(r, gab) => { const x = antworte(f, r, modus); setXp((v) => v + x); setE((v) => [...v, { f, r, gab }]); }} />
    <footer>{beantwortet && <button ref={weiter} class="haupt gross" onClick={() => setI(i + 1)}>{i + 1 < liste.length ? 'Weiter' : 'Auswertung'}</button>}<div class="reihe klein"><Favorit id={`q:${f.id}`} name="Aufgabe" /><FehlerMelden ort={`Aufgabe ${f.id}: ${f.q.slice(0, 70)}`} /></div></footer></section>;
}
