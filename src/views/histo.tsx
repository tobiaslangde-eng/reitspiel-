import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { hole } from '../lib/daten';
import { GEWEBE, male, type Marke } from '../histo/zeichnen';
import { Icon, Kopf, Quellen, Wahl, zahl } from '../lib/ui';
import { antworte } from '../lib/store';

interface Gewebe { k: string; name: string; lat: string; gruppe: string; merkmale: string; vorkommen: string; funktion: string; klinik: string; q: string }
const GRUPPEN: [string, string][] = [['epithel', 'Epithelgewebe'], ['binde', 'Binde- und Fettgewebe'], ['stuetz', 'Stützgewebe'], ['muskel', 'Muskelgewebe'], ['nerven', 'Nervengewebe'], ['blut', 'Blut'], ['organ', 'Organgewebe']];
const STUFEN: [number, string][] = [[1, 'Übersicht'], [2, 'mittlere Vergrößerung'], [4, 'starke Vergrößerung']];
const BREITE = 1520, HOEHE = 1120, SICHT_B = 760, SICHT_H = 560;

export function HistoSeite({ arg, ix }: SeitenProps) {
  const [liste, setListe] = useState<Gewebe[] | null>(null), [fehler, setFehler] = useState('');
  const [k, setK] = useState(arg && arg !== 'quiz' ? arg : 'plattenepithel');
  const [modus, setModus] = useState<'mikroskop' | 'quiz'>(arg === 'quiz' ? 'quiz' : 'mikroskop');
  useEffect(() => { hole<Gewebe[]>('daten/histologie.json').then(setListe, (e) => setFehler(e.message)); }, []);
  if (fehler) return <div class="leer"><h2>Gewebe nicht geladen</h2><p>{fehler}</p></div>;
  if (!liste) return <div class="laden" role="status">Präparate werden vorbereitet</div>;
  const g = liste.find((x) => x.k === k) ?? liste[0];
  return <div class="histoseite">
    <Kopf nr="Klinik · Mikroskopie" titel="Histologie-Labor" zurueck={['klinik', 'Klinik']} text="Achtzehn Gewebe unter dem virtuellen Mikroskop: vergrößern, den Ausschnitt verschieben, Strukturen beschriften lassen und erkennen üben." />
    <p class="hinweis"><Icon n="info" s={20} /><span>Die Schnittbilder sind im Browser gezeichnet und keine Fotografien echter Präparate. Sie geben Bauprinzip und Anordnung wieder, nicht das Aussehen unter einem bestimmten Mikroskop, und sie sind nicht maßstabsgetreu. Die Farben folgen der üblichen Hämatoxylin-Eosin-Färbung: Zellkerne blauviolett, Zytoplasma und Fasern rosa.</span></p>
    <Wahl name="Bereich" klasse="breit" wert={modus} optionen={[['mikroskop', 'Mikroskopieren'], ['quiz', 'Erkennen üben']]} setze={setModus} />
    {modus === 'mikroskop' ? <Mikroskopieren liste={liste} g={g} setK={setK} ix={ix} /> : <Quiz liste={liste} ix={ix} />}
  </div>;
}

