import type { SeitenProps } from '../main';
import { empfehlungen, erledigt, faellig, heuteAufgaben, modulAnteil, naechsteLektionen, plusTage, rang, serie, tag, tageZwischen, wissen } from '../lib/lernen';
import { usePr } from '../lib/store';
import { Balken, Bild, Icon } from '../lib/ui';

/** Schnellzugriffe: Bild oder Piktogramm, kurze Erklärung, eigene Themenfarbe */
const BEREICHE: { ziel: string; titel: string; text: string; bild?: string; icon: string; farbe: string }[] = [
  { ziel: 'koerper', titel: 'Anatomieatlas', text: '987 Strukturen am 3D-Modell', bild: 'skelett', icon: 'koerper', farbe: 'bewegung' },
  { ziel: 'sim', titel: 'Physiologie-Labor', text: '16 Modelle zum Verstellen', bild: 'herz', icon: 'sim', farbe: 'herz' },
  { ziel: 'patient', titel: 'Patientensimulator', text: '14 Einsätze mit Verlauf', bild: 'thoraxgefaesse', icon: 'patient', farbe: 'niere' },
  { ziel: 'animation', titel: 'Animierte Abläufe', text: '14 Vorgänge in Bewegung', bild: 'lunge', icon: 'play', farbe: 'atmung' },
  { ziel: 'ekg', titel: 'EKG-Trainer', text: '20 Rhythmen befunden', bild: 'koronarien', icon: 'puls', farbe: 'blut' },
  { ziel: 'labor', titel: 'Laborwerte', text: '55 Werte, 8 Befundfälle', bild: 'niere', icon: 'sim', farbe: 'hormon' },
  { ziel: 'histologie', titel: 'Histologie', text: '18 Gewebe im Mikroskop', bild: 'schema:zelle', icon: 'lupe', farbe: 'nerven' },
  { ziel: 'pharmalabor', titel: 'Pharmakologie', text: '18 Wirkstoffe im Verlauf', bild: 'leber', icon: 'medikament', farbe: 'verdauung' },
];
const WERKZEUG = [
  { ziel: 'terminologie', titel: 'Fachsprache', icon: 'buch' }, { ziel: 'netz', titel: 'Wissensnetz', icon: 'netz' },
  { ziel: 'journal', titel: 'Lernjournal', icon: 'lektion' }, { ziel: 'unterlagen', titel: 'Eigene Unterlagen', icon: 'notiz' },
  { ziel: 'duell', titel: 'Duell zu zweit', icon: 'ueben' }, { ziel: 'tafel', titel: 'Tafel', icon: 'zeichnen' },
];

/** Jedes Organsystem hat eine eigene gedeckte Themenfarbe */
export const THEMA: Record<string, string> = {
  herz: 'herz', blut: 'blut', atmung: 'atmung', nerven: 'nerven', sinne: 'nerven', muskeln: 'bewegung', skelett: 'bewegung',
  verdauung: 'verdauung', leber: 'verdauung', niere: 'niere', endokrin: 'hormon', immun: 'immun', genital: 'hormon',
  orientierung: 'bewegung', zelle: 'immun', stoffwechsel: 'verdauung', elektrolyte: 'niere', saeurebasen: 'atmung',
  pharma: 'verdauung', patho: 'herz', notfall: 'blut',
};
export const themenKlasse = (modul: string) => `t-${THEMA[modul] ?? 'immun'}`;

