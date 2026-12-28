import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { FAELLE } from './faelle';
import { AKT, AKTIONEN, GRUPPEN, QUAL_TEXT } from './aktionen';
import { AVPU, GCS_SUMME, etco2, type Fall, type Vital, type Zustand } from './typen';
import { STUFEN, tag } from '../lib/lernen';
import { aendere, gibXp, profil, usePr } from '../lib/store';
import { Balken, Dialog, Icon, Kopf, Text, datum, zahl } from '../lib/ui';
import { Kurven, kurvenText, type Kanal } from './monitor';
import { PatientBild } from './bild';
import { Stethoskop, herzArt, lungenArt } from './klang';

const BEREICH: Record<keyof Vital | string, (v: Vital) => boolean> = {
  hf: (v) => v.hf >= 50 && v.hf <= 100, sys: (v) => v.sys >= 100 && v.sys <= 160, af: (v) => v.af >= 10 && v.af <= 20,
  spo2: (v) => v.spo2 >= 94, bz: (v) => (v.bz ?? 100) >= 70 && (v.bz ?? 100) <= 180, temp: (v) => (v.temp ?? 37) >= 36 && (v.temp ?? 37) <= 38, gcs: (v) => GCS_SUMME(v.gcs) >= 14, co2: (v) => etco2(v) >= 35 && etco2(v) <= 45,
};
function Monitor({ v, zeigt }: { v: Vital; zeigt: Record<string, boolean> }) {
  const kanaele: Kanal[] = [{ k: 'ekg', an: !!zeigt['m-ekg'] }, { k: 'pleth', an: !!zeigt['m-spo2'] }, { k: 'co2', an: !!zeigt['m-co2'] }];
  const an = kanaele.some((k) => k.an);
  const Z = ({ k, t, w, e, gut }: { k: string; t: string; w: string; e?: string; gut: boolean }) => <div class={`mz ${zeigt[k] ? '' : 'leer'} ${gut ? '' : 'alarm'}`}><span>{t}</span><b>{zeigt[k] ? w : '– –'}</b>{e && <i>{e}</i>}</div>;
  return <div class="monitor"><div class="mekg">
    {an ? <Kurven v={v} kanaele={kanaele} key={kanaele.map((k) => `${k.k}${k.an}`).join()} /> : <svg viewBox="0 0 680 64" aria-hidden="true" class="mkurven"><path d="M20 32h640" class="flach" /></svg>}
    <span class="mlese">{an ? kurvenText(v, kanaele) : 'Kein Monitoring'}</span></div>
    <div class="mwerte"><Z k="m-ekg" t="Puls" w={v.hf ? `${v.hf}` : '0'} e="/min" gut={BEREICH.hf(v)} /><Z k="m-rr" t="RR" w={v.sys ? `${Math.round(v.sys)}/${Math.round(v.dia)}` : '–'} e="mmHg" gut={BEREICH.sys(v)} /><Z k="m-spo2" t="SpO₂" w={v.spo2 ? `${Math.round(v.spo2)}` : '–'} e="%" gut={BEREICH.spo2(v)} /><Z k="b-atmung" t="AF" w={`${v.af}`} e="/min" gut={BEREICH.af(v)} />
      <Z k="m-bz" t="BZ" w={v.bz ? `${Math.round(v.bz)}` : '–'} e="mg/dl" gut={BEREICH.bz(v)} /><Z k="m-temp" t="Temp" w={v.temp ? zahl(v.temp, 1) : '–'} e="°C" gut={BEREICH.temp(v)} /><Z k="d-gcs" t="GCS" w={`${GCS_SUMME(v.gcs)}`} e={`A${v.gcs[0]} V${v.gcs[1]} M${v.gcs[2]}`} gut={BEREICH.gcs(v)} />{zeigt['m-co2'] && <Z k="m-co2" t="etCO₂" w={`${Math.round(etco2(v))}`} e="mmHg" gut={BEREICH.co2(v)} />}</div></div>;
}
/** Auskultation: synthetische Herztöne und Atemgeräusche */
function Abhoeren({ v }: { v: Vital }) {
  const s = useRef<Stethoskop | null>(null);
  const [an, setAn] = useState<'' | 'herz' | 'lunge'>('');
  useEffect(() => () => s.current?.stop(), []);
  if (!Stethoskop.moeglich()) return <p class="klein">Dieser Browser gibt keinen Ton aus, deshalb ist das Abhören hier nicht möglich. Der Befund steht im Text.</p>;
  const schalte = (was: 'herz' | 'lunge') => {
    if (!s.current) s.current = new Stethoskop();
    if (an === was) { s.current.stop(); setAn(''); return; }
    if (was === 'herz') s.current.herz(v.hf, herzArt(v.auskultation, v.hf)); else s.current.lunge(v.af, lungenArt(v.auskultation));
    setAn(was);
  };
  return <div class="abhoeren"><div class="reihe">
    <button class="knopf" aria-pressed={an === 'herz'} disabled={!v.hf} onClick={() => schalte('herz')}><Icon n={an === 'herz' ? 'pause' : 'play'} s={18} />Herz abhören</button>
    <button class="knopf" aria-pressed={an === 'lunge'} disabled={!v.af} onClick={() => schalte('lunge')}><Icon n={an === 'lunge' ? 'pause' : 'play'} s={18} />Lunge abhören</button></div>
    <p class="klein">Die Geräusche sind im Browser berechnet, nicht aufgezeichnet: Takt, Dauer und Klangfarbe sind nachgebildet. Kopfhörer helfen, die tiefen Herztöne zu hören.</p></div>;
}
const SICHT: Record<string, string[]> = { 'm-ekg': ['m-ekg'], 'm-12kanal': ['m-ekg'], 'm-rr': ['m-rr'], 'm-spo2': ['m-spo2'], 'm-bz': ['m-bz'], 'm-temp': ['m-temp'], 'm-co2': ['m-co2'], 'd-gcs': ['d-gcs'], 'b-atmung': ['b-atmung'], 'v-aed': ['m-ekg'] };

