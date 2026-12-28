import { useMemo, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import type { Absatz, Begriff, Lektion, LektionKurz, Modul } from '../lib/typen';
import { STUFEN, erledigt, istOffen, mische, modulAnteil, wissen } from '../lib/lernen';
import { ladeFragen, ladeModul } from '../lib/daten';
import { aendere, gibXp, melde, usePr } from '../lib/store';
import { Balken, Bild, Favorit, FehlerMelden, Icon, Kopf, Laden, Notiz, Text, Wahl, datum } from '../lib/ui';
import { themenKlasse } from './start';
import { Runde } from './frage';

const Zeile = ({ l }: { l: LektionKurz }) => { const p = usePr(), ok = erledigt(p, l.id); return <li><a class="lzeile" href={`#lektion-${l.id}`}><span class={`punkt ${ok ? 'ok' : p.gelesen[l.id] ? 'halb' : ''}`}>{ok && <Icon n="haken" s={16} />}</span><span><b>{l.titel}</b><small>{l.intro}</small></span><small class="meta">{l.min} min<br />{l.st > p.stufe ? `ab ${STUFEN[l.st]}` : ''}<span class="nurleser">{ok ? 'abgeschlossen' : p.gelesen[l.id] ? 'gelesen' : 'offen'}</span></small></a></li>; };

/** Piktogramm je Modul, einheitliche Linienführung wie in der Navigation */
const MICON: Record<string, string> = {
  orientierung: 'koerper', zelle: 'lupe', herz: 'herz', blut: 'puls', atmung: 'lunge', nerven: 'gehirn', muskeln: 'muskel',
  skelett: 'knochen', verdauung: 'magen', leber: 'leber', niere: 'niere', endokrin: 'hormon', immun: 'schild', sinne: 'auge',
  genital: 'person', stoffwechsel: 'sim', elektrolyte: 'tropfen', saeurebasen: 'sim', pharma: 'medikament', patho: 'klinik', notfall: 'patient',
};

export function Lernen({ ix }: SeitenProps) {
  const p = usePr(), gruppen = [...new Set(ix.module.map((m) => m.gruppe))], [g, setG] = useState('Alle'), [q, setQ] = useState('');
  const suche = q.trim().toLowerCase();
  const passt = (m: Modul) => !suche || `${m.titel} ${m.lat} ${m.intro} ${m.lektionen.map((l) => l.titel).join(' ')}`.toLowerCase().includes(suche);
  const treffer = ix.module.filter((m) => (g === 'Alle' || m.gruppe === g) && passt(m));
  return <>
    <Kopf titel="Lernbibliothek" text={`${ix.module.length} Module mit ${ix.module.reduce((a, m) => a + m.lektionen.length, 0)} Lektionen. Jedes Modul endet mit einem Wissenscheck.`} />
    <div class="bibfilter">
      <label class="suchfeld"><Icon n="suche" s={20} /><input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Modul, Organ oder Lektion suchen" aria-label="Bibliothek durchsuchen" /></label>
      <Wahl name="Bereich" klasse="rollt" wert={g} optionen={[['Alle', 'Alle'], ...gruppen.map((x) => [x, x] as [string, string])]} setze={setG} />
    </div>
    {suche && <p class="klein">{treffer.length} {treffer.length === 1 ? 'Modul' : 'Module'} gefunden.</p>}
    {gruppen.filter((x) => treffer.some((m) => m.gruppe === x)).map((x) => <section class="gruppe">
      <h2>{x}</h2>
      <ul class="modulgitter">{treffer.filter((m) => m.gruppe === x).map((m) => {
        const offen = istOffen(p, m, ix), anteil = modulAnteil(p, m), fertig = m.lektionen.filter((l) => erledigt(p, l.id)).length;
        const stufe = Math.min(...m.lektionen.map((l) => l.st)), minuten = m.lektionen.reduce((a, l) => a + l.min, 0);
        return <li class={themenKlasse(m.id)}><a href={`#modul-${m.id}`} class={offen ? '' : 'zu'}>
          <span class="mgbild"><Bild n={m.bild} alt="" /></span>
          <span class="mgtext">
            <span class="mgkopf"><Icon n={MICON[m.id] ?? 'lektion'} s={18} /><b>{m.titel}</b></span>
            <i class="lat" lang="la">{m.lat}</i>
            <small class="mgintro">{m.intro}</small>
            <span class="mgmeta">{offen ? <>{m.lektionen.length} Lektionen · {STUFEN[stufe]} · {minuten} min</> : <><Icon n="schloss" s={14} /> Noch gesperrt</>}</span>
            <Balken w={anteil} label={`${m.titel}: Fortschritt`} />
            <small>{offen ? `${fertig} von ${m.lektionen.length} geschafft · ${Math.round(wissen(p, m) * 100)} % sitzen sicher` : 'Grundlagen zuerst'}</small>
          </span>
        </a></li>;
      })}</ul>
    </section>)}
    {!treffer.length && <p class="leer">Dazu gibt es kein Modul. Vielleicht hilft die <a href={`#lexikon-${encodeURIComponent(q.trim())}`}>Suche im Lexikon</a>.</p>}
  </>;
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
  return <div class={themenKlasse(m.id)}><Kopf nr={m.gruppe} titel={m.titel} zurueck={['lernen', 'Alle Module']}><Favorit id={`m:${m.id}`} name={m.titel} /></Kopf><div class="modulkopf"><div class="mgross"><Bild n={m.bild} alt="" faul={false} /></div><div><p class="vorspann"><Text t={m.intro} /></p><p><i lang="la">{m.lat}</i></p><dl class="werte"><div><dt>Lektionen</dt><dd>{Math.round(a * m.lektionen.length)} / {m.lektionen.length}</dd></div><div><dt>Wissensstand</dt><dd>{Math.round(wissen(p, m) * 100)} %</dd></div></dl><div class="reihe"><a class="knopf" href={`#spiel-mc-${m.id}`}>Modul üben</a><a class="knopf" href={`#pruefung-${m.id}`}>{p.abzeichen[`modul:${m.id}`] ? 'Abschlussprüfung bestanden' : 'Abschlussprüfung'}</a></div></div></div>
    {!offen && <div class="sperre"><Icon n="schloss" /><div><h2>Erst die Grundlagen</h2><p>Dieses Modul öffnet sich, wenn du mindestens die Hälfte dieser Module geschafft hast:</p><ul>{m.vor.map((v) => { const x = ix.module.find((y) => y.id === v)!; return <li><a href={`#modul-${v}`}>{x.titel}</a> ({Math.round(modulAnteil(p, x) * 100)} %)</li>; })}</ul><button class="haupt" onClick={() => setT(true)}>Einstufungstest machen</button></div></div>}
    <section><h2>Lektionen</h2>{offen ? <ol class="lektionen">{m.lektionen.map((l) => <Zeile l={l} />)}</ol> : <ol class="lektionen gesperrt">{m.lektionen.map((l) => <li><span class="lzeile"><span class="punkt" /><span><b>{l.titel}</b><small>{l.intro}</small></span></span></li>)}</ol>}</section>
    {folge.length > 0 && <section><h2>Darauf baut auf</h2><p>{folge.map((x, i) => <>{i > 0 && ', '}<a href={`#modul-${x.id}`}>{x.titel}</a></>)}</p></section>}</div>;
}
const GRUPPEN: [string, [string, string][]][] = [['Anatomie', [['aufbau', 'Aufbau'], ['lage', 'Lage im Körper'], ['blut', 'Blutversorgung'], ['nerv', 'Innervation']]], ['Physiologie', [['funktion', 'Funktion'], ['zusammenhang', 'Zusammenspiel mit anderen Organen']]], ['Pathologie und Pathophysiologie', [['krank', 'Typische Erkrankungen']]], ['Klinik', [['klinik', 'Klinische Bedeutung'], ['rettung', 'Im Rettungsdienst']]]];
export function Absaetze({ a, alles, stufe, begriffe, aufBegriff }: { a: Absatz[]; alles: boolean; stufe: number; begriffe?: Begriff[]; aufBegriff?: (b: Begriff) => void }) {
  const z = a.filter((x) => alles || x.st <= stufe), r = [];
  const txt = (t: string) => <Text t={t} begriffe={begriffe} aufBegriff={aufBegriff as ((b: { id: string; fach: string; de: string; lat: string; def: string }) => void) | undefined} />;
  for (let i = 0; i < z.length; i++) {
    const x = z[i];
    if (x.art === 'li') { const l = [x]; while (z[i + 1]?.art === 'li') l.push(z[++i]); r.push(<ul>{l.map((y) => <li class={y.st ? 'tief' : ''}>{txt(y.t)}{y.st > 0 && <small class="ab">ab {STUFEN[y.st]}</small>}</li>)}</ul>); }
    else if (x.art === 'p') r.push(<p class={x.st ? 'tief' : ''}>{txt(x.t)}{x.st > 0 && <small class="ab">ab {STUFEN[x.st]}</small>}</p>);
    // Hinweise stehen wie im Lehrbuch an einer feinen Seitenlinie, mit kleiner Rubrik statt bunter Box
    else r.push(<aside class={`hinweis ${x.art}`}><span class="hrubrik">{x.art === 'warn' ? 'Klinisch wichtig' : 'Normwert'}</span><p>{txt(x.t)}</p></aside>);
  }
  return <>{r}</>;
}
export function LektionSeite({ arg, ix }: SeitenProps) {
  const kurz = ix.module.flatMap((m) => m.lektionen).find((l) => l.id === arg);
  if (!kurz) return <div class="leer"><h1>Lektion nicht gefunden</h1><a class="haupt" href="#lernen">Alle Module</a></div>;
  return <Laden k={arg} p={() => ladeModul(kurz.m)}>{(d) => <Inhalt l={d.find((x) => x.id === arg)!} ix={ix} />}</Laden>;
}
function Inhalt({ l, ix }: { l: Lektion; ix: SeitenProps['ix'] }) {
  const p = usePr(), m = ix.module.find((x) => x.id === l.m)!, alleL = ix.module.flatMap((x) => x.lektionen);
  const i = m.lektionen.findIndex((x) => x.id === l.id), naechste = m.lektionen[i + 1], mi = ix.module.findIndex((x) => x.id === m.id);
  const [alles, setA] = useState(false), [quiz, setQ] = useState(false), [def, setDef] = useState<Begriff | null>(null);
  const [ruhig, setRuhig] = useState(() => { try { return !!localStorage.getItem('lesemodus'); } catch { return false; } });
  const [gross, setGross] = useState(false), [auswahl, setAuswahl] = useState('');
  const tief = Object.values(l.teile).flat().filter((a) => a.st > p.stufe);
  const folge = useMemo(() => alleL.filter((x) => x.id !== l.id && x.m === l.m || m.id && ix.module.some((y) => y.vor.includes(m.id) && y.lektionen[0]?.id === x.id)).filter((x) => !erledigt(p, x.id)).slice(0, 3), [l.id]);
  const fragen = useMemo(() => { const f = l.fragen.filter((f) => f.st <= Math.max(p.stufe + 1, l.st)); return f.length >= 3 ? f : l.fragen; }, [l.id, quiz]);
  const marken = p.marken[l.id] ?? [];
  if (quiz) return <Runde fragen={fragen} modus="lektion" titel="Wissenscheck" zurueck={`modul-${l.m}`} ende={(e) => { const pct = Math.round((e.filter((x) => x.r).length / e.length) * 100), neu = !erledigt(p, l.id) && pct >= 60; if (e.length === fragen.length) { aendere((p) => ({ ...p, bestanden: { ...p.bestanden, [l.id]: Math.max(pct, p.bestanden[l.id] ?? 0) } })); if (neu) gibXp(20, 'Lektion abgeschlossen'); } }} fertigInhalt={(e) => <p>{e.filter((x) => x.r).length / e.length >= 0.6 ? <><b>Lektion abgeschlossen.</b> {naechste && <a href={`#lektion-${naechste.id}`}>Weiter mit {naechste.titel}</a>}</> : <>Für den Abschluss brauchst du 60 %. <button class="link" onClick={() => setQ(false)}>Lektion noch einmal lesen</button></>}</p>} />;
  const los = () => { aendere((p) => ({ ...p, gelesen: { ...p.gelesen, [l.id]: p.gelesen[l.id] ?? new Date().toISOString().slice(0, 10) }, zuletzt: l.id })); setQ(true); scrollTo(0, 0); };
  // Textstelle merken: Auswahl im Lesebereich auslesen und im Lernjournal ablegen
  const pruefeAuswahl = () => { const t = (getSelection()?.toString() ?? '').trim().replace(/\s+/g, ' '); setAuswahl(t.length > 12 && t.length < 400 ? t : ''); };
  const merke = () => { const t = auswahl; aendere((x) => ({ ...x, marken: { ...x.marken, [l.id]: [...(x.marken[l.id] ?? []).filter((y) => y !== t), t] } })); melde('Stelle im Lernjournal gemerkt'); setAuswahl(''); getSelection()?.removeAllRanges(); };
  const teile = GRUPPEN.flatMap(([g, t]) => t.filter(([k]) => l.teile[k]?.some((a) => alles || a.st <= p.stufe)).map(([k, titel]) => ({ k, titel, g })));
  return <article class={`lektion leseseite${ruhig ? ' ruhiglesen' : ''}`}>
    <nav class="lesenav" aria-label="Inhalt dieser Lektion">
      <a class="zurueck" href={`#modul-${m.id}`}><Icon n="zurueck" s={16} /> {m.titel}</a>
      <ol class="lesetoc">{teile.map((t) => <li><a href={`#t-${t.k}`}>{t.titel}</a></li>)}<li><a href="#t-fazit">Zusammenfassung</a></li><li><a href="#t-begriffe">Fachbegriffe</a></li></ol>
      <ol class="lesefolge">{m.lektionen.map((x, n) => <li><a href={`#lektion-${x.id}`} aria-current={x.id === l.id ? 'page' : undefined}><span>{String(n + 1).padStart(2, '0')}</span>{x.titel}{erledigt(p, x.id) && <Icon n="haken" s={14} />}</a></li>)}</ol>
    </nav>
    <div class="lesetext" onMouseUp={pruefeAuswahl} onTouchEnd={pruefeAuswahl}>
      <header class="kopf">
        <span class="kapitelnr">{m.titel} · Lektion {String(i + 1).padStart(2, '0')}</span>
        <div class="kopfzeile"><h1>{l.titel}</h1><Favorit id={`l:${l.id}`} name={l.titel} /></div>
      </header>
      <div class="lintro">
        <div><p class="vorspann"><Text t={l.intro} /></p><p class="klein">Etwa {l.min} Minuten, ab Stufe {STUFEN[l.st]}{p.gelesen[l.id] ? ' · schon gelesen' : ''}</p>
          {l.vor.length > 0 && <p class="baut">Baut auf: {l.vor.map((v, i) => { const x = alleL.find((y) => y.id === v)!; return <>{i > 0 && ', '}<a href={`#lektion-${v}`}>{x.titel}</a>{erledigt(p, v) ? ' (geschafft)' : ''}</>; })}</p>}
          <div class="lwerk">{l.modell && <a class="knopf" href={`#koerper-lektion-${l.id}`}><Icon n="koerper" s={18} /> Am 3D-Modell</a>}
            <button class="knopf" aria-pressed={ruhig} onClick={() => { setRuhig(!ruhig); try { localStorage.setItem('lesemodus', ruhig ? '' : '1'); } catch { /* ohne Speicher gilt die Wahl nur jetzt */ } }}><Icon n="buch" s={18} /> Lesemodus</button></div>
        </div>
        <figure class={l.bild.startsWith('schema:') ? 'breitbild' : ''}>
          <button class="bildgross" onClick={() => setGross(true)} aria-label="Abbildung vergrößern"><Bild n={l.bild} alt={`Illustration: ${l.titel}`} faul={false} /></button>
          <figcaption class="abb">Abb. {String(mi + 1).padStart(2, '0')}.{i + 1} – {l.titel}. Zum Vergrößern anklicken.</figcaption>
        </figure>
      </div>
      {GRUPPEN.map(([g, gteile]) => gteile.some(([k]) => l.teile[k]?.some((a) => alles || a.st <= p.stufe)) && <section class="lgruppe"><h2>{g}</h2>{gteile.filter(([k]) => l.teile[k]?.some((a) => alles || a.st <= p.stufe)).map(([k, t]) => <div class={`teil t-${k}`} id={`t-${k}`}><h3>{t}</h3><Absaetze a={l.teile[k]} alles={alles} stufe={p.stufe} begriffe={l.begriffe} aufBegriff={setDef} /></div>)}</section>)}
      {tief.length > 0 && <button class="knopf" onClick={() => setA(!alles)}>{alles ? 'Vertiefung ausblenden' : `Vertiefung zeigen (${tief.length} ${tief.length === 1 ? 'Abschnitt' : 'Abschnitte'} über deiner Stufe)`}</button>}
      <section class="lgruppe" id="t-begriffe"><h2>Fachbegriffe</h2><div class="tabelle"><table><thead><tr><th>Begriff</th><th>Deutsch</th><th>Latein</th></tr></thead><tbody>{l.begriffe.map((b) => <tr><td><a href={`#begriff-${b.id}`}>{b.fach}</a></td><td>{b.de}</td><td><i lang="la">{b.lat}</i></td></tr>)}</tbody></table></div></section>
      <section class="fazit" id="t-fazit"><h2>Zusammenfassung</h2><Absaetze a={l.teile.fazit} alles stufe={5} /></section>
      <button class="haupt gross" onClick={los}>Wissenscheck starten, {fragen.length} Aufgaben</button>
      <Notiz id={`l:${l.id}`} />
      <section class="quellen"><h2>Quellen</h2><ul>{m.quellen.map((q) => <li>{ix.quellen[q].t}{ix.quellen[q].u && <> <a href={ix.quellen[q].u} target="_blank" rel="noopener">Öffnen</a></>}</li>)}</ul><p class="klein">Wissensstand und letzte Aktualisierung: {datum(ix.stand)}. Vereinfachte Darstellung für die Ausbildung. Normwerte schwanken nach Alter, Labor und Person. Noch ohne fachärztliche Prüfung.</p><FehlerMelden ort={`Lektion „${l.titel}“`} /></section>
      {folge.length > 0 && <section><h2>Knüpft hier an</h2><ul class="lektionen">{folge.map((x) => <Zeile l={x} />)}</ul></section>}
    </div>
    <aside class="leserand" aria-label="Randspalte">
      {def ? <div class="defkasten"><span class="hrubrik">Definition</span><h3>{def.fach}</h3><p class="lat" lang="la">{def.lat}</p><p>{def.def}</p><p class="klein">{def.de}</p><a class="link" href={`#begriff-${def.id}`}>Im Lexikon</a> <button class="link" onClick={() => setDef(null)}>Schließen</button></div>
        : <p class="randnotiz">Fachbegriffe im Text sind unterstrichen – ein Klick zeigt die Definition hier. Markierter Text lässt sich ins Lernjournal übernehmen.</p>}
      {marken.length > 0 && <div class="randmarken"><span class="hrubrik">Deine Markierungen</span><ul>{marken.map((t) => <li>{t}</li>)}</ul><a class="link" href="#journal-marken">Im Lernjournal</a></div>}
    </aside>
    {auswahl && <div class="merkleiste" role="dialog" aria-label="Textstelle merken"><span>„{auswahl.slice(0, 80)}{auswahl.length > 80 ? '…' : ''}“</span><button class="haupt" onClick={merke}>Im Journal merken</button><button class="knopf" onClick={() => { setAuswahl(''); getSelection()?.removeAllRanges(); }}>Abbrechen</button></div>}
    {gross && <div class="bildschirm" role="dialog" aria-modal="true" aria-label={`Abbildung: ${l.titel}`} onClick={() => setGross(false)}>
      <figure><Bild n={l.bild} alt={`Illustration: ${l.titel}`} faul={false} /><figcaption class="abb">Abb. {String(mi + 1).padStart(2, '0')}.{i + 1} – {l.titel}</figcaption></figure>
      <button class="knopf" onClick={() => setGross(false)}>Schließen</button></div>}
  </article>;
}
