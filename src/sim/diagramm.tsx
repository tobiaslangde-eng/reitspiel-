// Gemeinsame Diagrammbausteine: Linien, Referenzlinien, Fadenkreuz mit Tooltip, Tabellenansicht.
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { zahl } from '../lib/ui';
export const FARBEN = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
export interface Serie { name: string; werte: number[]; einheit?: string; k?: number; flaeche?: boolean; gestrichelt?: boolean }
export interface Marke { bei: number; text: string; achse?: 'x' | 'y' }
interface P { x: number[]; serien: Serie[]; xtitel: string; ytitel: string; ymin?: number; ymax?: number; marken?: Marke[]; xformat?: (n: number) => string; hoehe?: number; farbe0?: number }
const nett = (lo: number, hi: number, n = 5) => { const roh = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(roh)), s = [1, 2, 2.5, 5, 10].find((x) => x * p >= roh)! * p; return { s, lo: Math.floor(lo / s) * s, hi: Math.ceil(hi / s) * s }; };
export function Diagramm({ x, serien, xtitel, ytitel, ymin, ymax, marken = [], xformat = (n) => zahl(n, n < 10 && n % 1 !== 0 ? 1 : 0), hoehe = 260, farbe0 = 0 }: P) {
  const [tab, setTab] = useState(false), [hov, setHov] = useState(-1), id = useId(), svg = useRef<SVGSVGElement>(null), huelle = useRef<HTMLDivElement>(null), [breit, setBreit] = useState(680);
  // Die Zeichenfläche folgt der echten Breite, damit die Beschriftung überall gleich groß bleibt
  useEffect(() => { const e = huelle.current!; const ro = new ResizeObserver(() => setBreit(Math.max(300, Math.round(e.clientWidth || 680)))); ro.observe(e); return () => ro.disconnect(); }, []);
  const schmal = breit < 460, W = breit, H = schmal ? Math.round(hoehe * 0.92) : hoehe, L = schmal ? 42 : 56, R = schmal ? 10 : 16, T = 14, B = 38, alle = serien.flatMap((s) => s.werte).filter((v) => isFinite(v));
  const yl = marken.filter((m) => m.achse !== 'x').map((m) => m.bei), skala = nett(Math.min(ymin ?? Infinity, ...alle, ...yl), Math.max(ymax ?? -Infinity, ...alle, ...yl));
  const y0 = ymin ?? skala.lo, y1 = ymax ?? skala.hi, x0 = x[0], x1 = x[x.length - 1];
  const px = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R), py = (v: number) => T + (1 - (Math.min(y1, Math.max(y0, v)) - y0) / (y1 - y0 || 1)) * (H - T - B);
  const ticks = []; for (let v = skala.lo; v <= y1 + 1e-9; v += skala.s) if (v >= y0 - 1e-9) ticks.push(v);
  const pfad = (s: Serie) => s.werte.map((v, i) => `${i && isFinite(s.werte[i - 1]) ? 'L' : 'M'}${px(x[i]).toFixed(1)} ${py(v).toFixed(1)}`).join('');
  const bewege = (e: PointerEvent | FocusEvent) => { const r = svg.current!.getBoundingClientRect(), cx = 'clientX' in e ? e.clientX : r.left + r.width / 2, v = ((cx - r.left) / r.width) * W; let b = 0, d = 1e9; x.forEach((xv, i) => { const q = Math.abs(px(xv) - v); if (q < d) { d = q; b = i; } }); setHov(b); };
  const eins = (s: Serie) => (s.einheit ? ` ${s.einheit}` : '');
  if (tab) return <div class="dia" ref={huelle}><div class="tabelle"><table><caption>{ytitel} über {xtitel}</caption><thead><tr><th>{xtitel}</th>{serien.map((s) => <th>{s.name}{s.einheit ? ` (${s.einheit})` : ''}</th>)}</tr></thead><tbody>{x.map((xv, i) => <tr><td>{xformat(xv)}</td>{serien.map((s) => <td>{isFinite(s.werte[i]) ? zahl(s.werte[i], s.k ?? 1) : '–'}</td>)}</tr>)}</tbody></table></div><button class="link" onClick={() => setTab(false)}>Diagramm zeigen</button></div>;
  return <div class="dia" ref={huelle}><svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${ytitel} über ${xtitel}. ${serien.map((s) => `${s.name}: von ${zahl(s.werte[0], s.k ?? 1)} bis ${zahl(s.werte[s.werte.length - 1], s.k ?? 1)}${eins(s)}`).join('. ')}`} tabIndex={0} onPointerMove={bewege} onPointerLeave={() => setHov(-1)} onFocus={bewege} onBlur={() => setHov(-1)} onKeyDown={(e) => { if (e.key === 'ArrowRight') setHov(Math.min(x.length - 1, (hov < 0 ? -1 : hov) + 1)); if (e.key === 'ArrowLeft') setHov(Math.max(0, (hov < 0 ? 1 : hov) - 1)); }}>
    {ticks.map((v) => <g><line x1={L} x2={W - R} y1={py(v)} y2={py(v)} class="dgrid" /><text x={L - 8} y={py(v) + 4} text-anchor="end" class="dachse">{zahl(v, skala.s < 1 ? (skala.s < 0.1 ? 2 : 1) : 0)}</text></g>)}
    <text x={4} y={11} class="dachse">{ytitel}</text><text x={W - R} y={H - 6} text-anchor="end" class="dachse">{xtitel}</text>
    {(schmal ? [x0, x1] : [x0, (x0 + x1) / 2, x1]).map((v) => <text x={px(v)} y={H - 20} text-anchor={v === x0 ? 'start' : v === x1 ? 'end' : 'middle'} class="dachse">{xformat(v)}</text>)}
    {marken.map((m) => m.achse === 'x' ? <g><line x1={px(m.bei)} x2={px(m.bei)} y1={T} y2={H - B} class="dref" /><text x={px(m.bei) + 5} y={T + 12} class="dachse">{m.text}</text></g> : <g><line x1={L} x2={W - R} y1={py(m.bei)} y2={py(m.bei)} class="dref" /><text x={W - R} y={py(m.bei) - 5} text-anchor="end" class="dachse">{m.text}</text></g>)}
    {serien.map((s, i) => s.flaeche && <path d={`${pfad(s)}L${px(x[x.length - 1])} ${py(y0)}L${px(x0)} ${py(y0)}Z`} fill={FARBEN[(i + farbe0) % 6]} opacity=".1" />)}
    {serien.map((s, i) => <path d={pfad(s)} fill="none" stroke={FARBEN[(i + farbe0) % 6]} stroke-width="2" stroke-linejoin="round" stroke-dasharray={s.gestrichelt ? '6 4' : undefined} />)}
    {hov >= 0 && <g><line x1={px(x[hov])} x2={px(x[hov])} y1={T} y2={H - B} class="dkreuz" />{serien.map((s, i) => isFinite(s.werte[hov]) && <circle cx={px(x[hov])} cy={py(s.werte[hov])} r="4" fill={FARBEN[(i + farbe0) % 6]} stroke="var(--grund)" stroke-width="2" />)}</g>}</svg>
    {hov >= 0 && <div class="dtip" style={{ left: `${(px(x[hov]) / W) * 100}%` }}><b>{xtitel} {xformat(x[hov])}</b>{serien.map((s, i) => <span><i style={{ background: FARBEN[(i + farbe0) % 6] }} />{s.name}: {isFinite(s.werte[hov]) ? `${zahl(s.werte[hov], s.k ?? 1)}${eins(s)}` : '–'}</span>)}</div>}
    <div class="dfuss">{serien.length > 1 && <ul class="legende">{serien.map((s, i) => <li><i style={{ background: FARBEN[(i + farbe0) % 6] }} />{s.name}</li>)}</ul>}<button class="link" onClick={() => setTab(true)} aria-describedby={id}>Als Tabelle</button><span class="nurleser" id={id}>Zeigt dieselben Daten als Zahlentabelle</span></div></div>;
}
export function Regler({ name, wert, min, max, schritt = 1, einheit, setze, k = 0, norm }: { name: string; wert: number; min: number; max: number; schritt?: number; einheit: string; setze: (n: number) => void; k?: number; norm?: [number, number] }) {
  const aus = norm && (wert < norm[0] || wert > norm[1]);
  return <label class="regler"><span class="rkopf">{name}<b class={aus ? 'ausserhalb' : ''}>{zahl(wert, k)} {einheit}</b></span><input type="range" min={min} max={max} step={schritt} value={wert} onInput={(e) => setze(+e.currentTarget.value)} aria-valuetext={`${zahl(wert, k)} ${einheit}`} />{norm && <small>{aus ? 'außerhalb des Normbereichs' : 'im Normbereich'} ({zahl(norm[0], k)}–{zahl(norm[1], k)} {einheit})</small>}</label>;
}
export const Werte = ({ kinder }: { kinder: [string, string, string?][] }) => <dl class="simwerte">{kinder.map(([t, v, u]) => <div><dt>{t}</dt><dd>{v}{u && <small> {u}</small>}</dd></div>)}</dl>;
export const Kasten = ({ titel, children }: { titel: string; children: ComponentChildren }) => <section class="simkasten"><h3>{titel}</h3>{children}</section>;
