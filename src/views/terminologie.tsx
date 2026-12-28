import { useEffect, useMemo, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { deutung, luecken, normalMitIndex, zerlege, type Teil } from '../pruefung/termini';
import { antworte, gibXp } from '../lib/store';
import { Icon, Kopf, Text } from '../lib/ui';

/**
 * Fachsprache: Wortbestandteile nachschlagen, Begriffe zerlegen und das Bilden
 * von Fachwörtern üben. Die Zerlegung ist ein Abgleich mit bekannten Bausteinen;
 * sie kennt keine Grammatik und erklärt nicht jeden Begriff vollständig.
 */
const ART: Record<string, string> = { praefix: 'Vorsilbe', stamm: 'Wortstamm', suffix: 'Endung' };
const HERKUNFT: Record<string, string> = { gr: 'griechisch', lat: 'lateinisch', 'gr/lat': 'griechisch und lateinisch' };
const kannSprechen = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
function sprich(text: string) {
  if (!kannSprechen()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE'; u.rate = 0.9;
  window.speechSynthesis.speak(u);
}
const mische = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function Zerleger({ teile }: { teile: Teil[] }) {
  const [wort, setWort] = useState('Perikarditis');
  const funde = useMemo(() => zerlege(wort, teile), [wort, teile]);
  const rest = luecken(wort, funde);
  const n = useMemo(() => normalMitIndex(wort), [wort]);
  /** Schneidet den Abschnitt in der ursprünglichen Schreibweise aus, nicht in der vereinheitlichten */
  const roh = (von: number, bis: number) => wort.slice(n.von[von] ?? 0, n.bis[bis - 1] ?? wort.length);
  return <section class="zerleger">
    <h2>Begriff zerlegen</h2>
    <label for="tbegriff">Fachbegriff eingeben</label>
    <div class="reihe">
      <input id="tbegriff" value={wort} onInput={(e) => setWort((e.target as HTMLInputElement).value)} placeholder="z. B. Thrombozytopenie" />
      {kannSprechen() && <button class="knopf" onClick={() => sprich(wort)} disabled={!wort.trim()}>Vorlesen</button>}
    </div>
    <div class="reihe vorschlaege">{['Thrombozytopenie', 'Hepatosplenomegalie', 'Bradypnoe', 'Nephrolithiasis', 'Myokarditis'].map((v) => <button class="knopf klein" onClick={() => setWort(v)}>{v}</button>)}</div>
    {wort.trim() && <>
      <p class="zerlegt" aria-label="Zerlegung">{funde.length === 0 ? <span class="unbekannt">{wort}</span> : <>
        {(() => { const stuecke: preact.JSX.Element[] = []; let pos = 0;
          const stueck = (von: number, bis: number) => { const txt = roh(von, bis); const fuge = bis - von <= 2 && /^[aeio]+$/.test(n.text.slice(von, bis)); return <span class={fuge ? 'fuge' : 'unbekannt'} title={fuge ? 'Bindevokal' : undefined}>{txt}</span>; };
          for (const f of funde) { if (f.von > pos) stuecke.push(stueck(pos, f.von)); stuecke.push(<span class={`baustein ${f.teil.art}`}>{roh(f.von, f.bis)}</span>); pos = f.bis; }
          if (pos < n.text.length) stuecke.push(stueck(pos, n.text.length));
          return stuecke; })()}
      </>}</p>
      {funde.length > 0 ? <>
        <ul class="bausteinliste">{funde.map((f) => <li><b>{f.teil.teil}</b> <span class="art">{ART[f.teil.art]}, {HERKUNFT[f.teil.herkunft]}</span><span>{f.teil.bedeutung}</span></li>)}</ul>
        <p class="deutung"><b>Zusammengesetzt:</b> {deutung(funde)}</p>
      </> : <p>Hier ist kein bekannter Baustein enthalten. Das kann an der Schreibweise liegen oder daran, dass der Begriff nicht aus den hier gesammelten Teilen gebildet ist.</p>}
      {rest.length > 0 && <p class="klein">Nicht zugeordnet: {rest.join(', ')} (in vereinheitlichter Schreibweise). Die Zerlegung erkennt nur die hier gesammelten Bausteine und keine Bindevokale oder Endungen der Grammatik.</p>}
    </>}
  </section>;
}

type Aufgabe = { art: 'bedeutung' | 'baustein' | 'beispiel'; frage: string; zusatz?: string; richtig: string; optionen: string[]; teil: Teil };
function baueAufgabe(teile: Teil[]): Aufgabe {
  const t = teile[Math.floor(Math.random() * teile.length)];
  const art = (['bedeutung', 'baustein', 'beispiel'] as const)[Math.floor(Math.random() * 3)];
  const andere = mische(teile.filter((x) => x.teil !== t.teil && x.bedeutung !== t.bedeutung)).slice(0, 3);
  if (art === 'bedeutung') return { art, frage: `Was bedeutet „${t.teil}“?`, richtig: t.bedeutung, optionen: mische([t.bedeutung, ...andere.map((x) => x.bedeutung)]), teil: t };
  if (art === 'baustein') return { art, frage: `Welcher Baustein bedeutet „${t.bedeutung}“?`, richtig: t.teil, optionen: mische([t.teil, ...andere.map((x) => x.teil)]), teil: t };
  return { art, frage: `Welcher Baustein steckt in „${t.beispiel}“?`, zusatz: t.erklaerung, richtig: t.teil, optionen: mische([t.teil, ...andere.map((x) => x.teil)]), teil: t };
}

function Uebung({ teile }: { teile: Teil[] }) {
  const [a, setA] = useState<Aufgabe | null>(null);
  const [gewaehlt, setG] = useState<string | null>(null);
  const [stand, setStand] = useState<[number, number]>([0, 0]);
  useEffect(() => { if (teile.length) setA(baueAufgabe(teile)); }, [teile]);
  if (!a) return null;
  const antwortGeben = (o: string) => {
    if (gewaehlt !== null) return;
    setG(o);
    const ok = o === a.richtig;
    setStand([stand[0] + (ok ? 1 : 0), stand[1] + 1]);
    antworte({ id: `termini:${a.teil.teil}`, m: 'orientierung', st: 2 }, ok, 'termini');
    if (ok && (stand[0] + 1) % 10 === 0) gibXp(10, 'Fachsprache geübt');
  };
  return <section class="tuebung">
    <h2>Üben</h2>
    <p class="klein">{stand[1] > 0 ? `${stand[0]} von ${stand[1]} richtig` : 'Jede Antwort fließt in die Wiederholungsplanung ein.'}</p>
    <p class="tfrage">{a.frage}</p>
    {a.zusatz && gewaehlt !== null && <p class="klein">{a.zusatz}</p>}
    <ul class="antworten">{a.optionen.map((o, k) => <li><button class={`antwort${gewaehlt === null ? '' : o === a.richtig ? ' richtig' : o === gewaehlt ? ' falsch' : ' rest'}`} disabled={gewaehlt !== null} onClick={() => antwortGeben(o)}><span class="nr">{'ABCD'[k]}</span><span>{o}</span></button></li>)}</ul>
    {gewaehlt !== null && <>
      <p class="erklaerung"><b>{a.teil.teil}</b> ({ART[a.teil.art]}, {HERKUNFT[a.teil.herkunft]}): {a.teil.bedeutung}. Beispiel: <b>{a.teil.beispiel}</b> – {a.teil.erklaerung}.</p>
      <button class="haupt" onClick={() => { setA(baueAufgabe(teile)); setG(null); }}>Nächste Aufgabe</button>
    </>}
  </section>;
}

export function TerminologieSeite({ ix }: SeitenProps) {
  const [teile, setTeile] = useState<Teil[]>([]);
  const [suche, setSuche] = useState(''), [art, setArt] = useState('alle');
  useEffect(() => { fetch('daten/terminologie.json').then((r) => r.json()).then(setTeile).catch(() => setTeile([])); }, []);
  void ix;
  const gefiltert = teile.filter((t) => (art === 'alle' || t.art === art) && (!suche.trim() || [t.teil, t.bedeutung, t.beispiel].some((x) => x.toLowerCase().includes(suche.toLowerCase()))));
  return <>
    <Kopf nr="Teil VI · Fachsprache" titel="Fachsprache und Terminologie" text="Medizinische Begriffe sind aus wenigen Bausteinen gebaut. Wer die Bausteine kennt, versteht auch unbekannte Wörter." zurueck={['lexikon', 'Lexikon']} />
    {!teile.length ? <p>Lädt …</p> : <>
      <Zerleger teile={teile} />
      <Uebung teile={teile} />
      <section class="tliste">
        <h2>Bausteine nachschlagen <small>({gefiltert.length})</small></h2>
        <div class="reihe">
          <input value={suche} onInput={(e) => setSuche((e.target as HTMLInputElement).value)} placeholder="Suchen" aria-label="Bausteine durchsuchen" />
          <div class="wahl" role="group" aria-label="Art">{[['alle', 'alle'], ['praefix', 'Vorsilben'], ['stamm', 'Stämme'], ['suffix', 'Endungen']].map(([k, n]) => <button aria-pressed={art === k} onClick={() => setArt(k)}>{n}</button>)}</div>
        </div>
        <ul class="bausteinliste gross">{gefiltert.map((t) => <li>
          <b class={`baustein ${t.art}`}>{t.teil}</b>
          <span class="art">{ART[t.art]}, {HERKUNFT[t.herkunft]}</span>
          <span>{t.bedeutung}</span>
          <span class="bsp"><b>{t.beispiel}:</b> {t.erklaerung}{kannSprechen() && <button class="knopf klein" onClick={() => sprich(t.beispiel)} aria-label={`${t.beispiel} vorlesen`}><Icon n="play" s={14} />Hören</button>}</span>
        </li>)}</ul>
      </section>
      <p class="klein"><Text t="Die Aussprache gibt die im deutschen Sprachraum übliche Schulaussprache wieder und wird von der Stimme des Browsers erzeugt; sie ist eine Annäherung und keine wissenschaftliche Lautschrift. Die Zerlegung erkennt nur die hier gesammelten Bausteine." /></p>
    </>}
  </>;
}