export function PatientSeite({ arg, ix }: SeitenProps) {
  const p = usePr(), f = FAELLE.find((x) => x.id === arg);
  if (!f) return <><Kopf nr="Klinik" titel="Patientensimulator" zurueck={['klinik', 'Klinik']} text="Vierzehn Einsätze. Du untersuchst nach ABCDE, erhebst Anamnese, entscheidest über Maßnahmen, und die Werte verändern sich mit dem Verlauf und deinen Entscheidungen." />
    <p class="hinweis"><Icon n="info" s={20} /><span>Jede Maßnahme ist mit der üblichen Mindestqualifikation gekennzeichnet. Invasive Maßnahmen setzen Ausbildung, Schulung und die Freigabe der ärztlichen Leitung voraus. Maßgeblich sind immer die Vorgaben deines Rettungsdienstbereichs.</span></p>
    <div class="tabelle fallregister"><table><caption class="nurleser">Einsätze</caption>
      <thead><tr><th>Nr.</th><th>Einsatz</th><th>Meldebild</th><th>Ab Stufe</th><th>Bestes Ergebnis</th></tr></thead>
      <tbody>{FAELLE.map((x, i) => { const e = p.faelle[x.id]; return <tr><td class="fnr">{String(i + 1).padStart(2, '0')}</td><td><a href={`#patient-${x.id}`}>{x.titel}</a></td><td class="fmelde">{x.melde}</td><td>{STUFEN[x.stufe]}</td><td>{e ? <span class={e.best >= 70 ? 'tgut' : 'tschlecht'}>{e.best} %{e.n > 1 ? `, ${e.n}×` : ''}</span> : <span class="klein">noch offen</span>}</td></tr>; })}</tbody>
    </table></div></>;
  return <Einsatz f={f} ix={ix} key={f.id} />;
}
function Einsatz({ f, ix }: { f: Fall; ix: SeitenProps['ix'] }) {
  const p = usePr(), [z, setZ] = useState<Zustand>(() => ({ t: 0, flags: {}, log: [], vital: f.start, text: [] }));
  const [gruppe, setG] = useState<string>('abcde'), [fertig, setFertig] = useState(false), [diagnose, setDiagnose] = useState(''), [frage, setFrage] = useState(false), [sampler, setSampler] = useState<string[]>([]), [zeigeQual, setQ] = useState(false);
  const zeigt = useMemo(() => { const r: Record<string, boolean> = {}; Object.entries(SICHT).forEach(([a, ks]) => { if (z.flags[a] !== undefined) ks.forEach((k) => (r[k] = true)); }); return r; }, [z.flags]);
  const vital = z.vital, kritisch = GCS_SUMME(vital.gcs) <= 8 || vital.spo2 < 85 || (vital.sys > 0 && vital.sys < 80) || vital.hf === 0;
  const uhr = `${String(Math.floor(z.t / 60)).padStart(2, '0')}:${String(z.t % 60).padStart(2, '0')}`;
  // Zeit läuft nur mit Handlungen: jede Maßnahme kostet Minuten
  const tue = (id: string) => {
    if (fertig) return; const a = AKT[id], dauer = a.dauer ?? (a.gruppe === 'massnahme' || a.gruppe === 'medikament' ? 2 : 1);
    const neu: Zustand = { ...z, t: z.t + dauer, flags: { ...z.flags, [id]: z.flags[id] ?? z.t }, log: [...z.log] };
    const r = f.antwort?.[id]; const text = r?.text ?? f.befunde?.[id] ?? standard(id, f, neu);
    if (r?.flag) neu.flags[r.flag] = z.t; const art = r?.art ?? (f.fehler?.[id] ? 'schlecht' : 'neutral');
    neu.log = [...neu.log, { t: neu.t, id, text, art }];
    if (id === 'an-sampler') setSampler((s) => [...s, 'sampler']); if (id === 'an-opqrst') setSampler((s) => [...s, 'opqrst']);
    neu.vital = f.verlauf(neu, f); setZ(neu);
  };
  // Zustand verschlechtert sich auch ohne Handeln
  const warte = (min: number) => { if (fertig) return; const neu = { ...z, t: z.t + min }; neu.vital = f.verlauf(neu, f); neu.log = [...z.log, { t: neu.t, id: 'warten', text: `${min} Minuten vergehen.`, art: 'neutral' as const }]; setZ(neu); };
  const punkte = useMemo(() => { let hat = 0, max = 0; const liste = f.schritte.map((s) => { max += s.punkte; const t = z.flags[s.id], rechtzeitig = t !== undefined && (!s.bis || t <= s.bis), erfuellt = s.wenn ? s.wenn(z) || rechtzeitig : rechtzeitig;
      const p = erfuellt ? s.punkte : t !== undefined ? Math.round(s.punkte * 0.5) : 0; hat += p; return { s, t, p, spaet: t !== undefined && !!s.bis && t > s.bis }; });
    const fehler = Object.keys(z.flags).filter((id) => f.fehler?.[id]); const abzug = fehler.length * 4;
    const dx = diagnose === f.richtig ? 6 : 0; return { liste, hat: Math.max(0, hat + dx - abzug), max: max + 6, fehler, abzug, dx }; }, [z, diagnose]);
  const pct = Math.round((punkte.hat / punkte.max) * 100);
  const beenden = () => { setFrage(false); setFertig(true); scrollTo(0, 0);
    const vorher = profil().faelle[f.id]; aendere((pp) => ({ ...pp, faelle: { ...pp.faelle, [f.id]: { best: Math.max(pct, vorher?.best ?? 0), n: (vorher?.n ?? 0) + 1, d: tag() } } }));
    gibXp(pct >= 70 ? 30 : 10, 'Patientenfall bearbeitet'); };
  if (fertig) return <Debrief f={f} z={z} punkte={punkte} pct={pct} diagnose={diagnose} ix={ix} nochmal={() => { setZ({ t: 0, flags: {}, log: [], vital: f.start, text: [] }); setFertig(false); setDiagnose(''); setSampler([]); setG('abcde'); }} />;
  const moeglich = AKTIONEN.filter((a) => a.gruppe === gruppe);
  return <div class="einsatz"><header class="ekopf"><a class="rund" href="#patient" aria-label="Einsatz verlassen"><Icon n="zu" /></a><div><h1>{f.titel}</h1><p class="klein">{f.melde}</p></div><span class={`euhr ${kritisch ? 'rot' : ''}`} role="timer">{uhr}</span></header>
    <div class="elayout"><div class="espalte">
      <Monitor v={vital} zeigt={zeigt} />
      <section class="elage pbildzeile"><PatientBild v={vital} sichtbar={{ pupillen: z.flags['d-pupillen'] !== undefined, haut: z.flags['c-puls'] !== undefined }} />
        <div><h2>Erster Eindruck</h2><p>{f.ersterEindruck}</p>{z.flags['b-auskultation'] !== undefined && <Abhoeren v={vital} />}</div></section>
      <section class="elage"><h2>Lage</h2><p>{f.lage}</p><p class="klein">{f.alter} Jahre, {f.geschlecht === 'm' ? 'männlich' : 'weiblich'}, etwa {f.gewicht} kg</p>
        {z.flags['d-gcs'] !== undefined && <p><b>Bewusstsein:</b> GCS {GCS_SUMME(vital.gcs)} ({vital.gcs[0]}/{vital.gcs[1]}/{vital.gcs[2]}), {AVPU(vital.gcs)}</p>}
        {z.flags['d-pupillen'] !== undefined && <p><b>Pupillen:</b> {vital.pupillen}</p>}
        {z.flags['b-auskultation'] !== undefined && <p><b>Auskultation:</b> {vital.auskultation}</p>}
        {z.flags['c-puls'] !== undefined && <p><b>Haut und Kreislauf:</b> {vital.haut}{vital.rekap ? `, Rekapillarisierung ${zahl(vital.rekap, 1)} s` : ''}</p>}</section>
      {sampler.includes('sampler') && <section class="elage"><h2>SAMPLER</h2><dl class="sampler">{([['s', 'Symptome'], ['a', 'Allergien'], ['m', 'Medikamente'], ['p', 'Vorerkrankungen'], ['l', 'Letzte Mahlzeit'], ['e', 'Ereignis'], ['r', 'Risikofaktoren']] as const).map(([k, t]) => f.sampler[k] && <div><dt>{t}</dt><dd>{f.sampler[k]}</dd></div>)}</dl></section>}
      {sampler.includes('opqrst') && f.opqrst && <section class="elage"><h2>OPQRST</h2><dl class="sampler">{([['o', 'Onset, Beginn'], ['p', 'Provokation und Linderung'], ['q', 'Qualität'], ['r', 'Region und Ausstrahlung'], ['s', 'Stärke'], ['t', 'Time, zeitlicher Verlauf']] as const).map(([k, t]) => f.opqrst![k] && <div><dt>{t}</dt><dd>{f.opqrst![k]}</dd></div>)}</dl></section>}
      <section class="elage"><h2>Verlauf</h2><ol class="eprotokoll">{z.log.length === 0 && <li class="klein">Noch keine Maßnahme. Beginne mit dem ersten Eindruck und der ABCDE-Untersuchung.</li>}{[...z.log].reverse().map((l) => <li class={l.art}><b>{String(Math.floor(l.t / 60)).padStart(2, '0')}:{String(l.t % 60).padStart(2, '0')}</b><span>{l.id !== 'warten' && <i>{AKT[l.id]?.t ?? l.id}</i>}<Text t={l.text} /></span></li>)}</ol></section></div>
      <div class="espalte"><div class="eaktionen"><div class="wahl rollt" role="group" aria-label="Bereich">{GRUPPEN.map(([g, t]) => <button aria-pressed={gruppe === g} onClick={() => setG(g)}>{t.split(' ')[0]}</button>)}</div>
        <h2>{GRUPPEN.find((g) => g[0] === gruppe)![1]}</h2>
        <ul class="aliste">{moeglich.map((a) => { const getan = z.flags[a.id] !== undefined, zuHoch = a.qual > p.stufe;
          return <li><button class={`aknopf ${getan ? 'getan' : ''}`} onClick={() => tue(a.id)} disabled={getan && a.gruppe !== 'massnahme' && a.gruppe !== 'medikament'}><span>{a.t}{a.hinweis && <small>{a.hinweis}</small>}</span><span class={`qual q${a.qual} ${zuHoch ? 'hoch' : ''}`} title={`Mindestqualifikation: ${QUAL_TEXT[a.qual]}`}>{QUAL_TEXT[a.qual].slice(0, 2)}.</span></button></li>; })}</ul>
        <p class="klein">Kürzel: Sa. Sanitätshelfer, Re. Rettungssanitäter, No. Notfallsanitäter, Ar. Arzt. <button class="link" onClick={() => setQ(true)}>Was heißt das?</button></p>
        <div class="reihe"><button class="knopf" onClick={() => warte(2)}>2 Minuten verstreichen lassen</button><button class="haupt" onClick={() => setFrage(true)}>Einsatz abschließen</button></div></div></div></div>
    {frage && <Dialog titel="Einsatz abschließen" zu={() => setFrage(false)}><p>Was ist deine Verdachtsdiagnose?</p><ul class="dxliste">{f.diagnosen.map((d) => <li><button class={`antwort ${diagnose === d ? 'gewaehlt' : ''}`} aria-pressed={diagnose === d} onClick={() => setDiagnose(d)}>{d}</button></li>)}</ul><button class="haupt gross" disabled={!diagnose} onClick={beenden}>Auswertung ansehen</button></Dialog>}
    {zeigeQual && <Dialog titel="Qualifikation und Maßnahmen" zu={() => setQ(false)}><p>Die Kürzel nennen die übliche Mindestqualifikation:</p><ul class="punkte"><li><b>Sa.</b> Sanitätshelfer und vergleichbar ausgebildete Helfer</li><li><b>Re.</b> Rettungssanitäter</li><li><b>No.</b> Notfallsanitäter, invasive Maßnahmen nur nach Schulung und Freigabe der ärztlichen Leitung (§ 2a und § 4 NotSanG)</li><li><b>Ar.</b> ärztliche Maßnahme</li></ul><p class="klein">Im Simulator kannst du alles auswählen, um es zu lernen. Im Einsatz gilt, was dein Träger und die ärztliche Leitung freigeben.</p></Dialog>}</div>;
}
function standard(id: string, f: Fall, z: Zustand): string {
  const v = z.vital;
  switch (id) {
    case 'a-atemweg': return 'Der Atemweg wird inspiziert: keine Fremdkörper erkennbar.';
    case 'b-atmung': return `Atemfrequenz ${v.af} pro Minute, Thoraxbewegungen werden beurteilt.`;
    case 'b-auskultation': return v.auskultation;
    case 'c-puls': return `Puls ${v.hf || 'nicht tastbar'}, Haut: ${v.haut}.`;
    case 'c-blutung': return 'Kurzer Body-Check: keine weitere äußere Blutung gefunden.';
    case 'd-gcs': return `GCS ${GCS_SUMME(v.gcs)} (Augen ${v.gcs[0]}, verbal ${v.gcs[1]}, motorisch ${v.gcs[2]}), ${AVPU(v.gcs)}.`;
    case 'd-pupillen': return v.pupillen;
    case 'm-rr': return `Blutdruck ${Math.round(v.sys)} zu ${Math.round(v.dia)} mmHg.`;
    case 'm-spo2': return `Sättigung ${Math.round(v.spo2)} Prozent.`;
    case 'm-bz': return v.bz ? `Blutzucker ${Math.round(v.bz)} mg/dl.` : 'Blutzucker 96 mg/dl.';
    case 'm-temp': return `Temperatur ${zahl(v.temp ?? 36.8, 1)} °C.`;
    case 'm-ekg': return `Monitoring angelegt: ${v.ekg}.`;
    case 'm-12kanal': return `12-Kanal-EKG geschrieben: ${v.ekg}.`;
    case 'm-co2': return `Kapnografie angelegt: ${Math.round(etco2(v))} mmHg endtidal.${v.co2 === undefined ? ' (Im Simulator aus Atemfrequenz und Kreislauf geschätzt.)' : ''}`;
    case 'an-sampler': return 'SAMPLER wird erhoben, die Angaben stehen links.';
    case 'an-opqrst': return f.opqrst ? 'Der Schmerz wird strukturiert erfragt, die Angaben stehen links.' : 'Es bestehen keine Schmerzen, die sich strukturiert erfragen ließen.';
    case 'an-angehoerige': return 'Angehörige und Umstehende werden befragt.';
    case 'an-notfalldaten': return 'Es werden Unterlagen und Medikamentenplan gesucht.';
    case 'v-sauerstoff': case 'v-o2-titriert': return 'Sauerstoff wird gegeben.';
    case 'v-zugang': return 'Ein venöser Zugang wird gelegt und gesichert.';
    case 't-notarzt': return 'Der Notarzt wird nachgefordert.';
    case 't-voranmeldung': return 'Die Zielklinik wird voranmeldet.';
    case 't-transport': case 't-herzkatheter': case 't-stroke': case 't-trauma': return 'Der Transport wird vorbereitet und begonnen.';
    default: return f.fehler?.[id] ?? `${AKT[id]?.t ?? id}: durchgeführt.`;
  }
}
function Debrief({ f, z, punkte, pct, diagnose, ix, nochmal }: { f: Fall; z: Zustand; punkte: { liste: { s: { id: string; t: string; punkte: number; bis?: number }; t?: number; p: number; spaet: boolean }[]; fehler: string[]; dx: number }; pct: number; diagnose: string; ix: SeitenProps['ix']; nochmal: () => void }) {
  const modul = ix.module.find((m) => m.id === f.modul);
  return <article class="auswertung debrief"><h1>{pct} % der Schlüsselmaßnahmen</h1><Balken w={pct / 100} label="Ergebnis" klasse={pct >= 70 ? 'voll' : ''} />
    <p class="vorspann">{pct >= 85 ? 'Strukturiert und zügig gearbeitet.' : pct >= 70 ? 'Solide. Einzelne Schritte fehlten oder kamen spät.' : 'Wichtige Schritte haben gefehlt oder kamen zu spät. Lies den Debrief und versuche es erneut.'} Einsatzzeit {Math.floor(z.t / 60)}:{String(z.t % 60).padStart(2, '0')}.</p>
    <section><h2>Verdachtsdiagnose</h2><p class={punkte.dx ? 'tgut' : 'tschlecht'}><b>Deine Wahl:</b> {diagnose}</p>{!punkte.dx && <p><b>Richtig wäre:</b> {f.richtig}</p>}</section>
    <section><h2>Schlüsselmaßnahmen</h2><ul class="checkliste">{punkte.liste.map(({ s, t, p, spaet }) => <li class={p === s.punkte ? 'ok' : t !== undefined ? 'halb' : 'nein'}><Icon n={p === s.punkte ? 'haken' : t !== undefined ? 'uhr' : 'zu'} s={18} /><span>{s.t}{t !== undefined ? ` – nach ${t} min${spaet ? `, Ziel waren ${s.bis} min` : ''}` : ' – nicht durchgeführt'}</span></li>)}</ul></section>
    {punkte.fehler.length > 0 && <section><h2>Kritisch zu bewerten</h2><ul class="checkliste">{punkte.fehler.map((id) => <li class="nein"><Icon n="info" s={18} /><span><b>{AKT[id]?.t}:</b> {f.fehler![id]}</span></li>)}</ul></section>}
    <section class="lgruppe"><h2>Anatomie dahinter</h2><p><Text t={f.debrief.anatomie} /></p></section>
    <section class="lgruppe"><h2>Pathophysiologie</h2><p><Text t={f.debrief.patho} /></p></section>
    <section class="lgruppe"><h2>Worauf es ankommt</h2><ul class="punkte">{f.debrief.kritisch.map((k) => <li><Text t={k} /></li>)}</ul></section>
    <div class="reihe"><button class="haupt" onClick={nochmal}>Fall wiederholen</button><a class="knopf" href="#patient">Anderer Fall</a>{modul && <a class="knopf" href={`#modul-${modul.id}`}>Modul {modul.titel}</a>}</div>
    <section class="quellen"><h2>Quellen</h2><ul>{f.quellen.map((q) => <li>{ix.quellen[q]?.t}{ix.quellen[q]?.u && <> <a href={ix.quellen[q].u} target="_blank" rel="noopener">Öffnen</a></>}</li>)}</ul><p class="klein">Stand {datum(ix.stand)}. Der Fall ist erfunden und dient der Ausbildung. Maßgeblich sind die Vorgaben deines Rettungsdienstbereichs.</p></section></article>;
}
