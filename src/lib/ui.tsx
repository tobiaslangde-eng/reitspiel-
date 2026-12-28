import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { basisPfad } from './pfad';
import { Schema, SCHEMATA } from '../schemata';
import { aendere, favorit, melde, usePr } from './store';
import { tag } from './lernen';

const I: Record<string, string> = {
  start: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', lektion: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', koerper: 'M12 3a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 12 3zM6 9.5h12M9.5 9.5V15L9 21M14.5 9.5V15l.5 6M9.5 15h5', ueben: 'M12 3a9 9 0 1 0 9 9M8 12l3 3 9-10',
  klinik: 'M3 12h4l2-6 4 13 3-9 1.5 2H21', buch: 'M6 3h12v18H8a2 2 0 0 1-2-2zM6 17h12M10 7h4', suche: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l5 5', person: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c1-5 4-6 8-6s7 1 8 6', stern: 'M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9L6.700 20l1.100-6L3.400 9.800l6-.8z', zu: 'M5 5l14 14M19 5L5 19', pfeil: 'M5 12h14M13 6l6 6-6 6', zurueck: 'M19 12H5M11 6l-6 6 6 6', haken: 'M4 13l5 5L20 6', plus: 'M12 5v14M5 12h14', netz: 'M6 6h5v4H6zM13 14h5v4h-5zM13 4h5v4h-5zM11 8h2M11 16H8.5a.5.5 0 0 1-.5-.5V10', minus: 'M5 12h14',
  puls: 'M3 12h5l2-5 4 10 2-5h5', gehirn: 'M12 5a3 3 0 0 0-5 1 3 3 0 0 0-2 5 3 3 0 0 0 1 5 3 3 0 0 0 6 2zM12 5a3 3 0 0 1 5 1 3 3 0 0 1 2 5 3 3 0 0 1-1 5 3 3 0 0 1-6 2z', wdh: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5', sim: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM9 14.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z', patient: 'M9 3v5a4 4 0 0 1-8 0V3M5 12v3a5 5 0 0 0 10 0v-2M15 13a2.500 2.500 0 1 1 5 0 2.500 2.500 0 0 1-5 0z', pruefung: 'M6 3h9l4 4v14H6zM9 12l2 2 4-4M9 18h6', schloss: 'M6 11h12v10H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', uhr: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l4 2', auge: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', augezu: 'M3 3l18 18M6 7c-2 1-3 3-4 5 3 5 6 7 10 7 2 0 4-.5 5-1.500M10 5c5-1 9 2 12 7l-2 3', ebenen: 'M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5', ziel: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 1v5M12 18v5M1 12h5M18 12h5', karten: 'M8 8h12v12H8zM4 16V4h12', statistik: 'M4 20V10M10 20V4M16 20v-7M21 20H3', flagge: 'M5 21V4h12l-2 4 2 4H5', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', schnitt: 'M4 4h16v16H4zM12 2v20', info: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v6M12 7.500v.1', notiz: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4', medikament: 'M6 12l6-6a4.200 4.200 0 0 1 6 6l-6 6a4.200 4.200 0 0 1-6-6zM9 9l6 6', kreis: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z',
  lunge: 'M12 4v7M9.5 11c-2.2 0-3.8 2.2-3.8 4.8S6.6 20 8.4 20s2.6-1.6 2.6-3.6V11zM14.5 11c2.2 0 3.8 2.2 3.8 4.8S17.4 20 15.6 20 13 18.4 13 16.4V11z',
  muskel: 'M5.5 9.5c3-3 7.5-3.4 9.5-1.4l3.5 3.2c1.4 1.4.9 3.8-1 4.3l-6.8 1.6c-3 .7-5.7-1-5.7-4.2zM8.5 8.6V5',
  knochen: 'M6.5 17.5l11-11M5.2 15.4a2.4 2.4 0 1 0 3.4 3.4M15.4 5.2a2.4 2.4 0 1 0 3.4 3.4',
  magen: 'M9.5 4v4.5c0 3-4.5 3.2-4.5 7A5 5 0 0 0 15 16c0-2.2 1.2-3.2 3-3.2',
  leber: 'M4.5 8.5h10.8c2.8 0 4.7 1.9 4.7 4.3S18 17.5 15.3 17.5H9c-2.8 0-4.5-2-4.5-4.8zM12 8.5v3.2',
  niere: 'M9.5 5c3 0 5 2.6 5 7s-2 7-5 7-4.2-2-4.2-3.6S7.4 13 7.4 12 5.3 9.6 5.3 8.6 6.5 5 9.5 5zM14.5 12H19',
  hormon: 'M12 4.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6.8 19a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zM17.2 19a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zM10 10.4l-2 3.2M14 10.4l2 3.2',
  schild: 'M12 3.2l7 2.8v5.6c0 4-2.9 7-7 9.2-4.1-2.2-7-5.2-7-9.2V6zM9.2 12.2l2 2 3.8-4',
  tropfen: 'M12 3.4s5.8 6.4 5.8 9.8a5.8 5.8 0 0 1-11.6 0c0-3.4 5.8-9.8 5.8-9.8z',
  zeichnen: 'M4 20l4-1 10-10a2.1 2.1 0 0 0-3-3L5 16z M14 7l3 3', mehr: 'M5 12h.01M12 12h.01M19 12h.01', lupe: 'M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zM16 16l5 5M10.5 7v7M7 10.5h7', herz: 'M12 20S4 15 4 9.5A3.5 3.5 0 0 1 12 7a3.5 3.5 0 0 1 8 2.5C20 15 12 20 12 20z', drehen: 'M12 4a8 8 0 1 1-7.5 10.5M4 9l1 5 5-1',
};
export const Icon = ({ n, s = 22, voll }: { n: string; s?: number; voll?: boolean }) => <svg width={s} height={s} viewBox="0 0 24 24" fill={voll ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={I[n] ?? I.info} /></svg>;

/** Quellenangabe mit Stand, überall gleich aufgebaut */
export const Quellen = ({ k, ix, stand = true }: { k: string; ix: { quellen: Record<string, { t: string; u?: string }>; stand: string }; stand?: boolean }) =>
  <p class="quellzeile klein">Quellen: {k.split(',').map((x) => x.trim()).filter((x) => ix.quellen[x]).map((x, i) => <>{i ? '; ' : ''}{ix.quellen[x].u ? <a href={ix.quellen[x].u} target="_blank" rel="noopener">{ix.quellen[x].t}</a> : ix.quellen[x].t}</>)}{stand && <>. Stand: {datum(ix.stand)}.</>}</p>;

/** Inline-Auszeichnung: **fett** und _lateinisch_ */
export interface Erklaerbar { id: string; fach: string; de: string; lat: string; def: string }
/**
 * Fließtext mit **fett** und _lateinisch_. Sind Fachbegriffe übergeben, wird jeder
 * davon im Text einmal anklickbar ausgezeichnet, wie die Ersterwähnung in einem Lehrbuch.
 */
export function Text({ t, begriffe, aufBegriff }: { t: string; begriffe?: Erklaerbar[]; aufBegriff?: (b: Erklaerbar) => void }) {
  const r: ComponentChildren[] = []; const re = /\*\*(.+?)\*\*|(?<![\wäöüÄÖÜ])_([^_]+?)_(?![\wäöüÄÖÜ])/g; let i = 0, m;
  const roh = (s: string): ComponentChildren => (begriffe && aufBegriff ? zeigeBegriffe(s, begriffe, aufBegriff) : s);
  while ((m = re.exec(t))) { r.push(roh(t.slice(i, m.index))); r.push(m[1] ? <strong>{roh(m[1])}</strong> : <i lang="la">{m[2]}</i>); i = m.index + m[0].length; }
  r.push(roh(t.slice(i))); return <>{r}</>;
}
const flucht = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function zeigeBegriffe(s: string, begriffe: Erklaerbar[], auf: (b: Erklaerbar) => void): ComponentChildren {
  const lang = [...begriffe].sort((a, b) => b.fach.length - a.fach.length).filter((b) => b.fach.length > 3);
  if (!lang.length || !s) return s;
  const re = new RegExp(`(?<![\\wäöüß])(${lang.map((b) => flucht(b.fach)).join('|')})(?![\\wäöüß])`, 'gi');
  const teile: ComponentChildren[] = []; let i = 0, m: RegExpExecArray | null; const schon = new Set<string>();
  while ((m = re.exec(s))) {
    const b = lang.find((x) => x.fach.toLowerCase() === m![1].toLowerCase());
    if (!b || schon.has(b.id)) continue;
    schon.add(b.id); teile.push(s.slice(i, m.index));
    teile.push(<button type="button" class="fachbegriff" onClick={() => auf(b)} title={`${b.fach}: Erklärung anzeigen`}>{m[1]}</button>);
    i = m.index + m[0].length;
  }
  if (!teile.length) return s;
  teile.push(s.slice(i)); return <>{teile}</>;
}
const ALT: Record<string, string> = { hero: 'Anatomischer Körper mit Muskeln', herz: 'Herz von vorn', lunge: 'Lunge und Luftwege', gehirn: 'Gehirn von der Seite', skelett: 'Skelett von vorn' };
export function Bild({ n, alt, faul = true }: { n: string; alt?: string; faul?: boolean }) {
  if (n.startsWith('schema:')) return SCHEMATA[n.slice(7)] ? <Schema id={n.slice(7)} /> : null;
  return <img src={`${basisPfad}bilder/${n}.webp`} alt={alt ?? ALT[n] ?? ''} loading={faul ? 'lazy' : 'eager'} decoding="async" />;
}
export const Balken = ({ w, label, klasse = '' }: { w: number; label: string; klasse?: string }) => <div class={`balken ${klasse}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(w * 100)}><i style={{ transform: `scaleX(${Math.min(1, Math.max(0, w))})` }} /></div>;
export function Dialog({ titel, zu, children, breit }: { titel: string; zu: () => void; children: ComponentChildren; breit?: boolean }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; d.showModal(); return () => { if (d.open) d.close(); }; }, []);
  return <dialog ref={r} class={breit ? 'breit' : ''} aria-label={titel} onCancel={(e) => { e.preventDefault(); zu(); }} onClick={(e) => e.target === r.current && zu()}><div class="dinhalt"><header><h2>{titel}</h2><button class="rund" onClick={zu} aria-label="Schließen"><Icon n="zu" /></button></header>{children}</div></dialog>;
}
export const Wahl = <T extends string | number>({ name, wert, optionen, setze, klasse = '' }: { name: string; wert: T; optionen: [T, string][]; setze: (w: T) => void; klasse?: string }) => <div class={`wahl ${klasse}`} role="group" aria-label={name}>{optionen.map(([w, t]) => <button type="button" aria-pressed={w === wert} onClick={() => setze(w)}>{t}</button>)}</div>;
export function Favorit({ id, name }: { id: string; name: string }) { const p = usePr(), an = p.favoriten.includes(id); return <button class={`rund ${an ? 'an' : ''}`} aria-pressed={an} aria-label={`${name} ${an ? 'aus Favoriten entfernen' : 'als Favorit merken'}`} title={an ? 'Favorit' : 'Merken'} onClick={() => favorit(id)}><Icon n="stern" voll={an} /></button>; }
export function Notiz({ id }: { id: string }) {
  const p = usePr(), [offen, setO] = useState(!!p.notizen[id]), [t, setT] = useState(p.notizen[id] ?? '');
  useEffect(() => { setT(p.notizen[id] ?? ''); setO(!!p.notizen[id]); }, [id]);
  const sichere = () => { if (t !== (p.notizen[id] ?? '')) aendere((p) => { const n = { ...p.notizen }; if (t.trim()) n[id] = t; else delete n[id]; return { ...p, notizen: n }; }); };
  return offen ? <label class="notiz"><span>Meine Notiz</span><textarea rows={3} value={t} onInput={(e) => setT(e.currentTarget.value)} onBlur={sichere} placeholder="Eselsbrücke, Frage, Merksatz" /></label> : <button class="leise" onClick={() => setO(true)}><Icon n="notiz" s={18} /> Notiz hinzufügen</button>;
}
export async function kopiere(t: string, ok = 'Kopiert') { try { await navigator.clipboard.writeText(t); melde(ok); return true; } catch { melde('Kopieren wurde blockiert. Bitte den Text markieren.'); return false; } }
export function FehlerMelden({ ort }: { ort: string }) {
  const [auf, setA] = useState(false), [t, setT] = useState('');
  const text = `Fachlicher Hinweis zu „${ort}“ (Stand der App 27.12.2026):\n${t.trim()}`;
  return <><button class="leise" onClick={() => setA(true)}><Icon n="flagge" s={18} /> Fehler melden</button>
    {auf && <Dialog titel="Fehler melden" zu={() => setA(false)}><p>Zu: <b>{ort}</b></p><label class="feld">Was stimmt nicht? Wenn möglich mit Quelle.<textarea rows={5} value={t} onInput={(e) => setT(e.currentTarget.value)} /></label>
      <p class="klein">Die Meldung bleibt auf diesem Gerät gespeichert. Zum Weiterleiten kannst du sie kopieren oder als öffentliches GitHub-Issue anlegen.</p>
      <div class="reihe"><button class="haupt" disabled={t.trim().length < 5} onClick={() => { aendere((p) => ({ ...p, meldungen: [{ d: tag(), ort, text: t.trim() }, ...p.meldungen] })); void kopiere(text, 'Gespeichert und kopiert'); setA(false); setT(''); }}>Speichern und kopieren</button>
        <a class="knopf" target="_blank" rel="noopener" aria-disabled={t.trim().length < 5} href={t.trim().length < 5 ? undefined : `https://github.com/tobiaslangde-eng/reitspiel-/issues/new?title=${encodeURIComponent(`Fachlicher Hinweis: ${ort}`)}&body=${encodeURIComponent(text)}`}>GitHub-Issue öffnen</a></div></Dialog>}</>;
}
export function Laden<T>({ p, children, k }: { p: () => Promise<T>; children: (d: T) => JSX.Element | null; k: string }) {
  const [z, setZ] = useState<{ k: string; d?: T; f?: string }>({ k: '' }), [n, setN] = useState(0);
  useEffect(() => { let an = true; p().then((d) => an && setZ({ k, d }), (e) => an && setZ({ k, f: String(e.message ?? e) })); return () => { an = false; }; }, [k, n]);
  if (z.k !== k) return <div class="laden" role="status">Inhalte werden geladen</div>;
  if (z.f) return <div class="leer"><h2>Laden fehlgeschlagen</h2><p>{z.f}. Prüfe die Verbindung.</p><button class="haupt" onClick={() => { setZ({ k: '' }); setN(n + 1); }}>Erneut versuchen</button></div>;
  return children(z.d as T);
}
/** Seitenkopf im Stil eines Fachbuchkapitels: Rubrik, Titel, lateinische Bezeichnung, Vorspann */
export const Kopf = ({ titel, text, zurueck, nr, lat, children }: { titel: string; text?: string; zurueck?: [string, string]; nr?: string; lat?: string; children?: ComponentChildren }) => <header class="kopf">{zurueck && <a class="zurueck" href={`#${zurueck[0]}`}><Icon n="zurueck" s={18} /> {zurueck[1]}</a>}{nr && <span class="kapitelnr">{nr}</span>}<div class="kopfzeile"><h1>{titel}</h1>{children}</div>{lat && <p class="lat latzeile">{lat}</p>}{text && <p class="vorspann">{text}</p>}</header>;
export const datum = (t: string) => { const [a, b, c] = t.split('-'); return `${+c}.${+b}.${a}`; };
export const zahl = (n: number, k = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k });
