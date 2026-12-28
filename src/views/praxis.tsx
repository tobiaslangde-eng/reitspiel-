import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { hole } from '../lib/daten';
import { mische } from '../lib/lernen';
import { aendere, antworte, gibXp, usePr } from '../lib/store';
import { Balken, Icon, Kopf, Text, zahl } from '../lib/ui';
import { tag } from '../lib/lernen';
import { RHYTHMEN, kurve } from '../ekg/modell';
import { Streifen } from './ekg';
import { GEWEBE_IDS, male } from '../histo/zeichnen';
import type { Fall as PatientFall } from '../patient/typen';

/**
 * Praktische Prüfung an Stationen. Jede Station zeigt einen Befund aus einem der
 * Labore (EKG, Labor, Mikroskop, Patientenfall) und verlangt eine Entscheidung.
 * Die Aufgaben entstehen bei jedem Start neu aus den vorhandenen Daten.
 */
interface LaborWert { k: string; name: string; einheit: string; m: string; w: string; gruppe: string }
interface LaborFall { id: string; titel: string; person: string; klinik: string; v: Record<string, string>; auff: string[]; dx: string; deutung: string }
interface Gewebe { k: string; name: string; gruppe: string; merkmale: string }

type Art = 'ekg' | 'labor' | 'histo' | 'fall';
interface Station {
  art: Art; id: string; frage: string; optionen: string[]; richtig: string; erklaerung: string;
  ekg?: { werte: number[]; abtast: number };
  labor?: { f: LaborFall; werte: LaborWert[] };
  histo?: string;
  fall?: { kopf: string; text: string; vital: string };
}
const ART_NAME: Record<Art, string> = { ekg: 'EKG', labor: 'Labor', histo: 'Mikroskop', fall: 'Einsatzfall' };
const uhr = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Das Mikroskopbild einer Station, in der Prüfung ohne Beschriftung */
function Praeparat({ k }: { k: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const e = c.current; if (!e) return; const ctx = e.getContext('2d'); if (ctx) male(ctx, k, e.width, e.height, 11); }, [k]);
  return <canvas ref={c} width={640} height={420} class="pxbild" aria-label="Mikroskopisches Präparat, HE-Färbung, prozedural berechnet" />;
}

function baueStationen(n: number, labor: { werte: LaborWert[]; faelle: LaborFall[] }, gewebe: Gewebe[], faelle: PatientFall[]): Station[] {
  const aus: Station[] = [];
  const andere = <T,>(liste: T[], ohne: (x: T) => boolean, wie: number) => mische(liste.filter((x) => !ohne(x))).slice(0, wie);
  // Die Stationen gleichmäßig auf die vier Arten verteilen, der Rest geht an die ersten
  const anzahl = (k: number) => Math.floor(n / 4) + (n % 4 > k ? 1 : 0);

  // EKG-Stationen: Rhythmus aus Ableitung II erkennen
  for (const r of mische(RHYTHMEN).slice(0, anzahl(0))) {
    const falsche = andere(RHYTHMEN, (x) => x.id === r.id, 3).map((x) => x.titel);
    aus.push({
      art: 'ekg', id: `ekg:${r.id}`, frage: 'Welcher Rhythmus liegt vor?',
      optionen: mische([r.titel, ...falsche]), richtig: r.titel, erklaerung: `${r.befund} ${r.sofort}`,
      ekg: { werte: kurve(r, 'II', 6, 400), abtast: 400 },
    });
  }
  // Laborstationen: Befundkonstellation deuten
  for (const f of mische(labor.faelle).slice(0, anzahl(1))) {
    const falsche = andere(labor.faelle, (x) => x.id === f.id, 3).map((x) => x.dx);
    aus.push({
      art: 'labor', id: `labor:${f.id}`, frage: 'Welche Deutung passt zu Klinik und Werten?',
      optionen: mische([f.dx, ...falsche]), richtig: f.dx, erklaerung: f.deutung,
      labor: { f, werte: labor.werte },
    });
  }
  // Mikroskopstationen: Gewebe erkennen
  for (const g of mische(gewebe.filter((x) => GEWEBE_IDS.includes(x.k))).slice(0, anzahl(2))) {
    const falsche = andere(gewebe, (x) => x.k === g.k, 3).map((x) => x.name);
    aus.push({
      art: 'histo', id: `histo:${g.k}`, frage: 'Welches Gewebe ist zu sehen?',
      optionen: mische([g.name, ...falsche]), richtig: g.name, erklaerung: g.merkmale, histo: g.k,
    });
  }
  // Fallstationen: Verdachtsdiagnose aus Meldebild, erstem Eindruck und Vitalwerten
  for (const f of mische(faelle).slice(0, Math.max(anzahl(3), n - aus.length))) {
    const v = f.start;
    aus.push({
      art: 'fall', id: `fall:${f.id}`, frage: 'Welcher Verdacht steht im Vordergrund?',
      optionen: mische(f.diagnosen.slice(0, 4).includes(f.richtig) ? f.diagnosen.slice(0, 4) : [f.richtig, ...f.diagnosen.filter((d) => d !== f.richtig).slice(0, 3)]),
      richtig: f.richtig, erklaerung: f.debrief.patho,
      fall: {
        kopf: `${f.geschlecht === 'm' ? 'Mann' : 'Frau'}, ${f.alter} Jahre`, text: `${f.melde} ${f.ersterEindruck}`,
        vital: `Puls ${v.hf || 0}/min, Blutdruck ${v.sys}/${v.dia} mmHg, Atemfrequenz ${v.af}/min, SpO₂ ${v.spo2} %, Haut ${v.haut}${v.ekg ? `, Monitor: ${v.ekg}` : ''}`,
      },
    });
  }
  return mische(aus).slice(0, n);
}

