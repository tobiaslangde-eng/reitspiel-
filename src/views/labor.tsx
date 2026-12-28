import { useEffect, useMemo, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { hole } from '../lib/daten';
import { normiere } from '../lib/lernen';
import { antworte } from '../lib/store';
import { Icon, Kopf, Quellen, Wahl, zahl } from '../lib/ui';

interface Wert { k: string; name: string; einheit: string; m: string; w: string; kind: string; gruppe: string; bedeutung: string; hoch: string; tief: string; q: string }
interface Fall { id: string; titel: string; person: string; klinik: string; v: Record<string, string>; auff: string[]; dx: string; deutung: string; q: string }

const GRUPPEN: [string, string][] = [['blutbild', 'Blutbild'], ['elektrolyte', 'Elektrolyte'], ['entzuendung', 'Entzündung'], ['leber', 'Leber, Galle, Pankreas'], ['niere', 'Niere'], ['gerinnung', 'Gerinnung'], ['stoffwechsel', 'Stoffwechsel'], ['hormone', 'Hormone'], ['herz', 'Herz'], ['bga', 'Blutgase']];

/** Liest einen Referenzbereich wie „13,5-17,5“, „<5“, „>90“ oder „-2 bis +2“ */
export function bereich(t: string): { lo: number; hi: number; text: string } {
  const z = (x: string) => parseFloat(x.replace(',', '.'));
  const text = t;
  let m = t.match(/^(-?[\d,.]+)\s*(?:-|bis)\s*\+?(-?[\d,.]+)$/);
  if (m) return { lo: z(m[1]), hi: z(m[2]), text };
  m = t.match(/^<\s*([\d,.]+)/); if (m) return { lo: -Infinity, hi: z(m[1]), text };
  m = t.match(/^>\s*([\d,.]+)/); if (m) return { lo: z(m[1]), hi: Infinity, text };
  return { lo: NaN, hi: NaN, text };
}
const zahlVon = (s: string) => parseFloat(s.replace(',', '.'));

/** Zeigt, wo ein Wert im Referenzbereich liegt */
function Lage({ v, b }: { v: number; b: { lo: number; hi: number } }) {
  if (!isFinite(v) || (!isFinite(b.lo) && !isFinite(b.hi)) || isNaN(b.lo + b.hi)) return null;
  const lo = isFinite(b.lo) ? b.lo : b.hi * 0.5, hi = isFinite(b.hi) ? b.hi : b.lo * 1.5, s = hi - lo || 1;
  const p = Math.max(0, Math.min(1, (v - (lo - s * 0.7)) / (s * 2.4)));
  const drin = v >= b.lo && v <= b.hi;
  return <span class="lwbalken" aria-hidden="true"><i class="feld" style={{ left: '29%', width: '42%' }} /><i class={`punkt ${drin ? '' : 'raus'}`} style={{ left: `${p * 100}%` }} /></span>;
}

const pfeil = (v: number, b: { lo: number; hi: number }) => (!isFinite(v) || isNaN(b.lo + b.hi) ? '' : v > b.hi ? 'hoch' : v < b.lo ? 'tief' : '');

export function LaborSeite({ arg, ix }: SeitenProps) {
  const [d, setD] = useState<{ werte: Wert[]; faelle: Fall[] } | null>(null), [fehler, setFehler] = useState('');
  const [modus, setModus] = useState<'werte' | 'faelle'>(arg === 'faelle' ? 'faelle' : 'werte');
  const [gruppe, setGruppe] = useState('blutbild'), [person, setPerson] = useState<'m' | 'w' | 'kind'>('m'), [q, setQ] = useState(''), [offen, setOffen] = useState<string | null>(null);
  useEffect(() => { hole<{ werte: Wert[]; faelle: Fall[] }>('daten/labor.json').then(setD, (e) => setFehler(e.message)); }, []);
  const liste = useMemo(() => {
    if (!d) return [];
    const n = normiere(q);
    return n.length > 1 ? d.werte.filter((w) => normiere(`${w.name} ${w.k}`).includes(n)) : d.werte.filter((w) => w.gruppe === gruppe);
  }, [d, q, gruppe]);
  if (fehler) return <div class="leer"><h2>Laborwerte nicht geladen</h2><p>{fehler}</p></div>;
  if (!d) return <div class="laden" role="status">Laborwerte werden geladen</div>;
  const refText = (w: Wert) => (person === 'kind' ? w.kind || w.m : person === 'w' ? w.w : w.m);
  return <div class="laborseite">
    <Kopf nr="Klinik · Labordiagnostik" titel="Laborwerte" zurueck={['klinik', 'Klinik']} text="Referenzbereiche, was ein Wert bedeutet und wie er sich verändert. Dazu acht Fallbeispiele zum Befunden." />
    <Wahl name="Bereich" klasse="breit" wert={modus} optionen={[['werte', 'Werte nachschlagen'], ['faelle', 'Befunde üben']]} setze={setModus} />
    {modus === 'werte' ? <>
      <div class="lwkopf">
        <label class="suchfeld"><Icon n="suche" s={20} /><input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Wert suchen" aria-label="Laborwert suchen" /></label>
        <Wahl name="Referenzbereich für" wert={person} optionen={[['m', 'Mann'], ['w', 'Frau'], ['kind', 'Kind']]} setze={setPerson} />
      </div>
      {!q && <div class="chips">{GRUPPEN.map(([g, t]) => <button class="chip" aria-pressed={g === gruppe} onClick={() => setGruppe(g)}>{t}</button>)}</div>}
      <ul class="lwliste">{liste.map((w) => {
        const b = bereich(refText(w)), auf = offen === w.k;
        return <li><button class="lwzeile" aria-expanded={auf} onClick={() => setOffen(auf ? null : w.k)}>
          <b>{w.name}</b><span class="lwref">{b.text} {w.einheit !== '–' && w.einheit}</span><Icon n={auf ? 'minus' : 'plus'} s={16} /></button>
          {auf && <div class="lwdetail"><p>{w.bedeutung}</p>{w.hoch && <p><b>Erhöht:</b> {w.hoch}</p>}{w.tief && <p><b>Erniedrigt:</b> {w.tief}</p>}
            <p class="klein">Referenz Mann {w.m}, Frau {w.w}{w.kind && `, Kind ${w.kind}`} {w.einheit !== '–' && w.einheit}</p><Quellen k={w.q} ix={ix} /></div>}</li>;
      })}{!liste.length && <li class="klein">Nichts gefunden.</li>}</ul>
      <p class="klein">Referenzbereiche hängen von Labor und Messmethode ab. Entscheidend ist immer der Bereich, der auf dem Befund des jeweiligen Labors steht. Normwerte verschieben sich außerdem mit Alter, Schwangerschaft und Medikamenten.</p>
    </> : <Faelle d={d} ix={ix} />}
  </div>;
}

function Faelle({ d, ix }: { d: { werte: Wert[]; faelle: Fall[] }; ix: SeitenProps['ix'] }) {
  const [id, setId] = useState(''), [markiert, setMark] = useState<string[]>([]), [fertig, setFertig] = useState(false);
  const f = d.faelle.find((x) => x.id === id);
  if (!f) return <><h2>Fall wählen</h2><ul class="lwfaelle">{d.faelle.map((x) => <li><button onClick={() => { setId(x.id); setMark([]); setFertig(false); }}><b>{x.titel}</b><small>{x.person}</small><span>{x.klinik}</span></button></li>)}</ul></>;
  const wert = (k: string) => d.werte.find((w) => w.k === k)!;
  const refFuer = (w: Wert) => bereich(/Frau/.test(f.person) ? w.w : w.m);
  const richtig = markiert.filter((k) => f.auff.includes(k)).length, verpasst = f.auff.filter((k) => !markiert.includes(k)), falsch = markiert.filter((k) => !f.auff.includes(k));
  return <section class="lwfall">
    <button class="link" onClick={() => setId('')}>← Anderer Fall</button>
    <h2>{f.titel}</h2><p class="lwperson">{f.person}</p><p>{f.klinik}</p>
    <p class="klein">Tippe alle Werte an, die außerhalb des Referenzbereichs liegen.</p>
    <table class="lwtab"><thead><tr><th>Wert</th><th>Ergebnis</th><th>Referenz</th><th>Lage</th></tr></thead>
      <tbody>{Object.entries(f.v).map(([k, roh]) => {
        const w = wert(k), b = refFuer(w), v = zahlVon(roh), an = markiert.includes(k), soll = f.auff.includes(k);
        return <tr class={fertig ? (soll === an ? 'ok' : 'fehler') : an ? 'gewaehlt' : ''}>
          <th scope="row">{w.name}</th>
          <td><button class="lwtipp" aria-pressed={an} disabled={fertig} onClick={() => setMark(an ? markiert.filter((x) => x !== k) : [...markiert, k])}>
            {roh} <small>{w.einheit !== '–' && w.einheit}</small>{fertig && pfeil(v, b) && <i class={pfeil(v, b)}>{pfeil(v, b) === 'hoch' ? '↑' : '↓'}</i>}</button></td>
          <td class="lwref">{b.text}</td><td><Lage v={v} b={b} /></td></tr>;
      })}</tbody></table>
    {!fertig ? <button class="haupt" onClick={() => { setFertig(true); const anteil = f.auff.length ? markiert.filter((k) => f.auff.includes(k)).length / f.auff.length : 0; antworte({ id: `labor:${f.id}`, m: 'notfall', st: 4 }, anteil >= 0.8 && falsch.length <= 1, 'labor'); }}>Auswerten</button>
      : <div class="lwloesung">
        <p><b>{richtig} von {f.auff.length}</b> auffälligen Werten erkannt{falsch.length > 0 && `, ${falsch.length} zusätzlich markiert, die im Bereich liegen`}.</p>
        {verpasst.length > 0 && <p>Übersehen: {verpasst.map((k) => wert(k).name).join(', ')}.</p>}
        <h3>Deutung</h3><p><b>{f.dx}.</b> {f.deutung}</p>
        <Quellen k={f.q} ix={ix} />
        <h3>Die Werte im Einzelnen</h3>
        <dl>{f.auff.map((k) => { const w = wert(k), v = zahlVon(f.v[k]), hoch = pfeil(v, refFuer(w)) === 'hoch'; return <><dt>{w.name} {zahl(v, v % 1 ? 1 : 0)} {w.einheit !== '–' && w.einheit}</dt><dd>{hoch ? w.hoch || w.bedeutung : w.tief || w.bedeutung}</dd></>; })}</dl>
        <div class="reihe"><button class="knopf" onClick={() => { setMark([]); setFertig(false); }}>Noch einmal</button><button class="haupt" onClick={() => setId('')}>Anderer Fall</button></div>
      </div>}
  </section>;
}