export function Start({ ix }: SeitenProps) {
  const p = usePr(), h = new Date().getHours(), heute = heuteAufgaben(p), s = serie(p), r = rang(p.xp);
  const zuletzt = ix.module.flatMap((m) => m.lektionen).find((l) => l.id === p.zuletzt && !erledigt(p, l.id)), weiter = zuletzt ?? naechsteLektionen(p, ix, 1)[0];
  const mi = weiter ? ix.module.findIndex((m) => m.id === weiter.m) : 0, mod = ix.module[Math.max(0, mi)];
  const fertig = mod.lektionen.filter((l) => erledigt(p, l.id)).length;
  const emp = empfehlungen(p, ix).filter((e) => e.ziel !== `lektion-${weiter?.id}`).slice(0, 3);
  const gesamt = ix.module.reduce((a, m) => a + wissen(p, m) * m.nf, 0) / ix.module.reduce((a, m) => a + m.nf, 0);
  const wdh = Object.keys(p.karten).filter((id) => p.karten[id].f <= tag()).length, karten = faellig(p, 'b:').length;
  const tage = Array.from({ length: 7 }, (_, i) => plusTage(tag(), i - 6)), max = Math.max(p.ziel, ...tage.map((t) => heuteAufgaben(p, t)));
  const td = p.tagesaufgabe[tag()], frist = p.pruefung ? tageZwischen(tag(), p.pruefung.datum) : -1;
  const stand = ix.module.map((m) => ({ m, w: wissen(p, m) })).sort((a, b) => b.w - a.w).slice(0, 4);
  return <>
    <header class="dashkopf">
      <p class="gruss">{h < 5 ? 'Noch wach' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'}, {p.name}</p>
      <h1>Dein Lernzentrum</h1>
    </header>

    {/* Weiterlernen: aktuelles Modul mit Illustration und echtem Stand */}
    <section class={`weiterkarte ${themenKlasse(mod.id)}`}>
      <div class="wbild"><Bild n={mod.bild} alt={`Illustration: ${mod.titel}`} faul={false} /></div>
      <div class="wtext">
        <span class="rubrik">{zuletzt ? 'Weiterlernen' : 'Als Nächstes'} · Modul {String(mi + 1).padStart(2, '0')}</span>
        <h2>{mod.titel}</h2>
        <p class="lat" lang="la">{mod.lat}</p>
        <p class="wintro">{weiter ? weiter.intro : mod.intro}</p>
        <div class="wstand"><Balken w={modulAnteil(p, mod)} label={`Fortschritt in ${mod.titel}`} /><span>{fertig} von {mod.lektionen.length} Lektionen · {Math.round(wissen(p, mod) * 100)} % sitzen sicher</span></div>
        <div class="reihe">{weiter ? <a class="haupt" href={`#lektion-${weiter.id}`}>{p.zuletzt ? 'Weiterlernen' : 'Lektion öffnen'}</a> : <a class="haupt" href="#pruefung">Prüfung schreiben</a>}<a class="knopf" href={`#modul-${mod.id}`}>Alle Lektionen</a></div>
      </div>
    </section>

    {/* Kompakte Kennzahlen */}
    <section class="kacheln">
      <div class="kachel"><span class="rubrik"><Icon n="ziel" s={16} /> Tagesziel</span><p class="zahl">{Math.min(heute, 999)}<small>/ {p.ziel}</small></p><Balken w={heute / p.ziel} label="Tagesziel" klasse={heute >= p.ziel ? 'voll' : ''} /><small>{heute >= p.ziel ? 'Geschafft für heute.' : `Noch ${p.ziel - heute} Aufgaben.`}</small></div>
      <div class="kachel"><span class="rubrik"><Icon n="wdh" s={16} /> Fällig heute</span><p class="zahl">{wdh}</p><small>{karten ? `davon ${karten} Karteikarten` : 'Wiederholungen nach Vergessenskurve'}</small>{wdh > 0 && <a class="link" href="#spiel-wiederholung">Jetzt wiederholen</a>}</div>
      <div class="kachel"><span class="rubrik"><Icon n="uhr" s={16} /> Lernserie</span><p class="zahl">{s}<small>{s === 1 ? 'Tag' : 'Tage'}</small></p><small>Rang {r.n}, {p.xp} XP{frist >= 0 ? ` · noch ${frist} Tage bis zur Prüfung` : ''}</small></div>
      <div class="kachel"><span class="rubrik"><Icon n="statistik" s={16} /> Wissensstand</span><p class="zahl">{Math.round(gesamt * 100)}<small>%</small></p><a class="woche" href="#statistik"><span class="saeulen">{tage.map((t) => { const n = heuteAufgaben(p, t); return <span title={`${n} Aufgaben`}><i style={{ height: `${Math.max(3, (n / max) * 34)}px` }} class={n >= p.ziel ? 'voll' : ''} /></span>; })}</span><span class="link">Statistik</span></a></div>
    </section>

    {/* Empfehlungen und Modulstand nebeneinander */}
    <section class="dashreihe">
      <div>
        <h2>Für dich heute</h2>
        <ul class="empfehlungen">
          {emp.map((e) => <li><a href={`#${e.ziel}`}><Icon n={{ wdh: 'wdh', karten: 'karten', schwach: 'ziel', lektion: 'lektion', pruefung: 'pruefung' }[e.art]} s={19} /><span><b>{e.titel}</b><small>{e.grund}</small></span><Icon n="pfeil" s={17} /></a></li>)}
          <li><a href="#spiel-tag"><Icon n="uhr" s={19} /><span><b>Tagesaufgabe</b><small>{td !== undefined ? `Heute erledigt: ${td} von 5 richtig.` : 'Fünf gemischte Fragen, ein Versuch am Tag.'}</small></span><Icon n="pfeil" s={17} /></a></li>
        </ul>
      </div>
      <div>
        <h2>Deine stärksten Module</h2>
        <ul class="standliste">{stand.map(({ m, w }) => <li><a href={`#modul-${m.id}`}><span class="sbild"><Bild n={m.bild} alt="" /></span><span class="stext"><b>{m.titel}</b><Balken w={w} label={m.titel} /></span><b class="spct">{Math.round(w * 100)} %</b></a></li>)}</ul>
        <a class="link" href="#lernen">Zur Lernbibliothek</a>
      </div>
    </section>

    {/* Bebilderter Schnellzugriff */}
    <section class="schnell">
      <h2>Lernbereiche</h2>
      <ul class="bereichsgitter">{BEREICHE.map((b) => <li class={`t-${b.farbe}`}><a href={`#${b.ziel}`}><span class="bgbild">{b.bild && <Bild n={b.bild} alt="" />}</span><span class="bgtext"><Icon n={b.icon} s={18} /><b>{b.titel}</b><small>{b.text}</small></span></a></li>)}</ul>
      <ul class="werkzeuggitter">{WERKZEUG.map((w) => <li><a href={`#${w.ziel}`}><Icon n={w.icon} s={19} /><span>{w.titel}</span></a></li>)}</ul>
    </section>
  </>;
}
