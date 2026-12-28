import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { aendere, gibXp, profil, usePr } from '../lib/store';
import { Icon, Kopf, Text, zahl } from '../lib/ui';
import { Diagramm, Kasten, Regler, Werte, XY, type Marke, type Serie } from './diagramm';
import * as M from './modelle';

export interface SimDef { id: string; titel: string; frage: string; modul: string; stufe: number; annahmen: string[]; inhalt: () => preact.JSX.Element }
const reihe = M.reihe;
/** Läuft eine Animation über eine Zeitachse, pausierbar */
function useLauf(laenge: number, schritt = 1) {
  const [t, setT] = useState(0), [an, setAn] = useState(false), ref = useRef(0);
  useEffect(() => { if (!an) return; const i = setInterval(() => setT((v) => { const n = v + schritt; if (n >= laenge) { setAn(false); return laenge; } return n; }), 50); ref.current = i as unknown as number; return () => clearInterval(i); }, [an, laenge, schritt]);
  return { t, an, setT, start: () => { if (t >= laenge) setT(0); setAn(!an); }, stop: () => setAn(false) };
}
const Lauf = ({ l, label }: { l: ReturnType<typeof useLauf>; label: string }) => <div class="reihe"><button class="knopf" onClick={l.start}><Icon n={l.an ? 'pause' : 'play'} s={18} />{l.an ? 'Pause' : l.t > 0 ? 'Weiter' : 'Start'}</button><span class="klein">{label}</span></div>;

