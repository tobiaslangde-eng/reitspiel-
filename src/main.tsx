import { render, type ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '@fontsource-variable/source-serif-4/wght.css'; import '@fontsource-variable/source-serif-4/wght-italic.css'; import '@fontsource-variable/inter/wght.css'; import './stil.css';
import { ladeIndex } from './lib/daten'; import type { Index } from './lib/typen';
import { aendere, profil, setzeIndex, speicherOk, useAlles, useHinweise } from './lib/store'; import { minute } from './lib/lernen'; import { Icon } from './lib/ui';
import { Start } from './views/start'; import { Willkommen, ProfilSeite } from './views/profil'; import { Lernen, ModulSeite, LektionSeite } from './views/lernen';

export interface SeitenProps { arg: string; ix: Index }
type S = ComponentType<SeitenProps>;
const spaeter = (f: () => Promise<S>): (() => Promise<S>) => { let p: Promise<S> | undefined; return () => (p ??= f().catch((e) => { p = undefined; throw e; })); };
// Kleine Seiten sofort, große erst bei Bedarf. Schlüssel = erster Teil der Adresse.
const SOFORT: Record<string, S> = { start: Start, lernen: Lernen, modul: ModulSeite, lektion: LektionSeite, profil: ProfilSeite };
const BEDARF: Record<string, () => Promise<S>> = {
  koerper: spaeter(() => import('./views/koerper').then((m) => m.KoerperSeite)), struktur: spaeter(() => import('./views/koerper').then((m) => m.KoerperSeite)),
  ueben: spaeter(() => import('./views/ueben').then((m) => m.Ueben)), spiel: spaeter(() => import('./views/ueben').then((m) => m.Spiel)), anatomie: spaeter(() => import('./views/anatomiespiel').then((m) => m.AnatomieSpiel)),
  karten: spaeter(() => import('./views/karten').then((m) => m.Karteikarten)), pruefung: spaeter(() => import('./views/pruefung').then((m) => m.PruefungSeite)),
  klinik: spaeter(() => import('./views/klinik').then((m) => m.Klinik)), ekg: spaeter(() => import('./views/ekg').then((m) => m.EkgSeite)), labor: spaeter(() => import('./views/labor').then((m) => m.LaborSeite)), pharmalabor: spaeter(() => import('./views/pharma').then((m) => m.PharmaSeite)), histologie: spaeter(() => import('./views/histo').then((m) => m.HistoSeite)), schnittbild: spaeter(() => import('./views/radio').then((m) => m.RadioSeite)), sim: spaeter(() => import('./sim/seite').then((m) => m.SimSeite)), praxis: spaeter(() => import('./views/praxis').then((m) => m.PraxisSeite)), reise: spaeter(() => import('./views/reise').then((m) => m.ReiseSeite)), muendlich: spaeter(() => import('./views/muendlich').then((m) => m.MuendlichSeite)), station: spaeter(() => import('./views/station').then((m) => m.StationSeite)), animation: spaeter(() => import('./views/animation').then((m) => m.AnimationSeite)), terminologie: spaeter(() => import('./views/terminologie').then((m) => m.TerminologieSeite)), netz: spaeter(() => import('./views/netz').then((m) => m.NetzSeite)), tafel: spaeter(() => import('./views/tafel').then((m) => m.TafelSeite)), karriere: spaeter(() => import('./views/karriere').then((m) => m.KarriereSeite)), unterlagen: spaeter(() => import('./views/unterlagen').then((m) => m.UnterlagenSeite)), tutor: spaeter(() => import('./views/tutor').then((m) => m.TutorSeite)), duell: spaeter(() => import('./views/duell').then((m) => m.DuellSeite)), patient: spaeter(() => import('./patient/seite').then((m) => m.PatientSeite)),
  lexikon: spaeter(() => import('./views/lexikon').then((m) => m.Lexikon)), begriff: spaeter(() => import('./views/lexikon').then((m) => m.BegriffSeite)), suche: spaeter(() => import('./views/lexikon').then((m) => m.Suche)),
  statistik: spaeter(() => import('./views/statistik').then((m) => m.Statistik)), journal: spaeter(() => import('./views/journal').then((m) => m.JournalSeite)), info: spaeter(() => import('./views/info').then((m) => m.Info)),
};
const NAV: [string, string, string, string[], string][] = [
  ['start', 'Bibliothek', 'buch', ['lernen', 'modul', 'lektion'], 'Buch'],
  ['koerper', 'Anatomieatlas', 'koerper', ['struktur', 'anatomie'], 'Atlas'],
  ['sim', 'Physiologie', 'sim', ['animation', 'reise'], 'Physio'],
  ['klinik', 'Klinische Fälle', 'klinik', ['patient', 'station', 'ekg', 'labor', 'pharmalabor', 'histologie', 'schnittbild'], 'Klinik'],
  ['pruefung', 'Prüfungen', 'pruefung', ['ueben', 'spiel', 'karten', 'praxis', 'muendlich', 'duell', 'tutor'], 'Prüfen'],
  ['lexikon', 'Lexikon', 'lupe', ['begriff', 'suche', 'terminologie'], 'Lexikon'],
  ['journal', 'Lernjournal', 'lektion', ['statistik', 'netz', 'tafel', 'karriere', 'unterlagen'], 'Journal'],
];
// Auf dem Smartphone bleibt die untere Leiste kompakt; das Lexikon steckt dort in der Suche der Kopfzeile.
const UNTEN = ['start', 'koerper', 'sim', 'klinik', 'pruefung', 'journal'];

const lies = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'start', i = h.indexOf('-'); return { s: i < 0 ? h : h.slice(0, i), arg: i < 0 ? '' : h.slice(i + 1), h }; };

