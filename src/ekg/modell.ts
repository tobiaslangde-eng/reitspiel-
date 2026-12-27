// EKG aus einem Vektormodell des Herzens.
//
// Grundidee: Die Erregung des Herzens lässt sich zu jedem Zeitpunkt als ein einziger
// Summenvektor beschreiben (Dipolmodell nach Einthoven). Jede Ableitung misst die
// Projektion dieses Vektors auf ihre eigene Achse. Dadurch entstehen die typischen
// Unterschiede zwischen den Ableitungen von selbst: die R-Zacken-Zunahme von V1 nach V6,
// das negative aVR, die ST-Hebung genau in den Ableitungen, die zum verletzten Bezirk zeigen,
// und die spiegelbildliche Senkung auf der Gegenseite.
//
// Koordinaten: x nach links, y nach unten (kaudal), z nach hinten (dorsal).
// Vereinfachung: ein einziger, ortsfester Dipol im Herzen, keine Volumenleitereffekte,
// keine Lagevarianten des Herzens im Thorax.

export type Vek = [number, number, number];

export interface Welle { t: number; dauer: number; v: Vek; art?: 'glocke' | 'block' }
export interface Schlag { t: number; wellen: Welle[]; art: 'normal' | 'ves' | 'ersatz' | 'schrittmacher'; spike?: boolean }

export const ABLEITUNGEN = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const;
export type Ableitung = typeof ABLEITUNGEN[number];

const grad = (g: number) => (g * Math.PI) / 180;
/** Achsen der Extremitätenableitungen in der Frontalebene, der Brustwandableitungen in der Transversalebene */
export const ACHSEN: Record<Ableitung, Vek> = {
  I: [1, 0, 0], II: [Math.cos(grad(60)), Math.sin(grad(60)), 0], III: [Math.cos(grad(120)), Math.sin(grad(120)), 0],
  aVR: [Math.cos(grad(-150)), Math.sin(grad(-150)), 0], aVL: [Math.cos(grad(-30)), Math.sin(grad(-30)), 0], aVF: [0, 1, 0],
  V1: [Math.cos(grad(120)), 0, -Math.sin(grad(120))], V2: [Math.cos(grad(95)), 0, -Math.sin(grad(95))], V3: [Math.cos(grad(75)), 0, -Math.sin(grad(75))],
  V4: [Math.cos(grad(60)), 0, -Math.sin(grad(60))], V5: [Math.cos(grad(30)), 0, -Math.sin(grad(30))], V6: [1, 0, 0],
};
/** Wofür die Ableitung steht: Wand und meist zugehöriges Kranzgefäß */
export const GEBIETE: Record<string, { wand: string; gefaess: string }> = {
  'II,III,aVF': { wand: 'Hinterwand (inferior)', gefaess: 'rechte Kranzarterie, seltener Ramus circumflexus' },
  'V1,V2,V3,V4': { wand: 'Vorderwand und Septum (anteroseptal)', gefaess: 'Ramus interventricularis anterior' },
  'I,aVL,V5,V6': { wand: 'Seitenwand (lateral)', gefaess: 'Ramus circumflexus' },
  aVR: { wand: 'rechter oberer Thorax, Blick „von der Schulter“', gefaess: 'Hauptstamm bei ST-Hebung mit ausgedehnten Senkungen' },
};

export interface Lage {
  hf: number;
  /** Lagetyp als elektrische Herzachse in Grad */ achse: number;
  pAmp: number; pq: number; qrs: number; qt: number;
  tAmp: number; tInvers?: boolean;
  /** Verletzungsstrom: Richtung zeigt zum geschädigten Bezirk */ stVek?: Vek; stAmp?: number;
  /** Zusätzliche Verbreiterung nach rechts (RSB) oder links (LSB) */ block?: 'rsb' | 'lsb';
  stoerung?: number;
}

