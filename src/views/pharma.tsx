import { useEffect, useMemo, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { hole } from '../lib/daten';
import { Diagramm, Kasten, Regler, Werte, type Serie } from '../sim/diagramm';
import { Kopf, Quellen, Wahl, zahl } from '../lib/ui';

interface Stoff {
  k: string; name: string; gruppe: string; ziel: string; wirkung: string; eintritt: string; hwz: number; vd: number;
  elimination: string; bv: number; dosis: string; nw: string; ww: string; ki: string; breite: string; q: string;
}
type Weg = 'iv' | 'im' | 'po';
const WEGE: [Weg, string][] = [['iv', 'intravenös'], ['im', 'intramuskulär'], ['po', 'oral']];
/** Aufnahmegeschwindigkeit je Applikationsweg (Resorptionskonstante in 1/h) */
const KA: Record<Weg, number> = { iv: 0, im: 4, po: 1.2 };

/**
 * Ein-Kompartiment-Modell mit Resorption erster Ordnung.
 * Annahmen: sofortige, gleichmäßige Verteilung im Verteilungsvolumen, lineare Kinetik
 * (die Elimination ist proportional zur Konzentration), keine Sättigung, keine aktiven Metaboliten.
 */
export function spiegel(opt: { dosis: number; gewicht: number; vd: number; hwz: number; f: number; ka: number; gaben: number; intervall: number; stunden: number; punkte?: number }) {
  const { dosis, gewicht, vd, hwz, f, ka, gaben, intervall, stunden, punkte = 240 } = opt;
  const ke = Math.LN2 / Math.max(hwz, 0.01), V = vd * gewicht;              // Liter
  const c0 = (dosis * f) / V;                                              // mg/l je Gabe
  const t = Array.from({ length: punkte + 1 }, (_, i) => (i * stunden) / punkte);
  const c = t.map((x) => {
    let s = 0;
    for (let g = 0; g < gaben; g++) {
      const d = x - g * intervall; if (d < 0) continue;
      s += ka > 0 && Math.abs(ka - ke) > 1e-6 ? c0 * (ka / (ka - ke)) * (Math.exp(-ke * d) - Math.exp(-ka * d)) : c0 * Math.exp(-ke * d);
    }
    return s;
  });
  const imax = c.reduce((a, v, i) => (v > c[a] ? i : a), 0);
  return { t, c, cmax: c[imax], tmax: t[imax], ke, V };
}

/** Konzentrations-Wirkungs-Kurve nach dem Emax-Modell (Hill-Gleichung) */
export function wirkung(c: number, ec50: number, emax = 100, n = 1) { return (emax * c ** n) / (ec50 ** n + c ** n); }

export function PharmaSeite({ arg, ix }: SeitenProps) {
  const [stoffe, setStoffe] = useState<Stoff[] | null>(null), [fehler, setFehler] = useState('');
  const [k, setK] = useState(arg || 'adrenalin'), [modus, setModus] = useState<'stoffe' | 'pk' | 'pd'>('stoffe');
  useEffect(() => { hole<Stoff[]>('daten/pharma.json').then(setStoffe, (e) => setFehler(e.message)); }, []);
  if (fehler) return <div class="leer"><h2>Wirkstoffe nicht geladen</h2><p>{fehler}</p></div>;
  if (!stoffe) return <div class="laden" role="status">Wirkstoffe werden geladen</div>;
  const s = stoffe.find((x) => x.k === k) ?? stoffe[0];
  return <div class="pharmaseite">
    <Kopf titel="Pharmakologie-Labor" zurueck={['klinik', 'Klinik']} text="Wie ein Wirkstoff wirkt (Pharmakodynamik) und was der Körper mit ihm macht (Pharmakokinetik). Lerninhalt zum Verständnis, keine Therapieempfehlung und keine Dosierungsanweisung für die Anwendung am Menschen." />
    <Wahl name="Bereich" klasse="breit" wert={modus} optionen={[['stoffe', 'Wirkstoffe'], ['pk', 'Spiegel im Blut'], ['pd', 'Dosis und Wirkung']]} setze={setModus} />
    <div class="pharmalayout">
      <nav class="pharmaliste" aria-label="Wirkstoffe"><ul>{stoffe.map((x) => <li><button aria-pressed={x.k === s.k} onClick={() => setK(x.k)}><b>{x.name}</b><small>{x.gruppe}</small></button></li>)}</ul></nav>
      <div class="pharmainhalt">
        <h2>{s.name}</h2><p class="klein">{s.gruppe}</p>
        {modus === 'stoffe' && <dl class="pharmadl">
          <dt>Angriffspunkt</dt><dd>{s.ziel}</dd>
          <dt>Wirkung</dt><dd>{s.wirkung}</dd>
          <dt>Wirkeintritt</dt><dd>{s.eintritt}</dd>
          <dt>Halbwertszeit</dt><dd>{s.hwz ? `${zahl(s.hwz, s.hwz < 1 ? 2 : 1)} Stunden${s.hwz < 0.2 ? ` (etwa ${zahl(s.hwz * 60, 0)} Minuten)` : ''}` : 'wird unmittelbar verstoffwechselt'}</dd>
          <dt>Verteilungsvolumen</dt><dd>{zahl(s.vd, 2)} l je kg Körpergewicht{s.vd > 3 ? ': verteilt sich stark ins Gewebe, deshalb lange Wirkdauer trotz schnellem Abfall im Blut' : s.vd < 0.3 ? ': bleibt weitgehend im Blut' : ''}</dd>
          <dt>Ausscheidung</dt><dd>{s.elimination}</dd>
          <dt>Orale Bioverfügbarkeit</dt><dd>{s.bv ? `${s.bv} %` : 'oral nicht sinnvoll'}</dd>
          <dt>Übliche Dosis</dt><dd>{s.dosis} <span class="klein">Angabe zum Verständnis der Größenordnung. Für die Anwendung gelten die Vorgaben der Fachinformation und der örtlichen Algorithmen.</span></dd>
          <dt>Nebenwirkungen</dt><dd>{s.nw}</dd>
          <dt>Wechselwirkungen</dt><dd>{s.ww}</dd>
          <dt>Gegenanzeigen</dt><dd>{s.ki}</dd>
          <dt>Therapeutische Breite</dt><dd>{s.breite}</dd>
        </dl>}
        {modus === "pk" && <Kinetik s={s} key={s.k} />}
        {modus === "pd" && <Dynamik s={s} key={s.k} />}
        <Quellen k={s.q} ix={ix} />
      </div>
    </div>
  </div>;
}

function Kinetik({ s }: { s: Stoff }) {
  const [weg, setWeg] = useState<Weg>(s.bv >= 50 ? 'po' : 'iv');
  const [dosis, setDosis] = useState(100), [gewicht, setGewicht] = useState(75), [gaben, setGaben] = useState(1), [intervall, setIntervall] = useState(8), [niere, setNiere] = useState(1);
  const hwz = Math.max(s.hwz || 0.05, 0.02) * niere;
  const f = weg === 'iv' ? 1 : weg === 'im' ? 0.9 : Math.max(s.bv, 1) / 100;
  const stunden = Math.min(96, Math.max(hwz * 6, (gaben - 1) * intervall + hwz * 6));
  const d = useMemo(() => spiegel({ dosis, gewicht, vd: s.vd, hwz, f, ka: KA[weg], gaben, intervall, stunden }), [dosis, gewicht, s, hwz, f, weg, gaben, intervall, stunden]);
  const einzel = spiegel({ dosis, gewicht, vd: s.vd, hwz: Math.max(s.hwz || 0.05, 0.02), f, ka: KA[weg], gaben, intervall, stunden });
  const serien: Serie[] = [{ name: niere !== 1 ? `Spiegel bei ${zahl(1 / niere, 2)}-facher Ausscheidung` : 'Spiegel im Blut', werte: d.c, einheit: 'mg/l', k: 0 }];
  if (niere !== 1) serien.push({ name: 'Bei normaler Ausscheidung', werte: einzel.c, einheit: 'mg/l', k: 1, gestrichelt: true });
  const steady = hwz * 5;
  return <>
    <div class="simregler">
      <Wahl name="Applikationsweg" wert={weg} optionen={WEGE} setze={setWeg} />
      <Regler name="Einzeldosis" wert={dosis} min={1} max={1000} schritt={1} einheit="mg" setze={setDosis} />
      <Regler name="Körpergewicht" wert={gewicht} min={30} max={140} einheit="kg" setze={setGewicht} />
      <Regler name="Anzahl Gaben" wert={gaben} min={1} max={10} einheit="" setze={setGaben} />
      {gaben > 1 && <Regler name="Abstand der Gaben" wert={intervall} min={1} max={24} einheit="h" setze={setIntervall} />}
      <Regler name="Ausscheidung verlangsamt um Faktor" wert={niere} min={1} max={5} schritt={0.5} k={1} einheit="×" setze={setNiere} norm={[1, 1]} />
    </div>
    <Diagramm x={d.t} serien={serien} xtitel="Stunden nach der ersten Gabe" ytitel="Konzentration (mg/l)" xformat={(v) => (stunden <= 6 ? `${zahl(v * 60, 0)} min` : `${zahl(v, 1)} h`)} />
    <Werte kinder={[['Höchste Konzentration', zahl(d.cmax, 2), 'mg/l'], ['nach', stunden <= 6 ? `${zahl(d.tmax * 60, 0)} min` : `${zahl(d.tmax, 1)} h`], ['Verteilungsvolumen', zahl(s.vd * gewicht, 1), 'l'], ['Halbwertszeit hier', hwz < 1 ? `${zahl(hwz * 60, 0)} min` : `${zahl(hwz, 1)} h`], ['Gleichgewicht nach etwa', steady < 1 ? `${zahl(steady * 60, 0)} min` : `${zahl(steady, 1)} h`]]} />
    <Kasten titel="Was du siehst">
      <p>Die Konzentration steigt, solange mehr aufgenommen als ausgeschieden wird, und fällt danach exponentiell: In jeder Halbwertszeit verschwindet die Hälfte des noch vorhandenen Stoffs. Nach etwa fünf Halbwertszeiten sind rund 97 Prozent weg, und bei wiederholter Gabe ist umgekehrt nach fünf Halbwertszeiten das Fließgleichgewicht erreicht.</p>
      {weg !== 'iv' && <p>Über den Darm kommt nur die Bioverfügbarkeit von {Math.max(s.bv, 1)} Prozent im Kreislauf an: Der Rest wird in Darmwand und Leber abgebaut, bevor der Stoff den Körperkreislauf erreicht (First-Pass-Effekt). Deshalb unterscheiden sich orale und intravenöse Dosis oft um ein Vielfaches.</p>}
      {niere > 1 && <p>Bei eingeschränkter Ausscheidung steigt der Spiegel bei wiederholter Gabe immer weiter an. Genau deshalb werden viele Medikamente bei Niereninsuffizienz niedriger oder seltener dosiert.</p>}
      <p class="klein"><b>Modellannahmen:</b> ein Verteilungsraum, sofortige Verteilung, lineare Kinetik ohne Sättigung, konstante Aufnahme- und Ausscheidungsgeschwindigkeit, keine aktiven Metaboliten, keine Eiweißbindungsänderung. Reale Spiegel weichen davon ab; die Kurvenform und die Größenordnungen stimmen aber.</p>
    </Kasten>
  </>;
}

function Dynamik({ s }: { s: Stoff }) {
  const [ec50, setEc50] = useState(1), [emax, setEmax] = useState(100), [n, setN] = useState(1.4), [anta, setAnta] = useState(0), [art, setArt] = useState<'kompetitiv' | 'nichtkompetitiv'>('kompetitiv');
  const x = Array.from({ length: 61 }, (_, i) => -2 + i * 0.1);               // Zehnerlogarithmus der Konzentration
  const c = x.map((v) => 10 ** v);
  const voll = c.map((v) => wirkung(v, ec50, emax, n));
  const mitAnta = c.map((v) => (art === 'kompetitiv' ? wirkung(v, ec50 * (1 + anta), emax, n) : wirkung(v, ec50, emax / (1 + anta), n)));
  const teil = c.map((v) => wirkung(v, ec50, emax * 0.45, n));
  const serien: Serie[] = [{ name: 'Voller Agonist', werte: voll, einheit: '%', k: 0 }, { name: 'Partieller Agonist', werte: teil, einheit: '%', k: 2, gestrichelt: true }];
  if (anta > 0) serien.push({ name: `Mit ${art === 'kompetitiv' ? 'kompetitivem' : 'nicht kompetitivem'} Antagonisten`, werte: mitAnta, einheit: '%', k: 1 });
  const ec50Neu = art === 'kompetitiv' ? ec50 * (1 + anta) : ec50;
  return <>
    <p>So verhält sich die Wirkung eines Stoffes wie {s.name} am Rezeptor, wenn man die Konzentration verändert. Die Konzentrationsachse ist logarithmisch: Erst dadurch wird aus der Sättigungskurve die bekannte S-Form.</p>
    <div class="simregler">
      <Regler name="EC50 (halbmaximale Wirkung bei)" wert={ec50} min={0.05} max={10} schritt={0.05} k={2} einheit="mg/l" setze={setEc50} />
      <Regler name="Maximalwirkung" wert={emax} min={20} max={100} einheit="%" setze={setEmax} />
      <Regler name="Steilheit (Hill-Koeffizient)" wert={n} min={0.6} max={3} schritt={0.1} k={1} einheit="" setze={setN} />
      <Regler name="Antagonist (Vielfaches der Hemmkonstante)" wert={anta} min={0} max={20} schritt={0.5} k={1} einheit="×" setze={setAnta} />
      <Wahl name="Art des Antagonisten" wert={art} optionen={[['kompetitiv', 'kompetitiv'], ['nichtkompetitiv', 'nicht kompetitiv']]} setze={setArt} />
    </div>
    <Diagramm x={x} serien={serien} xtitel="Konzentration (mg/l, logarithmisch)" ytitel="Wirkung (% der Maximalwirkung)" ymin={0} ymax={105} xformat={(v) => (10 ** v >= 1 ? zahl(10 ** v, 0) : zahl(10 ** v, 2))} marken={[{ bei: 50, text: 'halbmaximale Wirkung' }]} />
    <Werte kinder={[['EC50 ohne Antagonist', zahl(ec50, 2), 'mg/l'], ['EC50 mit Antagonist', zahl(ec50Neu, 2), 'mg/l'], ['Erreichbare Höchstwirkung', zahl(art === 'kompetitiv' ? emax : emax / (1 + anta), 0), '%']]} />
    <Kasten titel="Was du siehst">
      <p>Ein <b>kompetitiver Antagonist</b> besetzt denselben Bindungsort. Er lässt sich durch mehr Agonist verdrängen: Die Kurve verschiebt sich nach rechts, die Höchstwirkung bleibt erreichbar. So wirkt Naloxon gegenüber Opioiden und Atropin gegenüber Acetylcholin.</p>
      <p>Ein <b>nicht kompetitiver Antagonist</b> bindet woanders oder dauerhaft. Mehr Agonist hilft nicht mehr: Die Höchstwirkung sinkt. Ähnlich verhält sich eine irreversible Hemmung, etwa die der Cyclooxygenase durch Acetylsalicylsäure.</p>
      <p>Ein <b>partieller Agonist</b> erreicht selbst bei voller Rezeptorbesetzung nur einen Teil der Wirkung. In Gegenwart eines vollen Agonisten wirkt er deshalb abschwächend.</p>
      <p class="klein"><b>Modellannahmen:</b> ein Rezeptortyp, Gleichgewichtsbindung, Wirkung proportional zur Rezeptorbesetzung, keine Reserverezeptoren, keine Gegenregulation des Körpers. Die Zahlenwerte sind frei wählbare Beispielwerte, keine Messwerte für {s.name}.</p>
    </Kasten>
  </>;
}
