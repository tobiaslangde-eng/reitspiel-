import type { JSX } from 'preact';

/**
 * Animierte Lehrschemata. Jede Szene ist eine reine Funktion der Zykluszeit t (0 bis 1)
 * und zeichnet im Feld 700 × 400. Nichts davon ist maßstäblich; die Bewegungen zeigen
 * Reihenfolge und Zusammenhang, nicht die wahre Geometrie.
 */
export interface Phase { bis: number; titel: string; text: string }
export interface Szene {
  id: string; titel: string; frage: string; modul: string; stufe: number; quellen: string;
  sek: number; phasen: Phase[]; bild: (t: number) => JSX.Element; hinweise: string[];
}

const sin = (x: number) => Math.sin(x * Math.PI * 2);
const klemm = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Anteil innerhalb eines Abschnitts von a bis b, sonst 0 oder 1 */
const stueck = (t: number, a: number, b: number) => klemm((t - a) / (b - a));
const T = ({ x, y, t, s = 13, w = 500, a = 'middle', f }: { x: number; y: number; t: string; s?: number; w?: number; a?: 'start' | 'middle' | 'end'; f?: string }) =>
  <text x={x} y={y} text-anchor={a} style={{ fontSize: s, fontWeight: w }} fill={f}>{t}</text>;
const Punkt = ({ x, y, r = 6, f }: { x: number; y: number; r?: number; f: string }) => <circle cx={x} cy={y} r={r} fill={f} />;

