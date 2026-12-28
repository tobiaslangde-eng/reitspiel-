import { useMemo, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { ABLEITUNGEN, GEBIETE, RHYTHMEN, frequenz, herzachse, kurve, type Ableitung } from '../ekg/modell';
import { antworte } from '../lib/store';
import { mische } from '../lib/lernen';
import { Balken, Icon, Kopf, Quellen, Wahl, zahl } from '../lib/ui';

export function pfad(werte: number[], abtast: number, mmS: number, mmV: number, basis: number): string {
  let d = '', letzt = -9;
  for (let i = 0; i < werte.length; i++) {
    const x = (i / abtast) * mmS, y = basis - werte[i] * mmV;
    if (x - letzt < 0.12) continue; letzt = x;
    d += `${d ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d;
}

/** Ein EKG-Streifen auf Millimeterpapier */
export function Streifen({ werte, abtast, sek, mmS, mmV, hoehe, name, kalibrierung, messbar, mess, setMess }: {
  werte: number[]; abtast: number; sek: number; mmS: number; mmV: number; hoehe: number; name: string; kalibrierung?: boolean;
  messbar?: boolean; mess?: [number, number] | null; setMess?: (m: [number, number] | null) => void;
}) {
  const breite = sek * mmS + (kalibrierung ? 7 : 0), basis = hoehe / 2, svg = useRef<SVGSVGElement>(null), zieh = useRef(false);
  const mmVon = (e: PointerEvent) => { const r = svg.current!.getBoundingClientRect(); return Math.max(0, Math.min(breite, ((e.clientX - r.left) / r.width) * breite)); };
  return <svg ref={svg} class="ekgpapier" viewBox={`0 0 ${breite} ${hoehe}`} width={breite * 3} height={hoehe * 3} role="img" aria-label={`EKG, Ableitung ${name}`} style={{ touchAction: messbar ? 'none' : 'auto' }}
    onPointerDown={messbar ? (e) => { (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId); zieh.current = true; const x = mmVon(e); setMess?.([x, x]); } : undefined}
    onPointerMove={messbar ? (e) => { if (zieh.current && mess) setMess?.([mess[0], mmVon(e)]); } : undefined}
    onPointerUp={messbar ? () => { zieh.current = false; } : undefined}>
    <defs><pattern id={`f${name}`} width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="none" /><path d="M0 1h5M0 2h5M0 3h5M0 4h5M1 0v5M2 0v5M3 0v5M4 0v5" stroke="var(--ekgfein)" stroke-width=".12" /><path d="M0 0h5M0 0v5" stroke="var(--ekggrob)" stroke-width=".25" /></pattern></defs>
    <rect width={breite} height={hoehe} fill={`url(#f${name})`} />
    {kalibrierung && <path d={`M1 ${basis}h2v${-mmV}h2v${mmV}h2`} fill="none" stroke="var(--ekglinie)" stroke-width=".35" />}
    <g transform={kalibrierung ? 'translate(7 0)' : undefined}><path d={pfad(werte, abtast, mmS, mmV, basis)} fill="none" stroke="var(--ekglinie)" stroke-width=".35" stroke-linejoin="round" /></g>
    <text x="1.6" y="4.8" font-size="5.2" fill="var(--ekglinie)" font-weight="600">{name}</text>
    {mess && <g><rect x={Math.min(mess[0], mess[1])} y="0" width={Math.abs(mess[1] - mess[0])} height={hoehe} fill="var(--akzent)" opacity=".16" /><path d={`M${mess[0]} 0v${hoehe}M${mess[1]} 0v${hoehe}`} stroke="var(--akzent)" stroke-width=".3" /></g>}
  </svg>;
}

const SCHRITTE = [
  { f: 'Frequenz', h: 'Zähle die R-Zacken in sechs Sekunden und nimm mal zehn, oder teile 300 durch die Zahl großer Kästchen zwischen zwei R-Zacken.' },
  { f: 'Rhythmus', h: 'Sind die RR-Abstände gleich? Unregelmäßig ohne erkennbares Muster spricht für Vorhofflimmern.' },
  { f: 'P-Welle', h: 'Kommt vor jedem QRS genau eine P-Welle, und ist sie in II positiv?' },
  { f: 'PQ-Zeit', h: 'Vom Beginn der P-Welle bis zum Beginn des QRS. Normal 0,12 bis 0,20 s (drei bis fünf kleine Kästchen).' },
  { f: 'QRS-Breite', h: 'Normal unter 0,12 s (drei kleine Kästchen). Breiter heißt: Erregung läuft nicht über das Reizleitungssystem.' },
  { f: 'Lagetyp', h: 'Aus den Nettoausschlägen in I und aVF. Überwiegend positiv in beiden: Indifferenz- bis Steiltyp.' },
  { f: 'ST-Strecke', h: 'Liegt sie auf der Höhe der TP-Linie? Hebungen und Senkungen immer in benachbarten Ableitungen zusammen beurteilen.' },
  { f: 'T-Welle', h: 'Normal gleichgerichtet mit dem QRS, in aVR negativ. Spitz und hoch: an Kalium denken.' },
  { f: 'QT-Zeit', h: 'Frequenzabhängig. Faustregel: QT sollte kürzer als der halbe RR-Abstand sein.' },
];

export function EkgSeite({ arg, ix }: SeitenProps) {
  const [id, setId] = useState(RHYTHMEN.some((r) => r.id === arg) ? arg : 'sinus');
  const [modus, setModus] = useState<'ueben' | 'befunden' | 'quiz'>('ueben');
  const [mmS, setMmS] = useState(25), [mmV, setMmV] = useState(10), [mess, setMess] = useState<[number, number] | null>(null);
  const [offen, setOffen] = useState<number[]>([]), [gross, setGross] = useState<Ableitung | null>(null);
  const r = RHYTHMEN.find((x) => x.id === id)!;
  const abtast = 250;
  const daten = useMemo(() => Object.fromEntries(ABLEITUNGEN.map((a) => [a, kurve(r, a, 10, abtast)])) as Record<Ableitung, number[]>, [id]);
  const f = useMemo(() => frequenz(daten.II, abtast), [daten]);
  const flaeche = (a: Ableitung) => { const w = daten[a].slice(0, abtast * 6); return w.reduce((s, v) => s + v, 0) / w.length; };
  const achse = herzachse(flaeche('I'), flaeche('aVF'));
  const messzeit = mess ? (Math.abs(mess[1] - mess[0]) / mmS) * 1000 : 0;
  return <div class="ekgseite">
    <Kopf nr="Klinik · Elektrokardiografie" titel="EKG-Trainer" zurueck={['klinik', 'Klinik']} text="Zwölf Ableitungen, erzeugt aus einem Vektormodell des Herzens. Alle Kurven sind berechnet, keine Patientenaufzeichnungen." />
    <Wahl name="Modus" klasse="breit" wert={modus} optionen={[['ueben', 'Ansehen'], ['befunden', 'Systematisch befunden'], ['quiz', 'Erkennen üben']]} setze={(m) => { setModus(m); setOffen([]); }} />
    {modus === 'quiz' ? <Quiz /> : <div class="ekglayout">
      <div class="ekgpapierbox">
        <div class="ekgzwoelf">{(['I', 'aVR', 'V1', 'V4', 'II', 'aVL', 'V2', 'V5', 'III', 'aVF', 'V3', 'V6'] as Ableitung[]).map((a) => <button class="ekgzelle" aria-label={`Ableitung ${a} vergrößern`} onClick={() => setGross(gross === a ? null : a)}>
          <Streifen werte={daten[a].slice(0, abtast * 2.5)} abtast={abtast} sek={2.5} mmS={mmS} mmV={mmV} hoehe={26} name={a} kalibrierung />
        </button>)}</div>
        <div class="ekgrhythmus">
          <Streifen werte={daten.II} abtast={abtast} sek={10} mmS={mmS} mmV={mmV} hoehe={28} name="II" kalibrierung messbar mess={mess} setMess={setMess} />
        </div>
        <div class="ekgwerk">
          <Wahl name="Papiergeschwindigkeit" wert={mmS} optionen={[[25, '25 mm/s'], [50, '50 mm/s']]} setze={setMmS} />
          <Wahl name="Verstärkung" wert={mmV} optionen={[[5, '5 mm/mV'], [10, '10 mm/mV'], [20, '20 mm/mV']]} setze={setMmV} />
          <p class="klein">Ziehe im unteren Streifen mit der Maus oder dem Finger, um zu messen.</p>
          {mess && <p class="ekgmessung"><b>{zahl(messzeit, 0)} ms</b> ({zahl(messzeit / 1000, 2)} s){messzeit > 150 && <> entspricht <b>{zahl(60000 / messzeit, 0)}/min</b></>} <button class="link" onClick={() => setMess(null)}>zurücksetzen</button></p>}
        </div>
        {gross && <div class="ekggross"><Streifen werte={daten[gross].slice(0, abtast * 5)} abtast={abtast} sek={5} mmS={mmS} mmV={mmV} hoehe={30} name={gross} kalibrierung /><button class="knopf" onClick={() => setGross(null)}>Zuklappen</button></div>}
      </div>
      <aside class="ekgseite-rechts">
        {modus === 'ueben' ? <>
          <h2>Rhythmus wählen</h2>
          <ul class="ekgliste">{RHYTHMEN.map((x) => <li><button aria-pressed={x.id === id} onClick={() => { setId(x.id); setMess(null); setOffen([]); }}><b>{x.titel}</b><small>{x.kurz}</small></button></li>)}</ul>
          <section class="ekgbefund">
            <h2>{r.titel}</h2>
            <dl><dt>Messwerte aus dieser Kurve</dt><dd>{f.hf ? <>Frequenz {f.hf}/min, {f.regelmaessig ? 'regelmäßig' : 'unregelmäßig'}. Lagetyp: {achse.typ} ({achse.grad}°).</> : 'Keine Kammerkomplexe abgrenzbar.'}</dd>
              <dt>Befund</dt><dd>{r.befund}</dd>
              <dt>Was dahintersteckt</dt><dd>{r.erklaerung}</dd>
              <dt>Erste Maßnahmen</dt><dd>{r.sofort}</dd></dl>
            <Quellen k={r.quelle} ix={ix} />
            <p class="reihe"><a class="knopf" href="#koerper-erregung"><Icon n="herz" s={18} />Erregungsleitung am 3D-Herz</a><a class="knopf" href="#lektion-herz-ekg">Lektion „Das EKG verstehen“</a></p>
          </section>
        </> : <>
          <h2>Schritt für Schritt befunden</h2>
          <p class="klein">Arbeite die neun Punkte der Reihe nach ab und vergleiche dann mit der Auflösung. Die Reihenfolge ist immer dieselbe, damit nichts übersehen wird.</p>
          <ol class="ekgschritte">{SCHRITTE.map((s, i) => <li><button class="kschalt" aria-expanded={offen.includes(i)} onClick={() => setOffen(offen.includes(i) ? offen.filter((x) => x !== i) : [...offen, i])}><span>{i + 1}. {s.f}</span><Icon n={offen.includes(i) ? 'minus' : 'plus'} s={16} /></button>{offen.includes(i) && <p>{s.h}</p>}</li>)}</ol>
          <div class="reihe"><button class="haupt" onClick={() => setOffen(SCHRITTE.map((_, i) => i))}>Alle Hinweise zeigen</button><button class="knopf" onClick={() => setOffen([])}>Zuklappen</button></div>
          <details class="ekgaufloesung"><summary>Auflösung für diese Kurve</summary><p><b>Messwerte:</b> {f.hf ? `${f.hf}/min, ${f.regelmaessig ? 'regelmäßig' : 'unregelmäßig'}, ${achse.typ}` : 'keine Kammerkomplexe'}</p><p><b>Befund:</b> {r.befund}</p><p>{r.erklaerung}</p><p><b>Erste Maßnahmen:</b> {r.sofort}</p><Quellen k={r.quelle} ix={ix} /></details>
          <h2>Kurve wechseln</h2>
          <ul class="ekgliste knapp">{RHYTHMEN.map((x) => <li><button aria-pressed={x.id === id} onClick={() => { setId(x.id); setOffen([]); setMess(null); }}>{x.titel}</button></li>)}</ul>
        </>}
        <section class="ekggebiete"><h2>Welche Ableitung zeigt wohin?</h2><dl>{Object.entries(GEBIETE).map(([k, g]) => <><dt>{k.replace(/,/g, ', ')}</dt><dd>{g.wand}. Versorgung: {g.gefaess}.</dd></>)}</dl>
          <p class="klein">Die Zuordnung ist eine Faustregel. Der Versorgungstyp der Kranzgefäße ist von Mensch zu Mensch verschieden.</p></section>
      </aside>
    </div>}
  </div>;
}

function Quiz() {
  const [runde, setRunde] = useState(() => mische(RHYTHMEN).slice(0, 8));
  const [i, setI] = useState(0), [w, setW] = useState<string | null>(null), [erg, setErg] = useState<boolean[]>([]);
  const r = runde[i];
  const wahl = useMemo(() => (r ? mische([r, ...mische(RHYTHMEN.filter((x) => x.id !== r.id)).slice(0, 3)]) : []), [r]);
  const daten = useMemo(() => (r ? { II: kurve(r, 'II', 6, 250), V2: kurve(r, 'V2', 6, 250), aVF: kurve(r, 'aVF', 6, 250) } : null), [r]);
  if (!r || !daten) {
    const n = erg.filter(Boolean).length;
    return <section class="auswertung"><h1>{n} von {erg.length} richtig erkannt</h1><Balken w={erg.length ? n / erg.length : 0} label="Ergebnis" />
      <div class="reihe"><button class="haupt" onClick={() => { setRunde(mische(RHYTHMEN).slice(0, 8)); setI(0); setW(null); setErg([]); }}>Neue Runde</button></div></section>;
  }
  const richtig = w === r.id;
  return <section class="ekgquiz">
    <p class="zaehler">Fall {i + 1} von {runde.length}</p>
    <Streifen werte={daten.II} abtast={250} sek={6} mmS={25} mmV={10} hoehe={26} name="II" kalibrierung />
    <Streifen werte={daten.V2} abtast={250} sek={6} mmS={25} mmV={10} hoehe={26} name="V2" kalibrierung />
    <Streifen werte={daten.aVF} abtast={250} sek={6} mmS={25} mmV={10} hoehe={26} name="aVF" kalibrierung />
    <h2>Welcher Rhythmus oder Befund ist das?</h2>
    <ol class="antworten eng">{wahl.map((x, n) => <li><button class={`antwort ${!w ? '' : x.id === r.id ? 'richtig' : w === x.id ? 'falsch' : 'rest'}`} disabled={!!w} onClick={() => { setW(x.id); const ok = x.id === r.id; setErg([...erg, ok]); antworte({ id: `ekg:${r.id}`, m: 'herz', st: 3 }, ok, 'ekg'); }}>
      <span class="nr">{n + 1}</span><span>{x.titel}{w && x.id === r.id && <small>{x.befund}</small>}</span></button></li>)}</ol>
    {w && <div class="ekgloesung"><p>{richtig ? 'Richtig.' : 'Nicht ganz.'} {r.erklaerung}</p><p><b>Erste Maßnahmen:</b> {r.sofort}</p>
      <button class="haupt" onClick={() => { setI(i + 1); setW(null); }}>{i + 1 < runde.length ? 'Nächster Fall' : 'Auswertung'}</button></div>}
  </section>;
}
