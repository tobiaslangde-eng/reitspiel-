// Krankhafte Veränderungen am 3D-Modell: Das gesunde Modell wird schematisch verformt und umgefärbt.
// Es handelt sich ausdrücklich NICHT um Patientendaten oder eine Bildgebung, sondern um eine
// didaktische Darstellung der Richtung und ungefähren Größenordnung der Veränderung.
import type { Struktur } from '../lib/typen';
import type { Bewegt } from './koerper';

export interface Veraenderung {
  id: string; titel: string; organ: string;
  /** Was man am Modell sieht */ sicht: string;
  /** Warum es dazu kommt */ patho: string;
  /** Was das klinisch bedeutet */ klinik: string;
  quelle: string;
  teile: { muster: RegExp; groesse?: number; farbe?: string }[];
}

export const PATHOLOGIEN: Veraenderung[] = [
  {
    id: 'hypertrophie', titel: 'Linksherzhypertrophie', organ: 'Herz',
    sicht: 'Die Herzwand ist verdickt, das Herz wirkt insgesamt massiger. Der Innenraum der linken Kammer bleibt zunächst normal groß oder wird kleiner (konzentrische Hypertrophie).',
    patho: 'Eine dauerhaft erhöhte Nachlast, etwa bei arterieller Hypertonie oder Aortenklappenstenose, zwingt die Kammer zu höherem Wanddruck. Nach dem Laplace-Gesetz sinkt die Wandspannung, wenn die Wand dicker wird: Die Myozyten lagern parallel neue Sarkomere an. Die Kapillardichte wächst nicht im gleichen Maß mit, deshalb wird das Myokard anfälliger für Ischämie, und die steifere Wand füllt sich schlechter (diastolische Funktionsstörung).',
    klinik: 'Belastungsdyspnoe, Angina pectoris auch ohne Stenose der Herzkranzgefäße, erhöhtes Risiko für Vorhofflimmern und plötzlichen Herztod. Im EKG Sokolow-Lyon-Index, im Echo Wanddicke über 11–12 mm.',
    quelle: 'herold, esc_htn',
    teile: [{ muster: /wall of heart|interventricular septum|papillary/, groesse: 0.09, farbe: '#8e2f32' }],
  },
  {
    id: 'dcm', titel: 'Dilatative Kardiomyopathie', organ: 'Herz',
    sicht: 'Das Herz ist vergrößert und kugeliger, die Wand im Verhältnis zum Innenraum eher dünn.',
    patho: 'Die Kammer weitet sich, das enddiastolische Volumen steigt. Anfangs hilft der Frank-Starling-Mechanismus, doch mit zunehmender Dehnung überlappen sich Aktin und Myosin ungünstig, und die Wandspannung steigt mit dem Radius. Die Ejektionsfraktion fällt, neurohumorale Gegenregulation (Sympathikus, RAAS) verschlechtert die Situation weiter.',
    klinik: 'Herzinsuffizienz mit reduzierter Ejektionsfraktion, relative Mitralklappeninsuffizienz durch den geweiteten Klappenring, Rhythmusstörungen, Thrombenbildung im Ventrikel.',
    quelle: 'herold',
    teile: [{ muster: /wall of heart|interventricular septum/, groesse: 0.2, farbe: '#b5595a' }, { muster: /papillary/, groesse: 0.12 }],
  },
  {
    id: 'emphysem', titel: 'Lungenemphysem', organ: 'Lunge',
    sicht: 'Die Lunge ist überbläht, der Brustkorb wirkt fassförmig, das Zwerchfell steht tief.',
    patho: 'Die Wände der Alveolen werden zerstört, benachbarte Bläschen fließen zu großen Räumen zusammen. Die Gasaustauschfläche schrumpft von etwa 100 m² deutlich, gleichzeitig geht die elastische Rückstellkraft verloren. Beim Ausatmen fallen die kleinen Atemwege früh zusammen, Luft bleibt gefangen (Air Trapping), die Lunge wird größer und steht in einer ungünstigen Vordehnung.',
    klinik: 'Belastungsdyspnoe, verlängertes Exspirium, Fassthorax, hypersonorer Klopfschall, im Notfall Gefahr der Überblähung bei zu schneller Beatmung.',
    quelle: 'gold, herold',
    teile: [{ muster: / lung$/, groesse: 0.14, farbe: '#e0c3bc' }, { muster: /diaphragm/, groesse: 0.04 }],
  },
  {
    id: 'pneumothorax', titel: 'Pneumothorax rechts', organ: 'Lunge',
    sicht: 'Die rechte Lunge ist auf einen Teil ihrer Größe zusammengefallen, zwischen Lunge und Brustwand steht Luft.',
    patho: 'Normalerweise hält der Unterdruck im Pleuraspalt die Lunge an der Brustwand. Gelangt Luft in den Spalt, folgt die Lunge ihrer eigenen Rückstellkraft und kollabiert. Beim Spannungspneumothorax wirkt ein Ventil: Mit jedem Atemzug kommt Luft hinzu und entweicht nicht mehr, der Druck verdrängt Mediastinum und Hohlvenen, der venöse Rückstrom bricht ein.',
    klinik: 'Plötzlicher Schmerz, Atemnot, einseitig fehlendes Atemgeräusch, hypersonorer Klopfschall. Beim Spannungspneumothorax zusätzlich gestaute Halsvenen und Kreislaufversagen: sofortige Entlastung vor jeder Überdruckbeatmung.',
    quelle: 'polytrauma, nfs',
    teile: [{ muster: / lung$/, groesse: -0.42, farbe: '#c08d87' }],
  },
  {
    id: 'zirrhose', titel: 'Leberzirrhose', organ: 'Leber',
    sicht: 'Die Leber ist im Endstadium verkleinert und höckerig, im Modell kleiner und blasser dargestellt. Die Milz ist vergrößert.',
    patho: 'Chronische Schädigung führt zu Untergang von Leberzellen, Bindegewebsumbau und Regeneratknoten. Der Blutfluss durch die Sinusoide wird behindert, der Druck in der Pfortader steigt (portale Hypertension). Umgehungskreisläufe öffnen sich: Ösophagusvarizen, Caput medusae, Hämorrhoidalplexus. Die Syntheseleistung fällt ab (Albumin, Gerinnungsfaktoren), Ammoniak wird schlechter entgiftet.',
    klinik: 'Aszites, Ikterus, Gerinnungsstörung, hepatische Enzephalopathie, lebensbedrohliche Varizenblutung.',
    quelle: 'herold, patho',
    teile: [{ muster: /liver/, groesse: -0.1, farbe: '#8a5a3c' }, { muster: /spleen/, groesse: 0.35 }],
  },
  {
    id: 'hydronephrose', titel: 'Harnstau (Hydronephrose) links', organ: 'Niere',
    sicht: 'Die linke Niere ist vergrößert, das Nierenbecken aufgeweitet; der Harnleiter ist oberhalb des Hindernisses erweitert.',
    patho: 'Ein Abflusshindernis, meist ein Stein, staut den Urin zurück. Der Druck im Nierenbecken steigt und überträgt sich auf die Tubuli: Die treibende Druckdifferenz der Filtration sinkt, die GFR fällt. Hält der Stau an, atrophiert das Nierenparenchym; bei zusätzlicher Infektion droht eine Urosepsis.',
    klinik: 'Kolikartiger Flankenschmerz mit Ausstrahlung in die Leiste, Übelkeit, Makrohämaturie. Fieber plus Harnstau ist ein urologischer Notfall.',
    quelle: 'herold, kdigo',
    teile: [{ muster: /kidney/, groesse: 0.28, farbe: '#a6584c' }, { muster: /ureter/, groesse: 0.5 }],
  },
  {
    id: 'struma', titel: 'Struma (Kropf)', organ: 'Schilddrüse',
    sicht: 'Die Schilddrüse ist deutlich vergrößert und kann die Luftröhre einengen oder verlagern.',
    patho: 'Jodmangel oder eine Stimulation durch TSH lässt die Follikelzellen wachsen (Hyperplasie) und Kolloid speichern. Die Drüse vergrößert sich, um trotz Mangels genug Hormon zu bilden. Über Jahre entstehen Knoten, die autonom Hormon produzieren können.',
    klinik: 'Druckgefühl, Schluckbeschwerden, Luftnot bei Einengung der Trachea, Heiserkeit bei Druck auf den Nervus laryngeus recurrens. Bei Autonomie Gefahr der thyreotoxischen Krise nach Jodgabe, etwa durch Kontrastmittel.',
    quelle: 'herold',
    teile: [{ muster: /schilddruese/, groesse: 0.9, farbe: '#b4564a' }],
  },
  {
    id: 'splenomegalie', titel: 'Milzvergrößerung', organ: 'Milz',
    sicht: 'Die Milz überragt den Rippenbogen und wird tastbar.',
    patho: 'Stauung bei portaler Hypertension, gesteigerter Abbau von Blutzellen, Infektionen oder Blutbildungsstörungen lassen die Milz wachsen. Mit der Größe steigt der Blutgehalt: Eine große Milz kann erhebliche Mengen Blut speichern und Blutzellen vermehrt abfangen (Hypersplenismus).',
    klinik: 'Druckgefühl links, frühes Sättigungsgefühl. Wichtig im Trauma: Die vergrößerte Milz reißt leichter, eine Milzruptur kann innerhalb von Minuten zu schwerem Blutverlust führen (zweizeitig auch Stunden später).',
    quelle: 'herold, polytrauma',
    teile: [{ muster: /spleen/, groesse: 0.75, farbe: '#6d2f45' }],
  },
];

export function wendeAn(p: Veraenderung, alle: Struktur[]): { anim: Map<string, Bewegt>; farben: Map<string, string>; ids: string[] } {
  const anim = new Map<string, Bewegt>(), farben = new Map<string, string>(), ids: string[] = [];
  for (const t of p.teile) {
    for (const s of alle.filter((x) => t.muster.test(x.k))) {
      if (p.id === 'pneumothorax' && s.s !== 'R') continue;
      if (p.id === 'hydronephrose' && s.s === 'R') continue;
      if (t.groesse) anim.set(s.id, { art: 6, staerke: t.groesse, frequenz: 0 });
      if (t.farbe) farben.set(s.id, t.farbe);
      ids.push(s.id);
    }
  }
  return { anim, farben, ids };
}