export function PraxisSeite({ ix }: SeitenProps) {
  const p = usePr();
  const [daten, setDaten] = useState<{ labor: { werte: LaborWert[]; faelle: LaborFall[] }; gewebe: Gewebe[]; faelle: PatientFall[] } | null>(null);
  const [fehler, setFehler] = useState(''), [n, setN] = useState(8), [lauf, setLauf] = useState<Station[] | null>(null);
  useEffect(() => {
    Promise.all([
      hole<{ werte: LaborWert[]; faelle: LaborFall[] }>('daten/labor.json'),
      hole<Gewebe[]>('daten/histologie.json'),
      import('../patient/faelle').then((m) => m.FAELLE),
    ]).then(([labor, gewebe, faelle]) => setDaten({ labor, gewebe, faelle }), (e: Error) => setFehler(e.message));
  }, []);
  if (fehler) return <div class="leer"><h2>Stationen nicht geladen</h2><p>{fehler}</p></div>;
  if (lauf && daten) return <Parcours key={lauf.map((s) => s.id).join()} stationen={lauf} ix={ix} zu={() => setLauf(null)} />;
  const frueher = p.pruefungen.filter((x) => x.art === 'praxis');
  return <>
    <Kopf nr="Teil V · Prüfungen" titel="Praktische Prüfung" text="An jeder Station steht ein Befund: ein EKG-Streifen, eine Laborkonstellation, ein Präparat unter dem Mikroskop oder ein Einsatzfall. Du entscheidest unter Zeitdruck, die Auflösung kommt erst am Ende." zurueck={['pruefung', 'Prüfungsvorbereitung']} />
    <p class="hinweis"><Icon n="info" s={20} /><span>Die Befunde sind berechnet, nicht gemessen: EKG-Kurven aus einem Vektormodell, Präparate prozedural gezeichnet, Laborwerte aus Lehrbuchkonstellationen. Sie üben das Vorgehen, ersetzen aber keine echten Befunde.</span></p>
    <div class="feld"><span>Umfang</span><div class="wahl" role="group" aria-label="Umfang">{[6, 8, 12, 16].map((v) => <button aria-pressed={n === v} onClick={() => setN(v)}>{v} Stationen</button>)}</div></div>
    <p>Zeitlimit: {Math.round((n * 75) / 60)} Minuten, also 75 Sekunden je Station.</p>
    <button class="haupt gross" disabled={!daten} onClick={() => daten && setLauf(baueStationen(n, daten.labor, daten.gewebe, daten.faelle))}>{daten ? 'Prüfung starten' : 'Stationen werden vorbereitet'}</button>
    {frueher.length > 0 && <section><h2>Bisherige praktische Prüfungen</h2><div class="tabelle"><table><thead><tr><th>Datum</th><th>Stationen</th><th>Ergebnis</th><th>Zeit</th></tr></thead>
      <tbody>{[...frueher].reverse().slice(0, 10).map((x) => <tr><td>{new Date(`${x.d}T12:00`).toLocaleDateString('de-DE')}</td><td>{x.n}</td><td>{x.pct} %</td><td>{uhr(x.sek)}</td></tr>)}</tbody></table></div></section>}
  </>;
}

