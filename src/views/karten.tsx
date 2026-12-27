import { useEffect, useMemo, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import type { Begriff } from '../lib/typen';
import { faellig, istOffen, mische, plane, tag, type Note } from '../lib/lernen';
import { ladeLexikon } from '../lib/daten';
import { antworte, usePr } from '../lib/store';
import { Balken, Favorit, Icon, Laden, Text, Wahl } from '../lib/ui';
export const Karteikarten = ({ ix }: SeitenProps) => <Laden k="karten" p={ladeLexikon}>{(l) => <Stapel alle={l} ix={ix} />}</Laden>;
const NOTEN: [Note, string][] = [[0, 'Nochmal'], [1, 'Schwer'], [2, 'Gut'], [3, 'Leicht']];
const wann = (d: number) => (d === 1 ? 'morgen' : d < 31 ? `in ${d} Tagen` : `in ${Math.round(d / 30)} Mon.`);
function Stapel({ alle, ix }: { alle: Begriff[]; ix: SeitenProps['ix'] }) {
  const p = usePr(), [m, setM] = useState(''), [ri, setRi] = useState<'fach' | 'def'>('fach'), [lauf, setL] = useState<Begriff[] | null>(null), [i, setI] = useState(0), [auf, setAuf] = useState(false), [n, setN] = useState<[number, number]>([0, 0]);
  const st = useMemo(() => Object.fromEntries(ix.module.flatMap((x) => x.lektionen).map((l) => [l.id, l.st])), [ix]), offen = useMemo(() => new Set(ix.module.filter((x) => istOffen(p, x, ix)).map((x) => x.id)), []);
  const wahl = alle.filter((b) => (m === 'fav' ? p.favoriten.includes(`b:${b.id}`) : m ? b.m === m : offen.has(b.m))), fall = new Set(faellig(p, 'b:')), due = wahl.filter((b) => fall.has(`b:${b.id}`)), neu = wahl.filter((b) => !p.karten[`b:${b.id}`]).sort((a, b) => (p.gelesen[b.l] ? 1 : 0) - (p.gelesen[a.l] ? 1 : 0) || st[a.l] - st[b.l]);
  const karte = lauf?.[i];
  const note = (g: Note) => { if (!karte || !auf) return; antworte({ id: `b:${karte.id}`, m: karte.m, st: st[karte.l] }, g > 0, 'karten', g); if (g === 0) setL([...lauf!, karte]); setN(g > 0 ? [n[0] + 1, n[1]] : [n[0], n[1] + 1]); setAuf(false); setI(i + 1); };
  useEffect(() => { const h = (e: KeyboardEvent) => { if (!karte || (e.target as HTMLElement).closest('dialog,input,textarea,select')) return; if (!auf && (e.key === ' ' || e.key === 'Enter') && !(e.target as HTMLElement).closest('a,button')) { e.preventDefault(); setAuf(true); } else if (auf && '1234'.includes(e.key)) note((+e.key - 1) as Note); }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); });
  if (!lauf) return <section class="auswertung"><h1>Karteikarten</h1><p class="vorspann">{alle.length} Fachbegriffe. Du bewertest dich selbst, danach richtet sich der nächste Termin.</p>
    <label class="feld">Stapel<select value={m} onChange={(e) => setM(e.currentTarget.value)}><option value="">Alle offenen Module</option><option value="fav">Meine Favoriten</option>{ix.module.filter((x) => offen.has(x.id)).map((x) => <option value={x.id}>{x.titel}</option>)}</select></label><div class="feld"><span>Vorderseite</span><Wahl name="Vorderseite" wert={ri} optionen={[['fach', 'Fachbegriff'], ['def', 'Bedeutung']]} setze={setRi} /></div>
    <dl class="werte"><div><dt>Heute fällig</dt><dd>{due.length}</dd></div><div><dt>Noch neu</dt><dd>{neu.length}</dd></div><div><dt>Gelernt</dt><dd>{wahl.length - neu.length}</dd></div></dl>
    <div class="reihe"><button class="haupt gross" disabled={!due.length && !neu.length} onClick={() => { setL([...due.slice(0, 40), ...neu.slice(0, due.length > 20 ? 3 : 10)]); setI(0); setN([0, 0]); }}>{due.length ? 'Wiederholen und Neues lernen' : 'Neue Karten lernen'}</button>{!due.length && !neu.length && wahl.length > 0 && <button class="knopf gross" onClick={() => { setL(mische(wahl).slice(0, 15)); setI(0); setN([0, 0]); }}>Trotzdem üben</button>}</div>{!wahl.length && <p>Dieser Stapel ist leer. {m === 'fav' && 'Merke dir Begriffe im Lexikon mit dem Stern.'}</p>}</section>;
  if (!karte) return <section class="auswertung"><h1>Stapel geschafft</h1><p>{n[0]} gewusst, {n[1]} noch einmal gelernt.</p><div class="reihe"><button class="haupt" onClick={() => setL(null)}>Zur Übersicht</button><a class="knopf" href="#start">Startseite</a></div></section>;
  return <section class="runde"><header><button class="rund" aria-label="Stapel beenden" onClick={() => setL(null)}><Icon n="zu" /></button><Balken w={i / lauf.length} label="Fortschritt" /><span class="zaehler">{i + 1} / {lauf.length}</span></header>
    <div class={`karte ${auf ? 'auf' : ''}`} key={i}><div class="kvorn">{ri === 'fach' ? <><h2>{karte.fach}</h2>{karte.lat && karte.lat !== karte.fach && <p><i lang="la">{karte.lat}</i></p>}</> : <p class="kdef"><Text t={karte.def} /></p>}</div>{auf && <div class="khinten">{ri === 'fach' ? <><p><b>{karte.de}</b></p><p class="kdef"><Text t={karte.def} /></p></> : <><h2>{karte.fach}</h2><p>{karte.de}{karte.lat && karte.lat !== karte.fach && <>, <i lang="la">{karte.lat}</i></>}</p></>}<p class="klein"><b>Klinik:</b> <Text t={karte.klinik} /></p></div>}</div>
    {!auf ? <button class="haupt gross" onClick={() => setAuf(true)}>Antwort zeigen</button> : <div class="noten">{NOTEN.map(([g, t]) => { const k = p.karten[`b:${karte.id}`], f = !k || k.f <= tag() ? plane(k, g).i : g === 0 ? 1 : k.i; return <button class={`n${g}`} onClick={() => note(g)}><b>{t}</b><small>{wann(f)}</small></button>; })}</div>}
    <footer><div class="reihe"><Favorit id={`b:${karte.id}`} name={karte.fach} /><a href={`#begriff-${karte.id}`}>Im Lexikon</a></div></footer></section>;
}
