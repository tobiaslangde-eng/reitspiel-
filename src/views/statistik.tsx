import type { SeitenProps } from '../main';
import { erledigt, heuteAufgaben, laengsteSerie, lernplan, plusTage, quote, schwaechen, serie, staerken, tag, wissen } from '../lib/lernen';
import { usePr } from '../lib/store';
import { Balken, Kopf, datum, zahl } from '../lib/ui';
const ART: Record<string, string> = {
  zeit: 'Zeit-Challenge', mc: 'Multiple Choice', luecke: 'Lückentext', reihe: 'Reihenfolge', fehler: 'Fehlersuche',
  karten: 'Karteikarten', wiederholung: 'Wiederholung', tag: 'Tagesaufgabe', pruefung: 'Prüfung', termini: 'Fachsprache',
  eigene: 'Eigene Karten', anatomie: 'Anatomie am Modell', zuordnen: 'Zuordnen', finden: 'Struktur finden', labor: 'Laborwerte',
  ekg: 'EKG', histo: 'Histologie', pharma: 'Pharmakologie', schnitt: 'Schnittbilder',
};
export function Statistik({ ix }: SeitenProps) {
  const p = usePr(), h = tag(), tage = Array.from({ length: 84 }, (_, i) => plusTage(h, i - 83)), versuche = Object.values(p.log).reduce((a, l) => a + l.r + l.x, 0), richtig = Object.values(p.log).reduce((a, l) => a + l.r, 0), min = Object.values(p.log).reduce((a, l) => a + l.min, 0), sch = schwaechen(p, ix), sta = staerken(p, ix), vor = lernplan(p, ix, 14), maxV = Math.max(5, ...vor.map((d) => d.wdh));
  const wo = new Date(`${tage[0]}T12:00`).getDay(), leer = (wo + 6) % 7, stufe = (n: number) => (n === 0 ? 0 : n < p.ziel / 2 ? 1 : n < p.ziel ? 2 : 3), reif = Object.values(p.karten).filter((k) => k.i >= 21).length;
  return <><Kopf nr="Persönlicher Teil" titel="Lernstatistik" /><dl class="werte gross"><div><dt>Lernserie</dt><dd>{serie(p)} Tage</dd><small>Bestwert {laengsteSerie(p)}</small></div><div><dt>Lernzeit</dt><dd>{min >= 60 ? `${zahl(min / 60, 1)} Std.` : `${min} min`}</dd><small>aktiv in der App</small></div><div><dt>Trefferquote</dt><dd>{versuche ? `${Math.round((richtig / versuche) * 100)} %` : 'Noch offen'}</dd><small>{versuche} Antworten</small></div><div><dt>Langzeitwissen</dt><dd>{reif}</dd><small>Inhalte mit Abstand ab 21 Tagen</small></div><div><dt>Lektionen</dt><dd>{Object.keys(p.bestanden).filter((l) => erledigt(p, l)).length}</dd><small>von {ix.module.reduce((a, m) => a + m.lektionen.length, 0)}</small></div></dl>
    <div class="spalten"><section><h2>Letzte zwölf Wochen</h2><div class="kalender" role="img" aria-label={`An ${tage.filter((t) => heuteAufgaben(p, t) >= p.ziel).length} von 84 Tagen das Tagesziel erreicht`}>{Array.from({ length: leer }, () => <i class="leerfeld" />)}{tage.map((t) => <i class={`k${stufe(heuteAufgaben(p, t))}`} title={`${datum(t)}: ${heuteAufgaben(p, t)} Aufgaben`} />)}</div><p class="klein">Dunkles Feld: Tagesziel erreicht.</p></section>
      <section><h2>Wiederholungen in den nächsten 14 Tagen</h2><div class="vorschau">{vor.map((d) => <span title={`${datum(d.d)}: ${d.wdh}`}><b>{d.wdh || ''}</b><i style={{ height: `${Math.max(2, (d.wdh / maxV) * 90)}px` }} /><small>{+d.d.slice(8)}.</small></span>)}</div></section></div>
    <div class="spalten"><section><h2>Stärken</h2>{sta.length ? <ul class="punkte">{sta.slice(0, 5).map((x) => <li><a href={`#modul-${x.m.id}`}>{x.m.titel}</a>, {Math.round(x.q!.q * 100)} % richtig</li>)}</ul> : <p>Zeigt sich, sobald du in einem Modul fünf Aufgaben beantwortet und mindestens 80 % richtig hast.</p>}</section><section><h2>Hier lohnt sich Übung</h2>{sch.length ? <ul class="punkte">{sch.slice(0, 5).map((x) => <li><a href={`#spiel-mc-${x.m.id}`}>{x.m.titel}</a>, {Math.round(x.q!.q * 100)} % richtig</li>)}</ul> : <p>Gerade keine auffälligen Lücken.</p>}</section></div>
    <section><h2>Organsysteme und Module</h2><div class="tabelle"><table><thead><tr><th>Modul</th><th>Lektionen</th><th class="wspalte">Wissensstand</th><th>Zuletzt richtig</th></tr></thead><tbody>{ix.module.map((m) => { const q = quote(p, m.id), w = wissen(p, m); return <tr><td><a href={`#modul-${m.id}`}>{m.titel}</a></td><td>{m.lektionen.filter((l) => erledigt(p, l.id)).length} / {m.lektionen.length}</td><td><span class="bz"><Balken w={w} label={m.titel} />{Math.round(w * 100)} %</span></td><td>{q ? `${Math.round(q.q * 100)} % von ${q.n}` : 'offen'}</td></tr>; })}</tbody></table></div></section>
    <section><h2>Übungsarten</h2>
      {(() => {
        // Trefferquote je Übungsart, ausschließlich aus den gespeicherten Versuchen.
        const nach = new Map<string, { n: number; r: number }>();
        for (const x of p.versuche) { const k = x.o || 'übrige'; const e = nach.get(k) ?? { n: 0, r: 0 }; nach.set(k, { n: e.n + 1, r: e.r + (x.r ? 1 : 0) }); }
        const reihen = [...nach.entries()].filter(([, w]) => w.n >= 5).sort((a, b) => b[1].n - a[1].n);
        if (!reihen.length) return <p class="klein">Noch zu wenige Versuche für eine Auswertung. Ab fünf Antworten je Übungsart steht hier die Trefferquote.</p>;
        return <div class="tabelle"><table><thead><tr><th>Art</th><th>Antworten</th><th>richtig</th><th class="wspalte">Quote</th></tr></thead><tbody>
          {reihen.map(([k, w]) => <tr><td>{ART[k] ?? k}</td><td>{w.n}</td><td>{w.r}</td><td class="wspalte"><Balken w={w.r / w.n} label={`${Math.round((w.r / w.n) * 100)} %`} /></td></tr>)}
        </tbody></table></div>;
      })()}
      <p class="klein">Die Aufgaben einer Sitzung werden über die Themen hinweg durchmischt. Das fühlt sich schwerer an als blockweises Üben und bleibt nachweislich besser haften, weil bei jeder Aufgabe erst das passende Wissen abgerufen werden muss. Es werden nur gespeicherte Antworten gezählt; nichts wird geschätzt.</p>
    </section>
    <section class="rekorde"><h2>Rekorde</h2>{Object.keys(p.rekorde).length || Object.keys(p.faelle).length ? <ul class="punkte">{Object.entries(p.rekorde).map(([k, v]) => { const [a, m] = k.split(':'); return <li>{ART[a] ?? a}{m && `, ${ix.module.find((x) => x.id === m)?.titel}`}: {v} richtige Antworten</li>; })}{Object.keys(p.faelle).length > 0 && <li>Patientenfälle: {Object.keys(p.faelle).length} bearbeitet, bestes Ergebnis {Math.max(...Object.values(p.faelle).map((f) => f.best))} %</li>}</ul> : <p>Noch keine. Die Zeit-Challenge ist ein Anfang.</p>}</section></>;
}