const SIMS: SimDef[] = [
  { id: 'hzv', titel: 'Herzfrequenz und Herzzeitvolumen', frage: 'Warum bringt eine sehr hohe Frequenz weniger Auswurf?', modul: 'herz', stufe: 2,
    annahmen: ['Die Systole verkürzt sich mit steigender Frequenz (etwa 0,38 × √Zykluslänge)', 'Die Füllung hängt nur von der Diastolendauer ab und folgt einer Sättigungskurve', 'Keine Anpassung von Vorlast oder Sympathikus'],
    inhalt: () => { const [sv, setSv] = useState(70), [k, setK] = useState(1); const hf = reihe(37, (i) => 40 + i * 5);
      const d = hf.map((f) => M.hzv(f, sv, k)); const serien: Serie[] = [{ name: 'Herzzeitvolumen', werte: d.map((x) => x.hzv), einheit: 'l/min', k: 1, flaeche: true }, { name: 'Schlagvolumen', werte: d.map((x) => x.sv), einheit: 'ml', k: 0 }];
      const best = hf[d.reduce((a, x, i) => (x.hzv > d[a].hzv ? i : a), 0)];
      return <><div class="simregler"><Regler name="Schlagvolumen in Ruhe" wert={sv} min={30} max={110} einheit="ml" setze={setSv} norm={[60, 90]} /><Regler name="Kontraktilität" wert={k} min={0.5} max={1.6} schritt={0.05} k={2} einheit="×" setze={setK} norm={[0.9, 1.2]} /></div>
        <Diagramm x={hf} serien={serien} xtitel="Herzfrequenz (/min)" ytitel="l/min bzw. ml" marken={[{ bei: best, text: `Maximum bei ${best}/min`, achse: 'x' }]} />
        <Werte kinder={[['Ruhe (70/min)', zahl(M.hzv(70, sv, k).hzv, 1), 'l/min'], ['Bei 180/min', zahl(M.hzv(180, sv, k).hzv, 1), 'l/min'], ['Füllungszeit bei 180/min', zahl(M.hzv(180, sv, k).diast * 1000, 0), 'ms']]} />
        <Kasten titel="Was du siehst"><p>Bis etwa {best}/min steigt das Herzzeitvolumen mit der Frequenz. Darüber bleibt für die Füllung zu wenig Zeit: Das Schlagvolumen fällt stärker, als die Frequenz zulegt. Deshalb ist eine Tachykardie über 180/min, vor allem ohne Vorhofbeitrag, kreislaufwirksam.</p></Kasten></>; } },
  { id: 'blutdruck', titel: 'Blutdruck und Gefäßwiderstand', frage: 'Was macht der Druck, wenn sich die Gefäße weitstellen?', modul: 'herz', stufe: 3,
    annahmen: ['Druck = Herzzeitvolumen × Widerstand (Ohm-Analogie), zentraler Venendruck 5 mmHg', 'Keine Reflexe: der Körper gleicht nichts aus, bis du es selbst einstellst'],
    inhalt: () => { const [q, setQ] = useState(5), [svr, setSvr] = useState(1100); const x = reihe(26, (i) => 400 + i * 100);
      const map = x.map((s) => M.druck(q, s)), map7 = x.map((s) => M.druck(7, s)), m = M.druck(q, svr);
      return <><div class="simregler"><Regler name="Herzzeitvolumen" wert={q} min={2} max={10} schritt={0.2} k={1} einheit="l/min" setze={setQ} norm={[4.5, 6.5]} /><Regler name="Peripherer Widerstand" wert={svr} min={400} max={2500} schritt={50} einheit="dyn·s·cm⁻⁵" setze={setSvr} norm={[800, 1400]} /></div>
        <Diagramm x={x} serien={[{ name: `Bei ${zahl(q, 1)} l/min`, werte: map, einheit: 'mmHg' }, { name: 'Bei 7 l/min (Sepsis-Kompensation)', werte: map7, einheit: 'mmHg', gestrichelt: true }]} xtitel="Widerstand (dyn·s·cm⁻⁵)" ytitel="Mitteldruck (mmHg)" marken={[{ bei: 65, text: 'Grenze 65 mmHg' }, { bei: svr, text: 'eingestellt', achse: 'x' }]} />
        <Werte kinder={[['Mitteldruck', zahl(m, 0), 'mmHg'], ['Geschätzt systolisch', zahl(m * 1.35, 0), 'mmHg'], ['Zustand', m < 65 ? 'kritisch' : m < 75 ? 'grenzwertig' : 'ausreichend']]} />
        <Kasten titel="Was du siehst"><p>Bei Sepsis oder Anaphylaxie bricht der Widerstand ein. Selbst ein hohes Herzzeitvolumen von 7 l/min hält den Mitteldruck dann nicht über 65 mmHg. Volumen allein reicht oft nicht, weil das Problem im Gefäßtonus liegt. Umgekehrt kann ein hoher Widerstand einen Druck vortäuschen, obwohl das Herzzeitvolumen niedrig ist: Die Haut ist dann kalt, die Rekapillarisierungszeit verlängert.</p></Kasten></>; } },
  { id: 'sauerstoff', titel: 'Sauerstoffbindungskurve', frage: 'Warum fällt die Sättigung erst spät und dann schnell?', modul: 'atmung', stufe: 3,
    annahmen: ['Hill-Gleichung mit n = 2,7 und p50 26,8 mmHg bei pH 7,4', 'Hämoglobin 15 g/dl, keine CO-Vergiftung, keine Met-Hb'],
    inhalt: () => { const [pH, setPh] = useState(7.4), [temp, setTemp] = useState(37), [hb, setHb] = useState(15); const x = reihe(61, (i) => i * 2);
      const a = x.map((p) => M.sauerstoff(p, pH, 40, temp).s), b = x.map((p) => M.sauerstoff(p, 7.4, 40, 37).s), p50 = M.sauerstoff(40, pH, 40, temp).p50;
      const gehalt = (po2: number) => M.o2Gehalt(hb, M.sauerstoff(po2, pH, 40, temp).s, po2);
      return <><div class="simregler"><Regler name="pH-Wert" wert={pH} min={7.1} max={7.7} schritt={0.02} k={2} einheit="" setze={setPh} norm={[7.35, 7.45]} /><Regler name="Temperatur" wert={temp} min={30} max={42} schritt={0.5} k={1} einheit="°C" setze={setTemp} norm={[36.3, 37.4]} /><Regler name="Hämoglobin" wert={hb} min={5} max={18} schritt={0.5} k={1} einheit="g/dl" setze={setHb} norm={[12, 17]} /></div>
        <Diagramm x={x} serien={[{ name: 'Eingestellt', werte: a, einheit: '%' }, { name: 'Normal (pH 7,4, 37 °C)', werte: b, einheit: '%', gestrichelt: true }]} xtitel="Sauerstoffpartialdruck (mmHg)" ytitel="Sättigung (%)" ymin={0} ymax={100} marken={[{ bei: 90, text: '90 %' }, { bei: p50, text: `p50 ${zahl(p50, 1)}`, achse: 'x' }]} />
        <Werte kinder={[['Sättigung bei 60 mmHg', `${zahl(M.sauerstoff(60, pH, 40, temp).s, 0)} %`], ['Gehalt arteriell (95 mmHg)', zahl(gehalt(95), 1), 'ml O₂/dl'], ['Gehalt venös (40 mmHg)', zahl(gehalt(40), 1), 'ml O₂/dl']]} />
        <Kasten titel="Was du siehst"><p>Im flachen oberen Teil ändert sich die Sättigung kaum: Zwischen 100 und 70 mmHg bleibt sie über 93 %. Unter etwa 60 mmHg wird die Kurve steil, dann fällt die Sättigung rasant. Deshalb ist ein Abfall von 94 auf 88 % ein Warnzeichen und kein kleiner Schritt.</p><p>Säure, Wärme, CO₂ und 2,3-BPG verschieben die Kurve nach rechts: Das Gewebe bekommt leichter Sauerstoff ab (Bohr-Effekt). Die Sättigung sagt nichts über die Menge: Bei {zahl(hb, 1)} g/dl Hämoglobin trägt das Blut {zahl(gehalt(95), 1)} ml O₂ pro Deziliter. Bei Anämie kann die Sättigung 100 % betragen und trotzdem zu wenig Sauerstoff ankommen.</p></Kasten></>; } },
  { id: 'atmung', titel: 'Atemfrequenz und Atemzugvolumen', frage: 'Warum ist schnelles flaches Atmen so ineffektiv?', modul: 'atmung', stufe: 2,
    annahmen: ['Totraum 150 ml, CO₂-Produktion 200 ml/min, gesunde Lunge', 'pCO₂ aus der alveolären Ventilation, pO₂ aus der alveolären Gasgleichung bei Raumluft'],
    inhalt: () => { const [vt, setVt] = useState(500), [tr, setTr] = useState(150); const x = reihe(29, (i) => 6 + i * 2);
      const d = x.map((f) => M.atmung(f, vt, tr)), jetzt = M.atmung(16, vt, tr);
      return <><div class="simregler"><Regler name="Atemzugvolumen" wert={vt} min={150} max={900} schritt={25} einheit="ml" setze={setVt} norm={[400, 600]} /><Regler name="Totraum" wert={tr} min={100} max={400} schritt={10} einheit="ml" setze={setTr} norm={[120, 180]} /></div>
        <Diagramm x={x} serien={[{ name: 'Alveoläre Ventilation', werte: d.map((y) => y.va), einheit: 'l/min', k: 1 }, { name: 'Atemminutenvolumen', werte: d.map((y) => y.mv), einheit: 'l/min', k: 1, gestrichelt: true }, { name: 'pCO₂ arteriell', werte: d.map((y) => y.paco2), einheit: 'mmHg', k: 0 }]} xtitel="Atemfrequenz (/min)" ytitel="l/min bzw. mmHg" marken={[{ bei: 40, text: 'pCO₂ 40 mmHg' }]} />
        <Werte kinder={[['Bei 16/min, alveolär', zahl(jetzt.va, 1), 'l/min'], ['pCO₂', zahl(jetzt.paco2, 0), 'mmHg'], ['Totraumanteil', `${zahl((tr / vt) * 100, 0)} %`]]} />
        <Kasten titel="Was du siehst"><p>Nur was über den Totraum hinausgeht, erreicht die Alveolen. Stell das Atemzugvolumen auf 250 ml und die Frequenz auf 30: Das Atemminutenvolumen wirkt mit {zahl(M.atmung(30, 250, tr).mv, 1)} l/min fast normal, alveolär kommen aber nur {zahl(M.atmung(30, 250, tr).va, 1)} l/min an, das CO₂ steigt.</p><p class="hinweis">In der Beatmung gilt derselbe Gedanke andersherum: Hyperventilation senkt das CO₂, verengt die Hirngefäße und verschlechtert beim Schädel-Hirn-Trauma die Durchblutung. Deshalb: normale Frequenz, normales Volumen (etwa 6–7 ml/kg Idealgewicht).</p></Kasten></>; } },
  { id: 'blutzucker', titel: 'Blutzucker und Insulin', frage: 'Wie reagiert der Blutzucker auf Mahlzeit und Insulin?', modul: 'endokrin', stufe: 2,
    annahmen: ['Vereinfachte Kurven: Resorption als Glockenkurve, Insulinwirkung mit Gipfel nach 90 Minuten', 'Keine echte Pharmakokinetik eines bestimmten Präparats, keine Angabe für die Therapie'],
    inhalt: () => { const [kh, setKh] = useState(60), [dosis, setD] = useState(0), [typ, setTyp] = useState<'gesund' | 'typ1' | 'typ2'>('gesund'), lauf = useLauf(240, 4);
      const d = M.glukose({ kh, insulin: dosis, empf: 1, minuten: 240, typ }), bis = Math.max(20, lauf.t), x = reihe(bis + 1, (i) => i);
      const marken: Marke[] = [{ bei: 70, text: 'Unterzucker ab 70' }, { bei: 180, text: '180' }];
      return <><div class="simregler"><Regler name="Kohlenhydrate der Mahlzeit" wert={kh} min={0} max={120} schritt={5} einheit="g" setze={setKh} /><Regler name="Kurzwirksames Insulin" wert={dosis} min={0} max={12} einheit="IE" setze={setD} /></div>
        <div class="wahl simwahl" role="group" aria-label="Stoffwechsel">{([['gesund', 'Gesund'], ['typ1', 'Typ 1'], ['typ2', 'Typ 2']] as const).map(([v, t]) => <button aria-pressed={typ === v} onClick={() => setTyp(v)}>{t}</button>)}</div>
        <Diagramm x={x} serien={[{ name: 'Blutzucker', werte: d.bz.slice(0, bis + 1), einheit: 'mg/dl', k: 0 }, { name: 'Insulin (relativ)', werte: d.ins.slice(0, bis + 1), einheit: '', k: 0 }, { name: 'Glukagon (relativ)', werte: d.glu.slice(0, bis + 1), einheit: '', k: 0 }]} xtitel="Minuten nach der Mahlzeit" ytitel="mg/dl bzw. relativ" ymin={0} ymax={320} marken={marken} />
        <Lauf l={lauf} label="Verlauf über vier Stunden abspielen" />
        <Werte kinder={[['Höchster Wert', zahl(Math.max(...d.bz), 0), 'mg/dl'], ['Nach 2 Stunden', zahl(d.bz[120], 0), 'mg/dl'], ['Tiefster Wert', zahl(Math.min(...d.bz), 0), 'mg/dl']]} />
        {Math.min(...d.bz) < 60 && <p class="warn"><Icon n="info" s={20} /><span><b>Achtung: </b>Mit dieser Einstellung fällt der Blutzucker auf {zahl(Math.min(...d.bz), 0)} mg/dl. So entsteht eine Hypoglykämie, wenn Insulin gespritzt und dann nicht gegessen wird.</span></p>}
        <Kasten titel="Was du siehst"><p>Beim Gesunden steigt das Insulin sofort mit dem Blutzucker und holt ihn innerhalb von zwei Stunden zurück. Bei Typ 1 fehlt die eigene Antwort: Ohne Spritze steigt der Zucker immer weiter. Bei Typ 2 kommt die Antwort spät und schwach, der Gipfel ist höher und hält länger. Glukagon läuft gegenläufig: Fällt der Zucker, holt die Leber Glukose aus dem Glykogen.</p></Kasten></>; } },
  { id: 'elektrolyte', titel: 'Elektrolyte und Ruhepotential', frage: 'Wie verändert Kalium die Erregbarkeit?', modul: 'elektrolyte', stufe: 3,
    annahmen: ['Nernst-Gleichung für Kalium, intrazellulär 140 mmol/l, mit kleinem Natrium-Anteil', 'Einzelwerte ersetzen keine Beurteilung von Patienten und Verlauf'],
    inhalt: () => { const [na, setNa] = useState(140), [k, setK] = useState(4.2), [ca, setCa] = useState(2.4); const x = reihe(31, (i) => 2 + i * 0.2);
      const e = M.elektrolyte(na, k, ca), kurve = x.map((kk) => M.elektrolyte(na, kk, ca).ruhepotential);
      return <><div class="simregler"><Regler name="Natrium" wert={na} min={115} max={165} einheit="mmol/l" setze={setNa} norm={[135, 145]} /><Regler name="Kalium" wert={k} min={2} max={8} schritt={0.1} k={1} einheit="mmol/l" setze={setK} norm={[3.5, 5.0]} /><Regler name="Kalzium gesamt" wert={ca} min={1.5} max={3.5} schritt={0.05} k={2} einheit="mmol/l" setze={setCa} norm={[2.2, 2.65]} /></div>
        <Diagramm x={x} serien={[{ name: 'Ruhepotential', werte: kurve, einheit: 'mV', k: 0 }]} xtitel="Kalium im Blut (mmol/l)" ytitel="Ruhepotential (mV)" marken={[{ bei: -90, text: 'normal etwa −90 mV' }, { bei: k, text: 'eingestellt', achse: 'x' }]} />
        <Werte kinder={[['Ruhepotential', zahl(e.ruhepotential, 0), 'mV'], ['Osmolarität geschätzt', zahl(e.osmo, 0), 'mosmol/l'], ['Abstand zur Schwelle', zahl(Math.abs(-55 - e.ruhepotential), 0), 'mV']]} />
        {e.warn.map((w) => <p class="warn"><Icon n="info" s={20} /><span>{w}</span></p>)}
        <Kasten titel="Was du siehst"><p>Steigt das Kalium außen, wird das Ruhepotential weniger negativ und rückt an die Schwelle heran: Die Zelle ist zunächst leichter erregbar, dann inaktivieren die Natriumkanäle dauerhaft und die Erregung bricht zusammen. Das erklärt den Verlauf im EKG: erst hohe spitze T-Wellen, dann flache P-Wellen und breiter QRS, schließlich Kammerflimmern oder Asystolie.</p><p>Natrium bestimmt vor allem den Wasserhaushalt und damit die Hirnschwellung, Kalzium stabilisiert die Membran. Deshalb ist Kalziumgluconat bei Hyperkaliämie das Erste: Es senkt kein Kalium, schützt aber das Herz.</p></Kasten></>; } },
  { id: 'nerv', titel: 'Reizweiterleitung im Nerv', frage: 'Was heißt Alles-oder-nichts und warum ist Myelin so schnell?', modul: 'nerven', stufe: 2,
    annahmen: ['Vereinfachte Form des Aktionspotentials, keine Hodgkin-Huxley-Kanalkinetik', 'Leitungsgeschwindigkeit nach Faustformel: myelinisiert etwa 5,5 × Durchmesser in µm'],
    inhalt: () => { const [reiz, setReiz] = useState(2.5), [d, setD] = useState(12), [my, setMy] = useState(true);
      const ap = M.nervAP(reiz), unter = M.nervAP(1.2), v = M.leitung(d, my), strecke = 1000;
      return <><div class="simregler"><Regler name="Reizstärke" wert={reiz} min={0.5} max={6} schritt={0.1} k={1} einheit="relativ" setze={setReiz} /><Regler name="Faserdurchmesser" wert={d} min={1} max={20} einheit="µm" setze={setD} /></div>
        <label class="schalter"><input type="checkbox" checked={my} onChange={(e) => setMy(e.currentTarget.checked)} /><span><b>Myelinscheide vorhanden</b><small>Mit Myelin springt die Erregung von Schnürring zu Schnürring (saltatorisch).</small></span></label>
        <Diagramm x={ap.ms} serien={[{ name: `Reiz ${zahl(reiz, 1)}`, werte: ap.v, einheit: 'mV', k: 0 }, { name: 'Unterschwelliger Reiz', werte: unter.v, einheit: 'mV', k: 0, gestrichelt: true }]} xtitel="Millisekunden" ytitel="Membranpotential (mV)" marken={[{ bei: -55, text: 'Schwelle −55 mV' }, { bei: -70, text: 'Ruhe −70 mV' }]} />
        <Werte kinder={[['Antwort', ap.feuert ? 'Aktionspotential' : 'nur lokale Antwort'], ['Leitungsgeschwindigkeit', zahl(v, 1), 'm/s'], [`Laufzeit über ${strecke / 10} cm`, zahl((strecke / 1000 / v) * 1000, 1), 'ms']]} />
        <Kasten titel="Was du siehst"><p>Unter der Schwelle passiert nichts außer einer lokalen Spannungsänderung, die wieder abklingt. Wird die Schwelle erreicht, läuft immer dieselbe Spitze ab, egal wie stark der Reiz war. Stärke wird nicht über die Höhe, sondern über die Frequenz der Aktionspotentiale verschlüsselt.</p><p>Danach folgt die Refraktärzeit: kurz gar keine, dann nur eine schwächere Antwort möglich. Myelin erhöht die Geschwindigkeit um ein Vielfaches, hier {zahl(M.leitung(d, true) / M.leitung(d, false), 1)}-fach. Bei Multipler Sklerose geht genau diese Isolierung verloren.</p></Kasten></>; } },
  { id: 'erregung', titel: 'Erregungsleitung im Herzen', frage: 'Wo im Herzen entsteht welcher Teil des EKG?', modul: 'herz', stufe: 3,
    annahmen: ['Laufzeiten als typische Mittelwerte, kein Abbild einer einzelnen Ableitung', 'Die Kurve ist rechnerisch erzeugt und kein echtes EKG'],
    inhalt: () => { const [hf, setHf] = useState(70), [av, setAv] = useState(1), [sb, setSb] = useState(false); const l = M.leitungHerz(av, sb, hf);
      const t = M.ekgKurve({ hf, pq: l.pq / 1000, qrs: l.qrs / 1000, sekunden: 3 }), x = reihe(t.length, (i) => i * 0.004);
      return <><div class="simregler"><Regler name="Herzfrequenz" wert={hf} min={35} max={180} einheit="/min" setze={setHf} norm={[60, 100]} /><Regler name="AV-Überleitung" wert={av} min={0.6} max={2.6} schritt={0.1} k={1} einheit="× normal" setze={setAv} norm={[0.8, 1.3]} /></div>
        <label class="schalter"><input type="checkbox" checked={sb} onChange={(e) => setSb(e.currentTarget.checked)} /><span><b>Schenkelblock</b><small>Eine Kammer wird verspätet über das Arbeitsmyokard erregt: Der QRS-Komplex wird breit.</small></span></label>
        <Diagramm x={x} serien={[{ name: 'EKG', werte: t, einheit: 'mV', k: 2 }]} xtitel="Sekunden" ytitel="mV" ymin={-0.5} ymax={1.5} xformat={(n) => zahl(n, 1)} />
        <Werte kinder={[['PQ-Zeit', zahl(l.pq, 0), 'ms'], ['QRS-Breite', zahl(l.qrs, 0), 'ms'], ['RR-Abstand', zahl(l.rr, 0), 'ms']]} />
        {l.pq > 200 && <p class="warn"><Icon n="info" s={20} /><span><b>AV-Block I. Grades: </b>PQ-Zeit über 200 ms. Ab hier lohnt der Blick auf Medikamente, Kalium und Ischämie.</span></p>}
        {l.qrs > 120 && <p class="warn"><Icon n="info" s={20} /><span><b>Breiter QRS: </b>über 120 ms. Ursachen sind Schenkelblock, Kammerursprung, Hyperkaliämie oder Natriumkanalblockade.</span></p>}
        <Kasten titel="Was du siehst"><p>P-Welle: Vorhoferregung vom Sinusknoten aus. PQ-Strecke: Verzögerung im AV-Knoten, die den Kammern Zeit zum Füllen gibt. QRS: Erregung beider Kammern über His-Bündel, Schenkel und Purkinje-Fasern. T-Welle: Rückbildung (Repolarisation). Eine Verzögerung im AV-Knoten verlängert die PQ-Zeit, ein Block im Schenkel verbreitert den QRS-Komplex.</p></Kasten></>; } },
  { id: 'ekg', titel: 'Wie das EKG entsteht', frage: 'Woran erkenne ich Infarkt, Hyperkaliämie und Kammerflimmern?', modul: 'herz', stufe: 3,
    annahmen: ['Schematische Kurven zum Formenlernen, keine diagnostische Darstellung', 'Ein echtes EKG wird immer über zwölf Ableitungen und im Verlauf beurteilt'],
    inhalt: () => { const [f, setF] = useState('normal');
      const F: Record<string, { t: string; o: Parameters<typeof M.ekgKurve>[0]; e: string }> = {
        normal: { t: 'Normaler Sinusrhythmus', o: { hf: 70 }, e: 'P-Welle vor jedem QRS, PQ 120–200 ms, QRS schmal, ST auf der Grundlinie.' },
        stemi: { t: 'ST-Hebung (STEMI)', o: { hf: 88, stHebung: 0.32 }, e: 'Die ST-Strecke hebt sich aus dem R heraus. In mindestens zwei zusammengehörigen Ableitungen gilt das als Infarkt bis zum Beweis des Gegenteils: Zeit ist Muskel.' },
        ischaemie: { t: 'T-Negativierung', o: { hf: 80, tInvers: true }, e: 'Negative T-Wellen sprechen für Ischämie oder einen abgelaufenen Infarkt, sind aber unspezifisch.' },
        vhf: { t: 'Vorhofflimmern', o: { hf: 120, pWelle: false }, e: 'Keine P-Wellen, unregelmäßige Grundlinie, absolut unregelmäßige RR-Abstände. Hier als gleichmäßige Darstellung vereinfacht.' },
        hyper: { t: 'Hyperkaliämie', o: { hf: 60, tSpitz: 2.4, qrs: 0.14, pWelle: false }, e: 'Hohe, spitze, schmalbasige T-Welle, flache oder fehlende P-Welle, breiter QRS. Lebensgefahr.' },
        block: { t: 'AV-Block I. Grades', o: { hf: 65, pq: 0.3 }, e: 'Jede P-Welle wird übergeleitet, aber verspätet: PQ über 200 ms.' },
        vt: { t: 'Kammertachykardie', o: { hf: 170, pWelle: false, qrs: 0.16, tInvers: true }, e: 'Breite Komplexe, schnell, keine P-Wellen. Mit Puls: Amiodaron oder Kardioversion. Ohne Puls: defibrillieren.' },
        vf: { t: 'Kammerflimmern', o: { hf: 70, kammerflimmern: true }, e: 'Keine Komplexe mehr, nur ungeordnete Ausschläge. Sofort Reanimation und Defibrillation.' } };
      const a = F[f], t = M.ekgKurve({ ...a.o, sekunden: 4 }), x = reihe(t.length, (i) => i * 0.004);
      return <><div class="chips">{Object.entries(F).map(([id, v]) => <button class={`chip ${f === id ? 'an' : ''}`} aria-pressed={f === id} onClick={() => setF(id)}>{v.t}</button>)}</div>
        <div class="ekgpapier"><Diagramm x={x} serien={[{ name: a.t, werte: t, einheit: 'mV', k: 2 }]} xtitel="Sekunden" ytitel="mV" ymin={-0.6} ymax={1.6} xformat={(n) => zahl(n, 1)} hoehe={240} /></div>
        <Kasten titel={a.t}><p>{a.e}</p></Kasten>
        <Kasten titel="Systematisch auswerten"><ol class="punkte"><li>Rhythmus: regelmäßig oder unregelmäßig?</li><li>Frequenz: 300 geteilt durch große Kästchen zwischen zwei R-Zacken</li><li>P-Welle: vorhanden, vor jedem QRS?</li><li>PQ-Zeit: 120–200 ms (3–5 kleine Kästchen)</li><li>QRS: schmal (unter 120 ms) oder breit?</li><li>ST-Strecke und T-Welle: gehoben, gesenkt, negativ?</li></ol><p class="klein">Ein Kästchen entspricht bei 50 mm/s 20 ms, bei 25 mm/s 40 ms.</p></Kasten></>; } },
  { id: 'pvschleife', titel: 'Vorlast, Nachlast und Kontraktilität', frage: 'Was ändert sich in der Druck-Volumen-Schleife?', modul: 'herz', stufe: 4,
    annahmen: ['Zwei-Elemente-Modell nach Suga und Sagawa: endsystolische Beziehung als Gerade, enddiastolische als Exponentialkurve', 'Die Nachlast wird als arterielle Elastanz zusammengefasst, nicht als Druckverlauf im Gefäßsystem', 'Keine Klappenfehler, keine Rhythmusstörung, keine Regulation durch den Körper'],
    inhalt: () => { const [edv, setEdv] = useState(120), [ees, setEes] = useState(2.5), [ea, setEa] = useState(1.3), [hf, setHf] = useState(70);
      const d = M.pvSchleife({ edv, ees, ea }), norm = M.pvSchleife({ edv: 120, ees: 2.5, ea: 1.3 });
      const vmax = Math.max(edv, 120) + 20, pmax = Math.max(d.pes, norm.pes) * 1.4;
      const espvr: [number, number][] = [[15, 0], [Math.min(vmax, 15 + pmax / ees), Math.min(pmax, ees * (vmax - 15))]];
      const edpvr: [number, number][] = Array.from({ length: 30 }, (_, i) => { const v = 20 + (i * (vmax - 20)) / 29; return [v, 1.1 * (Math.exp(0.028 * (v - 60)) - 1) + 2] as [number, number]; });
      return <><div class="simregler">
        <Regler name="Vorlast (enddiastolisches Volumen)" wert={edv} min={70} max={200} schritt={5} einheit="ml" setze={setEdv} norm={[100, 140]} />
        <Regler name="Kontraktilität (endsystolische Elastanz)" wert={ees} min={0.6} max={4} schritt={0.1} k={1} einheit="mmHg/ml" setze={setEes} norm={[2, 3]} />
        <Regler name="Nachlast (arterielle Elastanz)" wert={ea} min={0.6} max={3.2} schritt={0.1} k={1} einheit="mmHg/ml" setze={setEa} norm={[1, 1.6]} />
        <Regler name="Herzfrequenz" wert={hf} min={40} max={160} schritt={5} einheit="/min" setze={setHf} norm={[60, 90]} /></div>
        <XY kurven={[{ name: 'Eingestellte Schleife', punkte: d.punkte }, { name: 'Normale Schleife', punkte: norm.punkte, gestrichelt: true }, { name: 'Endsystolische Beziehung', punkte: espvr, gestrichelt: true }, { name: 'Enddiastolische Beziehung', punkte: edpvr, gestrichelt: true }]}
          xtitel="Volumen des linken Ventrikels (ml)" ytitel="Druck (mmHg)" xmin={0} ymin={0} ymax={Math.round(pmax)}
          marken={[{ x: d.esv, y: d.pes, text: 'endsystolisch' }, { x: edv, y: d.edp, text: 'enddiastolisch' }]} />
        <Werte kinder={[['Schlagvolumen', zahl(d.sv, 0), 'ml'], ['Auswurffraktion', zahl(d.ef, 0), '%'], ['Endsystolisches Volumen', zahl(d.esv, 0), 'ml'], ['Enddiastolischer Druck', zahl(d.edp, 0), 'mmHg'], ['Herzzeitvolumen', zahl((d.sv * hf) / 1000, 1), 'l/min'], ['Schlagarbeit', zahl(d.schlagarbeit, 2), 'J']]} />
        <Kasten titel="Was du siehst"><p>Die Fläche der Schleife ist die Arbeit, die der Ventrikel pro Schlag leistet. Mehr Vorlast schiebt die Schleife nach rechts und vergrößert das Schlagvolumen (Frank-Starling-Mechanismus). Mehr Nachlast macht sie höher und schmaler: Der Druck steigt, das Schlagvolumen fällt. Eine höhere Kontraktilität stellt die endsystolische Gerade steiler, die Schleife wird breiter.</p>
          <p>{d.edp > 18 ? `Der enddiastolische Druck liegt bei ${zahl(d.edp, 0)} mmHg. Ab etwa 18–20 mmHg staut sich das Blut in die Lunge zurück: Das ist die Rückwärtsherzinsuffizienz mit Luftnot und feuchten Rasselgeräuschen.` : `Der enddiastolische Druck liegt bei ${zahl(d.edp, 0)} mmHg und damit im unkritischen Bereich.`} {d.ef < 40 ? 'Die Auswurffraktion unter 40 % entspricht einer systolischen Herzinsuffizienz.' : ''}</p>
          <p class="hinweis">Daraus folgt die Therapielogik bei akuter Linksherzinsuffizienz: Nitrate senken die Vorlast, bei hohem Druck auch die Nachlast; Katecholamine erhöhen die Kontraktilität. Umgekehrt braucht ein Rechtsherzinfarkt Volumen, weil dort die Vorlast fehlt.</p></Kasten></>; } },
  { id: 'waerme', titel: 'Wärmehaushalt und Auskühlung', frage: 'Wie schnell kühlt ein Mensch aus?', modul: 'patho', stufe: 3,
    annahmen: ['Wärmebilanz aus Produktion (Grundumsatz 80 W, Arbeit, Kältezittern bis 350 W mit nachlassender Ausdauer) und Abgabe über Haut und Verdunstung', 'Die Isolation fasst Kleidung, Wind und Unterlage in einem Wert zusammen; nasse Kleidung erhöht den Verlust stark', 'Ein Körper mit 75 kg und einer Wärmekapazität von 3,47 kJ je Kilogramm und Grad; keine Durchblutungsumverteilung im Detail'],
    inhalt: () => { const [um, setUm] = useState(8), [iso, setIso] = useState(0.8), [arbeit, setArbeit] = useState(0), [nass, setNass] = useState(false); const lauf = useLauf(240, 5);
      const d = M.waerme({ umgebung: um, isolation: iso, arbeit, nass, minuten: 240 });
      const x = reihe(241, (i) => i), jetzt = Math.min(240, lauf.t);
      return <><div class="simregler">
        <Regler name="Umgebungstemperatur" wert={um} min={-20} max={40} einheit="°C" setze={setUm} />
        <Regler name="Isolation durch Kleidung" wert={iso} min={0} max={3} schritt={0.1} k={1} einheit="clo" setze={setIso} norm={[0.8, 1.5]} />
        <Regler name="Körperliche Arbeit" wert={arbeit} min={0} max={400} schritt={10} einheit="W" setze={setArbeit} /></div>
        <label class="schalter"><input type="checkbox" checked={nass} onChange={(e) => setNass(e.currentTarget.checked)} /><span><b>Nasse Kleidung</b><small>Wasser leitet Wärme viel besser als Luft und verdunstet zusätzlich.</small></span></label>
        <Diagramm x={x} serien={[{ name: 'Körperkerntemperatur', werte: d.t, einheit: '°C', k: 1 }, { name: 'Hauttemperatur', werte: d.haut, einheit: '°C', k: 1 }]}
          xtitel="Minuten" ytitel="Temperatur (°C)" marken={[{ bei: 35, text: 'Hypothermie ab 35 °C' }, { bei: 32, text: '32 °C' }, ...(lauf.t > 0 ? [{ bei: jetzt, text: `${jetzt} min`, achse: 'x' as const }] : [])]} />
        <Diagramm x={x} serien={[{ name: 'Wärme durch Kältezittern', werte: d.zittern, einheit: 'W', k: 0, flaeche: true }, { name: 'Wärmeabgabe durch Schwitzen', werte: d.schweiss, einheit: 'W', k: 0 }]}
          xtitel="Minuten" ytitel="Leistung (W)" ymin={0} hoehe={180} />
        <Lauf l={lauf} label="Vier Stunden abspielen" />
        <Werte kinder={[['Nach 1 Stunde', zahl(d.t[60], 1), '°C'], ['Nach 4 Stunden', zahl(d.ende, 1), '°C'], [`Kerntemperatur bei ${jetzt} min`, zahl(d.t[jetzt], 1), '°C'], ['Zittern dann', zahl(d.zittern[jetzt], 0), 'W'], ['Beurteilung nach 4 Stunden', d.stufe]]} />
        <Kasten titel="Was du siehst"><p>Der Körper hält seine Kerntemperatur zunächst durch engere Hautgefäße und Kältezittern. Das Zittern kostet viel Energie: Nach etwa einer Stunde lässt es nach, weil die Glykogenspeicher sinken, und unter etwa 30 °C Kerntemperatur hört es ganz auf. Ab dann fällt die Temperatur schneller. Nasse Kleidung verkürzt die Zeit bis zur Unterkühlung drastisch, weil sie die Isolation aufhebt und Wasser verdunstet.</p>
          <p class="hinweis">Im Einsatz heißt das: nasse Kleidung entfernen, vor Wind und Boden schützen, vorsichtig bewegen. Bei tiefer Unterkühlung ist der Kreislauf empfindlich, grobe Bewegung kann Kammerflimmern auslösen. Die Stadieneinteilung (HT I bis IV) richtet sich nach Bewusstsein und Vitalzeichen, nicht allein nach einer Zahl.</p></Kasten></>; } },
  { id: 'niere', titel: 'Nierenfunktion und Filtration', frage: 'Wovon hängt die glomeruläre Filtrationsrate ab?', modul: 'niere', stufe: 3,
    annahmen: ['Filtrationsdruck = Kapillardruck − Kapseldruck − kolloidosmotischer Druck, multipliziert mit dem Filtrationskoeffizienten', 'Autoregulation hält den Kapillardruck zwischen etwa 70 und 180 mmHg Mitteldruck konstant', 'Kreatinin steigt im Modell sofort; im Körper dauert das Tage, deshalb hinkt der Laborwert dem Schaden hinterher'],
    inhalt: () => { const [map, setMap] = useState(93), [onk, setOnk] = useState(28), [kapsel, setKapsel] = useState(12), [neph, setNeph] = useState(100);
      const x = reihe(29, (i) => 30 + i * 5), kurve = x.map((m) => M.niere({ map: m, onkotisch: onk, kapsel, nephrone: neph }).gfr);
      const d = M.niere({ map, onkotisch: onk, kapsel, nephrone: neph });
      return <><div class="simregler">
        <Regler name="Mitteldruck" wert={map} min={30} max={170} einheit="mmHg" setze={setMap} norm={[70, 105]} />
        <Regler name="Kolloidosmotischer Druck (Eiweiß im Blut)" wert={onk} min={14} max={38} einheit="mmHg" setze={setOnk} norm={[25, 30]} />
        <Regler name="Druck in der Bowman-Kapsel" wert={kapsel} min={8} max={45} einheit="mmHg" setze={setKapsel} norm={[10, 15]} />
        <Regler name="Arbeitende Nephrone" wert={neph} min={5} max={100} schritt={5} einheit="%" setze={setNeph} norm={[80, 100]} /></div>
        <Diagramm x={x} serien={[{ name: 'Filtrationsrate', werte: kurve, einheit: 'ml/min', k: 0, flaeche: true }]} xtitel="Mitteldruck (mmHg)" ytitel="GFR (ml/min)" marken={[{ bei: 60, text: 'unter 60: eingeschränkt' }, { bei: map, text: 'eingestellt', achse: 'x' }]} />
        <Werte kinder={[['Filtrationsrate', zahl(d.gfr, 0), 'ml/min'], ['Effektiver Filtrationsdruck', zahl(d.netto, 0), 'mmHg'], ['Kreatinin (Schätzung)', zahl(d.kreatinin, 2), 'mg/dl'], ['Harnstoff (Schätzung)', zahl(d.harnstoff, 0), 'mg/dl'], ['Urinmenge', zahl(d.urin, 0), 'ml/h'], ['Stadium', d.stadium]]} />
        <Kasten titel="Was du siehst"><p>Filtriert wird nur, was vom Kapillardruck nach Abzug von Kapseldruck und Eiweißdruck übrig bleibt. Normal sind das etwa 15 mmHg, hier {zahl(d.netto, 0)} mmHg. Drei Wege führen zum Nierenversagen: zu wenig Druck davor (Schock, Blutverlust), ein Abflusshindernis dahinter (Harnstau, der den Kapseldruck hebt) und Schäden an den Nephronen selbst.</p>
          <p>Unterhalb von etwa 70 mmHg Mitteldruck versagt die Autoregulation: Die Filtration bricht rasch ein. Deshalb ist anhaltende Hypotonie, etwa im Schock, eine häufige Ursache des akuten Nierenversagens. Umgekehrt bleibt die Urinmenge über einen weiten Druckbereich konstant, solange die Regelung greift.</p>
          <p class="hinweis">Das Kreatinin im Modell folgt der Filtration sofort. Im Körper braucht es Tage, bis sich ein neuer Gleichgewichtswert einstellt: Direkt nach einem Schaden kann der Laborwert noch normal sein. Umgekehrt sagt ein Kreatinin von 1,3 mg/dl bei einer 85-jährigen Person mit wenig Muskelmasse mehr aus als bei einem jungen Sportler.</p></Kasten></>; } },
  { id: 'schilddruese', titel: 'Hormonregelkreis der Schilddrüse', frage: 'Wie findet ein Regelkreis sein Gleichgewicht?', modul: 'endokrin', stufe: 3,
    annahmen: ['Vereinfachter Regelkreis aus TSH und freiem T4 mit negativer Rückkopplung, Tagesschritte', 'Halbwertszeit von T4 etwa sieben Tage; TRH, T3 und die Bindung an Transportproteine bleiben außen vor', 'Die Zahlenwerte sind angelehnt an übliche Referenzbereiche, aber nicht aus Messdaten abgeleitet'],
    inhalt: () => { const [leistung, setL] = useState(1), [hypo, setHypo] = useState(1), [auto, setAuto] = useState(0), [dosis, setDosis] = useState(0);
      const tage = 180, d = M.schilddruese({ leistung, hypophyse: hypo, autonom: auto, dosis, tage });
      const x = reihe(tage + 1, (i) => i);
      return <><div class="simregler">
        <Regler name="Leistung des Schilddrüsengewebes" wert={leistung} min={0} max={2} schritt={0.05} k={2} einheit="×" setze={setL} norm={[0.8, 1.3]} />
        <Regler name="Antrieb durch die Hypophyse" wert={hypo} min={0} max={1.6} schritt={0.05} k={2} einheit="×" setze={setHypo} norm={[0.8, 1.2]} />
        <Regler name="Autonomes Gewebe (ohne TSH-Steuerung)" wert={auto} min={0} max={3} schritt={0.1} k={1} einheit="×" setze={setAuto} norm={[0, 0.2]} />
        <Regler name="Levothyroxin" wert={dosis} min={0} max={2} schritt={0.25} k={2} einheit="×100 µg" setze={setDosis} /></div>
        <Diagramm x={x} serien={[{ name: 'TSH', werte: d.tsh, einheit: 'mU/l', k: 2 }, { name: 'Freies T4', werte: d.t4, einheit: 'ng/dl', k: 2 }]} xtitel="Tage" ytitel="mU/l bzw. ng/dl" marken={[{ bei: 4, text: 'TSH 4' }, { bei: 0.4, text: 'TSH 0,4' }]} />
        <Werte kinder={[['TSH nach 180 Tagen', zahl(d.endTsh, 2), 'mU/l'], ['Freies T4', zahl(d.endT4, 2), 'ng/dl'], ['Beurteilung', d.lage]]} />
        <Kasten titel="Was du siehst"><p>Fällt die Hormonleistung, steigt TSH und treibt das verbliebene Gewebe stärker an. Dadurch bleibt das freie T4 lange im Bereich: Das ist die latente Hypothyreose, bei der nur der TSH-Wert auffällt. Erst wenn kaum noch Gewebe arbeitet, sinkt auch T4 messbar.</p>
          <p>Die Konstellation verrät den Ort der Störung: TSH hoch und T4 niedrig spricht für die Schilddrüse selbst, TSH niedrig und T4 niedrig für die Hypophyse. Autonomes Gewebe bildet Hormon ohne Antrieb; dann ist T4 hoch und TSH gedrückt.</p>
          <p class="hinweis">Weil T4 eine Halbwertszeit von etwa einer Woche hat, lohnt eine Kontrolle erst nach sechs bis acht Wochen. Stell eine Dosis ein und sieh, wie träge sich die Kurven verschieben. Die Darstellung erklärt den Regelkreis; sie ist keine Grundlage für eine Dosierung.</p></Kasten></>; } },
  { id: 'schock', titel: 'Blutverlust und Schock', frage: 'Warum ist der Blutdruck ein später Wert?', modul: 'patho', stufe: 3,
    annahmen: ['Erwachsener mit 5 Litern Blutvolumen, Einteilung in Anlehnung an ATLS', 'Keine Gerinnungsstörung, keine Begleitverletzung, keine Therapie'],
    inhalt: () => { const [alter, setAlter] = useState<'jung' | 'alt'>('jung'), [bb, setBb] = useState(false), lauf = useLauf(2500, 50);
      const x = reihe(51, (i) => i * 50), d = x.map((v) => M.blutung(v, 5000, alter, bb)), jetzt = M.blutung(lauf.t, 5000, alter, bb);
      return <><div class="wahl simwahl" role="group" aria-label="Patient">{([['jung', 'Jung und gesund'], ['alt', 'Älter, Vorerkrankungen']] as const).map(([v, t]) => <button aria-pressed={alter === v} onClick={() => setAlter(v)}>{t}</button>)}</div>
        <label class="schalter"><input type="checkbox" checked={bb} onChange={(e) => setBb(e.currentTarget.checked)} /><span><b>Betablocker</b><small>Die Herzfrequenz kann nicht ansteigen: Der Schock bleibt länger unauffällig.</small></span></label>
        <Diagramm x={x} serien={[{ name: 'Systolischer Druck', werte: d.map((y) => y.sys), einheit: 'mmHg', k: 0 }, { name: 'Herzfrequenz', werte: d.map((y) => y.hf), einheit: '/min', k: 0 }, { name: 'Laktat', werte: d.map((y) => y.laktat * 10), einheit: '×0,1 mmol/l', k: 0 }]} xtitel="Blutverlust (ml)" ytitel="mmHg, /min" marken={[{ bei: 750, text: 'Klasse II', achse: 'x' }, { bei: 1500, text: 'Klasse III', achse: 'x' }, { bei: 2000, text: 'Klasse IV', achse: 'x' }]} />
        <Lauf l={lauf} label="Blutung fortschreiten lassen" />
        <Werte kinder={[['Verlust', `${zahl(lauf.t, 0)} ml`, `${zahl((lauf.t / 5000) * 100, 0)} %`], ['Blutdruck', `${zahl(jetzt.sys, 0)}/${zahl(jetzt.dia, 0)}`, 'mmHg'], ['Puls', zahl(jetzt.hf, 0), '/min'], ['Schockindex', zahl(jetzt.index, 2)], ['Rekapillarisierung', zahl(jetzt.rekap, 1), 's'], ['Klasse', `${jetzt.klasse}`]]} />
        <Kasten titel="Was du siehst"><p>Bis etwa 750 ml hält der Körper den Druck durch Engstellung der Gefäße und schnelleren Puls völlig stabil. Erst ab Klasse III fällt der systolische Druck. Ein normaler Blutdruck schließt eine schwere Blutung also nicht aus. Früher auffällig sind Pulsanstieg, kleine Blutdruckamplitude, kalte blasse Haut, verlängerte Rekapillarisierungszeit, Unruhe und steigendes Laktat.</p><p>Bei älteren Menschen und unter Betablockern fehlt der Pulsanstieg. Dann bricht der Kreislauf ohne Vorwarnung ein. Der Schockindex (Puls geteilt durch systolischen Druck) liegt normal bei 0,5–0,7; Werte ab etwa 0,9 sind verdächtig, ersetzen aber die Gesamtbeurteilung nicht.</p></Kasten></>; } },
  { id: 'saeurebasen', titel: 'Säure-Basen-Haushalt', frage: 'Wie lese ich eine Blutgasanalyse?', modul: 'saeurebasen', stufe: 4,
    annahmen: ['Henderson-Hasselbalch mit Löslichkeitsfaktor 0,03', 'Kompensation nach Faustformeln, keine Mischstörungen'],
    inhalt: () => { const [hco3, setH] = useState(24), [pco2, setP] = useState(40); const d = M.saeureBasen(hco3, pco2), x = reihe(41, (i) => 10 + i * 2);
      const kurve = x.map((p) => M.ph(hco3, p)), kurve2 = x.map((p) => M.ph(24, p));
      return <><div class="simregler"><Regler name="Bikarbonat" wert={hco3} min={5} max={45} einheit="mmol/l" setze={setH} norm={[22, 26]} /><Regler name="pCO₂" wert={pco2} min={15} max={90} einheit="mmHg" setze={setP} norm={[35, 45]} /></div>
        <Diagramm x={x} serien={[{ name: `Bei HCO₃⁻ ${hco3}`, werte: kurve, einheit: '', k: 2 }, { name: 'Bei HCO₃⁻ 24', werte: kurve2, einheit: '', k: 2, gestrichelt: true }]} xtitel="pCO₂ (mmHg)" ytitel="pH" ymin={6.9} ymax={7.8} marken={[{ bei: 7.35, text: '7,35' }, { bei: 7.45, text: '7,45' }, { bei: pco2, text: 'eingestellt', achse: 'x' }]} />
        <Werte kinder={[['pH', zahl(d.p, 2)], ['Base Excess', `${d.be > 0 ? '+' : ''}${zahl(d.be, 1)}`, 'mmol/l'], ['Beurteilung', d.p < 7.35 || d.p > 7.45 ? `${d.ursache}e ${d.art}` : d.art]]} />
        <Kasten titel="Vier Schritte"><ol class="punkte"><li><b>pH:</b> unter 7,35 Azidose, über 7,45 Alkalose. {zahl(d.p, 2)} spricht für {d.p < 7.35 ? 'Azidose' : d.p > 7.45 ? 'Alkalose' : 'einen normalen oder vollständig kompensierten Wert'}.</li>
          <li><b>pCO₂ und Bikarbonat:</b> Welcher Wert erklärt die Richtung? Hier {d.ursache}.</li>
          <li><b>Kompensation:</b> Bei metabolischer Azidose erwartet man pCO₂ ≈ 1,5 × HCO₃⁻ + 8, also etwa {zahl(d.erwPco2, 0)} mmHg. Bei respiratorischer Störung steigt das Bikarbonat akut auf etwa {zahl(d.erwHco3Akut, 1)}, nach Tagen auf {zahl(d.erwHco3Chron, 1)} mmol/l.</li>
          <li><b>Anionenlücke und Klinik:</b> Laktat, Ketone, Niereninsuffizienz oder Vergiftung?</li></ol></Kasten>
        <Kasten titel="Im Rettungsdienst"><p>Die wichtigste Stellgröße vor Ort ist die Ventilation: Eine respiratorische Azidose durch Hypoventilation lässt sich durch Beatmung beheben, eine metabolische Azidose nicht. Umgekehrt ist Hyperventilation bei metabolischer Azidose (zum Beispiel Kussmaul-Atmung bei diabetischer Ketoazidose) eine sinnvolle Kompensation: Wer sie durch Sedierung oder zu langsame Beatmung ausbremst, verschlechtert den pH schlagartig.</p></Kasten></>; } },
  { id: 'glukagon', titel: 'Glukagon und Leber', frage: 'Warum hilft Glukagon nicht immer?', modul: 'endokrin', stufe: 3,
    annahmen: ['Glykogenvorrat der Leber etwa 100 g, Verbrauch in Ruhe etwa 7 g/h', 'Vereinfachte Freisetzung, keine Pharmakokinetik einer bestimmten Dosis'],
    inhalt: () => { const [vorrat, setV] = useState(100), [dosis, setD] = useState(1), lauf = useLauf(120, 2);
      const x = reihe(121, (i) => i), wirkung = dosis > 0 ? 1 : 0;
      const bz: number[] = [45], gly: number[] = [vorrat];
      for (let t = 1; t <= 120; t++) { const kann = gly[t - 1] > 2, frei = kann ? wirkung * 1.35 * Math.exp(-t / 55) * Math.min(1, gly[t - 1] / 25) : 0; gly.push(Math.max(0, gly[t - 1] - frei * 0.42 - 0.12)); bz.push(M.klemm(bz[t - 1] + frei * 2.1 - 0.42, 20, 260)); }
      const bis = Math.max(10, lauf.t);
      return <><div class="simregler"><Regler name="Glykogenvorrat der Leber" wert={vorrat} min={0} max={120} schritt={5} einheit="g" setze={setV} norm={[80, 120]} /><Regler name="Glukagon" wert={dosis} min={0} max={1} einheit={dosis ? 'Gabe' : 'keine Gabe'} setze={setD} /></div>
        <Diagramm x={x.slice(0, bis + 1)} serien={[{ name: 'Blutzucker', werte: bz.slice(0, bis + 1), einheit: 'mg/dl', k: 0 }, { name: 'Glykogen der Leber', werte: gly.slice(0, bis + 1), einheit: 'g', k: 0 }]} xtitel="Minuten nach der Gabe" ytitel="mg/dl bzw. g" ymin={0} ymax={260} marken={[{ bei: 70, text: '70 mg/dl' }]} />
        <Lauf l={lauf} label="Zwei Stunden abspielen" />
        <Werte kinder={[['Start', `${zahl(bz[0], 0)} mg/dl`], ['Nach 20 Minuten', `${zahl(bz[20], 0)} mg/dl`], ['Nach 2 Stunden', `${zahl(bz[120], 0)} mg/dl`], ['Glykogen übrig', `${zahl(gly[Math.min(bis, 120)], 0)} g`]]} />
        <Kasten titel="Was du siehst"><p>Glukagon wirkt nur, solange Glykogen in der Leber liegt. Stell den Vorrat auf 10 g: Der Zucker steigt kaum noch. Genau das ist die Lage bei Leberzirrhose, langem Fasten, Alkoholkonsum über Tage und bei kleinen Kindern mit geringen Reserven. Auch nach einer ersten Gabe ist der Speicher leer, eine zweite bringt wenig.</p><p class="hinweis">Deshalb gilt: Wenn möglich Glukose geben (oral bei wachen Patienten, sonst intravenös). Nach jeder Hypoglykämie muss gegessen werden, sonst folgt der nächste Abfall, besonders bei langwirksamen Sulfonylharnstoffen.</p></Kasten></>; } },
];
export function SimSeite({ arg, ix }: SeitenProps) {
  const p = usePr(), s = SIMS.find((x) => x.id === arg);
  useEffect(() => { if (!s) return; if (!profil().sims.includes(s.id)) { aendere((p) => ({ ...p, sims: [...p.sims, s.id] })); gibXp(10, 'Simulation erkundet'); } }, [arg]);
  if (!s) return <><Kopf nr="Teil III · Physiologie" titel="Simulationen" text="Stell Werte ein und sieh, wie der Körper reagiert. Die Modelle sind vereinfacht; ihre Annahmen stehen bei jeder Simulation." zurueck={['klinik', 'Klinik']} />
    <ul class="spiele">{SIMS.map((x) => <li><a href={`#sim-${x.id}`}><Icon n="sim" s={28} /><span><b>{x.titel}</b><small>{x.frage}</small></span></a></li>)}</ul></>;
  const modul = ix.module.find((m) => m.id === s.modul);
  return <article class="simseite"><Kopf titel={s.titel} text={s.frage} zurueck={['sim', 'Simulationen']} />
    {s.stufe > p.stufe && <p class="hinweis"><Icon n="info" s={20} /><span>Diese Simulation gehört zu einer höheren Lernstufe. Du kannst sie trotzdem ausprobieren.</span></p>}
    <s.inhalt />
    <details class="annahmen"><summary>Modellannahmen und Grenzen</summary><ul class="punkte">{s.annahmen.map((a) => <li><Text t={a} /></li>)}<li>Die Kurven sind gerechnet, nicht gemessen. Sie zeigen Zusammenhänge, keine Vorhersage für einzelne Menschen.</li></ul></details>
    {modul && <p><a class="knopf" href={`#modul-${modul.id}`}>Zum Modul {modul.titel}</a></p>}</article>;
}