function Mikroskopieren({ liste, g, setK, ix }: { liste: Gewebe[]; g: Gewebe; setK: (k: string) => void; ix: SeitenProps['ix'] }) {
  const [z, setZ] = useState(2), [namen, setNamen] = useState(true);
  const [pan, setPan] = useState({ x: (BREITE - SICHT_B) / 2, y: (HOEHE - SICHT_H) / 2 });
  const sicht = useRef<HTMLCanvasElement>(null), zieh = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [marken, setMarken] = useState<Marke[]>([]);
  const off = useMemo(() => { const c = document.createElement('canvas'); c.width = BREITE; c.height = HOEHE; return c; }, []);
  useEffect(() => {
    const ctx = off.getContext('2d'); if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, BREITE, HOEHE); ctx.scale(z, z);
    const m = male(ctx, g.k, BREITE / z, HOEHE / z, 7);
    const mm = m.map((x) => ({ ...x, x: x.x * z, y: x.y * z }));
    setMarken(mm);
    // Ausschnitt so wählen, dass die beschrifteten Stellen im Blick sind
    const mx = mm.length ? mm.reduce((a, b) => a + b.x, 0) / mm.length : BREITE / 2;
    const my = mm.length ? mm.reduce((a, b) => a + b.y, 0) / mm.length : HOEHE / 2;
    setPan({ x: Math.max(0, Math.min(BREITE - SICHT_B, mx - SICHT_B / 2)), y: Math.max(0, Math.min(HOEHE - SICHT_H, my - SICHT_H / 2)) });
  }, [g.k, z]);
  useEffect(() => {
    const c = sicht.current, ctx = c?.getContext('2d'); if (!c || !ctx) return;
    ctx.clearRect(0, 0, SICHT_B, SICHT_H);
    ctx.drawImage(off, pan.x, pan.y, SICHT_B, SICHT_H, 0, 0, SICHT_B, SICHT_H);
  }, [pan, marken, off]);
  const start = (e: PointerEvent) => { zieh.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const zug = (e: PointerEvent) => {
    const d = zieh.current; if (!d) return;
    const f = SICHT_B / (sicht.current?.getBoundingClientRect().width || SICHT_B);
    setPan({ x: Math.max(0, Math.min(BREITE - SICHT_B, d.px - (e.clientX - d.x) * f)), y: Math.max(0, Math.min(HOEHE - SICHT_H, d.py - (e.clientY - d.y) * f)) });
  };
  const halt = () => { zieh.current = null; };
  const tasten = (e: KeyboardEvent) => {
    const s = 60, d: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
    const v = d[e.key]; if (!v) return; e.preventDefault();
    setPan((p) => ({ x: Math.max(0, Math.min(BREITE - SICHT_B, p.x + v[0])), y: Math.max(0, Math.min(HOEHE - SICHT_H, p.y + v[1])) }));
  };
  return <div class="histolayout">
    <nav class="histoliste" aria-label="Gewebe">{GRUPPEN.map(([gr, t]) => {
      const teil = liste.filter((x) => x.gruppe === gr); if (!teil.length) return null;
      return <section><h3>{t}</h3><ul>{teil.map((x) => <li><button aria-pressed={x.k === g.k} onClick={() => setK(x.k)}>{x.name}</button></li>)}</ul></section>;
    })}</nav>
    <div class="histohaupt">
      <div class="histowerk">
        <Wahl name="Vergrößerung" wert={String(z)} optionen={STUFEN.map(([v, t]) => [String(v), t] as [string, string])} setze={(v) => setZ(Number(v))} />
        <button class="knopf" aria-pressed={namen} onClick={() => setNamen(!namen)}><Icon n={namen ? "auge" : "augezu"} s={18} />Beschriftung</button>
      </div>
      <div class="histofeld">
        <canvas ref={sicht} width={SICHT_B} height={SICHT_H} onPointerDown={start} onPointerMove={zug} onPointerUp={halt} onPointerCancel={halt} onKeyDown={tasten} tabIndex={0}
          role="img" aria-label={`Schnittbild: ${g.name}. ${g.merkmale}`} />
        {namen && marken.map((m) => {
          const x = m.x - pan.x, y = m.y - pan.y;
          if (x < 10 || x > SICHT_B - 10 || y < 10 || y > SICHT_H - 10) return null;
          return <span class="hmarke" style={{ left: `${(x / SICHT_B) * 100}%`, top: `${(y / SICHT_H) * 100}%` }}><i /><b>{m.t}</b></span>;
        })}
      </div>
      <p class="klein">Zum Verschieben das Bild ziehen oder die Pfeiltasten benutzen. Gezeigter Ausschnitt: {zahl((SICHT_B / BREITE) * 100, 0)} Prozent der Fläche des Präparats.</p>
      <article class="histotext">
        <h2>{g.name}</h2><p class="lat">{g.lat}</p>
        <h3>Woran man es erkennt</h3><p>{g.merkmale}</p>
        <h3>Wo es vorkommt</h3><p>{g.vorkommen}</p>
        <h3>Wozu es dient</h3><p>{g.funktion}</p>
        <h3>Klinischer Bezug</h3><p>{g.klinik}</p>
        <Quellen k={g.q} ix={ix} />
      </article>
    </div>
  </div>;
}

function Quiz({ liste, ix }: { liste: Gewebe[]; ix: SeitenProps['ix'] }) {
  const [runde, setRunde] = useState(0), [wahl, setWahl] = useState(''), [treffer, setTreffer] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const aufgabe = useMemo(() => {
    const r = (n: number) => Math.floor(((Math.sin((runde + 1) * 9999.1) * 43758.5453) % 1 + 1) / 2 * n);
    const ziel = liste[(r(liste.length) + runde * 3) % liste.length];
    const andere = liste.filter((x) => x.k !== ziel.k && x.gruppe === ziel.gruppe).concat(liste.filter((x) => x.gruppe !== ziel.gruppe));
    const optionen = [ziel, andere[(runde * 5) % 4], andere[(runde * 7 + 1) % 6], andere[(runde * 11 + 2) % 8]].filter((x, i, a) => x && a.findIndex((y) => y.k === x.k) === i);
    return { ziel, optionen: optionen.sort((a, b) => (a.k + runde).localeCompare(b.k + runde)) };
  }, [runde, liste]);
  useEffect(() => {
    const c = canvas.current, ctx = c?.getContext('2d'); if (!c || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.scale(2, 2);
    male(ctx, aufgabe.ziel.k, c.width / 2, c.height / 2, 11 + runde);
  }, [aufgabe]);
  const pruefe = (k: string) => {
    if (wahl) return;
    setWahl(k); const ok = k === aufgabe.ziel.k; if (ok) setTreffer((t) => t + 1);
    antworte({ id: `histo:${aufgabe.ziel.k}`, m: 'zelle', st: 2 }, ok, 'histo');
  };
  return <div class="histoquiz">
    <p>Welches Gewebe ist das? <b>{treffer}</b> von {runde + (wahl ? 1 : 0)} richtig.</p>
    <canvas ref={canvas} width={700} height={460} role="img" aria-label="Unbekanntes Schnittbild" />
    <ul class="dxliste">{aufgabe.optionen.map((o) => <li><button class={`antwort ${wahl ? (o.k === aufgabe.ziel.k ? 'richtig' : wahl === o.k ? 'falsch' : '') : ''}`} disabled={!!wahl} onClick={() => pruefe(o.k)}>{o.name}</button></li>)}</ul>
    {wahl && <div class="histoaufloesung">
      <p class={wahl === aufgabe.ziel.k ? 'tgut' : 'tschlecht'}><b>{wahl === aufgabe.ziel.k ? 'Richtig.' : `Es war: ${aufgabe.ziel.name}.`}</b></p>
      <p>{aufgabe.ziel.merkmale}</p>
      <Quellen k={aufgabe.ziel.q} ix={ix} />
      <button class="haupt" onClick={() => { setRunde(runde + 1); setWahl(''); }}>Nächstes Präparat</button>
    </div>}
  </div>;
}

export const HISTO_IDS = Object.keys(GEWEBE);