function Bedarf({ s, arg, ix }: SeitenProps & { s: string }) {
  const [z, setZ] = useState<{ s: string; C?: S; f?: boolean }>({ s: '' }), [n, setN] = useState(0);
  useEffect(() => { let an = true; BEDARF[s]().then((C) => an && setZ({ s, C }), () => an && setZ({ s, f: true })); return () => { an = false; }; }, [s, n]);
  if (z.s !== s) return <div class="laden" role="status">Bereich wird geladen</div>;
  if (!z.C) return <div class="leer"><h2>Bereich nicht geladen</h2><p>Prüfe die Verbindung und versuche es erneut.</p><button class="haupt" onClick={() => { setZ({ s: '' }); setN(n + 1); }}>Erneut versuchen</button></div>;
  return <z.C arg={arg} ix={ix} key={s === 'struktur' || s === 'koerper' ? 'k' : arg} />;
}
function App() {
  const a = useAlles(), h = useHinweise(), [r, setR] = useState(lies), [ix, setIx] = useState<Index | null>(null), [f, setF] = useState('');
  const [schmal, setSchmal] = useState(() => { try { return !!localStorage.getItem('nav-schmal'); } catch { return false; } });
  const lade = () => { setF(''); ladeIndex().then((i) => { setzeIndex(i); setIx(i); }, (e) => setF(e.message)); };
  useEffect(() => { lade(); const w = () => { setR(lies()); scrollTo(0, 0); requestAnimationFrame(() => document.getElementById('inhalt')?.focus({ preventScroll: true })); }; addEventListener('hashchange', w); return () => removeEventListener('hashchange', w); }, []);
  // Lernzeit zählen, solange die App sichtbar ist und in den letzten zwei Minuten benutzt wurde
  useEffect(() => { let akt = Date.now(); const m = () => { akt = Date.now(); }; const t = setInterval(() => { if (!document.hidden && Date.now() - akt < 120000 && profil()) aendere((p) => minute(p)); }, 60000); addEventListener('pointerdown', m); addEventListener('keydown', m); addEventListener('scroll', m, { passive: true }); return () => { clearInterval(t); removeEventListener('pointerdown', m); removeEventListener('keydown', m); removeEventListener('scroll', m); }; }, []);
  useEffect(() => { const e = document.documentElement; if (a.thema === 'system') { if (e.dataset.gewaehlt) { delete e.dataset.theme; delete e.dataset.gewaehlt; } } else { e.dataset.theme = a.thema; e.dataset.gewaehlt = '1'; } e.classList.toggle('ruhig', a.ruhig); }, [a.thema, a.ruhig]);
  if (f) return <main class="leer"><h1>Inhalte nicht erreichbar</h1><p>{f}</p><button class="haupt" onClick={lade}>Erneut versuchen</button></main>;
  if (!ix) return <div class="laden" role="status">App wird geladen</div>;
  if (!a.profile[a.aktiv]) return <Willkommen />;
  const s = SOFORT[r.s] || BEDARF[r.s] ? r.s : 'start', Sofort = SOFORT[s], akt = NAV.find((n) => n[0] === s || n[3].includes(s))?.[0], p = a.profile[a.aktiv];
  const nav = (kl: string) => <nav class={kl} aria-label="Hauptbereiche">{NAV.filter(([z]) => kl === 'seitlich' || UNTEN.includes(z)).map(([z, t, i, , kurz]) => <a href={`#${z}`} aria-current={akt === z ? 'page' : undefined} title={kl === 'seitlich' && schmal ? t : undefined}><Icon n={i} s={kl === 'seitlich' ? 19 : 21} /><span>{kl === 'unten' ? kurz : t}</span></a>)}</nav>;
  return <>
    <a class="sprung" href="#inhalt" onClick={(e) => { e.preventDefault(); document.getElementById('inhalt')?.focus(); }}>Zum Inhalt</a>
    <div class={`rahmen${schmal ? ' schmal' : ''}`}>
      <aside class="seitlich">
        <a class="marke" href="#start"><b>Anatomie</b><span>&amp; Physiologie</span></a>
        {nav('seitlich')}
        <button class="klapp" onClick={() => { setSchmal(!schmal); try { localStorage.setItem('nav-schmal', schmal ? '' : '1'); } catch { /* ohne Speicher gilt die Wahl nur für diesen Besuch */ } }} aria-label={schmal ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}><Icon n={schmal ? 'pfeil' : 'zurueck'} s={18} /><span>Einklappen</span></button>
      </aside>
      <div class="spalte">
        <header class="leiste">
          <a class="marke mobil" href="#start">Anatomie <span>&amp;</span> Physiologie</a>
          <div class="rechts"><a class="rund" href="#suche" aria-label="Suchen"><Icon n="suche" /></a><a class="konto" href="#profil" aria-label={`Profil von ${p.name}`}><b>{[...p.name][0]?.toUpperCase()}</b></a></div>
        </header>
        {!speicherOk && <p class="speicher" role="alert">Dieser Browser speichert gerade nichts. Dein Fortschritt geht beim Schließen verloren. Eine Sicherung findest du im Profil.</p>}
        <main id="inhalt" tabIndex={-1} class={`seite s-${s}`}>{Sofort ? <Sofort arg={r.arg} ix={ix} key={r.h} /> : <Bedarf s={s} arg={r.arg} ix={ix} />}</main>
      </div>
    </div>
    {nav('unten')}
    <div class="hinweise" role="status" aria-live="polite">{h.map((x) => <p key={x.id} class={x.art}>{x.art === 'abz' && <Icon n="haken" s={18} />}{x.t}</p>)}</div>
  </>;
}
render(<App />, document.getElementById('app')!);
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && import.meta.env.PROD && !/claude/.test(location.hostname)) navigator.serviceWorker.register('./sw.js').catch(() => { /* App läuft auch ohne Offline-Speicher */ }); } catch { /* Umgebung erlaubt keinen Offline-Speicher */ }