export const SZENEN: Szene[] = [
  {
    id: 'herzzyklus', titel: 'Herzschlag und Klappen', frage: 'Wann öffnet welche Klappe, und wann fließt wohin Blut?',
    modul: 'herz', stufe: 2, quellen: 'physio, prometheus', sek: 5,
    phasen: [
      { bis: 0.12, titel: 'Anspannungsphase', text: 'Die Kammermuskulatur spannt sich an. Alle vier Klappen sind zu, das Volumen bleibt gleich, der Druck steigt steil. Dieser isovolumetrische Abschnitt erzeugt den ersten Herzton.' },
      { bis: 0.42, titel: 'Austreibungsphase', text: 'Sobald der Kammerdruck den Druck in Aorta und Lungenarterie übersteigt, öffnen die Taschenklappen und das Blut wird ausgeworfen. Etwa 60 Prozent der Füllung verlassen die Kammer.' },
      { bis: 0.52, titel: 'Entspannungsphase', text: 'Die Taschenklappen schließen, das ergibt den zweiten Herzton. Wieder sind alle Klappen zu, der Druck fällt bei gleichbleibendem Volumen.' },
      { bis: 0.78, titel: 'Füllungsphase', text: 'Unterschreitet der Kammerdruck den Vorhofdruck, öffnen die Segelklappen. Etwa 80 Prozent der Füllung fließen passiv ein.' },
      { bis: 1, titel: 'Vorhofkontraktion', text: 'Zum Schluss schiebt der Vorhof den Rest nach. Bei Vorhofflimmern fehlt genau dieser Beitrag, was bei schneller Frequenz deutlich fehlt.' },
    ],
    hinweise: ['Die Herztöne entstehen durch den Klappenschluss, nicht durch das Öffnen.', 'Die Herzkranzgefäße werden überwiegend in der Entspannungs- und Füllungsphase durchblutet.'],
    bild: (t) => {
      const sys = t < 0.52, aus = t >= 0.12 && t < 0.42;
      const fuell = t < 0.12 ? 1 : aus ? 1 - stueck(t, 0.12, 0.42) * 0.6 : t < 0.52 ? 0.4 : 0.4 + stueck(t, 0.52, 1) * 0.6;
      const h = 60 + fuell * 110;
      return <>
        <path d="M250 60h200q40 0 40 40v200q0 40-40 40H250q-40 0-40-40V100q0-40 40-40Z" fill="#f8eef0" stroke="#b03a4a" stroke-width="3" />
        <rect x={232} y={330 - h} width={236} height={h} rx="10" fill="#e46a6a" opacity=".55" />
        <T x={350} y={356} t="Kammerfüllung" s={12.5} w={400} />
        {/* Segelklappe */}
        <g><path d={sys ? 'M250 170h100M350 170h100' : 'M250 170l40 40M450 170l-40 40'} stroke="#b03a4a" stroke-width="5" fill="none" />
          <T x={150} y={166} t={sys ? 'Segelklappe zu' : 'Segelklappe offen'} s={12.5} w={600} a="start" /></g>
        {/* Taschenklappe */}
        <g><path d={aus ? 'M320 70l-18 26M380 70l18 26' : 'M320 86h60'} stroke="#2a6fb0" stroke-width="5" fill="none" />
          <T x={520} y={82} t={aus ? 'Taschenklappe offen' : 'Taschenklappe zu'} s={12.5} w={600} a="start" /></g>
        {aus && [0, 0.33, 0.66].map((o) => { const u = (stueck(t, 0.12, 0.42) + o) % 1; return <Punkt x={350} y={80 - u * 60} r={7} f="#c1121f" />; })}
        {!sys && [0, 0.5].map((o) => { const u = (stueck(t, 0.52, 1) + o) % 1; return <Punkt x={250 + u * 60} y={210 + u * 40} r={7} f="#3b6ea5" />; })}
        <T x={350} y={46} t={sys ? 'Systole' : 'Diastole'} s={16} w={600} />
      </>;
    },
  },
  {
    id: 'kreislauf', titel: 'Blutfluss durch beide Kreisläufe', frage: 'Wo wird das Blut sauerstoffreich, wo gibt es Sauerstoff ab?',
    modul: 'herz', stufe: 1, quellen: 'physio', sek: 8,
    phasen: [
      { bis: 0.25, titel: 'Rechtes Herz zur Lunge', text: 'Sauerstoffarmes Blut aus dem Körper wird vom rechten Herzen in den Lungenkreislauf gepumpt. Der Druck dort ist niedrig, etwa 25 zu 10 mmHg.' },
      { bis: 0.5, titel: 'Gasaustausch', text: 'In den Lungenkapillaren wird Sauerstoff aufgenommen und Kohlendioxid abgegeben. Die Farbe wechselt von blau nach rot.' },
      { bis: 0.75, titel: 'Linkes Herz zum Körper', text: 'Das linke Herz wirft gegen den hohen Widerstand des Körperkreislaufs aus, etwa 120 zu 80 mmHg. Dafür ist seine Wand dreimal so dick.' },
      { bis: 1, titel: 'Austausch im Gewebe', text: 'In den Kapillaren des Körpers wird Sauerstoff abgegeben und Kohlendioxid aufgenommen; das Blut wird wieder sauerstoffarm und fließt zum rechten Herzen zurück.' },
    ],
    hinweise: ['Beide Kreisläufe sind hintereinandergeschaltet: Durch beide fließt pro Minute dieselbe Menge.', 'Die Lungenarterie führt sauerstoffarmes Blut, die Lungenvenen sauerstoffreiches. Arterie und Vene sagen etwas über die Richtung, nicht über den Sauerstoff.'],
    bild: (t) => {
      const bahn: [number, number][] = [[350, 240], [250, 180], [250, 90], [350, 60], [450, 90], [450, 180], [350, 240], [450, 260], [450, 330], [350, 360], [250, 330], [250, 260], [350, 240]];
      const punkt = (u: number) => { const n = bahn.length - 1, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; return [bahn[i][0] + (bahn[i + 1][0] - bahn[i][0]) * f, bahn[i][1] + (bahn[i + 1][1] - bahn[i][1]) * f] as [number, number]; };
      return <>
        <path d="M350 240L250 180V90L350 60l100 30v90Z" fill="#e8f0f8" stroke="#2a6fb0" stroke-width="2" />
        <path d="M350 240l100 20v70l-100 30-100-30v-70Z" fill="#eef3ea" stroke="#5f8a4a" stroke-width="2" />
        <rect x={300} y={215} width={100} height={50} rx="10" fill="#f6dfe2" stroke="#b03a4a" stroke-width="2" />
        <T x={350} y={246} t="Herz" s={13} w={600} />
        <T x={350} y={110} t="Lunge" s={14} w={600} /><T x={350} y={320} t="Körper" s={14} w={600} />
        {[0, 0.2, 0.4, 0.6, 0.8].map((o) => { const u = (t + o) % 1; const [x, y] = punkt(u); return <Punkt x={x} y={y} r={8} f={u > 0.42 && u < 0.92 ? '#c1121f' : '#3b6ea5'} />; })}
        <T x={120} y={200} t="sauerstoffarm" s={12.5} w={500} a="start" f="#3b6ea5" />
        <T x={520} y={200} t="sauerstoffreich" s={12.5} w={500} a="start" f="#c1121f" />
      </>;
    },
  },
  {
    id: 'atmung', titel: 'Zwerchfell und Atemmechanik', frage: 'Wie entsteht der Unterdruck, der die Luft einströmen lässt?',
    modul: 'atmung', stufe: 2, quellen: 'physio', sek: 4,
    phasen: [
      { bis: 0.45, titel: 'Einatmung', text: 'Das Zwerchfell zieht sich zusammen und tritt tiefer, die Rippen heben sich. Der Brustraum wird größer, der Druck in den Alveolen sinkt unter den Außendruck, Luft strömt ein. Einatmung ist Arbeit.' },
      { bis: 0.55, titel: 'Umschaltpunkt', text: 'Am Ende der Einatmung gleichen sich die Drücke aus, der Fluss ist kurz null.' },
      { bis: 1, titel: 'Ausatmung', text: 'Das Zwerchfell erschlafft, die elastischen Rückstellkräfte von Lunge und Thorax verkleinern den Raum. Der Druck steigt, Luft strömt aus. In Ruhe geschieht das ohne Muskelarbeit.' },
    ],
    hinweise: ['Beim Pneumothorax geht der Unterdruck im Pleuraspalt verloren, die Lunge fällt in sich zusammen.', 'Bei forcierter Ausatmung helfen Bauchmuskeln und innere Zwischenrippenmuskeln mit.'],
    bild: (t) => {
      const ein = t < 0.5 ? stueck(t, 0, 0.45) : 1 - stueck(t, 0.55, 1);
      const zw = 300 + ein * 34, breite = 150 + ein * 22, luft = 0.35 + ein * 0.55;
      return <>
        <path d={`M${350 - breite} 110q0-50 ${breite} -50t${breite} 50v150q0 20-30 24h-${breite * 2 - 60}q-30-4-30-24Z`} fill="#eef2f6" stroke="#4a5568" stroke-width="3" />
        <ellipse cx={295} cy={210} rx={48 + ein * 12} ry={62 + ein * 14} fill="#cfe3f3" stroke="#2a6fb0" stroke-width="2" />
        <ellipse cx={405} cy={210} rx={48 + ein * 12} ry={62 + ein * 14} fill="#cfe3f3" stroke="#2a6fb0" stroke-width="2" />
        <path d="M350 60v70" stroke="#4a5568" stroke-width="7" />
        <path d={`M${350 - breite} ${zw - 24}Q350 ${zw + 30} ${350 + breite} ${zw - 24}`} fill="none" stroke="#b03a4a" stroke-width="7" />
        <T x={350} y={zw + 54} t="Zwerchfell" s={13} w={600} />
        {[0, 0.5].map((o) => { const u = (t * 2 + o) % 1; const y = t < 0.5 ? 20 + u * 80 : 100 - u * 80; return <Punkt x={350} y={y} r={6} f="#2a6fb0" />; })}
        <T x={350} y={386} t={t < 0.5 ? 'Einatmung: Druck in der Lunge unter dem Außendruck' : 'Ausatmung: Druck in der Lunge über dem Außendruck'} s={13} w={600} />
        <T x={520} y={140} t={`Volumen ${Math.round(luft * 100)} %`} s={12.5} w={500} a="start" />
      </>;
    },
  },
  {
    id: 'gasaustausch', titel: 'Gasaustausch in der Alveole', frage: 'Was wandert wohin, und was treibt die Bewegung an?',
    modul: 'atmung', stufe: 2, quellen: 'physio', sek: 6,
    phasen: [
      { bis: 0.3, titel: 'Sauerstoff tritt über', text: 'In der Alveole beträgt der Sauerstoffpartialdruck etwa 100 mmHg, im ankommenden Blut nur 40. Dieses Gefälle treibt die Diffusion durch die dünne Schranke.' },
      { bis: 0.6, titel: 'Bindung an Hämoglobin', text: 'Im Erythrozyten bindet Sauerstoff an das Eisen der Häm-Gruppen. Die Bindung des ersten Moleküls erleichtert die nächsten.' },
      { bis: 1, titel: 'Kohlendioxid in die Gegenrichtung', text: 'Kohlendioxid hat im Blut einen höheren Partialdruck als in der Alveole und wandert hinaus. Es diffundiert rund zwanzigmal leichter als Sauerstoff.' },
    ],
    hinweise: ['Die Blut-Luft-Schranke ist etwa einen halben Mikrometer dünn, die Austauschfläche rund 100 Quadratmeter.', 'Bei verdickter Schranke, etwa im Lungenödem, wird zuerst der Sauerstoff knapp.'],
    bild: (t) => {
      const o2 = stueck(t, 0, 0.35), co2 = stueck(t, 0.55, 1);
      return <>
        <path d="M120 60q180-40 300 0 60 20 60 70t-60 70q-120 40-300 0Z" fill="#eaf3fb" stroke="#2a6fb0" stroke-width="3" />
        <T x={270} y={120} t="Alveole (Luft)" s={14} w={600} />
        <rect x={100} y={236} width={480} height={54} rx="27" fill="#fbe6e8" stroke="#b03a4a" stroke-width="2" />
        <T x={340} y={322} t="Kapillare (Blut)" s={14} w={600} />
        <path d="M100 210h480" stroke="#8a93a0" stroke-width="3" stroke-dasharray="6 5" />
        <T x={600} y={206} t="Schranke" s={12.5} w={500} a="start" />
        <ellipse cx={300} cy={263} rx={34} ry={20} fill="#d64550" /><ellipse cx={300} cy={263} rx={14} ry={9} fill="#b03a4a" />
        <Punkt x={250 + o2 * 46} y={150 + o2 * 110} r={8} f="#2a6fb0" />
        <T x={214} y={150} t="O₂" s={13} w={600} f="#2a6fb0" />
        <Punkt x={420 - co2 * 40} y={262 - co2 * 110} r={8} f="#6b5b9a" />
        <T x={450} y={262} t="CO₂" s={13} w={600} f="#6b5b9a" />
        <T x={350} y={372} t={t < 0.6 ? 'Sauerstoff folgt dem Partialdruckgefälle ins Blut' : 'Kohlendioxid folgt dem Gefälle in die Alveole'} s={13} w={500} />
      </>;
    },
  },
  {
    id: 'sarkomer', titel: 'Muskelkontraktion im Sarkomer', frage: 'Wie wird aus einem Nervensignal eine Verkürzung?',
    modul: 'muskeln', stufe: 3, quellen: 'physio', sek: 6,
    phasen: [
      { bis: 0.2, titel: 'Calcium strömt aus', text: 'Das Aktionspotenzial erreicht über die T-Tubuli das sarkoplasmatische Retikulum. Calcium wird freigesetzt.' },
      { bis: 0.35, titel: 'Bindungsstellen frei', text: 'Calcium bindet an Troponin, Tropomyosin rutscht zur Seite und gibt die Bindungsstellen am Aktin frei.' },
      { bis: 0.75, titel: 'Querbrückenzyklus', text: 'Myosinköpfe binden, kippen und ziehen das Aktin zur Mitte. Nach dem Kippen löst ATP den Kopf wieder ab, und der Zyklus beginnt von vorn. Die Filamente werden nicht kürzer, sie gleiten ineinander.' },
      { bis: 1, titel: 'Erschlaffung', text: 'Calcium wird unter ATP-Verbrauch zurückgepumpt, Tropomyosin blockiert wieder. Ohne ATP bleibt der Kopf gebunden: das erklärt die Totenstarre.' },
    ],
    hinweise: ['ATP wird sowohl zum Lösen der Querbrücke als auch zum Zurückpumpen des Calciums gebraucht.', 'Die Kraft hängt davon ab, wie viele Querbrücken gleichzeitig ziehen.'],
    bild: (t) => {
      const zug = stueck(t, 0.35, 0.75) * 42 - stueck(t, 0.8, 1) * 42;
      const ca = stueck(t, 0, 0.2);
      // Myosinkopf: Linie vom Stab zum Aktinfilament, der Winkel kippt im Querbrückenzyklus
      const kopf = (x: number, oben: boolean) => {
        const zieht = t > 0.35 && t < 0.8;
        const w = zieht ? Math.sin((t * 9 + x / 90) * Math.PI * 2) * 14 : -10;
        const zur = x < 350 ? -1 : 1;
        return <path d={`M${x} ${oben ? 194 : 206}L${x + zur * (10 + w)} ${oben ? 156 : 244}`} stroke="#8a5a2a" stroke-width="5" stroke-linecap="round" fill="none" />;
      };
      return <>
        <path d={`M${120 + zug} 90v220`} stroke="#4a5568" stroke-width="6" /><path d={`M${580 - zug} 90v220`} stroke="#4a5568" stroke-width="6" />
        <T x={120 + zug} y={80} t="Z-Scheibe" s={12.5} w={500} /><T x={580 - zug} y={80} t="Z-Scheibe" s={12.5} w={500} />
        <path d={`M${120 + zug} 150h190`} stroke="#c9a227" stroke-width="9" /><path d={`M${580 - zug} 150h-190`} stroke="#c9a227" stroke-width="9" />
        <path d={`M${120 + zug} 250h190`} stroke="#c9a227" stroke-width="9" /><path d={`M${580 - zug} 250h-190`} stroke="#c9a227" stroke-width="9" />
        <T x={200 + zug} y={138} t="Aktin" s={12.5} w={500} />
        <path d="M250 200h200" stroke="#a9702f" stroke-width="13" />
        <T x={350} y={196} t="Myosin" s={12.5} w={500} />
        {[266, 300, 400, 434].map((x) => kopf(x, true))}
        {[266, 300, 400, 434].map((x) => kopf(x, false))}
        {[0, 1, 2].map((i) => <Punkt x={300 + i * 50} y={330 - ca * 90} r={7} f="#2f8f6f" />)}
        <T x={350} y={352} t="Calcium" s={12.5} w={500} f="#2f8f6f" />
        <T x={350} y={386} t={`Sarkomerlänge ${Math.round(100 - (zug / 42) * 28)} %`} s={13} w={600} />
      </>;
    },
  },
  {
    id: 'gelenk', titel: 'Gelenkbewegung und Muskelpaar', frage: 'Warum braucht jede Bewegung einen Gegenspieler?',
    modul: 'muskeln', stufe: 1, quellen: 'prometheus, physio', sek: 5,
    phasen: [
      { bis: 0.45, titel: 'Beugung', text: 'Der Bizeps verkürzt sich und zieht die Speiche nach oben, der Trizeps gibt kontrolliert nach. Der Ursprung bleibt am Rumpf, der Ansatz bewegt sich.' },
      { bis: 0.55, titel: 'Umkehrpunkt', text: 'In der Endstellung halten beide Muskeln den Arm; die Spannung wechselt.' },
      { bis: 1, titel: 'Streckung', text: 'Jetzt verkürzt sich der Trizeps und streckt das Gelenk, der Bizeps lässt nach. Beide Muskeln arbeiten als Paar: Agonist und Antagonist.' },
    ],
    hinweise: ['Ein Muskel kann nur ziehen, nie schieben. Für die Gegenrichtung braucht es einen zweiten Muskel.', 'Das Ellenbogengelenk ist ein Scharniergelenk mit einer Bewegungsachse.'],
    bild: (t) => {
      const w = t < 0.5 ? stueck(t, 0, 0.45) : 1 - stueck(t, 0.55, 1);
      const winkel = (160 - w * 120) * (Math.PI / 180);
      const sx = 260, sy = 120, ex = 300, ey = 250;
      const hx = ex + Math.cos(winkel - Math.PI / 2) * 150, hy = ey + Math.sin(winkel - Math.PI / 2) * 150;
      return <>
        <path d={`M${sx} ${sy}L${ex} ${ey}`} stroke="#d8d2c6" stroke-width="16" stroke-linecap="round" />
        <path d={`M${ex} ${ey}L${hx} ${hy}`} stroke="#d8d2c6" stroke-width="14" stroke-linecap="round" />
        <circle cx={ex} cy={ey} r="13" fill="#c9c2b2" stroke="#8a8372" stroke-width="2" />
        <path d={`M${sx - 16} ${sy + 10}Q${sx - 36 - w * 14} ${(sy + ey) / 2} ${ex - 10} ${ey - 8}L${hx - 14} ${hy + 8}`} fill="none" stroke="#c1555f" stroke-width={10 + w * 10} opacity=".85" />
        <path d={`M${sx + 16} ${sy + 10}Q${sx + 40 + (1 - w) * 12} ${(sy + ey) / 2} ${ex + 12} ${ey + 6}`} fill="none" stroke="#8a4a52" stroke-width={16 - w * 8} opacity=".85" />
        <T x={150} y={200} t={`Bizeps ${w > 0.5 ? 'verkürzt' : 'gedehnt'}`} s={13} w={500} a="start" f="#c1555f" />
        <T x={430} y={200} t={`Trizeps ${w > 0.5 ? 'gedehnt' : 'verkürzt'}`} s={13} w={500} a="start" f="#8a4a52" />
        <T x={350} y={372} t={`Beugewinkel etwa ${Math.round(160 - w * 120)} Grad`} s={13} w={600} />
      </>;
    },
  },
  {
    id: 'peristaltik', titel: 'Peristaltik im Darm', frage: 'Wie bewegt sich der Speisebrei vorwärts?',
    modul: 'verdauung', stufe: 2, quellen: 'physio', sek: 6,
    phasen: [
      { bis: 0.5, titel: 'Kontraktionswelle', text: 'Hinter dem Bolus zieht sich die Ringmuskulatur zusammen, vor ihm erschlafft sie. So wird der Inhalt vorwärtsgeschoben. Die Steuerung übernimmt das Darmnervensystem weitgehend selbst.' },
      { bis: 1, titel: 'Weitertransport', text: 'Die Welle wandert mit wenigen Zentimetern pro Sekunde weiter. Daneben gibt es Segmentationsbewegungen, die den Inhalt durchmischen, ohne ihn zu transportieren.' },
    ],
    hinweise: ['Der Parasympathikus fördert die Peristaltik, der Sympathikus bremst sie.', 'Beim Ileus fehlt die Welle oder sie läuft gegen ein Hindernis; dann hört man hochgestellte oder gar keine Darmgeräusche.'],
    bild: (t) => {
      const pos = 120 + t * 420;
      const wand = (y: number, s: number) => <path d={`M80 ${y}h560`} stroke="#d6a98a" stroke-width={s} />;
      const eng = (x: number) => 46 - 26 * Math.exp(-((x - pos) ** 2) / 900);
      const oben = Array.from({ length: 57 }, (_, i) => 80 + i * 10).map((x) => `${x},${200 - eng(x)}`).join(' ');
      const unten = Array.from({ length: 57 }, (_, i) => 80 + i * 10).map((x) => `${x},${200 + eng(x)}`).join(' ');
      return <>
        {wand(0, 0)}
        <polyline points={oben} fill="none" stroke="#b5683f" stroke-width="7" />
        <polyline points={unten} fill="none" stroke="#b5683f" stroke-width="7" />
        <ellipse cx={pos + 70} cy={200} rx={34} ry={22} fill="#9a7b4f" />
        <T x={pos + 70} y={250} t="Bolus" s={12.5} w={500} />
        <path d={`M${pos - 40} 120h60`} stroke="#b03a4a" stroke-width="6" marker-end="url(#pf)" />
        <T x={pos - 10} y={108} t="Kontraktion" s={12.5} w={500} f="#b03a4a" />
        <T x={350} y={330} t="Vor dem Bolus erschlafft die Muskulatur, dahinter zieht sie sich zusammen" s={13} w={500} />
      </>;
    },
  },
  {
    id: 'filtration', titel: 'Filtration und Rückresorption', frage: 'Wie werden aus 180 Litern Primärharn anderthalb Liter Urin?',
    modul: 'niere', stufe: 3, quellen: 'physio', sek: 7,
    phasen: [
      { bis: 0.25, titel: 'Filtration', text: 'Im Glomerulus presst der Blutdruck Wasser und kleine Teilchen durch die Filterschicht. Zellen und große Eiweiße bleiben zurück. Pro Tag entstehen etwa 180 Liter Primärharn.' },
      { bis: 0.6, titel: 'Rückresorption', text: 'Im proximalen Tubulus werden Glukose, Aminosäuren, Natrium und der größte Teil des Wassers zurückgeholt. Glukose erscheint erst im Urin, wenn die Transporter gesättigt sind.' },
      { bis: 0.85, titel: 'Sekretion und Konzentrierung', text: 'In der Henle-Schleife entsteht der Konzentrationsgradient im Nierenmark, im distalen Abschnitt werden Stoffe aktiv ausgeschieden.' },
      { bis: 1, titel: 'Endharn', text: 'Im Sammelrohr entscheidet ADH, wie viel Wasser noch zurückgeht. Übrig bleiben etwa anderthalb Liter konzentrierter Urin.' },
    ],
    hinweise: ['Über 99 Prozent des Primärharns werden zurückgewonnen.', 'Fällt der Mitteldruck unter etwa 70 mmHg, bricht die Filtration ein.'],
    bild: (t) => {
      const weg: [number, number][] = [[120, 120], [210, 120], [250, 170], [250, 300], [330, 340], [410, 300], [410, 170], [470, 140], [560, 180], [560, 330]];
      const punkt = (u: number) => { const n = weg.length - 1, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; return [weg[i][0] + (weg[i + 1][0] - weg[i][0]) * f, weg[i][1] + (weg[i + 1][1] - weg[i][1]) * f] as [number, number]; };
      const menge = 1 - stueck(t, 0.25, 0.85) * 0.94;
      return <>
        <circle cx={120} cy={120} r="44" fill="#e8f0f8" stroke="#2a6fb0" stroke-width="3" />
        <path d="M100 100q20 24 40 0M100 120q20 24 40 0M100 140q20 24 40 0" fill="none" stroke="#c1121f" stroke-width="3" />
        <T x={120} y={60} t="Glomerulus" s={13} w={600} />
        <polyline points={weg.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="#c9a227" stroke-width="9" opacity=".6" />
        <T x={250} y={236} t="proximal" s={12.5} w={500} a="end" /><T x={330} y={368} t="Henle-Schleife" s={12.5} w={500} />
        <T x={436} y={236} t="distal" s={12.5} w={500} a="start" /><T x={590} y={300} t="Sammelrohr" s={12.5} w={500} a="start" />
        {[0, 0.25, 0.5, 0.75].map((o) => { const u = (t + o) % 1; const [x, y] = punkt(u); const gross = 4 + 8 * (1 - stueck(u, 0.25, 0.85) * 0.9); return <Punkt x={x} y={y} r={gross} f="#c9a227" />; })}
        {t > 0.25 && t < 0.85 && [0, 0.5].map((o) => { const u = (t * 3 + o) % 1; return <Punkt x={250 - u * 70} y={230 - u * 40} r={6} f="#2a6fb0" />; })}
        <T x={120} y={300} t="zurück ins Blut" s={12.5} w={500} f="#2a6fb0" />
        <T x={350} y={386} t={`Noch ${Math.round(menge * 100)} % des filtrierten Volumens im Tubulus`} s={13} w={600} />
      </>;
    },
  },
  {
    id: 'aktionspotenzial', titel: 'Aktionspotenzial und Weiterleitung', frage: 'Was passiert an der Membran, und warum ist Myelin so schnell?',
    modul: 'nerven', stufe: 3, quellen: 'physio', sek: 5,
    phasen: [
      { bis: 0.2, titel: 'Schwelle', text: 'Ein Reiz hebt das Potenzial von etwa −70 auf −55 Millivolt. Erst dann öffnen die spannungsabhängigen Natriumkanäle.' },
      { bis: 0.4, titel: 'Aufstrich', text: 'Natrium strömt ein, das Innere wird kurz positiv. Das läuft nach dem Alles-oder-nichts-Prinzip ab.' },
      { bis: 0.65, titel: 'Repolarisation', text: 'Die Natriumkanäle schließen, Kalium strömt aus, das Potenzial fällt wieder. Kurz wird es negativer als in Ruhe.' },
      { bis: 1, titel: 'Saltatorische Leitung', text: 'Zwischen den Schnürringen springt die Erregung, weil die Myelinscheide isoliert. So werden bis zu 120 Meter pro Sekunde erreicht statt etwa einem Meter bei marklosen Fasern.' },
    ],
    hinweise: ['Die Stärke des Reizes steckt in der Frequenz, nicht in der Höhe des Aktionspotenzials.', 'In der Refraktärzeit ist keine neue Erregung möglich; das sichert die Richtung der Leitung.'],
    bild: (t) => {
      const u = t < 0.65 ? t / 0.65 : 0;
      const mv = t < 0.2 ? -70 + stueck(t, 0.1, 0.2) * 15 : t < 0.4 ? -55 + stueck(t, 0.2, 0.4) * 85 : t < 0.65 ? 30 - stueck(t, 0.4, 0.65) * 110 : -80 + stueck(t, 0.65, 0.75) * 10;
      const y = 150 - (mv + 70) * 1.05;
      const ring = Math.floor(stueck(t, 0.65, 1) * 4);
      return <>
        <path d="M70 150h560" stroke="#dcdfe4" stroke-width="1.5" />
        <T x={60} y={154} t="−70 mV" s={12.5} w={500} a="end" />
        <path d={`M80 150 ${Array.from({ length: 60 }, (_, i) => { const x = i / 59; const m = x < 0.2 ? -70 + klemm((x - 0.1) / 0.1) * 15 : x < 0.4 ? -55 + klemm((x - 0.2) / 0.2) * 85 : x < 0.65 ? 30 - klemm((x - 0.4) / 0.25) * 110 : -80 + klemm((x - 0.65) / 0.1) * 10; return `L${80 + x * 420} ${150 - (m + 70) * 1.05}`; }).join(' ')}`} fill="none" stroke="#c9ced6" stroke-width="2.5" />
        {t < 0.7 && <><Punkt x={80 + u * 420} y={y} r={8} f="#6b5b9a" /><T x={80 + u * 420} y={y - 18} t={`${Math.round(mv)} mV`} s={12.5} w={600} /></>}
        <path d="M80 300h560" stroke="#e6d9b8" stroke-width="12" />
        {[0, 1, 2, 3].map((i) => <rect x={110 + i * 130} y={286} width={90} height={28} rx="12" fill="#cbbf9a" />)}
        {t > 0.65 && <Punkt x={110 + Math.min(3, ring) * 130 - 14} y={300} r={10} f="#c1121f" />}
        <T x={350} y={348} t="Myelinscheide mit Schnürringen" s={12.5} w={500} />
        <T x={350} y={386} t={t < 0.65 ? 'An der Membran: Natrium ein, Kalium aus' : 'Die Erregung springt von Schnürring zu Schnürring'} s={13} w={600} />
      </>;
    },
  },
  {
    id: 'synapse', titel: 'Übertragung an der Synapse', frage: 'Wie springt das Signal von einer Zelle auf die nächste?',
    modul: 'nerven', stufe: 3, quellen: 'physio', sek: 6,
    phasen: [
      { bis: 0.2, titel: 'Calcium strömt ein', text: 'Das Aktionspotenzial erreicht das Endknöpfchen und öffnet spannungsabhängige Calciumkanäle.' },
      { bis: 0.45, titel: 'Vesikel verschmelzen', text: 'Calcium lässt die Vesikel mit der Membran verschmelzen; der Botenstoff wird in den synaptischen Spalt ausgeschüttet.' },
      { bis: 0.7, titel: 'Bindung am Rezeptor', text: 'Der Transmitter diffundiert über die 20 bis 30 Nanometer und bindet an Rezeptoren der nachgeschalteten Zelle. Dort öffnen Ionenkanäle, und ein neues Potenzial entsteht.' },
      { bis: 1, titel: 'Beendigung', text: 'Enzyme bauen den Transmitter ab oder er wird wieder aufgenommen. Genau hier greifen viele Medikamente und Gifte an.' },
    ],
    hinweise: ['Die Übertragung läuft nur in eine Richtung, weil nur die vordere Seite Vesikel besitzt.', 'An der motorischen Endplatte wirkt Acetylcholin; die Acetylcholinesterase beendet das Signal.'],
    bild: (t) => {
      const ca = stueck(t, 0, 0.2), aus = stueck(t, 0.2, 0.45), weg = stueck(t, 0.4, 0.7), ab = stueck(t, 0.75, 1);
      return <>
        <path d="M60 60h300q50 0 50 60v60q0 60-60 60H60Z" fill="#efeaf6" stroke="#6b5b9a" stroke-width="3" />
        <path d="M60 330h580q0-70-60-80H60Z" fill="#eaf2ee" stroke="#2f8f6f" stroke-width="3" />
        <T x={200} y={120} t="vorgeschaltete Zelle" s={13} w={600} /><T x={330} y={366} t="nachgeschaltete Zelle" s={13} w={600} />
        <T x={520} y={230} t="synaptischer Spalt" s={12.5} w={500} a="start" />
        {[0, 1, 2].map((i) => <circle cx={150 + i * 70} cy={170 - aus * 20} r={16 - aus * 6} fill="#b7a7dd" opacity={1 - aus * 0.5} />)}
        {[0, 1, 2, 3].map((i) => { const x = 160 + i * 60, y = 210 + weg * 110 - ab * 40; return <Punkt x={x} y={y} r={7} f={ab > 0.2 ? '#b0a6c8' : '#6b5b9a'} />; })}
        {ca > 0 && [0, 1].map((i) => <Punkt x={340 + i * 30} y={110 + ca * 60} r={6} f="#2f8f6f" />)}
        {weg > 0.8 && [0, 1, 2, 3].map((i) => <rect x={150 + i * 60} y={300} width={22} height={10} rx="4" fill="#2f8f6f" />)}
        <T x={350} y={392} t={t < 0.45 ? 'Calcium öffnet die Vesikel' : t < 0.75 ? 'Transmitter bindet am Rezeptor' : 'Abbau und Wiederaufnahme beenden das Signal'} s={13} w={600} />
      </>;
    },
  },
  {
    id: 'gerinnung', titel: 'Blutstillung und Gerinnung', frage: 'Wie wird eine Blutung in zwei Stufen gestoppt?',
    modul: 'blut', stufe: 3, quellen: 'physio, herold', sek: 7,
    phasen: [
      { bis: 0.2, titel: 'Gefäßverengung', text: 'Das verletzte Gefäß verengt sich reflektorisch und vermindert den Blutverlust.' },
      { bis: 0.45, titel: 'Thrombozyten haften an', text: 'Freigelegtes Kollagen und der von-Willebrand-Faktor lassen Blutplättchen haften. Sie werden aktiv, ändern ihre Form und locken weitere an.' },
      { bis: 0.65, titel: 'Weißer Pfropf', text: 'Die Plättchen verkleben zum primären Pfropf. Das reicht für kleine Verletzungen und dauert wenige Minuten.' },
      { bis: 1, titel: 'Fibrinnetz', text: 'Parallel läuft die Gerinnungskaskade und wandelt Fibrinogen in Fibrin um. Das Netz fängt rote Blutkörperchen und macht den Verschluss stabil.' },
    ],
    hinweise: ['Primäre Blutstillung heißt Plättchen, sekundäre heißt Gerinnungskaskade und Fibrin.', 'Acetylsalicylsäure hemmt die Plättchen, Heparin und Marcumar greifen in die Kaskade ein.'],
    bild: (t) => {
      const eng = stueck(t, 0, 0.2), haft = stueck(t, 0.2, 0.45), pfropf = stueck(t, 0.45, 0.65), fibrin = stueck(t, 0.65, 1);
      const r = 46 - eng * 12;
      return <>
        <path d={`M60 ${200 - r}h260`} stroke="#b03a4a" stroke-width="8" /><path d={`M60 ${200 + r}h260`} stroke="#b03a4a" stroke-width="8" />
        <path d={`M400 ${200 - r}h240`} stroke="#b03a4a" stroke-width="8" /><path d={`M400 ${200 + r}h240`} stroke="#b03a4a" stroke-width="8" />
        <T x={350} y={100} t="Verletzung" s={13} w={600} />
        <path d="M320 150v100M400 150v100" stroke="#b03a4a" stroke-width="4" stroke-dasharray="5 4" />
        {[0, 1, 2, 3, 4, 5].map((i) => { const x = 324 + (i % 3) * 26, y = 170 + Math.floor(i / 3) * 34; return <circle cx={x} cy={y} r={9 * (haft + pfropf) / 1.2} fill="#f0c674" stroke="#b08a2a" stroke-width="1.5" />; })}
        {fibrin > 0 && Array.from({ length: 7 }, (_, i) => <path d={`M${320 + i * 12} 150q10 ${20 + i * 4} 0 100`} fill="none" stroke="#8a93a0" stroke-width={1.5 + fibrin * 1.5} opacity={fibrin} />)}
        {fibrin > 0.4 && [0, 1, 2].map((i) => <ellipse cx={336 + i * 24} cy={196 + (i % 2) * 20} rx={12} ry={7} fill="#d64550" opacity={fibrin} />)}
        {t < 0.45 && [0, 0.5].map((o) => { const u = (t * 3 + o) % 1; return <Punkt x={60 + u * 240} y={200} r={7} f="#d64550" />; })}
        <T x={350} y={330} t={t < 0.2 ? 'Gefäß verengt sich' : t < 0.65 ? 'Primäre Blutstillung: Plättchen' : 'Sekundäre Blutstillung: Fibrinnetz'} s={13} w={600} />
        <T x={350} y={368} t={t < 0.65 ? 'Minuten' : 'Minuten bis Stunden'} s={12.5} w={400} />
      </>;
    },
  },
  {
    id: 'immun', titel: 'Abwehr einer Infektion', frage: 'Wie finden Abwehrzellen den Erreger und werden ihn los?',
    modul: 'immun', stufe: 2, quellen: 'physio', sek: 7,
    phasen: [
      { bis: 0.25, titel: 'Erreger dringt ein', text: 'Bakterien überwinden die Barriere. Gewebemakrophagen melden das mit Botenstoffen.' },
      { bis: 0.5, titel: 'Zellen wandern ein', text: 'Die Gefäße werden durchlässig, Granulozyten rollen am Endothel, haften an und wandern zwischen den Zellen hindurch zum Ort der Entzündung.' },
      { bis: 0.75, titel: 'Phagozytose', text: 'Opsonine markieren den Erreger, die Fresszelle nimmt ihn auf und verdaut ihn in einem Vesikel mit Lysosomen.' },
      { bis: 1, titel: 'Spezifische Antwort', text: 'Antigene werden im Lymphknoten präsentiert, B-Zellen bilden Antikörper. Gedächtniszellen bleiben zurück und machen die nächste Antwort schneller.' },
    ],
    hinweise: ['Die fünf Entzündungszeichen sind Folge dieser Vorgänge, nicht eine Panne des Körpers.', 'Eiter besteht aus abgestorbenen Granulozyten, Erregern und Gewebetrümmern.'],
    bild: (t) => {
      const ein = stueck(t, 0, 0.25), wandern = stueck(t, 0.25, 0.5), fress = stueck(t, 0.5, 0.75), spezifisch = stueck(t, 0.75, 1);
      return <>
        <rect x={60} y={60} width={580} height={80} rx="6" fill="#f6ddc9" stroke="#b5683f" stroke-width="2" />
        <T x={120} y={106} t="Barriere" s={12.5} w={500} />
        <rect x={60} y={140} width={580} height={150} fill="#f6efe6" />
        <path d="M60 320h580" stroke="#c1121f" stroke-width="18" opacity=".75" />
        <T x={610} y={348} t="Gefäß" s={12.5} w={500} a="end" />
        {[0, 1, 2].map((i) => <ellipse cx={240 + i * 60} cy={100 + ein * 90} rx={13} ry={8} fill="#5f8a4a" />)}
        {wandern > 0 && [0, 1, 2].map((i) => <circle cx={420 - wandern * (120 + i * 30)} cy={320 - wandern * 110} r={13} fill="#f0f2f6" stroke="#4a5568" stroke-width="2.5" />)}
        {fress > 0 && <circle cx={300} cy={200} r={22 + fress * 10} fill="none" stroke="#4a5568" stroke-width="2.5" stroke-dasharray={`${4 + fress * 10} 4`} />}
        {spezifisch > 0 && <>{[0, 1, 2].map((i) => <path d={`M${480 + i * 40} ${180 - spezifisch * 30}l-9 16h18Z`} fill="#6b5b9a" opacity={spezifisch} />)}<T x={540} y={150} t="Antikörper" s={12.5} w={500} f="#6b5b9a" /></>}
        <T x={350} y={386} t={t < 0.25 ? 'Erreger überwinden die Barriere' : t < 0.5 ? 'Granulozyten wandern aus dem Gefäß ein' : t < 0.75 ? 'Phagozytose' : 'Antikörper der spezifischen Abwehr'} s={13} w={600} />
      </>;
    },
  },
  {
    id: 'wundheilung', titel: 'Wundheilung über Tage und Wochen', frage: 'In welchen Phasen schließt sich eine Wunde?',
    modul: 'sinne', stufe: 2, quellen: 'physio, herold', sek: 8,
    phasen: [
      { bis: 0.2, titel: 'Blutstillung, Stunde 0', text: 'Das Gefäß verengt sich, Plättchen und Fibrin verschließen die Wunde. Ein Schorf bildet sich.' },
      { bis: 0.45, titel: 'Entzündungsphase, Tag 1 bis 3', text: 'Granulozyten und Makrophagen räumen Keime und abgestorbenes Gewebe weg. Die Wunde ist gerötet, warm und geschwollen.' },
      { bis: 0.75, titel: 'Granulation, Tag 4 bis 14', text: 'Fibroblasten bilden Kollagen, neue Kapillaren sprossen ein. Das rote, körnige Granulationsgewebe füllt den Defekt auf.' },
      { bis: 1, titel: 'Umbau, Wochen bis Monate', text: 'Kollagen wird umgebaut und ausgerichtet, die Narbe blasst ab und gewinnt Festigkeit, erreicht aber nur etwa 80 Prozent der ursprünglichen Reißfestigkeit.' },
    ],
    hinweise: ['Die Phasen überlappen; die Zeitangaben sind Anhaltswerte.', 'Diabetes, schlechte Durchblutung, Rauchen und Infektion verzögern jede Phase.'],
    bild: (t) => {
      const schorf = stueck(t, 0.05, 0.2), entz = stueck(t, 0.2, 0.45) * (1 - stueck(t, 0.6, 0.8)), gran = stueck(t, 0.45, 0.75), narbe = stueck(t, 0.75, 1);
      const spalt = 46 * (1 - gran * 0.75 - narbe * 0.2);
      return <>
        <rect x={60} y={120} width={580} height={70} fill="#f6ddc9" stroke="#b5683f" stroke-width="2" />
        <rect x={60} y={190} width={580} height={120} fill="#f2e3d6" stroke="#b5683f" stroke-width="2" />
        <path d={`M${350 - spalt} 120L350 ${250 - gran * 60}L${350 + spalt} 120Z`} fill={gran > 0.1 ? '#e08a8a' : '#fff'} stroke="#b03a4a" stroke-width="2" />
        {schorf > 0 && narbe < 0.5 && <path d={`M${350 - spalt - 6} 120h${spalt * 2 + 12}v-12h-${spalt * 2 + 12}Z`} fill="#7a4b32" opacity={schorf * (1 - narbe)} />}
        {entz > 0 && [0, 1, 2, 3].map((i) => <circle cx={300 + i * 34} cy={250 + (i % 2) * 24} r={9} fill="#f0f2f6" stroke="#4a5568" stroke-width="2" opacity={entz} />)}
        {gran > 0.1 && Array.from({ length: 6 }, (_, i) => <path d={`M${300 + i * 20} 300q6-${20 + gran * 40} 0-${40 + gran * 50}`} fill="none" stroke="#c1121f" stroke-width="2" opacity={gran} />)}
        {narbe > 0 && <path d="M330 120h40" stroke="#d9cfc4" stroke-width={5 + narbe * 4} opacity={narbe} />}
        <T x={350} y={352} t={t < 0.2 ? 'Stunde 0: Blutstillung' : t < 0.45 ? 'Tag 1 bis 3: Entzündung' : t < 0.75 ? 'Tag 4 bis 14: Granulation' : 'Wochen bis Monate: Umbau'} s={14} w={600} />
        <T x={350} y={386} t="Die Phasen überlappen; die Angaben sind Anhaltswerte" s={12.5} w={400} />
      </>;
    },
  },
  {
    id: 'hormon', titel: 'Hormonfreisetzung im Regelkreis', frage: 'Wie hält ein Regelkreis einen Wert stabil?',
    modul: 'endokrin', stufe: 3, quellen: 'physio', sek: 8,
    phasen: [
      { bis: 0.3, titel: 'Reiz und Ausschüttung', text: 'Der Hypothalamus misst ab und schüttet ein Steuerhormon aus. Die Hypophyse antwortet mit ihrem eigenen Hormon.' },
      { bis: 0.6, titel: 'Wirkung in der Zieldrüse', text: 'Das Hormon erreicht über das Blut die Zieldrüse und lässt sie ihr Hormon bilden. Das wirkt an allen Zellen mit passendem Rezeptor.' },
      { bis: 1, titel: 'Negative Rückkopplung', text: 'Steigt der Hormonspiegel, hemmt er Hypothalamus und Hypophyse. Die Ausschüttung sinkt, der Wert pendelt sich ein. Genau diese Rückkopplung macht TSH zum empfindlichsten Suchtest der Schilddrüse.' },
    ],
    hinweise: ['Von außen zugeführte Hormone wirken ebenfalls hemmend; deshalb bremst eine lange Kortisontherapie die eigene Nebennierenrinde.', 'Die Zeitachse ist schematisch; echte Regelkreise brauchen Minuten bis Tage.'],
    bild: (t) => {
      const puls = Math.max(0, sin(t * 2) * (1 - t * 0.5));
      const ziel = klemm(stueck(t, 0.25, 0.7) - stueck(t, 0.85, 1) * 0.3);
      return <>
        <rect x={80} y={60} width={150} height={56} rx="12" fill="#efeaf6" stroke="#6b5b9a" stroke-width="2" />
        <T x={155} y={94} t="Hypothalamus" s={13} w={600} />
        <rect x={80} y={180} width={150} height={56} rx="12" fill="#e8f0f8" stroke="#2a6fb0" stroke-width="2" />
        <T x={155} y={214} t="Hypophyse" s={13} w={600} />
        <rect x={80} y={300} width={150} height={56} rx="12" fill="#eef3ea" stroke="#5f8a4a" stroke-width="2" />
        <T x={155} y={334} t="Zieldrüse" s={13} w={600} />
        <path d="M155 116v60M155 236v60" stroke="#8a93a0" stroke-width="3" marker-end="url(#pf)" />
        {[0, 1].map((i) => <Punkt x={155} y={130 + ((t * 2 + i * 0.5) % 1) * 150} r={5 + puls * 4} f="#6b5b9a" />)}
        <path d="M250 328h130q40 0 40-40V128q0-40-40-40H250" fill="none" stroke="#b03a4a" stroke-width="3" stroke-dasharray="7 6" marker-end="url(#pf)" />
        <T x={450} y={214} t="negative Rückkopplung" s={12.5} w={500} a="start" f="#b03a4a" />
        <rect x={470} y={300} width={160} height={16} rx="8" fill="#e6e9ee" />
        <rect x={470} y={300} width={160 * ziel} height={16} rx="8" fill="#5f8a4a" />
        <T x={550} y={290} t="Hormonspiegel" s={12.5} w={500} />
        <T x={350} y={386} t={t < 0.3 ? 'Steuerhormone werden pulsatil ausgeschüttet' : t < 0.6 ? 'Die Zieldrüse bildet ihr Hormon' : 'Der steigende Spiegel bremst die Steuerung'} s={13} w={600} />
      </>;
    },
  },
];
