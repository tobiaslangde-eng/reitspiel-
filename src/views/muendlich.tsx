import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { bewerte, note, waehle, type Bewertung, type Frage } from '../pruefung/muendlich';
import { antworte, gibXp, profil, aendere } from '../lib/store';
import { Balken, Icon, Kopf, Text } from '../lib/ui';
import { tag } from '../lib/lernen';

/**
 * Mündliche Prüfung mit virtuellem Prüfer.
 * Der Prüfer liest die Frage vor (Sprachausgabe des Browsers), nimmt die Antwort
 * per Mikrofon oder als Text entgegen, fragt zu fehlenden Punkten nach und wertet
 * am Ende aus. Die Bewertung ist ein Stichwortabgleich, kein Sprachverständnis.
 */
type Erk = { start(): void; stop(): void; abort(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null };
const ErkKlasse = (): (new () => Erk) | null => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null;
const kannSprechen = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function sprich(text: string, an: boolean) {
  if (!an || !kannSprechen()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE'; u.rate = 0.98;
  window.speechSynthesis.speak(u);
}

interface Runde { frage: Frage; antworten: string[]; nachgefragt: number[]; b: Bewertung }

export function MuendlichSeite({ ix }: SeitenProps) {
  const [alle, setAlle] = useState<Frage[] | null>(null);
  const [anzahl, setAnzahl] = useState(4), [tonAn, setTonAn] = useState(true);
  const [lauf, setLauf] = useState<Runde[] | null>(null), [i, setI] = useState(0);
  const [eingabe, setEingabe] = useState(''), [hoert, setHoert] = useState(false), [fehler, setFehler] = useState('');
  const [phase, setPhase] = useState<'frage' | 'nachfrage' | 'rueckmeldung'>('frage');
  const [fertig, setFertig] = useState(false);
  const erk = useRef<Erk | null>(null);
  const p = profil();

  useEffect(() => { fetch('daten/muendlich.json').then((r) => r.json()).then(setAlle).catch(() => setFehler('Fragen konnten nicht geladen werden.')); }, []);
  useEffect(() => () => { erk.current?.abort(); if (kannSprechen()) window.speechSynthesis.cancel(); }, []);

  const r = lauf?.[i];
  // Frage beim Betreten vorlesen
  useEffect(() => {
    if (!r || fertig) return;
    if (phase === 'frage') sprich(r.frage.frage, tonAn);
  }, [i, phase === 'frage', lauf !== null]);

  const starte = () => {
    if (!alle) return;
    const fr = waehle(alle, p.stufe, anzahl);
    setLauf(fr.map((f) => ({ frage: f, antworten: [], nachgefragt: [], b: { getroffen: [], fehlend: f.punkte.map((_, k) => k), anteil: 0 } })));
    setI(0); setPhase('frage'); setEingabe(''); setFertig(false);
  };

  const hoeren = () => {
    const K = ErkKlasse();
    if (!K) { setFehler('Dieser Browser kennt keine Spracherkennung. Bitte die Antwort eintippen.'); return; }
    if (hoert) { erk.current?.stop(); return; }
    const e = new K();
    e.lang = 'de-DE'; e.continuous = true; e.interimResults = true;
    let fest = eingabe ? eingabe + ' ' : '';
    e.onresult = (ev: any) => {
      let vorlaeufig = '';
      for (let k = ev.resultIndex; k < ev.results.length; k++) {
        const t = ev.results[k][0].transcript;
        if (ev.results[k].isFinal) fest += t + ' '; else vorlaeufig += t;
      }
      setEingabe((fest + vorlaeufig).trimStart());
    };
    e.onerror = (ev: any) => { setFehler(ev.error === 'not-allowed' ? 'Das Mikrofon ist nicht freigegeben. Bitte die Antwort eintippen.' : 'Die Spracherkennung wurde unterbrochen. Bitte die Antwort eintippen.'); setHoert(false); };
    e.onend = () => setHoert(false);
    erk.current = e; setFehler(''); setHoert(true); e.start();
  };

  const abgeben = () => {
    if (!lauf || !r) return;
    erk.current?.stop();
    const text = eingabe.trim(); if (!text) return;
    const neu = [...lauf];
    const antworten = [...r.antworten, text];
    const b = bewerte(r.frage, antworten);
    neu[i] = { ...r, antworten, b };
    setLauf(neu); setEingabe('');
    // Bis zu zwei Nachfragen zu fehlenden Punkten
    if (b.fehlend.length && r.nachgefragt.length < 2 && phase !== 'rueckmeldung') {
      const k = b.fehlend.find((x) => !r.nachgefragt.includes(x));
      if (k !== undefined) {
        neu[i] = { ...neu[i], nachgefragt: [...r.nachgefragt, k] };
        setLauf([...neu]); setPhase('nachfrage');
        sprich(r.frage.punkte[k].nach, tonAn);
        return;
      }
    }
    setPhase('rueckmeldung');
    antworte({ id: `muendlich:${r.frage.id}`, m: r.frage.modul, st: r.frage.stufe }, b.anteil >= 0.6, 'muendlich');
    sprich(b.anteil >= 0.75 ? 'Danke, das war weitgehend vollständig.' : 'Danke. Sehen Sie sich an, was gefehlt hat.', tonAn);
  };

  const weiter = () => {
    if (!lauf) return;
    if (i + 1 < lauf.length) { setI(i + 1); setPhase('frage'); setEingabe(''); return; }
    const anteil = lauf.reduce((s, x) => s + x.b.anteil, 0) / lauf.length;
    const m: Record<string, [number, number]> = {};
    for (const x of lauf) { const v = m[x.frage.modul] ?? [0, 0]; m[x.frage.modul] = [v[0] + x.b.getroffen.length, v[1] + x.frage.punkte.length]; }
    aendere((x) => ({ ...x, pruefungen: [...x.pruefungen, { d: tag(), art: 'muendlich', titel: 'Mündliche Prüfung', pct: Math.round(anteil * 100), n: lauf.length, sek: 0, m }] }));
    if (anteil >= 0.75) gibXp(35, 'Mündliche Prüfung bestanden');
    setFertig(true);
  };

  const letzteNachfrage = r && r.nachgefragt.length ? r.frage.punkte[r.nachgefragt[r.nachgefragt.length - 1]] : null;

  if (fehler && !alle) return <><Kopf nr="Teil V · Prüfungen" titel="Mündliche Prüfung" text="" zurueck={['pruefung', 'Prüfungszentrum']} /><p>{fehler}</p></>;

  if (!lauf) return <>
    <Kopf nr="Teil V · Prüfungen" titel="Mündliche Prüfung" text="Ein virtueller Prüfer stellt offene Fragen, hört zu und fragt nach, wenn etwas fehlt. Sprechen oder tippen – beides geht." zurueck={['pruefung', 'Prüfungszentrum']} />
    <section class="karte mhinweis">
      <h2>Wie bewertet wird</h2>
      <p>Zu jeder Frage sind die erwarteten Punkte hinterlegt. Die Prüfung vergleicht Ihre Antwort mit diesen Stichwörtern und ihren Synonymen. <b>Sie versteht den Sinn Ihrer Sätze nicht</b>: Eine inhaltlich richtige Antwort mit anderen Worten kann als unvollständig gelten, und ein genanntes Stichwort zählt auch dann, wenn der Satz darum herum falsch ist. Nutzen Sie die Musterantwort zum Abgleich.</p>
      <p class="klein">Spracheingabe und Sprachausgabe stellt der Browser bereit. Die Spracherkennung von Chrome und Edge verarbeitet die Aufnahme auf Servern des Herstellers; Firefox und manche Browser bieten keine Erkennung, dort wird getippt. Es werden keine Aufnahmen gespeichert.</p>
      {!ErkKlasse() && <p class="warn">Dieser Browser bietet keine Spracherkennung. Die Prüfung läuft dann mit Texteingabe.</p>}
      {!kannSprechen() && <p class="warn">Dieser Browser bietet keine Sprachausgabe. Die Fragen werden nur angezeigt.</p>}
    </section>
    <div class="reihe">
      <div class="wahl" role="group" aria-label="Zahl der Fragen">{[3, 4, 6].map((n) => <button aria-pressed={anzahl === n} onClick={() => setAnzahl(n)}>{n} Fragen</button>)}</div>
      <label class="schalter"><input type="checkbox" checked={tonAn} onChange={(e) => setTonAn((e.target as HTMLInputElement).checked)} /> Fragen vorlesen</label>
    </div>
    <p><button class="haupt" disabled={!alle} onClick={starte}>Prüfung beginnen</button></p>
    {alle && <p class="klein">{alle.length} Fragen stehen zur Auswahl, passend zu Ihrer Lernstufe gewichtet.</p>}
  </>;

  if (fertig) {
    const anteil = lauf.reduce((s, x) => s + x.b.anteil, 0) / lauf.length;
    return <>
      <Kopf titel="Mündliche Prüfung: Auswertung" text={`${Math.round(anteil * 100)} % der erwarteten Punkte genannt – ${note(anteil)}.`} zurueck={['pruefung', 'Prüfungszentrum']} />
      <Balken w={anteil} label="Genannte Punkte" />
      <ol class="nachlesen">{lauf.map((x) => <li>
        <h3>{x.frage.frage}</h3>
        <p class="klein">{Math.round(x.b.anteil * 100)} % · {note(x.b.anteil)}</p>
        <p><b>Genannt:</b> {x.b.getroffen.length ? x.b.getroffen.map((k) => x.frage.punkte[k].name).join(', ') : 'nichts davon'}</p>
        <p><b>Gefehlt:</b> {x.b.fehlend.length ? x.b.fehlend.map((k) => x.frage.punkte[k].name).join(', ') : '–'}</p>
        <p><b>Musterantwort.</b> <Text t={x.frage.muster} /></p>
        <p class="klein">Ihre Antwort: {x.antworten.join(' – ') || '–'}</p>
      </li>)}</ol>
      <p class="reihe"><button class="haupt" onClick={() => { setLauf(null); setFertig(false); }}>Neue Prüfung</button><a class="knopf" href="#pruefung">Zum Prüfungszentrum</a></p>
      <p class="klein">Die Bewertung beruht auf einem Stichwortabgleich. Sie ersetzt keine mündliche Prüfung mit einem Menschen und ist kein Nachweis über Kenntnisse.</p>
    </>;
  }

  return <article class="muendlich">
    <Kopf titel={`Frage ${i + 1} von ${lauf.length}`} text="" zurueck={['pruefung', 'Prüfungszentrum']} />
    <Balken w={i / lauf.length} label="Fortschritt" />
    <section class="karte pruefer">
      <p class="pname"><Icon n="patient" s={20} /> Prüfer</p>
      <p class="pfrage">{r!.frage.frage}</p>
      {phase === 'nachfrage' && letzteNachfrage && <p class="pnach">Nachfrage: {letzteNachfrage.nach}</p>}
      {kannSprechen() && <button class="knopf" onClick={() => sprich(phase === 'nachfrage' && letzteNachfrage ? letzteNachfrage.nach : r!.frage.frage, true)}>Noch einmal vorlesen</button>}
    </section>
    {phase !== 'rueckmeldung' ? <section class="antwortfeld">
      <label for="mantwort">Ihre Antwort</label>
      <textarea id="mantwort" rows={4} value={eingabe} placeholder="Sprechen oder tippen" onInput={(e) => setEingabe((e.target as HTMLTextAreaElement).value)} />
      <div class="reihe">
        <button class={`knopf${hoert ? ' aktiv' : ''}`} onClick={hoeren} aria-pressed={hoert}><Icon n={hoert ? 'pause' : 'play'} s={18} />{hoert ? 'Aufnahme beenden' : 'Sprechen'}</button>
        <button class="haupt" disabled={!eingabe.trim()} onClick={abgeben}>Antwort abgeben</button>
      </div>
      {fehler && <p class="warn">{fehler}</p>}
    </section> : <section class="rueckmeldung">
      <h2>{Math.round(r!.b.anteil * 100)} % der erwarteten Punkte · {note(r!.b.anteil)}</h2>
      <p><b>Genannt:</b> {r!.b.getroffen.length ? r!.b.getroffen.map((k) => r!.frage.punkte[k].name).join(', ') : 'nichts davon'}</p>
      {r!.b.fehlend.length > 0 && <p><b>Gefehlt:</b> {r!.b.fehlend.map((k) => r!.frage.punkte[k].name).join(', ')}</p>}
      <p><b>Musterantwort.</b> <Text t={r!.frage.muster} /></p>
      <button class="haupt" onClick={weiter}>{i + 1 < lauf.length ? 'Nächste Frage' : 'Prüfung abschließen'}</button>
    </section>}
  </article>;
}