const dreh = (v: Vek, achse: number): Vek => { const a = grad(achse - 60), c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
const mal = (v: Vek, f: number): Vek => [v[0] * f, v[1] * f, v[2] * f];

/** Wellen eines normal übergeleiteten Schlags */
export function kammerWellen(l: Lage, mitP: boolean): Welle[] {
  const w: Welle[] = [], b = l.qrs / 0.09;
  if (mitP && l.pAmp > 0) {
    w.push({ t: -l.pq, dauer: 0.055, v: mal([0.2, 0.35, -0.15], l.pAmp) });        // rechter Vorhof, nach vorn
    w.push({ t: -l.pq + 0.045, dauer: 0.06, v: mal([0.3, 0.28, 0.25], l.pAmp) });  // linker Vorhof, nach hinten
  }
  // Kammererregung in drei Abschnitten: Septum von links nach rechts, freie Wand, Basis
  w.push({ t: 0, dauer: 0.022 * b, v: dreh([-0.16, 0.02, -0.12], l.achse) });
  w.push({ t: 0.028 * b, dauer: 0.04 * b, v: dreh([1.05, 0.5, 0.42], l.achse) });
  w.push({ t: 0.07 * b, dauer: 0.025 * b, v: dreh([-0.12, -0.12, 0.14], l.achse) });
  if (l.block === 'rsb') w.push({ t: 0.085 * b, dauer: 0.05, v: dreh([-0.3, -0.05, -0.35], l.achse) });   // verspätete rechte Kammer
  if (l.block === 'lsb') w.push({ t: 0.085 * b, dauer: 0.055, v: dreh([0.55, 0.2, 0.3], l.achse) });      // verspätete linke Kammer
  const stEnde = l.qt - 0.16;
  if (l.stAmp && l.stVek) w.push({ t: l.qrs, dauer: stEnde - l.qrs, v: mal(l.stVek, l.stAmp), art: 'block' });
  w.push({ t: l.qt - 0.17, dauer: 0.15, v: mal(dreh([0.3, 0.18, 0.12], l.achse), l.tAmp * (l.tInvers ? -1 : 1)) });
  return w;
}

/** Breiter Kammerschlag ohne Vorhoferregung (ventrikuläre Extrasystole, Ersatzrhythmus, Kammertachykardie) */
export function breiterSchlag(richtung: number, groesse = 1.5): Welle[] {
  return [
    { t: 0, dauer: 0.07, v: mal(dreh([1.0, 0.5, 0.3], richtung), groesse) },
    { t: 0.07, dauer: 0.06, v: mal(dreh([0.5, 0.25, 0.15], richtung), groesse * 0.5) },
    { t: 0.14, dauer: 0.18, v: mal(dreh([-0.4, -0.2, -0.1], richtung), groesse * 0.45) },  // diskordante T-Welle
  ];
}

export interface Rhythmus {
  id: string; titel: string; kurz: string;
  /** Erzeugt die Schläge in [0, dauer) */ baue(dauer: number): { schlaege: Schlag[]; pWellen?: number[]; flimmern?: 'vhf' | 'vt' | 'kammerflimmern' | 'asystolie'; lage: Lage };
  befund: string; erklaerung: string; sofort: string; quelle: string;
}

const basis = (o: Partial<Lage> = {}): Lage => ({ hf: 70, achse: 60, pAmp: 1, pq: 0.16, qrs: 0.09, qt: 0.4, tAmp: 1, ...o });
const regel = (dauer: number, hf: number, lage: Lage, start = 0): Schlag[] => {
  const rr = 60 / hf, s: Schlag[] = [];
  for (let t = start; t < dauer; t += rr) s.push({ t, wellen: kammerWellen(lage, true), art: 'normal' });
  return s;
};

export const RHYTHMEN: Rhythmus[] = [
  {
    id: 'sinus', titel: 'Sinusrhythmus', kurz: 'normal, 70/min',
    baue: (d) => { const l = basis(); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'Regelmäßig, Frequenz etwa 70/min, vor jedem QRS-Komplex eine P-Welle, PQ-Zeit 0,16 s, QRS schmal (0,09 s), QT normal, Lagetyp Indifferenztyp.',
    erklaerung: 'Der Sinusknoten gibt den Takt vor. Die Erregung läuft über die Vorhöfe (P-Welle), wird im AV-Knoten verzögert (PQ-Strecke) und erreicht über His-Bündel und Tawara-Schenkel die Kammern (QRS). Die T-Welle entspricht der Erregungsrückbildung.',
    sofort: 'Kein Handlungsbedarf aus dem EKG heraus.', quelle: 'herold, esc_acs',
  },
  {
    id: 'brady', titel: 'Sinusbradykardie', kurz: 'regelmäßig, 42/min',
    baue: (d) => { const l = basis({ hf: 42, qt: 0.46 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'Regelmäßig, Frequenz 42/min, P-Welle vor jedem QRS, PQ normal, QRS schmal.',
    erklaerung: 'Der Sinusknoten feuert langsamer: bei Sportlern normal, sonst durch erhöhten Vagotonus, Betablocker, Digitalis, Hypothyreose, Hypothermie oder einen Hinterwandinfarkt. Die QT-Zeit ist frequenzabhängig länger.',
    sofort: 'Nur behandeln, wenn Beschwerden bestehen: Atropin 0,5 mg i.v., wiederholbar, sonst Schrittmacher.', quelle: 'herold, erc',
  },
  {
    id: 'tachy', titel: 'Sinustachykardie', kurz: 'regelmäßig, 130/min',
    baue: (d) => { const l = basis({ hf: 130, pq: 0.13, qt: 0.32 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'Regelmäßig, Frequenz 130/min, P-Welle erkennbar, QRS schmal.',
    erklaerung: 'Eine Sinustachykardie ist fast immer eine Reaktion: Fieber, Schmerz, Angst, Volumenmangel, Blutung, Hypoxie, Lungenembolie, Hyperthyreose, Medikamente. Sie ist ein Symptom, keine Diagnose.',
    sofort: 'Ursache suchen und behandeln, nicht die Frequenz.', quelle: 'herold',
  },
  {
    id: 'vhf', titel: 'Vorhofflimmern', kurz: 'absolut arrhythmisch, keine P-Wellen',
    baue: (d) => {
      const l = basis({ hf: 110, pAmp: 0 }), s: Schlag[] = []; let t = 0, seed = 7;
      while (t < d) { s.push({ t, wellen: kammerWellen(l, false), art: 'normal' }); seed = (seed * 1103515245 + 12345) % 2147483648; t += 0.3 + (seed / 2147483648) * 0.62; }
      return { schlaege: s, flimmern: 'vhf', lage: l };
    },
    befund: 'Absolut unregelmäßige RR-Abstände, keine abgrenzbaren P-Wellen, stattdessen eine flimmernde Grundlinie, QRS schmal, mittlere Kammerfrequenz etwa 110/min.',
    erklaerung: 'In den Vorhöfen kreisen ungeordnete Erregungen mit 350 bis 600 pro Minute. Der AV-Knoten lässt nur einen Teil durch, und zwar zufällig: daraus entsteht die absolute Arrhythmie. Der fehlende Vorhofbeitrag kostet etwa 15 bis 20 Prozent Herzzeitvolumen, und im stehenden Vorhof können sich Thromben bilden.',
    sofort: 'Instabil (Hypotonie, Angina, Lungenödem, Bewusstseinstrübung): elektrische Kardioversion. Stabil: Frequenzkontrolle, Antikoagulation nach CHA₂DS₂-VASc abwägen.', quelle: 'herold, esc_acs',
  },
  {
    id: 'flattern', titel: 'Vorhofflattern 2:1', kurz: 'Sägezahn, Kammerfrequenz 150/min',
    baue: (d) => { const l = basis({ hf: 150, pAmp: 0, qt: 0.3 }); return { schlaege: regel(d, 150, l), pWellen: Array.from({ length: Math.ceil(d * 5) }, (_, i) => i / 5), lage: l }; },
    befund: 'Regelmäßig, Kammerfrequenz etwa 150/min, sägezahnartige Flatterwellen mit etwa 300/min, besonders in II, III und aVF.',
    erklaerung: 'Eine kreisende Erregung im rechten Vorhof läuft mit etwa 300/min um die Trikuspidalklappe. Der AV-Knoten leitet typischerweise jede zweite Welle über: 150/min. Eine Kammerfrequenz von exakt 150 sollte immer an Vorhofflattern denken lassen.',
    sofort: 'Wie beim Vorhofflimmern: bei Instabilität Kardioversion. Vagusmanöver oder Adenosin demaskieren die Flatterwellen.', quelle: 'herold',
  },
  {
    id: 'svt', titel: 'Supraventrikuläre Tachykardie', kurz: 'schmal, 185/min, keine P-Wellen sichtbar',
    baue: (d) => { const l = basis({ hf: 185, pAmp: 0, qt: 0.26 }); return { schlaege: regel(d, 185, l), lage: l }; },
    befund: 'Streng regelmäßig, Frequenz 185/min, QRS schmal, P-Wellen nicht abgrenzbar (sie verstecken sich im QRS).',
    erklaerung: 'Meist eine AV-Knoten-Reentrytachykardie: Die Erregung kreist in zwei Bahnen mit unterschiedlicher Leitungsgeschwindigkeit im AV-Knoten. Beginn und Ende sind schlagartig. Vorhöfe und Kammern werden fast gleichzeitig erregt, deshalb verschwindet die P-Welle im QRS.',
    sofort: 'Stabil: Vagusmanöver (modifiziertes Valsalva), dann Adenosin 6 mg als schneller Bolus mit Nachspülen. Instabil: Kardioversion.', quelle: 'herold, erc',
  },
  {
    id: 'avb1', titel: 'AV-Block I. Grades', kurz: 'PQ 0,30 s',
    baue: (d) => { const l = basis({ hf: 62, pq: 0.3 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'Regelmäßig, jede P-Welle wird übergeleitet, aber die PQ-Zeit ist mit 0,30 s verlängert (Grenze 0,20 s).',
    erklaerung: 'Die Überleitung im AV-Knoten ist verzögert, aber vollständig. Ursachen sind erhöhter Vagotonus, Medikamente (Betablocker, Calciumantagonisten, Digitalis), Ischämie oder eine Myokarditis.',
    sofort: 'Für sich allein harmlos. Auf Medikamente und Elektrolyte schauen.', quelle: 'herold',
  },
  {
    id: 'wenckebach', titel: 'AV-Block II, Typ Wenckebach', kurz: 'PQ wird länger, dann fällt ein QRS aus',
    baue: (d) => {
      const l = basis({ hf: 70 }), s: Schlag[] = [], p: number[] = []; const rr = 60 / 70; let t = 0, i = 0;
      while (t < d) { const pq = 0.16 + (i % 4) * 0.06; p.push(t); if (i % 4 < 3) s.push({ t: t + pq, wellen: kammerWellen({ ...l, pq, pAmp: 0 }, false), art: 'normal' }); t += rr; i++; }
      return { schlaege: s, pWellen: p, lage: l };
    },
    befund: 'Die PQ-Zeit wird von Schlag zu Schlag länger, bis eine P-Welle nicht mehr übergeleitet wird. Danach beginnt die Periode von vorn (Wenckebach-Periodik).',
    erklaerung: 'Der AV-Knoten ermüdet zunehmend, bis er eine Erregung ganz blockiert, und erholt sich in der Pause. Der Block sitzt oberhalb des His-Bündels, verläuft meist gutartig und reagiert auf Atropin.',
    sofort: 'Meist keine. Bei Beschwerden Atropin, Monitoring.', quelle: 'herold, erc',
  },
  {
    id: 'mobitz', titel: 'AV-Block II, Typ Mobitz 2:1', kurz: 'jede zweite P-Welle ohne QRS',
    baue: (d) => {
      const l = basis({ hf: 40, qrs: 0.13 }), s: Schlag[] = [], p: number[] = []; const pp = 60 / 80; let t = 0, i = 0;
      while (t < d) { p.push(t); if (i % 2 === 0) s.push({ t: t + 0.17, wellen: kammerWellen({ ...l, pAmp: 0 }, false), art: 'normal' }); t += pp; i++; }
      return { schlaege: s, pWellen: p, lage: l };
    },
    befund: 'Konstante PQ-Zeit, aber nur jede zweite P-Welle wird übergeleitet. Kammerfrequenz 40/min, QRS eher breit.',
    erklaerung: 'Der Block sitzt unterhalb des AV-Knotens im His-Purkinje-System. Er kann ohne Vorwarnung in einen totalen Block übergehen und spricht nicht auf Atropin an.',
    sofort: 'Schrittmacherbereitschaft, transkutane Stimulation vorbereiten, Klinik mit Möglichkeit zur Schrittmacheranlage.', quelle: 'herold, erc',
  },
  {
    id: 'avb3', titel: 'AV-Block III (totaler Block)', kurz: 'P-Wellen und QRS unabhängig, 34/min',
    baue: (d) => {
      const l = basis({ hf: 34, qrs: 0.15, pAmp: 0, qt: 0.5 }), s: Schlag[] = [], p: number[] = []; const pp = 60 / 78, rr = 60 / 34;
      for (let t = 0; t < d; t += pp) p.push(t);
      for (let t = 0.2; t < d; t += rr) s.push({ t, wellen: kammerWellen(l, false), art: 'ersatz' });
      return { schlaege: s, pWellen: p, lage: l };
    },
    befund: 'Vorhöfe (etwa 78/min) und Kammern (34/min) schlagen völlig unabhängig voneinander. Der QRS-Komplex ist verbreitert: ein Ersatzrhythmus aus der Kammer.',
    erklaerung: 'Keine einzige Erregung erreicht die Kammern. Ein untergeordnetes Zentrum springt ein: je tiefer, desto langsamer und breiter. Fällt es aus, kommt es zur Asystolie mit Bewusstlosigkeit (Adams-Stokes-Anfall).',
    sofort: 'Transkutane Stimulation vorbereiten, Atropin wirkt meist nicht, Adrenalin als Perfusor erwägen, dringend Schrittmacher.', quelle: 'herold, erc',
  },
  {
    id: 'ves', titel: 'Ventrikuläre Extrasystolen', kurz: 'Sinusrhythmus mit breiten Einzelschlägen',
    baue: (d) => {
      const l = basis({ hf: 72 }), s: Schlag[] = [], rr = 60 / 72; let t = 0, i = 0;
      while (t < d) {
        if (i % 4 === 3) { s.push({ t: t - rr * 0.35, wellen: breiterSchlag(-120, 1.7), art: 'ves' }); t += rr * 1.3; }
        else { s.push({ t, wellen: kammerWellen(l, true), art: 'normal' }); t += rr; }
        i++;
      }
      return { schlaege: s, lage: l };
    },
    befund: 'Grundrhythmus Sinus. Jeder vierte Schlag ist vorzeitig, breit (über 0,12 s), ohne vorangehende P-Welle, mit entgegengesetzter T-Welle und nachfolgender kompensatorischer Pause.',
    erklaerung: 'Ein Erregungsherd in der Kammer feuert vor dem nächsten Sinusimpuls. Weil die Erregung nicht über das Reizleitungssystem läuft, dauert sie länger: der QRS-Komplex ist breit und deformiert. Vereinzelte Extrasystolen hat fast jeder Mensch.',
    sofort: 'Bei Herzgesunden keine. Gehäufte Extrasystolen nach einem Infarkt, in Salven oder als R-auf-T sind ein Warnzeichen.', quelle: 'herold',
  },
  {
    id: 'vt', titel: 'Kammertachykardie', kurz: 'breit, regelmäßig, 190/min',
    baue: (d) => {
      const l = basis({ hf: 190, qrs: 0.16, pAmp: 0 }), s: Schlag[] = [], rr = 60 / 190;
      for (let t = 0; t < d; t += rr) s.push({ t, wellen: breiterSchlag(-110, 1.6), art: 'ves' });
      return { schlaege: s, flimmern: 'vt', lage: l };
    },
    befund: 'Regelmäßige Breitkomplextachykardie mit 190/min, QRS über 0,12 s, keine erkennbare Beziehung zu P-Wellen.',
    erklaerung: 'Die Erregung kreist in der Kammer, meist um eine Infarktnarbe. Die Füllungszeit reicht nicht mehr, das Herzzeitvolumen bricht ein. Eine Breitkomplextachykardie gilt bis zum Beweis des Gegenteils als Kammertachykardie.',
    sofort: 'Mit Puls und instabil: synchronisierte Kardioversion. Ohne Puls: Defibrillation und Reanimation. Niemals Verapamil geben.', quelle: 'erc, herold',
  },
  {
    id: 'vf', titel: 'Kammerflimmern', kurz: 'ungeordnet, kein Auswurf',
    baue: (d) => { const l = basis({ hf: 0, pAmp: 0 }); void d; return { schlaege: [], flimmern: 'kammerflimmern', lage: l }; },
    befund: 'Keine abgrenzbaren Kammerkomplexe, nur unregelmäßige Wellen wechselnder Amplitude und Frequenz.',
    erklaerung: 'Die Kammermuskulatur zuckt ungeordnet, es gibt keinen Auswurf. Innerhalb von Sekunden tritt Bewusstlosigkeit ein, nach wenigen Minuten beginnt der Hirnschaden. Grobes Flimmern spricht besser auf die Defibrillation an als feines.',
    sofort: 'Sofort Reanimation beginnen und defibrillieren. Jede Minute ohne Defibrillation senkt die Überlebenswahrscheinlichkeit um etwa 10 Prozent.', quelle: 'erc',
  },
  {
    id: 'asystolie', titel: 'Asystolie', kurz: 'Nulllinie',
    baue: (d) => { const l = basis({ hf: 0, pAmp: 0 }); void d; return { schlaege: [], flimmern: 'asystolie', lage: l }; },
    befund: 'Nulllinie mit minimalen Schwankungen, keine Kammerkomplexe.',
    erklaerung: 'Keine elektrische Herzaktion. Vor der Diagnose müssen Ableitung, Kabel und Verstärkung geprüft werden, weil feines Kammerflimmern in einer Ableitung wie eine Nulllinie aussehen kann.',
    sofort: 'Nicht defibrillierbar: Reanimation, Adrenalin 1 mg alle drei bis fünf Minuten, reversible Ursachen abarbeiten (4 H, HITS).', quelle: 'erc',
  },
  {
    id: 'stemi-vw', titel: 'ST-Hebungsinfarkt der Vorderwand', kurz: 'ST-Hebung in V2 bis V4',
    baue: (d) => { const l = basis({ hf: 96, stVek: [0.1, -0.4, -1], stAmp: 0.42, qt: 0.36 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'ST-Hebungen in V2 bis V4, beginnend aus der aufsteigenden R-Zacke, spiegelbildliche Senkungen in II, III und aVF.',
    erklaerung: 'Der verschlossene Ramus interventricularis anterior lässt die Vorderwand ischämisch werden. Der Verletzungsstrom erzeugt einen Vektor, der zur geschädigten Wand zeigt: Ableitungen, die darauf blicken, sehen eine Hebung, gegenüberliegende eine Senkung.',
    sofort: 'Herzkatheter innerhalb von 120 Minuten, Monitoring, Defibrillationsbereitschaft, kein Nitrat bei Hypotonie.', quelle: 'esc_acs, herold',
  },
  {
    id: 'stemi-hw', titel: 'ST-Hebungsinfarkt der Hinterwand', kurz: 'ST-Hebung in II, III, aVF',
    baue: (d) => { const l = basis({ hf: 54, stVek: [0.1, 1, 0.1], stAmp: 0.4, qt: 0.42 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'ST-Hebungen in II, III und aVF mit spiegelbildlicher Senkung in I und aVL, begleitende Bradykardie.',
    erklaerung: 'Meist ist die rechte Kranzarterie verschlossen. Sie versorgt bei den meisten Menschen auch den Sinus- und AV-Knoten, daher die Bradykardie und die Blockneigung. Die rechte Kammer kann mitbetroffen sein.',
    sofort: 'Rechtspräkordiale Ableitungen (V4r) schreiben. Bei Rechtsherzbeteiligung kein Nitrat, sondern vorsichtige Volumengabe. Herzkatheter.', quelle: 'esc_acs, erc',
  },
  {
    id: 'ischaemie', titel: 'Ischämie ohne ST-Hebung', kurz: 'ST-Senkung und T-Negativierung',
    baue: (d) => { const l = basis({ hf: 88, stVek: [-0.3, -0.2, 0.9], stAmp: 0.22, tInvers: true, tAmp: 0.7 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'Horizontale bis deszendierende ST-Senkungen und negative T-Wellen in den linkspräkordialen Ableitungen, keine ST-Hebung.',
    erklaerung: 'Die Innenschicht der Kammerwand (subendokardial) wird als erste ischämisch, weil sie am weitesten vom Gefäß entfernt und dem höchsten Wanddruck ausgesetzt ist. Ein normales EKG schließt einen Infarkt nicht aus: entscheidend sind Verlauf und Troponin.',
    sofort: 'Monitoring, Troponin, Wiederholungs-EKG. Bei anhaltenden Beschwerden rasche Klinikabklärung.', quelle: 'esc_acs, herold',
  },
  {
    id: 'hyperkaliaemie', titel: 'Hyperkaliämie', kurz: 'hohe spitze T-Wellen, breiter QRS',
    baue: (d) => { const l = basis({ hf: 58, qrs: 0.15, pAmp: 0.15, tAmp: 2.6, qt: 0.4 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'Hohe, schmalbasige, spitze T-Wellen, abgeflachte P-Wellen, verbreiterter QRS-Komplex, Bradykardie.',
    erklaerung: 'Ein hohes Kalium außen hebt das Ruhepotential an. Die Natriumkanäle sind teilweise inaktiviert, die Erregungsleitung wird langsamer (breiter QRS), die Repolarisation schneller (spitze T-Welle). Im Endstadium verschmelzen QRS und T zur Sinuswelle, dann folgt der Herzstillstand.',
    sofort: 'Calciumgluconat stabilisiert die Membran, Insulin mit Glukose und Betamimetika verschieben Kalium nach innen, Dialyse entfernt es. EKG-Veränderungen zählen als Notfallkriterium.', quelle: 'herold, kdigo',
  },
  {
    id: 'lsb', titel: 'Linksschenkelblock', kurz: 'QRS 0,15 s, träge R-Zacke links',
    baue: (d) => { const l = basis({ hf: 74, qrs: 0.15, block: 'lsb', tInvers: true, tAmp: 0.8 }); return { schlaege: regel(d, l.hf, l), lage: l }; },
    befund: 'QRS über 0,12 s, breite, plumpe R-Zacken in I, aVL, V5 und V6, tiefe S-Zacken in V1 und V2, Erregungsrückbildung entgegengesetzt.',
    erklaerung: 'Der linke Tawara-Schenkel leitet nicht. Die linke Kammer wird verspätet über das Arbeitsmyokard von rechts erregt. Ein neu aufgetretener Linksschenkelblock mit typischer Beschwerdesymptomatik wird wie ein ST-Hebungsinfarkt behandelt.',
    sofort: 'Neu aufgetreten und mit Brustschmerz: wie ein STEMI behandeln. Der Block erschwert die Infarktdiagnose erheblich.', quelle: 'esc_acs, herold',
  },
  {
    id: 'schrittmacher', titel: 'Schrittmacherrhythmus', kurz: 'Spike vor jedem breiten QRS',
    baue: (d) => {
      const l = basis({ hf: 70, qrs: 0.15, pAmp: 0, block: 'lsb' }), s: Schlag[] = [], rr = 60 / 70;
      for (let t = 0; t < d; t += rr) s.push({ t, wellen: kammerWellen(l, false), art: 'schrittmacher', spike: true });
      return { schlaege: s, lage: l };
    },
    befund: 'Vor jedem QRS ein schmaler, steiler Impuls (Spike). Der QRS-Komplex ist breit und schenkelblockartig deformiert.',
    erklaerung: 'Der Schrittmacher stimuliert die Kammer direkt, meist in der rechten Herzspitze. Die Erregung läuft daher von rechts nach links durch das Arbeitsmyokard, ähnlich wie bei einem Linksschenkelblock.',
    sofort: 'Beurteilung der Infarktzeichen ist erschwert. Bei Reanimation stört der Schrittmacher die Defibrillation nicht, Klebeelektroden aber nicht direkt über das Aggregat kleben.', quelle: 'herold, erc',
  },
];

/** Pseudozufall mit festem Startwert, damit jede Kurve reproduzierbar ist */
function rausch(seed: number) { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 - 0.5; }; }

/**
 * Berechnet die Spannung einer Ableitung über die Zeit in mV.
 * abtast: Werte pro Sekunde.
 */
export function kurve(r: Rhythmus, ab: Ableitung, dauer = 4, abtast = 500, stoerung = 0.012): number[] {
  const { schlaege, pWellen, flimmern, lage } = r.baue(dauer + 1), a = ACHSEN[ab], n = Math.round(dauer * abtast), out = new Array<number>(n).fill(0), zz = rausch(ab.charCodeAt(ab.length - 1) * 977 + 13);
  const proj = (v: Vek) => v[0] * a[0] + v[1] * a[1] + v[2] * a[2];
  const glocke = (x: number, b: number) => Math.exp(-(x * x) / (2 * b * b));
  for (const s of schlaege) for (const w of s.wellen) {
    const amp = proj(w.v), mitte = s.t + w.t + w.dauer / 2, b = w.dauer / 2.6;
    const von = Math.max(0, Math.floor((mitte - w.dauer * 2) * abtast)), bis = Math.min(n, Math.ceil((mitte + w.dauer * 2) * abtast));
    for (let i = von; i < bis; i++) { const t = i / abtast; out[i] += amp * (w.art === 'block' ? Math.max(0, Math.min(1, (w.dauer / 2 - Math.abs(t - mitte)) / 0.03)) : glocke(t - mitte, b)); }
  }
  if (pWellen) for (const t of pWellen) {
    const amp = proj([0.25, 0.32, 0.05]) * (r.id === 'flattern' ? 0.55 : 1), b = (r.id === 'flattern' ? 0.05 : 0.1) / 2.6;
    for (let i = Math.max(0, Math.floor((t - 0.12) * abtast)); i < Math.min(n, Math.ceil((t + 0.12) * abtast)); i++) out[i] += amp * glocke(i / abtast - t, b);
  }
  if (flimmern === 'vhf') for (let i = 0; i < n; i++) { const t = i / abtast; out[i] += 0.055 * proj([0.3, 0.3, 0]) * (Math.sin(t * 2 * Math.PI * 7.2) + 0.7 * Math.sin(t * 2 * Math.PI * 11.3 + 1.4) + 0.5 * Math.sin(t * 2 * Math.PI * 4.6 + 2.1)); }
  if (flimmern === 'kammerflimmern') for (let i = 0; i < n; i++) { const t = i / abtast; out[i] = (0.42 + 0.18 * Math.sin(t * 1.9)) * Math.sin(t * 2 * Math.PI * 5.4) * Math.sin(t * 2 * Math.PI * 1.9 + 1) + 0.12 * Math.sin(t * 2 * Math.PI * 9.7); }
  if (flimmern === 'asystolie') for (let i = 0; i < n; i++) out[i] = 0;
  const st = stoerung + (lage.stoerung ?? 0);
  for (let i = 0; i < n; i++) out[i] += zz() * st + 0.02 * Math.sin((i / abtast) * 1.1 + ab.length);
  return out;
}

/**
 * Herzfrequenz und RR-Abstände aus einer Ableitung.
 * Verfahren wie bei einem Monitor: Ableitung bilden, quadrieren, über ein Fenster mitteln
 * (so werden steile QRS-Komplexe betont und flache P- und T-Wellen unterdrückt),
 * danach Gipfel mit Refraktärzeit suchen.
 */
export function frequenz(werte: number[], abtast = 500): { hf: number; rr: number[]; regelmaessig: boolean; stellen: number[] } {
  if (Math.max(...werte.map(Math.abs)) < 0.15) return { hf: 0, rr: [], regelmaessig: true, stellen: [] };
  const n = werte.length, e = new Array<number>(n).fill(0), fenster = Math.round(abtast * 0.1);
  for (let i = 1; i < n; i++) { const d = werte[i] - werte[i - 1]; e[i] = d * d; }
  const g = new Array<number>(n).fill(0); let summe = 0;
  for (let i = 0; i < n; i++) { summe += e[i]; if (i >= fenster) summe -= e[i - fenster]; g[i] = summe / fenster; }
  const max = Math.max(...g), schwelle = max * 0.3, refrakt = Math.round(abtast * 0.24), stellen: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    if (g[i] < schwelle || g[i] < g[i - 1] || g[i] < g[i + 1]) continue;
    if (stellen.length && i - stellen[stellen.length - 1] < refrakt) { if (g[i] > g[stellen[stellen.length - 1]]) stellen[stellen.length - 1] = i; continue; }
    stellen.push(i);
  }
  // Gipfel der Einhüllenden liegt leicht hinter der R-Zacke: auf das örtliche Maximum zurückschieben
  const r = stellen.map((i) => { let b = i; for (let j = Math.max(0, i - fenster); j <= i; j++) if (Math.abs(werte[j]) > Math.abs(werte[b])) b = j; return b; });
  const rr = r.slice(1).map((v, i) => (v - r[i]) / abtast);
  if (!rr.length) return { hf: 0, rr: [], regelmaessig: true, stellen: r };
  const m = rr.reduce((a, b) => a + b, 0) / rr.length;
  return { hf: Math.round(60 / m), rr, regelmaessig: Math.max(...rr) - Math.min(...rr) < m * 0.12, stellen: r };
}
/** Elektrische Herzachse aus den Nettoflächen von I und aVF */
export function herzachse(flaecheI: number, flaecheAVF: number): { grad: number; typ: string } {
  const g = Math.round((Math.atan2(flaecheAVF, flaecheI) * 180) / Math.PI);
  const typ = g < -30 ? 'überdrehter Linkstyp' : g < 30 ? 'Linkstyp' : g < 60 ? 'Indifferenztyp' : g < 90 ? 'Steiltyp' : g < 120 ? 'Rechtstyp' : 'überdrehter Rechtstyp';
  return { grad: g, typ };
}

/** Kurvenart für den Patientenmonitor, aus dem Befundtext abgeleitet */
export type MonitorArt = 'sinus' | 'vhf' | 'vt' | 'vf' | 'asystolie' | 'stemi' | 'avb3' | 'breit' | 'pea';
export function monitorArt(ekg: string): MonitorArt {
  const t = (ekg || '').toLowerCase();
  if (/asystolie|nulllinie/.test(t)) return 'asystolie';
  if (/kammerflimmern/.test(t)) return 'vf';
  if (/kammertachy|pulslose ventrikul/.test(t)) return 'vt';
  if (/vorhofflimmern|absolute arrhythmie/.test(t)) return 'vhf';
  if (/av-block iii|totaler av-block/.test(t)) return 'avb3';
  if (/st-hebung|stemi|hebung/.test(t)) return 'stemi';
  if (/schenkelblock|breit/.test(t)) return 'breit';
  if (/pulslose elektrische/.test(t)) return 'pea';
  return 'sinus';
}
/** Rhythmus mit frei wählbarer Frequenz für den Monitor */
export function monitorRhythmus(art: MonitorArt, hf: number): Rhythmus {
  const f = Math.max(hf, 1);
  const l = basis({ hf: f, qt: Math.min(0.46, 0.4 * Math.sqrt(60 / f)), qrs: art === 'breit' || art === 'vt' ? 0.15 : 0.09, block: art === 'breit' ? 'lsb' : undefined, stVek: art === 'stemi' ? [0.2, -0.5, -0.5] : undefined, stAmp: art === 'stemi' ? 1.6 : undefined });
  const baue = (d: number) => {
    switch (art) {
      case 'asystolie': return { schlaege: [], flimmern: 'asystolie' as const, lage: l };
      case 'vf': return { schlaege: [], flimmern: 'kammerflimmern' as const, lage: l };
      case 'vt': { const rr = 60 / Math.max(f, 120), s: Schlag[] = []; for (let t = 0; t < d; t += rr) s.push({ t, wellen: breiterSchlag(250, 1.5), art: 'ersatz' }); return { schlaege: s, lage: l }; }
      case 'vhf': { const s: Schlag[] = []; let t = 0, i = 0; while (t < d) { s.push({ t, wellen: kammerWellen(l, false), art: 'normal' }); t += (60 / f) * (0.62 + 0.76 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) / 2); i++; } return { schlaege: s, flimmern: 'vhf' as const, lage: l }; }
      case 'avb3': { const s: Schlag[] = []; for (let t = 0.2; t < d; t += 60 / Math.max(f, 20)) s.push({ t, wellen: breiterSchlag(300, 1.1), art: 'ersatz' }); const p: number[] = []; for (let t = 0; t < d; t += 60 / 85) p.push(t); return { schlaege: s, pWellen: p, lage: l }; }
      default: return { schlaege: regel(d, f, l), lage: l };
    }
  };
  return { id: `monitor-${art}`, titel: 'Monitor', kurz: '', baue, befund: '', erklaerung: '', sofort: '', quelle: '' };
}
