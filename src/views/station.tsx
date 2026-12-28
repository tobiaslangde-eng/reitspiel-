import { useEffect, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { antworte, gibXp, profil, aendere } from '../lib/store';
import { Balken, Kopf, Quellen, Text } from '../lib/ui';
import { tag } from '../lib/lernen';

/**
 * Virtuelles Krankenhaus: Ein Fall je Fachabteilung, von der Aufnahme über
 * Anamnese, Untersuchung und angeforderte Diagnostik bis zu Verdachtsdiagnose,
 * Maßnahmen und Verlauf. Person und Reihenfolge entstehen bei jedem Dienst neu,
 * die medizinischen Inhalte sind feste, geprüfte Falldaten.
 */
interface Zeile { f: string; a: string }
interface Diag extends Zeile { noetig: boolean }
interface Wahl { f: string; richtig: boolean; a: string }
interface Fall {
  id: string; abt: string; abtName: string; stufe: number; q: string; titel: string;
  person: { von: number; bis: number; g: string; text: string };
  grund: string; vital: Record<string, string>;
  anamnese: Zeile[]; unters: Zeile[]; diag: Diag[]; dd: Wahl[]; mass: Wahl[]; verlauf: string; lern: string[];
}

const VNAME: Record<string, string> = { rr: 'RR', hf: 'HF', af: 'AF', spo2: 'SpO₂', temp: 'Temp', bz: 'BZ', gcs: 'GCS' };
const VEINHEIT: Record<string, string> = { rr: 'mmHg', hf: '/min', af: '/min', spo2: '%', temp: '°C', bz: 'mg/dl', gcs: '' };
const mische = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function person(f: Fall) {
  const alter = f.person.von + Math.floor(Math.random() * (f.person.bis - f.person.von + 1));
  const g = f.person.g === 'beide' ? (Math.random() < 0.5 ? 'm' : 'w') : f.person.g;
  const anrede = alter < 16 ? 'Kind' : g === 'w' ? 'Patientin' : 'Patient';
  return { alter, g, text: f.person.text.replace(/\{alter\}/g, String(alter)).replace(/\{Anrede\}/g, anrede).replace(/\{anrede\}/g, anrede.toLowerCase()) };
}

type Schritt = 'aufnahme' | 'anamnese' | 'untersuchung' | 'diagnostik' | 'diagnose' | 'therapie' | 'ende';
const SCHRITTE: [Schritt, string][] = [['aufnahme', 'Aufnahme'], ['anamnese', 'Anamnese'], ['untersuchung', 'Untersuchung'], ['diagnostik', 'Diagnostik'], ['diagnose', 'Verdachtsdiagnose'], ['therapie', 'Vorgehen'], ['ende', 'Verlauf']];

function Dienst({ f, ix }: { f: Fall; ix: SeitenProps['ix'] }) {
  const [pat] = useState(() => person(f));
  const [schritt, setSchritt] = useState<Schritt>('aufnahme');
  const [gefragt, setGefragt] = useState<number[]>([]);
  const [untersucht, setUntersucht] = useState<number[]>([]);
  const [bestellt, setBestellt] = useState<number[]>([]);
  const [dd, setDd] = useState<number | null>(null);
  const [mass, setMass] = useState<number[]>([]);
  const [folge, setFolge] = useState<Zeile[]>([]);
  const [reihen] = useState(() => ({ a: mische(f.anamnese.map((_, i) => i)), u: mische(f.unters.map((_, i) => i)), d: mische(f.diag.map((_, i) => i)), x: mische(f.dd.map((_, i) => i)), m: mische(f.mass.map((_, i) => i)) }));
  const maxFragen = Math.max(4, Math.ceil(f.anamnese.length * 0.7));
  const maxDiag = Math.max(3, Math.ceil(f.diag.length * 0.6));

  const richtigeDd = f.dd.findIndex((x) => x.richtig);
  const noetigeGemacht = f.diag.filter((d, i) => d.noetig && bestellt.includes(i)).length;
  const noetigeGesamt = f.diag.filter((d) => d.noetig).length;
  const unnoetige = bestellt.filter((i) => !f.diag[i].noetig).length;
  const massRichtig = mass.filter((i) => f.mass[i].richtig).length;
  const massFalsch = mass.filter((i) => !f.mass[i].richtig).length;
  const pktDiagnose = dd === richtigeDd ? 1 : 0;
  const pktDiagnostik = noetigeGesamt ? Math.max(0, noetigeGemacht / Math.min(noetigeGesamt, maxDiag) - unnoetige * 0.15) : 0;
  const pktTherapie = Math.max(0, massRichtig / f.mass.filter((m) => m.richtig).length - massFalsch * 0.2);
  const gesamt = Math.max(0, Math.min(1, pktDiagnose * 0.45 + Math.min(1, pktDiagnostik) * 0.25 + Math.min(1, pktTherapie) * 0.3));

  // Ergebnis einmal sichern, sobald der Verlauf erreicht ist
  useEffect(() => {
    if (schritt !== 'ende') return;
    antworte({ id: `klinik:${f.id}`, m: 'patho', st: f.stufe }, gesamt >= 0.7, 'klinik');
    aendere((x) => ({ ...x, faelle: { ...x.faelle, [`klinik:${f.id}`]: { best: Math.max(x.faelle[`klinik:${f.id}`]?.best ?? 0, Math.round(gesamt * 100)), n: (x.faelle[`klinik:${f.id}`]?.n ?? 0) + 1, d: tag() } } }));
    if (gesamt >= 0.8) gibXp(30, 'Fall gelöst');
  }, [schritt === 'ende']);

  const weiter = () => setSchritt(SCHRITTE[SCHRITTE.findIndex(([s]) => s === schritt) + 1][0]);
  const ix2 = SCHRITTE.findIndex(([s]) => s === schritt);

  return <article class="station">
    <Kopf titel={f.titel} text={`${f.abtName} · ${pat.text}`} zurueck={['station', 'Virtuelles Krankenhaus']} />
    <ol class="schrittleiste">{SCHRITTE.map(([s, n], k) => <li aria-current={s === schritt}><span class="nr">{k + 1}</span>{n}</li>)}</ol>
    <Balken w={ix2 / (SCHRITTE.length - 1)} label="Fortschritt im Fall" />

    <section class="uebergabe">
      <h2>Übergabe</h2>
      <p>{f.grund}</p>
      <ul class="vitalliste">{Object.entries(f.vital).map(([k, v]) => <li><b>{VNAME[k] ?? k}</b> <span>{v}</span> <small>{VEINHEIT[k]}</small></li>)}</ul>
    </section>

    {schritt === 'aufnahme' && <section class="karte">
      <p>Sie übernehmen diesen Fall. Sie haben begrenzt Zeit: {maxFragen} Fragen in der Anamnese und {maxDiag} Anforderungen in der Diagnostik. Wählen Sie, was Sie wirklich brauchen.</p>
      <button class="haupt" onClick={weiter}>Patientengespräch beginnen</button>
    </section>}

    {schritt === 'anamnese' && <section>
      <h2>Anamnese <small>({gefragt.length} von {maxFragen} Fragen)</small></h2>
      <ul class="wahlliste">{reihen.a.map((i) => <li><button disabled={gefragt.includes(i) || gefragt.length >= maxFragen} onClick={() => setGefragt([...gefragt, i])}>{f.anamnese[i].f}</button>{gefragt.includes(i) && <p class="antwortzeile">„{f.anamnese[i].a}“</p>}</li>)}</ul>
      <button class="haupt" disabled={!gefragt.length} onClick={weiter}>Weiter zur Untersuchung</button>
    </section>}

    {schritt === 'untersuchung' && <section>
      <h2>Körperliche Untersuchung</h2>
      <ul class="wahlliste">{reihen.u.map((i) => <li><button disabled={untersucht.includes(i)} onClick={() => setUntersucht([...untersucht, i])}>{f.unters[i].f}</button>{untersucht.includes(i) && <p class="antwortzeile">{f.unters[i].a}</p>}</li>)}</ul>
      <button class="haupt" disabled={!untersucht.length} onClick={weiter}>Weiter zur Diagnostik</button>
    </section>}

    {schritt === 'diagnostik' && <section>
      <h2>Diagnostik anfordern <small>({bestellt.length} von {maxDiag})</small></h2>
      <ul class="wahlliste">{reihen.d.map((i) => <li><button disabled={bestellt.includes(i) || bestellt.length >= maxDiag} onClick={() => setBestellt([...bestellt, i])}>{f.diag[i].f}</button>{bestellt.includes(i) && <p class="antwortzeile befund">{f.diag[i].a}</p>}</li>)}</ul>
      <button class="haupt" disabled={!bestellt.length} onClick={weiter}>Verdachtsdiagnose stellen</button>
    </section>}

    {schritt === 'diagnose' && <section>
      <h2>Welche Diagnose ist am wahrscheinlichsten?</h2>
      <ul class="antworten">{reihen.x.map((i) => <li><button class={`antwort${dd === null ? '' : f.dd[i].richtig ? ' richtig' : i === dd ? ' falsch' : ' rest'}`} disabled={dd !== null} onClick={() => setDd(i)}><span>{f.dd[i].f}</span></button>{dd !== null && <p class="erklaerung klein">{f.dd[i].a}</p>}</li>)}</ul>
      {dd !== null && <button class="haupt" onClick={weiter}>Weiter zum Vorgehen</button>}
    </section>}

    {schritt === 'therapie' && <section>
      <h2>Was tun Sie jetzt? <small>(mehrere Angaben möglich)</small></h2>
      <ul class="wahlliste">{reihen.m.map((i) => <li><button class={mass.includes(i) ? 'gewaehlt' : ''} disabled={mass.includes(i)} onClick={() => { setMass([...mass, i]); setFolge([...folge, { f: f.mass[i].f, a: f.mass[i].a }]); }}>{f.mass[i].f}</button>{mass.includes(i) && <p class={`antwortzeile${f.mass[i].richtig ? '' : ' schlecht'}`}>{f.mass[i].a}</p>}</li>)}</ul>
      <button class="haupt" disabled={!mass.length} onClick={weiter}>Fall abschließen</button>
    </section>}

    {schritt === 'ende' && <section class="auswertung">
      <h2>Verlauf</h2>
      <p><Text t={f.verlauf} /></p>
      <h3>Ihre Arbeit</h3>
      <ul class="bewertungsliste">
        <li><b>Diagnose</b> <span>{dd === richtigeDd ? `richtig: ${f.dd[richtigeDd].f}` : `gewählt: ${dd !== null ? f.dd[dd].f : 'keine'} – richtig wäre: ${f.dd[richtigeDd].f}`}</span><Balken w={pktDiagnose} label="Diagnose" /></li>
        <li><b>Diagnostik</b> <span>{noetigeGemacht} von {Math.min(noetigeGesamt, maxDiag)} zielführenden Untersuchungen{unnoetige > 0 ? `, ${unnoetige} entbehrliche` : ''}</span><Balken w={Math.min(1, pktDiagnostik)} label="Diagnostik" /></li>
        <li><b>Vorgehen</b> <span>{massRichtig} angezeigte Maßnahmen{massFalsch > 0 ? `, ${massFalsch} nicht angezeigte` : ''}</span><Balken w={Math.min(1, pktTherapie)} label="Vorgehen" /></li>
      </ul>
      <p class="gesamtnote">Gesamt: {Math.round(gesamt * 100)} %</p>
      {f.diag.some((d) => d.noetig && !bestellt.includes(f.diag.indexOf(d))) && <><h3>Nicht angefordert, aber zielführend</h3>
        <ul class="nachlesen">{f.diag.map((d, i) => d.noetig && !bestellt.includes(i) ? <li><b>{d.f}:</b> {d.a}</li> : null)}</ul></>}
      <h3>Lernpunkte</h3>
      <ul class="lernpunkte">{f.lern.map((l) => <li>{l}</li>)}</ul>
      <p class="reihe"><a class="haupt" href="#station">Nächster Fall</a><a class="knopf" href={`#station-${f.id}`} onClick={() => setTimeout(() => location.reload(), 0)}>Diesen Fall wiederholen</a></p>
      <p class="klein">Erfundener Übungsfall. Er bildet Leitlinien sinngemäß ab und ist keine Behandlungsanweisung.</p>
      <Quellen k={f.q} ix={ix} />
    </section>}
  </article>;
}

export function StationSeite({ arg, ix }: SeitenProps) {
  const [faelle, setFaelle] = useState<Fall[] | null>(null);
  useEffect(() => { fetch('daten/klinik.json').then((r) => r.json()).then(setFaelle).catch(() => setFaelle([])); }, []);
  const p = profil();
  if (!faelle) return <p>Lädt …</p>;
  const f = faelle.find((x) => x.id === arg);
  if (f) return <Dienst key={f.id} f={f} ix={ix} />;
  return <>
    <Kopf nr="Klinik · Stationsalltag" titel="Virtuelles Krankenhaus" text="Fünfzehn Fachabteilungen, je ein Fall von der Übergabe bis zum Verlauf. Sie führen die Anamnese, untersuchen, fordern Diagnostik an, stellen die Verdachtsdiagnose und entscheiden über das Vorgehen. Alter und Geschlecht wechseln, die Reihenfolge der Auswahl ebenfalls." zurueck={['klinik', 'Klinik']} />
    <ul class="abteilungen">{faelle.map((x) => {
      const st = p.faelle[`klinik:${x.id}`];
      return <li><a href={`#station-${x.id}`}>
        <span class="abtname">{x.abtName}</span>
        <b>{x.titel}</b>
        <small>{x.grund}</small>
        {st ? <span class="best">bestes Ergebnis {st.best} %</span> : <span class="best neu">noch nicht bearbeitet</span>}
      </a></li>;
    })}</ul>
    <p class="klein">Alle Fälle sind erfunden. Sie bilden Leitlinien sinngemäß ab und sind keine Behandlungsanweisung; die Inhalte wurden nicht fachärztlich geprüft.</p>
  </>;
}
