import { useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { aendere, einstellung, wechsle, lege, loesche, melde, sicherung, stelleHer, useAlles } from '../lib/store';
import { ABZEICHEN, STUFEN, plusTage, rang, tag, tageZwischen } from '../lib/lernen';
import { Bild, Dialog, Icon, Kopf, Wahl, datum, kopiere } from '../lib/ui';
const STUFENTEXT = ['', 'Erste Begriffe, einfache Zusammenhänge', 'Sanitätsdienst, Erste Hilfe', 'Einsatz im Rettungsdienst', 'Invasive Maßnahmen, vertiefte Pathophysiologie', 'Vorklinik und Klinik'];
const ZIELE: [number, string][] = [[10, '10 am Tag'], [20, '20 am Tag'], [40, '40 am Tag']];

export function Willkommen({ zu }: { zu?: () => void }) {
  const [name, setN] = useState(''), [st, setSt] = useState(1), [z, setZ] = useState(20), [imp, setImp] = useState(false);
  const form = <form onSubmit={(e) => { e.preventDefault(); lege(name, st, z); location.hash = 'start'; zu?.(); }}>
    <label class="feld">Dein Name<input value={name} maxLength={30} onInput={(e) => setN(e.currentTarget.value)} autocomplete="given-name" placeholder="Bleibt auf diesem Gerät" /></label>
    <fieldset class="stufen"><legend>Womit startest du?</legend>{[1, 2, 3, 4, 5].map((n) => <label class={st === n ? 'an' : ''}><input type="radio" name="stufe" checked={st === n} onChange={() => setSt(n)} /><b>{STUFEN[n]}</b><span>{STUFENTEXT[n]}</span></label>)}</fieldset>
    <div class="feld"><span>Tagesziel in Aufgaben</span><Wahl name="Tagesziel" wert={z} optionen={ZIELE} setze={setZ} /></div>
    <button class="haupt gross">Loslegen</button></form>;
  if (zu) return form;
  return <main class="willkommen"><div class="wbild"><Bild n="hero" faul={false} /></div><div class="wtext"><h1>Anatomie &amp; Physiologie</h1><p class="vorspann">Lerne den Körper verstehen: am 3D-Modell, mit Übungen, Simulationen und Patientenfällen.</p>{form}
    <p class="klein">Zur Ausbildung gedacht. Kein Ersatz für ärztliche Behandlung, Einsatzleitlinien oder lokale Vorgaben. <button class="link" type="button" onClick={() => setImp(true)}>Sicherung einspielen</button></p></div>{imp && <Import zu={() => setImp(false)} />}</main>;
}
function Import({ zu }: { zu: () => void }) { const [t, setT] = useState(''), [f, setF] = useState(''); return <Dialog titel="Sicherung einspielen" zu={zu}><label class="feld">Text der Sicherung<textarea rows={7} value={t} onInput={(e) => setT(e.currentTarget.value)} /></label>{f && <p class="fehlertext" role="alert">{f}</p>}<button class="haupt" disabled={!t.trim()} onClick={() => { const e = stelleHer(t.trim()); if (e) setF(e); else { melde('Sicherung eingespielt'); zu(); } }}>Einspielen</button></Dialog>; }

export function ProfilSeite({ ix }: SeitenProps) {
  const a = useAlles(), p = a.profile[a.aktiv], [d, setD] = useState<'' | 'neu' | 'import' | 'export' | 'loeschen'>(''), r = rang(p.xp), pr = p.pruefung;
  return <><Kopf titel={p.name} text={`${STUFEN[p.stufe]}, Rang ${r.n}. Noch ${r.bis - p.xp} XP bis Rang ${r.n + 1}.`} />
    <div class="spalten"><section><h2>Lernen</h2>
      <label class="feld">Name<input value={p.name} maxLength={30} onChange={(e) => { const n = e.currentTarget.value.trim(); if (n) aendere((p) => ({ ...p, name: n })); else e.currentTarget.value = p.name; }} /></label>
      <label class="feld">Lernstufe<select value={p.stufe} onChange={(e) => { const s = +e.currentTarget.value; aendere((p) => ({ ...p, stufe: s })); }}>{[1, 2, 3, 4, 5].map((n) => <option value={n}>{STUFEN[n]}</option>)}</select></label>
      <div class="feld"><span>Tagesziel in Aufgaben</span><Wahl name="Tagesziel" wert={p.ziel} optionen={ZIELE} setze={(z) => aendere((p) => ({ ...p, ziel: z }))} /></div>
      <label class="schalter"><input type="checkbox" checked={p.frei} onChange={(e) => { const f = e.currentTarget.checked; aendere((p) => ({ ...p, frei: f })); }} /><span><b>Freie Modulwahl</b><small>Aus: Module öffnen sich, wenn die Grundlagen sitzen oder du den Einstufungstest bestehst.</small></span></label>
      <h2>Prüfungstermin</h2>{pr ? <><p>{datum(pr.datum)}{tageZwischen(tag(), pr.datum) >= 0 ? `, noch ${tageZwischen(tag(), pr.datum)} Tage` : ', vorbei'}. Dein Lernplan richtet sich danach.</p></> : <p>Mit Termin verteilt der Lernplan die Themen bis zur Prüfung.</p>}
      <label class="feld">Datum<input type="date" min={tag()} value={pr?.datum ?? ''} onChange={(e) => { const w = e.currentTarget.value; aendere((p) => ({ ...p, pruefung: w ? { datum: w, module: p.pruefung?.module ?? ix.module.map((m) => m.id) } : null })); }} /></label>
      {pr && <details class="themen"><summary>Themen: {pr.module.length} von {ix.module.length}</summary><div>{ix.module.map((m) => <label><input type="checkbox" checked={pr.module.includes(m.id)} onChange={(e) => { const an = e.currentTarget.checked; aendere((p) => ({ ...p, pruefung: { ...p.pruefung!, module: an ? [...p.pruefung!.module, m.id] : p.pruefung!.module.filter((x) => x !== m.id) } })); }} /> {m.titel}</label>)}</div></details>}
      {pr && <button class="leise" onClick={() => aendere((p) => ({ ...p, pruefung: null }))}>Termin entfernen</button>}{!pr && <button class="leise" onClick={() => aendere((p) => ({ ...p, pruefung: { datum: plusTage(tag(), 30), module: ix.module.map((m) => m.id) } }))}>In 30 Tagen eintragen</button>}
    </section><section><h2>Darstellung</h2>
      <div class="feld"><span>Farben</span><Wahl name="Farben" wert={a.thema} optionen={[['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']]} setze={(t) => einstellung({ thema: t })} /></div>
      <div class="feld"><span>Fachsprache</span><Wahl name="Fachsprache" wert={a.sprache} optionen={[['de', 'Deutsch'], ['lat', 'Latein'], ['en', 'English']]} setze={(w) => einstellung({ sprache: w, latein: w === 'lat' })} /></div>
      <p class="klein">Bestimmt, welcher Name im Anatomielabor und in den Anatomie-Übungen zuerst steht. Alle drei Namen stehen immer im Infofenster.</p>
      <div class="feld"><span>Grafikqualität</span><Wahl name="Grafikqualität" wert={a.grafik} optionen={[['auto', 'Automatisch'], ['hoch', 'Hoch'], ['mittel', 'Mittel'], ['sparsam', 'Sparsam']]} setze={(w) => einstellung({ grafik: w })} /></div>
      <p class="klein">Hoch zeigt Gewebestruktur, weiche Schatten und die volle Auflösung. Sparsam schaltet beides ab und hilft auf älteren Geräten. Automatisch richtet sich nach dem Gerät. Die Änderung greift, sobald das 3D-Modell neu geöffnet wird.</p>
      <label class="schalter"><input type="checkbox" checked={a.ruhig} onChange={(e) => einstellung({ ruhig: e.currentTarget.checked })} /><span><b>Weniger Bewegung</b><small>Schaltet Übergänge ab.</small></span></label>
      <h2>Profile auf diesem Gerät</h2><ul class="profile">{Object.values(a.profile).map((x) => <li><button aria-pressed={x.id === a.aktiv} onClick={() => wechsle(x.id)}><b>{x.name}</b><span>{STUFEN[x.stufe]}, {x.xp} XP</span>{x.id === a.aktiv && <Icon n="haken" s={18} />}</button></li>)}</ul><button class="knopf" onClick={() => setD('neu')}><Icon n="plus" s={18} /> Weiteres Profil</button>
      <h2>Daten</h2><p class="klein">Alles bleibt in diesem Browser. Es gibt kein Konto und keine Auswertung durch Dritte.</p><div class="reihe"><button class="knopf" onClick={() => setD('export')}>Sicherung erstellen</button><button class="knopf" onClick={() => setD('import')}>Sicherung einspielen</button><button class="knopf gefahr" onClick={() => setD('loeschen')}>Profil löschen</button></div>
      {p.meldungen.length > 0 && <details><summary>Gemeldete Fehler ({p.meldungen.length})</summary><ul>{p.meldungen.map((m) => <li><b>{m.ort}</b><br />{m.text}</li>)}</ul></details>}</section></div>
    <section><h2>Abzeichen</h2><ul class="abzeichen">{ABZEICHEN.map((b) => { const [s, z] = b.stand(p, ix), hat = p.abzeichen[b.id]; return <li class={hat ? 'hat' : ''}><Icon n={b.zeichen} s={28} /><b>{b.titel}</b><span>{b.text}</span><small>{hat ? `Erhalten am ${datum(hat)}` : `${Math.min(s, z)} von ${z}`}</small></li>; })}{ix.module.filter((m) => p.abzeichen[`modul:${m.id}`]).map((m) => <li class="hat"><Icon n="pruefung" s={28} /><b>{m.titel}</b><span>Abschlussprüfung bestanden</span><small>Erhalten am {datum(p.abzeichen[`modul:${m.id}`])}</small></li>)}</ul></section>
    <p><a href="#info">Quellen, Qualität und Haftungshinweis</a></p>
    {d === 'neu' && <Dialog titel="Weiteres Profil" zu={() => setD('')}><Willkommen zu={() => setD('')} /></Dialog>}{d === 'import' && <Import zu={() => setD('')} />}
    {d === 'export' && <Dialog titel="Sicherung" zu={() => setD('')}><p>Kopiere den Text und bewahre ihn auf, zum Beispiel in einer Notiz. Damit ziehst du auch auf ein anderes Gerät um.</p><textarea readOnly rows={7} value={sicherung()} onFocus={(e) => e.currentTarget.select()} aria-label="Text der Sicherung" /><button class="haupt" onClick={() => void kopiere(sicherung(), 'Sicherung kopiert')}>Kopieren</button></Dialog>}
    {d === 'loeschen' && <Dialog titel="Profil löschen?" zu={() => setD('')}><p>Fortschritt, Notizen und Favoriten von {p.name} werden von diesem Gerät gelöscht. Das lässt sich nur mit einer Sicherung rückgängig machen.</p><div class="reihe"><button class="haupt rot" onClick={() => { setD(''); loesche(p.id); }}>Endgültig löschen</button><button class="knopf" onClick={() => setD('')}>Behalten</button></div></Dialog>}
  </>;
}
