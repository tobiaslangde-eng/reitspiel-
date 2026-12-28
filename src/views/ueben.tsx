import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import type { Frage, Index } from '../lib/typen';
import { STUFEN, begriffFrage, eingabePasst, faellig, istOffen, mische, samen, serie, tag, verzahne, waehle } from '../lib/lernen';
import { ladeAlle, ladeFragen, ladeLexikon, ladeModul } from '../lib/daten';
import { aendere, antworte, gibXp, melde, profil, usePr } from '../lib/store';
import { Balken, Icon, Kopf, Laden, Text } from '../lib/ui';
import { FrageKarte, Runde } from './frage';

const ARTEN: [string, string, string, string, boolean][] = [
  ['anatomie-quiz', 'Anatomie-Quiz', 'Erkenne markierte Organe, Knochen, Muskeln und Gefäße am 3D-Modell.', 'koerper', false],
  ['anatomie-zuordnen', 'Zuordnen', 'Ziehe Fachbegriffe an die richtige Stelle im Körper.', 'ziel', false],
  ['spiel-mc', 'Multiple Choice', 'Jede Antwort wird erklärt, auch die falschen.', 'ueben', true],
  ['spiel-luecke', 'Lückentexte', 'Schreibe das fehlende Fachwort.', 'notiz', true],
  ['spiel-reihe', 'Reihenfolge', 'Bringe Abläufe wie Blutfluss und Reizleitung in Ordnung.', 'wdh', true],
  ['spiel-fehler', 'Fehlersuche', 'Finde die falsche Aussage und berichtige sie.', 'suche', true],
  ['karten', 'Karteikarten', 'Fachbegriffe mit wachsenden Wiederholungsabständen.', 'karten', false],
  ['spiel-zeit', 'Zeit-Challenge', '90 Sekunden. Nur richtige Antworten zählen, Fehler kosten 5 Sekunden.', 'uhr', true],
  ['pruefung', 'Prüfungsmodus', 'Mit Zeitlimit, ohne Rückmeldung, mit Fehleranalyse am Ende.', 'pruefung', false],
];
export function Ueben({ ix }: SeitenProps) {
  const p = usePr(), [m, setM] = useState(''), n = Object.keys(p.karten).filter((id) => p.karten[id].f <= tag() && !id.startsWith('s:') && !id.startsWith('b:')).length;
  return <><Kopf nr="Teil V · Übungen" titel="Üben" text={`Die Schwierigkeit richtet sich nach deiner Stufe (${STUFEN[p.stufe]}) und deinen bisherigen Antworten.`} />
    {n > 0 && <a class="faellig" href="#spiel-wiederholung"><Icon n="wdh" /><span><b>{n} {n === 1 ? 'Aufgabe ist' : 'Aufgaben sind'} heute fällig</b><small>Wiederholen, kurz bevor du sie vergisst, bringt am meisten.</small></span><Icon n="pfeil" /></a>}
    <label class="feld modulwahl">Thema<select value={m} onChange={(e) => setM(e.currentTarget.value)}><option value="">Alle offenen Module</option>{ix.module.filter((x) => istOffen(p, x, ix)).map((x) => <option value={x.id}>{x.titel}</option>)}</select></label>
    <ul class="spiele">{ARTEN.map(([z, t, u, i, mod]) => <li><a href={`#${z}${mod && m ? `-${m}` : ''}`}><Icon n={i} s={28} /><span><b>{t}</b><small>{u}</small></span></a></li>)}</ul></>;
}
const titel: Record<string, string> = { mc: 'Multiple Choice', luecke: 'Lückentext', reihe: 'Reihenfolge', wiederholung: 'Wiederholung', tag: 'Tagesaufgabe' };
/** Aufgaben offener Module; ohne Auswahl keine gesperrten Themen */
async function pool(ix: Index, m: string) { const p = profil(), module = m ? [m] : ix.module.filter((x) => istOffen(p, x, ix)).map((x) => x.id); return { module, fragen: await ladeFragen(module) }; }
export function Spiel({ arg, ix }: SeitenProps) {
  const i = arg.indexOf('-'), art = i < 0 ? arg : arg.slice(0, i), m = i < 0 ? '' : arg.slice(i + 1), p = usePr(), [runde] = useState(() => Date.now());
  if (art === 'fehler') return <Laden k={arg} p={() => fehlerRunden(ix, m)}>{(r) => <Fehlersuche runden={r} />}</Laden>;
  if (art === 'zeit') return <Laden k={arg} p={async () => (await pool(ix, m)).fragen.filter((f) => f.art === 'mc' || f.art === 'fehler')}>{(f) => <Zeit fragen={f} m={m} />}</Laden>;
  if (art === 'tag' && p.tagesaufgabe[tag()] !== undefined && runde - (letzterTag ?? 0) > 1000) return <div class="leer"><h1>Tagesaufgabe erledigt</h1><p>Heute: {p.tagesaufgabe[tag()]} von 5 richtig. {serie(p) > 0 && `Deine Lernserie: ${serie(p)} ${serie(p) === 1 ? 'Tag' : 'Tage'}.`} Morgen warten neue Fragen.</p><a class="haupt" href="#ueben">Weiter üben</a></div>;
  if (!titel[art]) return <div class="leer"><h1>Übung nicht gefunden</h1><a class="haupt" href="#ueben">Zur Übersicht</a></div>;
  return <Laden k={arg} p={async () => {
    const p = profil();
    if (art === 'wiederholung') { const ids = new Set(faellig(p, '')); return verzahne((await ladeAlle()).flatMap((l) => l.fragen).filter((f) => ids.has(f.id)).sort((a, b) => (p.karten[a.id].f < p.karten[b.id].f ? -1 : 1)).slice(0, 20)); }
    const { module, fragen } = await pool(ix, art === 'tag' ? '' : m);
    if (art === 'tag') { const z = samen(tag() + p.id); return mische(fragen.filter((f) => f.st <= p.stufe + 1), z).slice(0, 5); }
    if (art === 'mc') { const lex = await ladeLexikon(), st = Object.fromEntries(ix.module.flatMap((x) => x.lektionen).map((l) => [l.id, l.st])), extra = lex.filter((b) => module.includes(b.m)).map((b) => begriffFrage(b, lex, st[b.l])); return waehle(p, [...fragen.filter((f) => f.art === 'mc'), ...waehle(p, extra, 60)], 10); }
    return waehle(p, fragen.filter((f) => f.art === art), 8);
  }}>{(f) => <Runde fragen={f} modus={art} titel={titel[art]} zurueck={m ? `modul-${m}` : 'ueben'} ende={art === 'tag' ? (e) => { const r = e.filter((x) => x.r).length; letzterTag = runde; if (profil().tagesaufgabe[tag()] === undefined) { aendere((p) => ({ ...p, tagesaufgabe: { ...p.tagesaufgabe, [tag()]: r } })); if (r >= 4) gibXp(25, 'Tagesaufgabe gemeistert'); } } : undefined} />}</Laden>;
}
let letzterTag: number | null = null;

