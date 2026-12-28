import type { SeitenProps } from '../main';
import { datum, Icon, Kopf } from '../lib/ui';
import { aendere, usePr } from '../lib/store';
import { faellig, schwaechen, tag, tageZwischen } from '../lib/lernen';

/**
 * Das Lernjournal bündelt alles, was eine lernende Person selbst angelegt hat:
 * Notizen, Markierungen, gemerkte Begriffe, eigene Karten, Skizzen, Protokolle.
 * Es zeigt ausschließlich gespeicherte Einträge, nichts wird erfunden.
 */
export function JournalSeite({ ix }: SeitenProps) {
  const p = usePr();
  const lektion = (id: string) => ix.module.flatMap((m) => m.lektionen).find((l) => l.id === id);
  const notizen = Object.entries(p.notizen).filter(([, t]) => t.trim());
  const marken = Object.entries(p.marken).flatMap(([id, liste]) => liste.map((t) => ({ id, t })));
  const luecken = schwaechen(p, ix).slice(0, 6);
  const frist = p.pruefung ? tageZwischen(tag(), p.pruefung.datum) : -1;
  const zeilen: [string, number, string][] = [
    ['Notizen', notizen.length, 'notizen'], ['Markierte Stellen', marken.length, 'marken'], ['Gemerkte Begriffe', p.favoriten.length, 'favoriten'],
    ['Eigene Karteikarten', p.eigene.length, 'eigene'], ['Skizzen auf der Tafel', p.tafel.striche.length ? 1 : 0, 'tafel'], ['Prüfungsprotokolle', p.pruefungen.length, 'protokolle'],
  ];
  return <>
    <Kopf nr="Persönlicher Teil" titel="Lernjournal" text="Ein Arbeitsheft neben dem Fachbuch: Was du markierst, notierst, dir merkst oder selbst schreibst, sammelt sich hier." />
    <section class="journalkopf">
      <dl class="werte zeile4">
        {zeilen.map(([t, n, z]) => <div><dt>{t}</dt><dd><a href={`#journal-${z}`}>{n}</a></dd></div>)}
      </dl>
      <p class="randnotiz">Alles in diesem Bereich liegt nur auf diesem Gerät. Eine Sicherung zum Mitnehmen erstellst du im <a href="#profil">Profil</a>.</p>
    </section>

    <section class="jabschnitt" id="journal-marken">
      <h2><span class="kapitelnr">01</span>Markierte Stellen</h2>
      {marken.length ? <ul class="markenliste">{marken.slice(0, 40).map((x) => <li><blockquote>{x.t}</blockquote><a href={`#lektion-${x.id}`}>{lektion(x.id)?.titel ?? x.id}</a></li>)}</ul>
        : <p class="klein">Noch nichts markiert. Markiere beim Lesen einen Satz und wähle „Merken“ – die Stelle erscheint dann hier.</p>}
    </section>

    <section class="jabschnitt" id="journal-notizen">
      <h2><span class="kapitelnr">02</span>Notizen zu Lektionen</h2>
      {notizen.length ? <ul class="notizliste">{notizen.map(([id, t]) => <li><a href={`#lektion-${id}`}>{lektion(id)?.titel ?? id}</a><p>{t}</p></li>)}</ul>
        : <p class="klein">Jede Lektion hat unten ein Notizfeld. Was du dort schreibst, steht anschließend hier.</p>}
    </section>

    <section class="jabschnitt" id="journal-favoriten">
      <h2><span class="kapitelnr">03</span>Gemerkte Begriffe und Strukturen</h2>
      {p.favoriten.length ? <ul class="merkliste">{p.favoriten.map((f) => <li><a href={`#${f.startsWith('s:') ? `struktur-${f.slice(2)}` : `begriff-${f}`}`}><Icon n="stern" s={16} voll /> {f.replace(/^s:/, '')}</a>
        <button class="rund" aria-label="Aus der Merkliste entfernen" onClick={() => aendere((x) => ({ ...x, favoriten: x.favoriten.filter((y) => y !== f) }))}><Icon n="zu" s={16} /></button></li>)}</ul>
        : <p class="klein">Im Lexikon und im Anatomieatlas kannst du Einträge mit dem Stern merken.</p>}
    </section>

    <section class="jabschnitt" id="journal-eigene">
      <h2><span class="kapitelnr">04</span>Eigene Karteikarten</h2>
      {p.eigene.length ? <><ul class="eigenliste">{p.eigene.slice(0, 12).map((k) => <li><b>{k.frage}</b><span>{k.antwort}</span><small>{k.quelle}</small></li>)}</ul>
        {p.eigene.length > 12 && <p class="klein">… und {p.eigene.length - 12} weitere.</p>}<a class="knopf" href="#unterlagen">Karten verwalten</a></>
        : <p class="klein">Aus eigenen Unterlagen (PDF, Word, Präsentation) lassen sich Karten gewinnen: <a href="#unterlagen">Unterlagen einlesen</a>.</p>}
    </section>

    <section class="jabschnitt" id="journal-protokolle">
      <h2><span class="kapitelnr">05</span>Prüfungsprotokolle</h2>
      {p.pruefungen.length ? <div class="tabelle"><table><thead><tr><th>Datum</th><th>Fragen</th><th>Ergebnis</th><th>Zeit</th></tr></thead>
        <tbody>{[...p.pruefungen].reverse().slice(0, 10).map((x) => <tr><td>{datum(x.d)}</td><td>{x.n}</td><td class={x.pct >= 60 ? 'tgut' : 'tschlecht'}>{Math.round(x.pct)} %</td><td>{Math.round(x.sek / 60)} min</td></tr>)}</tbody></table></div>
        : <p class="klein">Noch keine Prüfung abgelegt. <a href="#pruefung">Zum Prüfungszentrum</a>.</p>}
      {frist >= 0 && <p class="randnotiz">Dein eingetragener Termin: {datum(p.pruefung!.datum)} – noch {frist} {frist === 1 ? 'Tag' : 'Tage'}.</p>}
    </section>

    <section class="jabschnitt" id="journal-luecken">
      <h2><span class="kapitelnr">06</span>Erkannte Wissenslücken</h2>
      {luecken.length ? <ul class="punkte">{luecken.map((x) => <li><a href={`#spiel-mc-${x.m.id}`}>{x.m.titel}</a> <span class="klein">zuletzt {Math.round(x.q!.q * 100)} % richtig bei {x.q!.n} Antworten</span></li>)}</ul>
        : <p class="klein">Lücken erscheinen hier, sobald mindestens fünf Antworten zu einem Kapitel vorliegen und davon weniger als drei Viertel richtig waren.</p>}
      <p class="klein">Fällige Wiederholungen heute: {faellig(p, '').length}. <a href="#spiel-wiederholung">Jetzt wiederholen</a></p>
    </section>

    <section class="jabschnitt" id="journal-tafel">
      <h2><span class="kapitelnr">07</span>Arbeitsmittel</h2>
      <ul class="werkliste">
        <li><a href="#tafel"><Icon n="notiz" s={18} /><span><b>Tafel</b><small>Skizzen und Notizzettel{p.tafel.striche.length ? ` – ${p.tafel.striche.length} Striche gespeichert` : ''}</small></span></a></li>
        <li><a href="#netz"><Icon n="netz" s={18} /><span><b>Wissensnetz</b><small>Kapitel und ihre Voraussetzungen, eigene Verbindungen</small></span></a></li>
        <li><a href="#statistik"><Icon n="sim" s={18} /><span><b>Lernstatistik</b><small>Serie, Wiederholungen, Trefferquoten</small></span></a></li>
        <li><a href="#karriere"><Icon n="pruefung" s={18} /><span><b>Karriereweg</b><small>Sieben Stufen innerhalb dieser Anwendung</small></span></a></li>
        <li><a href="#unterlagen"><Icon n="lektion" s={18} /><span><b>Eigene Unterlagen</b><small>PDF, Word und Präsentationen einlesen</small></span></a></li>
        <li><a href="#tutor"><Icon n="person" s={18} /><span><b>Lernbegleiter</b><small>Fragen, Erklärungen, Lernplan</small></span></a></li>
      </ul>
    </section>
  </>;
}