function Befund({ s }: { s: Station }) {
  if (s.art === 'ekg' && s.ekg) return <div class="pxekg"><Streifen werte={s.ekg.werte} abtast={s.ekg.abtast} sek={6} mmS={25} mmV={10} hoehe={30} name="II" kalibrierung /></div>;
  if (s.art === 'histo' && s.histo) return <Praeparat k={s.histo} />;
  if (s.art === 'labor' && s.labor) {
    const { f, werte } = s.labor;
    const w = (k: string) => werte.find((x) => x.k === k);
    const weiblich = /frau|weiblich/i.test(f.person);
    const ref = (x?: LaborWert) => (!x ? '' : (weiblich ? x.w : x.m) || x.m);
    return <div class="pxlabor"><p><b>{f.person}.</b> {f.klinik}</p>
      <div class="tabelle"><table><thead><tr><th>Wert</th><th>Ergebnis</th><th>Referenz</th></tr></thead>
        <tbody>{Object.entries(f.v).map(([k, v]) => { const x = w(k); return <tr><td>{x?.name ?? k}</td><td>{v} {x?.einheit !== '–' ? x?.einheit : ''}</td><td>{ref(x)}</td></tr>; })}</tbody></table></div></div>;
  }
  if (s.art === 'fall' && s.fall) return <div class="pxfall"><p><b>{s.fall.kopf}.</b> {s.fall.text}</p><p class="klein">{s.fall.vital}</p></div>;
  return null;
}