interface FehlerRunde { f: Frage; aussagen: { t: string; f: boolean }[] }
async function fehlerRunden(ix: Index, m: string): Promise<FehlerRunde[]> {
  const p = profil(), module = m ? [m] : ix.module.filter((x) => istOffen(p, x, ix)).map((x) => x.id), l = (await Promise.all(module.map(ladeModul))).flat();
  const f = waehle(p, l.flatMap((x) => x.fragen).filter((x) => x.art === 'fehler' && !x.wahr), 6);
  // Richtige Aussagen stammen aus den Zusammenfassungen desselben Moduls
  return f.map((x) => { const eigene = l.filter((y) => y.m === x.m).flatMap((y) => (y.teile.fazit ?? []).filter((a) => a.t.length > 25 && a.t.length < 170 && !a.t.endsWith(':')).map((a) => a.t.replace(/\*\*/g, ''))); return { f: x, aussagen: mische([{ t: x.q, f: true }, ...mische(eigene).slice(0, 2).map((t) => ({ t, f: false }))]) }; });
}
function Fehlersuche({ runden }: { runden: FehlerRunde[] }) {
  const [i, setI] = useState(0), [w, setW] = useState(-1), [t, setT] = useState(''), [phase, setP] = useState<'suchen' | 'schreiben' | 'pruefen' | 'fertig'>('suchen'), [punkte, setPu] = useState(0), r = runden[i];
  if (!runden.length) return <div class="leer"><h1>Keine Aufgaben</h1><p>Für dieses Thema gibt es noch keine Fehlersuche.</p><a class="haupt" href="#ueben">Zurück</a></div>;
  if (!r) return <section class="auswertung"><h1>{punkte} von {runden.length} gefunden und berichtigt</h1><Balken w={punkte / runden.length} label="Ergebnis" /><p>Nicht gelöste Aussagen sind morgen wieder fällig.</p><div class="reihe"><a class="haupt" href="#ueben">Fertig</a></div></section>;
  const gefunden = w >= 0 && r.aussagen[w].f, buche = (ok: boolean) => { antworte(r.f, ok, 'fehler'); if (ok) setPu(punkte + 1); setP('fertig'); };
  const nimm = (n: number) => { if (w >= 0) return; setW(n); if (r.aussagen[n].f) { setT(r.f.q); setP('schreiben'); } else buche(false); };
  return <section class="runde"><header><a class="rund" href="#ueben" aria-label="Übung beenden"><Icon n="zu" /></a><Balken w={i / runden.length} label="Fortschritt" /><span class="zaehler">{i + 1} / {runden.length}</span></header><h2 class="fq">Welche Aussage ist falsch?</h2>
    <ol class="antworten">{r.aussagen.map((a, n) => <li><button class={`antwort ${w < 0 ? '' : a.f ? 'richtig' : w === n ? 'falsch' : 'rest'}`} disabled={w >= 0} onClick={() => nimm(n)}><span class="nr">{n + 1}</span><span><Text t={a.t} />{w >= 0 && <small>{a.f ? 'Diese Aussage ist falsch.' : 'Diese Aussage stimmt.'}</small>}</span></button></li>)}</ol>
    {phase === 'schreiben' && <form class="korrektur" onSubmit={(e) => { e.preventDefault(); if (eingabePasst(t, [r.f.korrekt!])) buche(true); else setP('pruefen'); }}><label class="feld">Gefunden. Schreib die Aussage jetzt richtig auf.<textarea rows={3} value={t} onInput={(e) => setT(e.currentTarget.value)} /></label><button class="haupt" disabled={t.trim() === r.f.q || !t.trim()}>Vergleichen</button> <button type="button" class="knopf" onClick={() => buche(false)}>Weiß ich nicht</button></form>}
    {phase !== 'schreiben' && w >= 0 && <div class={`erklaerung ${phase === 'fertig' && !gefunden ? 'schlecht' : ''}`} role="status"><p><b>Richtig ist:</b> <Text t={r.f.korrekt!} /></p><p><Text t={r.f.e} /></p>{phase === 'pruefen' && <><p>Deine Fassung: „{t}“. Stimmt sie inhaltlich überein?</p><div class="reihe"><button class="haupt" onClick={() => buche(true)}>Ja, stimmt überein</button><button class="knopf" onClick={() => buche(false)}>Nein</button></div></>}</div>}
    {phase === 'fertig' && <footer><button class="haupt gross" onClick={() => { setI(i + 1); setW(-1); setP('suchen'); setT(''); }}>{i + 1 < runden.length ? 'Weiter' : 'Auswertung'}</button></footer>}</section>;
}
function Zeit({ fragen, m }: { fragen: Frage[]; m: string }) {
  const p = usePr(), [an, setAn] = useState(false), [rest, setR] = useState(90), [i, setI] = useState(0), [r, setRi] = useState(0), [x, setX] = useState(0), ende = useRef(0), warte = useRef(false);
  const liste = useMemo(() => waehle(profil(), fragen, 60), [fragen, an]), key = `zeit${m ? `:${m}` : ''}`, best = p.rekorde[key] ?? 0, fertig = an && (rest <= 0 || i >= liste.length);
  useEffect(() => { if (!an || fertig) return; const t = setInterval(() => setR(Math.max(0, Math.ceil((ende.current - Date.now()) / 1000))), 200); return () => clearInterval(t); }, [an, fertig]);
  useEffect(() => { if (fertig && r > best) { aendere((p) => ({ ...p, rekorde: { ...p.rekorde, [key]: r } })); melde(`Neuer Rekord: ${r}`); } }, [fertig]);
  const los = () => { ende.current = Date.now() + 90000; setR(90); setI(0); setRi(0); setX(0); setAn(true); };
  if (!an) return <div class="leer"><h1>Zeit-Challenge</h1><p>90 Sekunden, so viele richtige Antworten wie möglich. Ein Fehler kostet 5 Sekunden, Raten lohnt sich also nicht. XP gibt es wie sonst auch nur für Neues und Fälliges.</p><p>{best ? `Dein Rekord: ${best}` : 'Noch kein Rekord.'}</p><button class="haupt gross" onClick={los} disabled={!liste.length}>Starten</button></div>;
  if (fertig) return <section class="auswertung"><h1>{r} richtig, {x} falsch</h1><p>{r > 0 && r >= best ? 'Das ist dein Bestwert.' : `Dein Rekord: ${best}`} {r + x > 0 && `Trefferquote ${Math.round((r / (r + x)) * 100)} %.`}</p><p>Falsche Antworten findest du morgen in der Wiederholung.</p><div class="reihe"><button class="haupt" onClick={los}>Noch einmal</button><a class="knopf" href="#ueben">Fertig</a></div></section>;
  return <section class="runde"><header><a class="rund" href="#ueben" aria-label="Beenden"><Icon n="zu" /></a><Balken w={rest / 90} label="Restzeit" klasse={rest <= 10 ? 'knapp' : ''} /><span class="zaehler" role="timer">{rest} s, {r} richtig</span></header>
    <FrageKarte key={`${i}`} f={liste[i]} ab={(ok) => { if (warte.current) return; warte.current = true; antworte(liste[i], ok, 'zeit'); if (ok) setRi((v) => v + 1); else { setX((v) => v + 1); ende.current -= 5000; } setTimeout(() => { warte.current = false; setI((v) => v + 1); }, ok ? 500 : 1500); }} /></section>;
}
