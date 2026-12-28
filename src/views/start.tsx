import { useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { empfehlungen, erledigt, faellig, heuteAufgaben, modulAnteil, naechsteLektionen, plusTage, rang, serie, tag, tageZwischen, wissen } from '../lib/lernen';
import { usePr } from '../lib/store';
import { Balken, Bild, Icon } from '../lib/ui';

const zwei = (n: number) => String(n).padStart(2, '0');

export function Start({ ix }: SeitenProps) {
  const p = usePr(), [q, setQ] = useState(''), heute = heuteAufgaben(p), s = serie(p), r = rang(p.xp);
  const zuletzt = ix.module.flatMap((m) => m.lektionen).find((l) => l.id === p.zuletzt && !erledigt(p, l.id)), weiter = zuletzt ?? naechsteLektionen(p, ix, 1)[0];
  const mi = weiter ? ix.module.findIndex((m) => m.id === weiter.m) : 0, mod = ix.module[Math.max(0, mi)];
  const anteil = modulAnteil(p, mod), fertig = mod.lektionen.filter((l) => erledigt(p, l.id)).length;
  const emp = empfehlungen(p, ix).filter((e) => e.ziel !== `lektion-${weiter?.id}`).slice(0, 3);
  const gesamt = ix.module.reduce((a, m) => a + wissen(p, m) * m.nf, 0) / ix.module.reduce((a, m) => a + m.nf, 0);
  const karten = faellig(p, 'b:').length, tage = Array.from({ length: 7 }, (_, i) => plusTage(tag(), i - 6));
  const max = Math.max(p.ziel, ...tage.map((t) => heuteAufgaben(p, t))), td = p.tagesaufgabe[tag()];
  const gruppen = [...new Set(ix.module.map((m) => m.gruppe))];
  return <>
    {/* Aufgeschlagenes Kapitel: wo die lesende Person gerade steht */}
    <section class="einstieg">
      <div class="etext">
        <span class="kapitelnr">Kapitel {zwei(mi + 1)}</span>
        <h1>{mod.titel}</h1>
        <p class="lat latzeile" lang="la">{mod.lat}</p>
        <p class="vorspann">{mod.intro}</p>
        <div class="estand">
          <span><b>{fertig}</b> von {mod.lektionen.length} Lektionen</span><span><b>{Math.round(wissen(p, mod) * 100)} %</b> sitzen sicher</span>
        </div>
        <Balken w={anteil} label={`Fortschritt in ${mod.titel}`} />
        {weiter ? <>
          <p class="weiterzeile">{p.gelesen[weiter.id] || zuletzt ? 'Weiter bei' : 'Als Nächstes'}: <b>{weiter.titel}</b> – {weiter.intro}</p>
          <div class="reihe"><a class="haupt gross" href={`#lektion-${weiter.id}`}>{p.zuletzt ? 'Weiterlesen' : 'Kapitel beginnen'}</a><a class="knopf gross" href={`#modul-${mod.id}`}>Inhaltsverzeichnis</a></div>
        </> : <><p class="weiterzeile">Alle Lektionen deiner Stufe sind geschafft.</p><div class="reihe"><a class="haupt gross" href="#pruefung">Prüfung schreiben</a><a class="knopf gross" href="#lernen">Zur Bibliothek</a></div></>}
      </div>
      <figure class="ebild">
        <a href="#koerper" aria-label="Anatomieatlas öffnen"><Bild n={mod.bild} alt={`Anatomische Darstellung: ${mod.titel}`} faul={false} /></a>
        <figcaption class="abb">Abb. {zwei(mi + 1)}.1 – {mod.titel}, schematische Übersichtsdarstellung. Berechnete Abbildung aus dem Modelldatensatz dieser Anwendung.</figcaption>
      </figure>
    </section>

    {/* Arbeitsplan des Tages */}
    <section class="tagesteil">
      <div>
        <h2><span class="kapitelnr">Heute</span>Dein Arbeitsplan</h2>
        <ul class="empfehlungen">
          {emp.map((e) => <li><a href={`#${e.ziel}`}><Icon n={{ wdh: 'wdh', karten: 'karten', schwach: 'ziel', lektion: 'lektion', pruefung: 'pruefung' }[e.art]} s={19} /><span><b>{e.titel}</b><small>{e.grund}</small></span><Icon n="pfeil" s={17} /></a></li>)}
          <li><a href="#spiel-tag"><Icon n="uhr" s={19} /><span><b>Tagesaufgabe</b><small>{td !== undefined ? `Heute erledigt: ${td} von 5 richtig.` : 'Fünf gemischte Fragen, ein Versuch am Tag.'}</small></span><Icon n="pfeil" s={17} /></a></li>
        </ul>
      </div>
      <div class="tagesrand">
        <h2><span class="kapitelnr">Stand</span>Tagesziel</h2>
        <p class="grosszahl">{Math.min(heute, 999)}<small>von {p.ziel} Aufgaben</small></p>
        <Balken w={heute / p.ziel} label="Tagesziel" klasse={heute >= p.ziel ? 'voll' : ''} />
        <p class="klein">{heute >= p.ziel ? 'Geschafft für heute. ' : ''}{s > 0 ? `${s} ${s === 1 ? 'Tag' : 'Tage'} in Folge. ` : 'Erreiche das Ziel heute, dann beginnt deine Lernserie. '}Rang {r.n}, {p.xp} XP.</p>
        <a class="woche" href="#statistik"><span class="saeulen">{tage.map((t) => { const n = heuteAufgaben(p, t); return <span title={`${n} Aufgaben`}><i style={{ height: `${Math.max(3, (n / max) * 52)}px` }} class={n >= p.ziel ? 'voll' : ''} /><small>{new Date(`${t}T12:00`).toLocaleDateString('de-DE', { weekday: 'short' })}</small></span>; })}</span><span class="link">Lernstatistik</span></a>
      </div>
    </section>

    {/* Register aller Kapitel, wie das Inhaltsverzeichnis eines Lehrbuchs */}
    <section class="register">
      <h2><span class="kapitelnr">Inhalt</span>Kapitelübersicht</h2>
      <p class="klein">{ix.module.length} Kapitel mit {ix.module.reduce((a, m) => a + m.lektionen.length, 0)} Lektionen. Gesamtstand: {Math.round(gesamt * 100)} % aller Aufgaben sitzen sicher.</p>
      {gruppen.map((g) => <div class="regteil">
        <h3>{g}</h3>
        <ol class="regliste">{ix.module.map((m, i) => ({ m, i })).filter(({ m }) => m.gruppe === g).map(({ m, i }) => <li>
          <a href={`#modul-${m.id}`}><span class="rnr">{zwei(i + 1)}</span><span class="rtitel"><b>{m.titel}</b><i class="lat" lang="la">{m.lat}</i></span><span class="rstand">{m.lektionen.filter((l) => erledigt(p, l.id)).length}/{m.lektionen.length}</span><span class="rbalken"><Balken w={modulAnteil(p, m)} label={m.titel} /></span></a>
        </li>)}</ol>
      </div>)}
      <a class="knopf" href="#lernen">Bebilderte Übersicht</a>
    </section>

    {/* Die übrigen Teile des Werks */}
    <section class="teile">
      <h2><span class="kapitelnr">Teile</span>Weitere Bereiche</h2>
      <ul class="teilliste">
        <li><a href="#koerper"><b>Anatomieatlas</b><span>987 Strukturen am dreidimensionalen Modell, mit Schnittebenen, Schichten und Beschriftung</span></a></li>
        <li><a href="#sim"><b>Physiologisches Labor</b><span>Sechzehn Modelle zum Verstellen, vierzehn animierte Abläufe, sechs Reisen durch den Körper</span></a></li>
        <li><a href="#klinik"><b>Klinische Fälle</b><span>Patientensimulator, fünfzehn Fachabteilungen, EKG, Labor, Histologie, Schnittbilder, Pharmakologie</span></a></li>
        <li><a href="#pruefung"><b>Prüfungszentrum</b><span>Schriftlich, mündlich, praktisch; Karteikarten{karten ? ` – ${karten} heute fällig` : ''}; {p.pruefung && tageZwischen(tag(), p.pruefung.datum) >= 0 ? `noch ${tageZwischen(tag(), p.pruefung.datum)} Tage bis zu deinem Termin` : 'Termin im Profil eintragbar'}</span></a></li>
        <li><a href="#lexikon"><b>Lexikon und Fachsprache</b><span>Begriffe deutsch, lateinisch und englisch; Wortbausteine zum Zerlegen</span></a></li>
        <li><a href="#journal"><b>Lernjournal</b><span>Notizen, Markierungen, gemerkte Begriffe, eigene Karten, Protokolle</span></a></li>
      </ul>
      <form class="lexsuche" onSubmit={(e) => { e.preventDefault(); location.hash = q.trim() ? `lexikon-${q.trim()}` : 'lexikon'; }}>
        <label class="suchfeld"><Icon n="suche" /><input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Fachbegriff, Organ oder lateinische Bezeichnung" aria-label="Lexikon durchsuchen" /><button class="haupt">Suchen</button></label>
      </form>
    </section>
  </>;
}
