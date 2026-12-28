import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { usePr } from '../lib/store';
import { Icon, Kopf } from '../lib/ui';

/**
 * Lernbegleiter: stellt Fragen an das Sprachmodell der Umgebung, in der diese
 * Anwendung läuft. Es wird kein Schlüssel in der Anwendung gespeichert und keine
 * eigene Verbindung zu einem Anbieter aufgebaut; die Umgebung stellt den Zugang
 * bereit oder eben nicht. Ohne diesen Zugang bleibt der Bereich abgeschaltet und
 * nennt die Voraussetzungen.
 */
type Rolle = 'user' | 'assistant';
interface Nachricht { rolle: Rolle; text: string }

interface SampleAntwort { text: string; truncated?: boolean }
type Sample = ((eingabe: { role: Rolle; content: string }[], opt?: { onText?: (x: { text: string }) => void; signal?: AbortSignal; modelTier?: string }) => Promise<SampleAntwort>) & { limits?: () => Promise<unknown> };

const MODI = [
  { id: 'frage', titel: 'Frage stellen', hinweis: 'Was möchtest du wissen?', auftrag: 'Beantworte die Frage fachlich korrekt und knapp. Nenne am Ende die Art der Quelle (Lehrbuch, Leitlinie, Fachgesellschaft), auf der die Aussage üblicherweise beruht. Sage ausdrücklich, wenn etwas umstritten oder vereinfacht ist.' },
  { id: 'erklaeren', titel: 'Erklären lassen', hinweis: 'Welches Thema soll erklärt werden?', auftrag: 'Erkläre das Thema in vier Abschnitten: Aufbau, Funktion, Zusammenhang mit anderen Systemen, klinische Bedeutung. Schreibe in ganzen Sätzen, ohne Aufzählungszeichen.' },
  { id: 'pruefen', titel: 'Abfragen lassen', hinweis: 'Zu welchem Thema soll geprüft werden?', auftrag: 'Stelle genau eine offene Prüfungsfrage zum Thema und warte auf die Antwort. Bewerte danach, was richtig war, was fehlte, und stelle eine Nachfrage. Gib keine Musterantwort, bevor der Lernende geantwortet hat.' },
  { id: 'plan', titel: 'Lernplan', hinweis: 'Wofür soll geplant werden? Zum Beispiel: Prüfung in drei Wochen', auftrag: 'Erstelle einen realistischen Lernplan mit Wochenzielen und täglichem Aufwand in Minuten. Beziehe Wiederholung und aktives Abrufen ein.' },
] as const;

