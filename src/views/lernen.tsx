import { useMemo, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import type { Absatz, Lektion, LektionKurz, Modul } from '../lib/typen';
import { STUFEN, erledigt, istOffen, mische, modulAnteil, wissen } from '../lib/lernen';
import { ladeFragen, ladeModul } from '../lib/daten';
import { aendere, gibXp, usePr } from '../lib/store';
import { Balken, Bild, Favorit, FehlerMelden, Icon, Kopf, Laden, Notiz, Text, Wahl, datum } from '../lib/ui';
import { Runde } from './frage';

const Zeile = ({ l }: { l: LektionKurz }) => { const p = usePr(), ok = erledigt(p, l.id); return <li><a class="lzeile" href={`#lektion-${l.id}`}><span class={`punkt ${ok ? 'ok' : p.gelesen[l.id] ? 'halb' : ''}`}>{ok && <Icon n="haken" s={16} />}</span><span><b>{l.titel}</b><small>{l.intro}</small></span><small class="meta">{l.min} min<br />{l.st > p.stufe ? `ab ${STUFEN[l.st]}` : ''}<span class="nurleser">{ok ? 'abgeschlossen' : p.gelesen[l.id] ? 'gelesen' : 'offen'}</span></small></a></li>; };

export function Lernen({ ix }: SeitenProps) {
  const p = usePr(), gruppen = [...new Set(ix.module.map((m) => m.gruppe))], [g, setG] = useState('Alle');
  return <><Kopf titel="Lernen" text={`21 Module mit ${ix.module.reduce((a, m) => a + m.lektionen.length, 0)} Lektionen. Jede endet mit einem Wissenscheck.`} /><Wahl name="Bereich" klasse="rollt" wert={g} optionen={[['Alle', 'Alle'], ...gruppen.map((x) => [x, x] as [string, string])]} setze={setG} />
    {gruppen.filter((x) => g === 'Alle' || g === x).map((x) => <section class="gruppe"><h2>{x}</h2><ul class="module">{ix.module.filter((m) => m.gruppe === x).map((m) => { const offen = istOffen(p, m, ix), a = modulAnteil(p, m); return <li><a href={`#modul-${m.id}`} class={offen ? '' : 'zu'}><span class="mbild"><Bild n={m.bild} alt="" /></span><span class="mtext"><b>{m.titel}</b><i lang="la">{m.lat}</i><small>{offen ? `${m.lektionen.filter((l) => erledigt(p, l.id)).length} von ${m.lektionen.length} Lektionen` : <><Icon n="schloss" s={15} /> Noch gesperrt</>}</small><Balken w={a} label={`${m.titel}: Fortschritt`} /></span></a></li>; })}</ul></section>)}</>;
}
function Einstufung({ m, ix, fertig }: { m: Modul; ix: SeitenProps['ix']; fertig: () => void }) {
  const p = usePr(); const vor = m.vor.length ? m.vor : [m.id];
  return <Laden k={`e-${m.id}`} p={async () => mische((await ladeFragen(vor)).filter((f) => f.st <= Math.max(2, p.stufe) && f.art !== 'reihe')).slice(0, 8)}>{(f) => <Runde fragen={f} modus="einstufung" titel="Einstufungstest" zurueck={`modul-${m.id}`} ende={(e) => { if (e.length >= 6 && e.filter((x) => x.r).length / e.length >= 0.75) aendere((p) => ({ ...p, frei_test: [...new Set([...p.frei_test, m.id])] })); }} fertigInhalt={(e) => <><p>{e.filter((x) => x.r).length / e.length >= 0.75 && e.length >= 6 ? <b>Bestanden. {m.titel} ist jetzt offen.</b> : <>Zum Öffnen brauchst du 75 %. Wiederhole zuerst: {vor.map((v) => ix.module.find((x) => x.id === v)!.titel).join(', ')}.</>}</p><button class="knopf" onClick={fertig}>Zum Modul</button></>} />}</Laden>;
}
export function ModulSeite({ arg, ix }: SeitenProps) {
  const p = usePr(), m = ix.module.find((x) => x.id === arg), [test, setT] = useState(false);
  if (!m) return <div class="leer"><h1>Modul nicht gefunden</h1><a class="haupt" href="#lernen">Alle Module</a></div>;
  if (test) return <Einstufung m={m} ix={ix} fertig={() => setT(false)} />;
  const offen = istOffen(p, m, ix), a = modulAnteil(p, m), folge = ix.module.filter((x) => x.vor.includes(m.id));
  return <><Kopf titel={m.titel} zurueck={['lernen', 'Alle Module']}><Favorit id={`m:${m.id}`} name={m.titel} /></Kopf><div class="modulkopf"><div class="mgross"><Bild n={m.bild} alt="" faul={false} /></div><div><p class="vorspann"><Text t={m.intro} /></p><p><i lang="la">{m.lat}</i></p><dl class="werte"><div><dt>Lektionen</dt><dd>{Math.round(a * m.lektionen.length)} / {m.lektionen.length}</dd></div><div><dt>Wissensstand</dt><dd>{Math.round(wissen(p, m) * 100)} %</dd></div></dl><div class="reihe"><a class="knopf" href={`#spiel-mc-${m.id}`}>Modul üben</a><a class="knopf" href={`#pruefung-${m.id}`}>{p.abzeichen[`modul:${m.id}`] ? 'Abschlussprüfung bestanden' : 'Abschlussprüfung'}</a></div></div></div>
    {!offen && <div class="sperre"><Icon n="schloss" /><div><h2>Erst die Grundlagen</h2><p>Dieses Modul öffnet sich, wenn du mindestens die Hälfte dieser Module geschafft hast:</p><ul>{m.vor.map((v) => { const x = ix.module.find((y) => y.id === v)!; return <li><a href={`#modul-${v}`}>{x.titel}</a> ({Math.round(modulAnteil(p, x) * 100)} %)</li>; })}</ul><button class="haupt" onClick={() => setT(true)}>Einstufungstest machen</button></div></div>}
    <section><h2>Lektionen</h2>{offen ? <ol class="lektionen">{m.lektionen.map((l) => <Zeile l={l} />)}</ol> : <ol class="lektionen gesperrt">{m.lektionen.map((l) => <li><span class="lzeile"><span class="punkt" /><span><b>{l.titel}</b><small>{l.intro}</small></span></span></li>)}</ol>}</section>
    {folge.length > 0 && <section><h2>Darauf baut auf</h2><p>{folge.map((x, i) => <>{i > 0 && ', '}<a href={`#modul-${x.id}`}>{x.titel}</a></>)}</p></section>}</>;
}
const GRUPPEN: [string, [string, string][]][] = [['Anatomie', [['aufbau', 'Aufbau'], ['lage', 'Lage im Körper'], ['blut', 'Blutversorgung'], ['nerv', 'Innervation']]], ['Physiologie', [['funktion', 'Funktion'], ['zusammenhang', 'Zusammenspiel mit anderen Organen']]], ['Pathologie und Pathophysiologie', [['krank', 'Typische Erkrankungen']]], ['Klinik', [['klinik', 'Klinische Bedeutung'], ['rettung', 'Im Rettungsdienst']]]];
export function Absaetze({ a, alles, stufe }: { a: Absatz[]; alles: boolean; stufe: number }) {
  const z = a.filter((x) => alles || x.st <= stufe), r = []; for (let i = 0; i < z.length; i++) { const x = z[i]; if (x.art === 'li') { const l = [x]; while (z[i + 1]?.art === 'li') l.push(z[++i]); r.push(<ul>{l.map((y) => <li class={y.st ? 'tief' : ''}><Text t={y.t} />{y.st > 0 && <small class="ab">ab {STUFEN[y.st]}</small>}</li>)}</ul>); } else if (x.art === 'p') r.push(<p class={x.st ? 'tief' : ''}><Text t={x.t} />{x.st > 0 && <small class="ab">ab {STUFEN[x.st]}</small>}</p>); else r.push(<p class={x.art}><Icon n={x.art === 'warn' ? 'info' : 'person'} s={20} /><span>{x.art === 'warn' ? <b>Achtung: </b> : <b>Normwert: </b>}<Text t={x.t} /></span></p>); }
  return <>{r}</>;
}
export function LektionSeite({ arg, ix }: SeitenProps) {
  const kurz = ix.module.flatMap((m) => m.lektionen).find((l) => l.id === arg);
  if (!kurz) return <div class="leer"><h1>Lektion nicht gefunden</h1><a class="haupt" href="#lernen">Alle Module</a></div>;
  return <Laden k={arg} p={() => ladeModul(kurz.m)}>{(d) => <Inhalt l={d.find((x) => x.id === arg)!} ix={ix} />}</Laden>;
}
function Inhalt({ l, ix }: { l: Lektion; ix: SeitenProps['ix'] }) {
  const p = usePr(), m = ix.module.find((x) => x.id === l.m)!, alleL = ix.module.flatMap((x) => x.lektionen), i = m.lektionen.findIndex((x) => x.id === l.id), naechste = m.lektionen[i + 1], [alles, setA] = useState(false), [quiz, setQ] = useState(false);
  const tief = Object.values(l.teile).flat().filter((a) => a.st > p.stufe), folge = useMemo(() => alleL.filter((x) => x.id !== l.id && x.m === l.m || m.id && ix.module.some((y) => y.vor.includes(m.id) && y.lektionen[0]?.id === x.id)).filter((x) => !erledigt(p, x.id)).slice(0, 3), [l.id]);
  const fragen = useMemo(() => { const f = l.fragen.filter((f) => f.st <= Math.max(p.stufe + 1, l.st)); return f.length >= 3 ? f : l.fragen; }, [l.id, quiz]);
  if (quiz) return <Runde fragen={fragen} modus="lektion" titel="Wissenscheck" zurueck={`modul-${l.m}`} ende={(e) => { const pct = Math.round((e.filter((x) => x.r).length / e.length) * 100), neu = !erledigt(p, l.id) && pct >= 60; if (e.length === fragen.length) { aendere((p) => ({ ...p, bestanden: { ...p.bestanden, [l.id]: Math.max(pct, p.bestanden[l.id] ?? 0) } })); if (neu) gibXp(20, 'Lektion abgeschlossen'); } }} fertigInhalt={(e) => <p>{e.filter((x) => x.r).length / e.length >= 0.6 ? <><b>Lektion abgeschlossen.</b> {naechste && <a href={`#lektion-${naechste.id}`}>Weiter mit {naechste.titel}</a>}</> : <>Für den Abschluss brauchst du 60 %. <button class="link" onClick={() => setQ(false)}>Lektion noch einmal lesen</button></>}</p>} />;
  const los = () => { aendere((p) => ({ ...p, gelesen: { ...p.gelesen, [l.id]: p.gelesen[l.id] ?? new Date().toISOString().slice(0, 10) }, zuletzt: l.id })); setQ(true); scrollTo(0, 0); };
  return <article class="lektion"><Kopf titel={l.titel} zurueck={[`modul-${m.id}`, m.titel]}><Favorit id={`l:${l.id}`} name={l.titel} /></Kopf>
    <div class="lintro"><div><p class="vorspann"><Text t={l.intro} /></p><p class="klein">Etwa {l.min} Minuten, ab Stufe {STUFEN[l.st]}</p>
      {l.vor.length > 0 && <p class="baut">Baut auf: {l.vor.map((v, i) => { const x = alleL.find((y) => y.id === v)!; return <>{i > 0 && ', '}<a href={`#lektion-${v}`}>{x.titel}</a>{erledigt(p, v) ? ' (geschafft)' : ''}</>; })}</p>}
      {l.modell && <a class="knopf" href={`#koerper-lektion-${l.id}`}><Icon n="koerper" s={20} /> Am 3D-Körper ansehen</a>}</div><figure class={l.bild.startsWith('schema:') ? 'breitbild' : ''}><Bild n={l.bild} alt={`Illustration: ${l.titel}`} faul={false} /></figure></div>
    {GRUPPEN.map(([g, teile]) => teile.some(([k]) => l.teile[k]?.some((a) => alles || a.st <= p.stufe)) && <section class="lgruppe"><h2>{g}</h2>{teile.filter(([k]) => l.teile[k]?.some((a) => alles || a.st <= p.stufe)).map(([k, t]) => <div class={`teil t-${k}`}><h3>{t}</h3><Absaetze a={l.teile[k]} alles={alles} stufe={p.stufe} /></div>)}</section>)}
    {tief.length > 0 && <button class="knopf" onClick={() => setA(!alles)}>{alles ? 'Vertiefung ausblenden' : `Vertiefung zeigen (${tief.length} ${tief.length === 1 ? 'Abschnitt' : 'Abschnitte'} über deiner Stufe)`}</button>}
    <section class="lgruppe"><h2>Fachbegriffe</h2><div class="tabelle"><table><thead><tr><th>Begriff</th><th>Deutsch</th><th>Latein</th></tr></thead><tbody>{l.begriffe.map((b) => <tr><td><a href={`#begriff-${b.id}`}>{b.fach}</a></td><td>{b.de}</td><td><i lang="la">{b.lat}</i></td></tr>)}</tbody></table></div></section>
    <section class="fazit"><h2>Zusammenfassung</h2><Absaetze a={l.teile.fazit} alles stufe={5} /></section>
    <button class="haupt gross" onClick={los}>Wissenscheck starten, {fragen.length} Aufgaben</button>
    <Notiz id={`l:${l.id}`} />
    <section class="quellen"><h2>Quellen</h2><ul>{m.quellen.map((q) => <li>{ix.quellen[q].t}{ix.quellen[q].u && <> <a href={ix.quellen[q].u} target="_blank" rel="noopener">Öffnen</a></>}</li>)}</ul><p class="klein">Wissensstand und letzte Aktualisierung: {datum(ix.stand)}. Vereinfachte Darstellung für die Ausbildung. Normwerte schwanken nach Alter, Labor und Person. Noch ohne fachärztliche Prüfung.</p><FehlerMelden ort={`Lektion „${l.titel}“`} /></section>
    {folge.length > 0 && <section><h2>Knüpft hier an</h2><ul class="lektionen">{folge.map((x) => <Zeile l={x} />)}</ul></section>}</article>;
}