function Parcours({ stationen, ix, zu }: { stationen: Station[]; ix: SeitenProps['ix']; zu: () => void }) {
  const gesamt = stationen.length * 75;
  const [i, setI] = useState(0), [gewaehlt, setGewaehlt] = useState<string[]>([]), [rest, setRest] = useState(gesamt), [fertig, setFertig] = useState(false);
  const ende = useRef(Date.now() + gesamt * 1000), gebucht = useRef(false);
  const schliesse = (antworten: string[]) => {
    if (gebucht.current) return; gebucht.current = true;
    const voll = stationen.map((s, k) => ({ s, gab: antworten[k] ?? '', r: antworten[k] === s.richtig }));
    voll.forEach(({ s, r }) => antworte({ id: `praxis:${s.id}`, m: s.art === 'fall' ? 'notfall' : s.art === 'histo' ? 'zelle' : s.art === 'ekg' ? 'herz' : 'blut', st: 3 }, r, 'pruefung'));
    const pct = Math.round((voll.filter((x) => x.r).length / voll.length) * 100);
    const sek = Math.min(gesamt, Math.round(gesamt - (ende.current - Date.now()) / 1000));
    aendere((p) => ({ ...p, pruefungen: [...p.pruefungen, { d: tag(), art: 'praxis', titel: `Praktische Prüfung, ${stationen.length} Stationen`, pct, n: voll.length, sek, m: {} }].slice(-60) }));
    if (pct >= 80) gibXp(40, 'Praktische Prüfung bestanden');
    setFertig(true); scrollTo(0, 0);
  };
  useEffect(() => {
    if (fertig) return;
    const t = setInterval(() => { const r = Math.max(0, Math.round((ende.current - Date.now()) / 1000)); setRest(r); if (r === 0) schliesse(gewaehlt); }, 250);
    return () => clearInterval(t);
  });
  if (fertig) {
    const voll = stationen.map((s, k) => ({ s, gab: gewaehlt[k] ?? '', r: gewaehlt[k] === s.richtig }));
    const pct = Math.round((voll.filter((x) => x.r).length / voll.length) * 100);
    const jeArt = (['ekg', 'labor', 'histo', 'fall'] as Art[]).map((a) => ({ a, l: voll.filter((x) => x.s.art === a) })).filter((x) => x.l.length);
    return <section class="auswertung"><h1>{pct} % richtig</h1>
      <p class="vorspann">{pct >= 80 ? 'Sicheres Ergebnis.' : pct >= 60 ? 'Bestanden, mit Lücken.' : 'Unter der üblichen Bestehensgrenze von 60 %.'} {voll.filter((x) => x.r).length} von {voll.length} Stationen{voll.some((x) => !x.gab) ? `, ${voll.filter((x) => !x.gab).length} ohne Antwort` : ''}.</p>
      <h2>Nach Stationsart</h2>
      <ul class="stand breit">{jeArt.map(({ a, l }) => { const k = l.filter((x) => x.r).length; return <li><span><span>{ART_NAME[a]}</span><Balken w={k / l.length} label={ART_NAME[a]} /><b>{k}/{l.length}</b></span></li>; })}</ul>
      <p>Weiterüben: {jeArt.filter((x) => x.l.some((y) => !y.r)).map(({ a }, k) => <>{k > 0 && ', '}<a href={a === 'ekg' ? '#ekg' : a === 'labor' ? '#labor-faelle' : a === 'histo' ? '#histologie-quiz' : '#patient'}>{ART_NAME[a]}</a></>)}{jeArt.every((x) => x.l.every((y) => y.r)) && 'nichts, alle Stationen saßen.'}</p>
      <div class="reihe"><button class="haupt" onClick={zu}>Zur Übersicht</button></div>
      <h2>Alle Stationen</h2>
      <ol class="nachlesen">{voll.map(({ s, gab, r }) => <li><p><b class={r ? 'tgut' : 'tschlecht'}>{r ? 'Richtig' : gab ? 'Falsch' : 'Offen'}</b> {ART_NAME[s.art]}: {s.frage}</p>
        <Befund s={s} />
        {!r && <p>{gab && <>Deine Antwort: {gab}. </>}Richtig: <b>{s.richtig}</b></p>}
        <p class="klein"><Text t={s.erklaerung} /></p></li>)}</ol>
      <p class="klein">Die Module zum Nacharbeiten: {[...new Set(voll.filter((x) => !x.r).map((x) => x.s.art))].map((a) => ART_NAME[a]).join(', ') || 'keine'}. {ix.module.length} Module stehen unter „Lernen“.</p>
    </section>;
  }
  const s = stationen[i];
  const waehle = (o: string) => {
    const neu = [...gewaehlt]; neu[i] = o; setGewaehlt(neu);
    if (i + 1 < stationen.length) setTimeout(() => setI(i + 1), 120); else schliesse(neu);
  };
  return <section class="runde pxrunde">
    <header><button class="rund" aria-label="Prüfung beenden" onClick={() => schliesse(gewaehlt)}><Icon n="zu" /></button>
      <Balken w={i / stationen.length} label="Fortschritt" />
      <span class={`zaehler ${rest < 60 ? 'eng' : ''}`} role="timer">{uhr(rest)}, Station {i + 1} / {stationen.length}</span></header>
    <h2>{ART_NAME[s.art]}</h2>
    <Befund s={s} />
    <p class="pxfrage">{s.frage}</p>
    <ul class="antworten">{s.optionen.map((o, k) => <li><button class={`antwort${gewaehlt[i] === o ? ' gewaehlt' : ''}`} aria-pressed={gewaehlt[i] === o} onClick={() => waehle(o)}><span class="nr">{'ABCD'[k]}</span><span>{o}</span></button></li>)}</ul>
    <div class="reihe">
      <button class="knopf" disabled={i === 0} onClick={() => setI(i - 1)}>Zurück</button>
      <button class="knopf" onClick={() => (i + 1 < stationen.length ? setI(i + 1) : schliesse(gewaehlt))}>{i + 1 < stationen.length ? 'Überspringen' : 'Abgeben'}</button>
      <span class="klein">{gewaehlt.filter(Boolean).length} von {stationen.length} beantwortet. {zahl(Math.round(rest / Math.max(1, stationen.length - i)), 0)} Sekunden je offener Station.</span>
    </div>
  </section>;
}