export function TutorSeite({ ix }: SeitenProps) {
  const p = usePr();
  const [sample, setSample] = useState<Sample | null | undefined>(undefined);
  const [modus, setModus] = useState<typeof MODI[number]>(MODI[0]);
  const [eingabe, setEingabe] = useState('');
  const [verlauf, setVerlauf] = useState<Nachricht[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  const abbruch = useRef<AbortController | null>(null);
  const ende = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude;
    if (!c?.use) { setSample(null); return; }
    // Achtung: sample ist selbst eine Funktion. Ohne den Umweg über eine
    // Rückgabefunktion würde useState sie als Aktualisierungsfunktion aufrufen.
    c.use('sample').then((s) => setSample(() => (s as Sample) ?? null)).catch(() => setSample(null));
  }, []);
  useEffect(() => { ende.current?.scrollIntoView({ behavior: 'smooth' }); }, [verlauf, laeuft]);

  const stufe = p?.stufe ?? 3;
  const offen = ix.module.filter((m) => m.lektionen.some((l) => (p?.bestanden[l.id] ?? 0) < 60)).slice(0, 5).map((m) => m.titel);
  /** Der Auftrag beschreibt Rolle, Niveau und Form. Er enthält keine persönlichen Angaben. */
  const auftrag = () => [
    'Du bist Lernbegleiter in einer Lernanwendung für Anatomie und Physiologie im deutschsprachigen Rettungsdienst und Pflegebereich.',
    `Das Niveau entspricht Lernstufe ${stufe} von 5 (1 Anfänger, 5 Medizinstudium). Antworte auf Deutsch.`,
    offen.length ? `Noch nicht abgeschlossene Themen: ${offen.join(', ')}.` : '',
    modus.auftrag,
    'Gib keine Behandlungsempfehlung für einen konkreten Menschen und keine Diagnose. Weise auf Unsicherheiten hin, statt zu raten.',
  ].filter(Boolean).join(' ');

  const frage = async (text: string) => {
    if (!sample || laeuft || !text.trim()) return;
    setFehler('');
    const neu: Nachricht[] = [...verlauf, { rolle: 'user', text: text.trim() }];
    setVerlauf(neu); setEingabe(''); setLaeuft(true);
    abbruch.current = new AbortController();
    const eingaben = [{ role: 'user' as Rolle, content: `${auftrag()}\n\nFrage: ${neu[0].text}` }, ...neu.slice(1).map((n) => ({ role: n.rolle, content: n.text }))];
    try {
      let laufend = '';
      const a = await sample(eingaben, {
        signal: abbruch.current.signal,
        onText: ({ text: t }) => { laufend = t; setVerlauf([...neu, { rolle: 'assistant', text: t }]); },
      });
      setVerlauf([...neu, { rolle: 'assistant', text: a.text || laufend }]);
    } catch (e) {
      const code = (e as { code?: string }).code;
      setFehler(code === 'rate_limited' ? 'Das Nutzungslimit ist vorerst erreicht. Bitte später erneut versuchen.'
        : code === 'not_granted' ? 'Für diese Ansicht wurde kein Zugang zum Sprachmodell erteilt.'
        : `Die Anfrage ist fehlgeschlagen: ${(e as Error).message ?? String(e)}`);
      setVerlauf(neu);
    } finally { setLaeuft(false); abbruch.current = null; }
  };

  if (sample === undefined) return <><Kopf nr="Teil V · Übungen" titel="Lernbegleiter" text="Zugang wird geprüft …" /><p role="status">Einen Moment.</p></>;
  if (sample === null) return <>
    <Kopf nr="Teil V · Übungen" titel="Lernbegleiter" text="Freie Fragen an ein Sprachmodell, mündliches Abfragen und Lernpläne." />
    <div class="warnblock"><Icon n="info" s={18} /><span>
      <b>In dieser Umgebung nicht verfügbar.</b> Der Lernbegleiter nutzt ausschließlich einen Zugang, den die Umgebung bereitstellt, in der diese Anwendung läuft. Die Anwendung speichert selbst keinen Schlüssel und baut keine eigene Verbindung zu einem Anbieter auf.
    </span></div>
    <section>
      <h2>Voraussetzungen</h2>
      <ul class="vorausliste">
        <li>Die Anwendung läuft in einer Umgebung, die ein Sprachmodell bereitstellt und dafür um Zustimmung fragt.</li>
        <li>Diese Zustimmung wurde für diese Ansicht erteilt.</li>
        <li>Als eigenständige Internetseite oder lokal geöffnet steht dieser Zugang nicht zur Verfügung. Ein eigener Schlüssel im Browser wäre für jeden Besucher auslesbar und ist deshalb hier bewusst nicht vorgesehen.</li>
      </ul>
      <p>Ohne Lernbegleiter bleiben alle übrigen Bereiche vollständig nutzbar. Mündlich abfragen lässt sich auch ohne Sprachmodell: <a href="#muendlich">zur mündlichen Prüfung</a> mit festen Fragen und Stichwortabgleich.</p>
    </section>
  </>;

  return <>
    <Kopf nr="Teil V · Übungen" titel="Lernbegleiter" text="Freie Fragen, Erklärungen auf dem eigenen Niveau, Abfragen und Lernpläne." />
    <div class="wahl tutorwahl" role="group" aria-label="Was soll der Lernbegleiter tun?">
      {MODI.map((m) => <button aria-pressed={modus.id === m.id} onClick={() => { setModus(m); setVerlauf([]); }}>{m.titel}</button>)}
    </div>
    <div class="warnblock"><Icon n="warnung" s={18} /><span>Die Antworten stammen von einem Sprachmodell. Sie sind <b>nicht fachlich geprüft</b> und können falsch sein. Für Prüfungen und für die Praxis gelten Lehrbuch und Leitlinie, nicht diese Antworten.</span></div>
    <div class="gespraech">
      {verlauf.map((n) => <div class={`blase ${n.rolle === 'user' ? 'ich' : 'tutor'}`}>{n.text.split('\n').filter(Boolean).map((z) => <p>{z}</p>)}</div>)}
      {laeuft && !verlauf.some((n) => n.rolle === 'assistant' && n.text) && <p class="klein" role="status">Der Lernbegleiter denkt nach …</p>}
      <div ref={ende} />
    </div>
    {fehler && <p class="warnblock" role="alert"><Icon n="warnung" s={18} /><span>{fehler}</span></p>}
    <form class="tutorform" onSubmit={(e) => { e.preventDefault(); frage(eingabe); }}>
      <label for="tutoreingabe">{modus.hinweis}</label>
      <textarea id="tutoreingabe" value={eingabe} rows={3} onInput={(e) => setEingabe((e.target as HTMLTextAreaElement).value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); frage(eingabe); } }} />
      <div class="reihe">
        <button class="haupt" type="submit" disabled={laeuft || !eingabe.trim()}>{laeuft ? 'Antwort kommt …' : 'Senden'}</button>
        {laeuft && <button class="knopf" type="button" onClick={() => abbruch.current?.abort()}>Abbrechen</button>}
        {verlauf.length > 0 && !laeuft && <button class="knopf" type="button" onClick={() => setVerlauf([])}>Gespräch zurücksetzen</button>}
      </div>
    </form>
    <p class="klein">Es werden keine persönlichen Angaben übermittelt. Mitgegeben werden nur die gewählte Lernstufe und die Namen noch offener Module, damit die Antwort zum Stand passt.</p>
  </>;
}
