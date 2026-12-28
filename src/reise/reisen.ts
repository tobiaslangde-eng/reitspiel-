/**
 * Inhalte der Reisen durch den Körper.
 *
 * Jede Station nennt die Ebene (vom ganzen Körper bis zum einzelnen Molekül), eine
 * Bühne (ein vorhandenes Lehrschema oder eine Szene aus szenen.tsx) und den Weg, den
 * das Reiseobjekt darauf nimmt. Die Wege sind schematisch, nicht maßstäblich.
 */
export type Ebene = 'Körper' | 'Organ' | 'Gewebe' | 'Zelle' | 'Molekül';
export interface Frage { q: string; a: string[]; r: number; e: string }
export interface Station {
  titel: string; ebene: Ebene; text: string;
  /** Lehrschema aus schemata.tsx oder Szene aus szenen.tsx */ buehne: string;
  /** Weg des Reiseobjekts im Koordinatensystem 700 × 400 */ weg: string;
  sek: number; frage?: Frage;
}
export interface Reise { id: string; titel: string; held: string; farbe: string; frage: string; modul: string; stufe: number; quellen: string[]; stationen: Station[] }

export const REISEN: Reise[] = [
  {
    id: 'erythrozyt', titel: 'Mit einem roten Blutkörperchen durch den Kreislauf', held: 'Erythrozyt', farbe: '#c1121f',
    frage: 'Welchen Weg nimmt ein rotes Blutkörperchen in zwei Minuten?', modul: 'herz', stufe: 1, quellen: ['physio', 'prometheus'],
    stationen: [
      { titel: 'Rückkehr zum Herzen', ebene: 'Körper', buehne: 'kreislauf', weg: 'M264 330q0-30 30-60t36-90', sek: 9,
        text: 'Du bist ein rotes Blutkörperchen und kommst aus der Muskulatur des Beins zurück. In den Venen ist der Druck niedrig; was dich vorwärts bringt, sind die Muskelpumpe, die Venenklappen und der Sog des Brustkorbs beim Einatmen. Über die untere Hohlvene erreichst du den rechten Vorhof. Dein Sauerstoff ist zu etwa drei Vierteln noch gebunden: Das Gewebe nimmt in Ruhe nur ein Viertel ab.' },
      { titel: 'Durch das rechte Herz', ebene: 'Organ', buehne: 'herz4', weg: 'M278 110V250q0 30 -22 40l-46 10', sek: 10,
        text: 'Im rechten Vorhof sammelst du dich mit dem Blut aus oberer und unterer Hohlvene. Die Trikuspidalklappe öffnet sich in der Diastole, du fließt in die rechte Kammer. Mit der Systole schließt sie, die Pulmonalklappe öffnet, und du wirst in den Lungenkreislauf ausgeworfen. Der Druck dort ist niedrig, etwa 25 zu 10 mmHg: Die rechte Kammer hat eine viel dünnere Wand als die linke.',
        frage: { q: 'Welche Klappe trennt rechten Vorhof und rechte Kammer?', a: ['Trikuspidalklappe', 'Mitralklappe', 'Pulmonalklappe', 'Aortenklappe'], r: 0, e: 'Rechts liegt die dreizipflige Trikuspidalklappe, links die zweizipflige Mitralklappe. Die Taschenklappen (Pulmonal- und Aortenklappe) sitzen an den Ausflussbahnen.' } },
      { titel: 'In der Lungenkapillare', ebene: 'Gewebe', buehne: 'alveole', weg: 'M90 300q130 40 250 0t270-40', sek: 11,
        text: 'Die Lungenarterie verzweigt sich bis zu Kapillaren, die so eng sind, dass du dich verformen musst. Zwischen dir und der Luft liegen nur Kapillarendothel, zwei Basalmembranen und Alveolarepithel, zusammen weniger als ein tausendstel Millimeter. Der Sauerstoffpartialdruck ist in der Alveole hoch und in dir niedrig, also diffundiert Sauerstoff hinein; Kohlendioxid geht den umgekehrten Weg. Nach etwa einem Drittel der Kontaktzeit bist du schon gesättigt, die Reserve zählt bei Belastung.' },
      { titel: 'Hämoglobin lädt auf', ebene: 'Molekül', buehne: 'membran', weg: 'M120 200q120-60 230 0t230 10', sek: 10,
        text: 'In dir stecken etwa 250 Millionen Hämoglobinmoleküle, jedes mit vier Häm-Gruppen und je einem Eisenion. Bindet das erste Sauerstoffmolekül, ändert das Protein seine Form und nimmt die nächsten leichter auf: Das ist die Kooperativität, die der Bindungskurve ihre S-Form gibt. Ein Zellkern fehlt dir, Mitochondrien auch; deine Energie gewinnst du aus Glykolyse, damit du den Sauerstoff nicht selbst verbrauchst.' },
      { titel: 'Durch das linke Herz in die Aorta', ebene: 'Organ', buehne: 'herz4', weg: 'M412 110v70q0 30 0 70t70 50', sek: 9,
        text: 'Über vier Lungenvenen erreichst du den linken Vorhof, passierst die Mitralklappe und landest in der linken Kammer. Sie presst dich mit etwa 120 mmHg in die Aorta. Deren elastische Wand dehnt sich in der Systole und gibt in der Diastole nach: Dieser Windkessel macht aus dem Stoß einen gleichmäßigen Fluss und treibt nebenbei die Durchblutung der Herzkranzgefäße, die hauptsächlich in der Diastole gefüllt werden.' },
      { titel: 'Austausch im Muskel', ebene: 'Gewebe', buehne: 'kapillare', weg: 'M40 130h120q20 0 24 18 10 44 40 44t40-44q4-18 24-18t24 18q10 44 40 44t40-44q4-18 24-18h150', sek: 11,
        text: 'In der arbeitenden Muskulatur sind die Arteriolen weitgestellt und viele Kapillaren geöffnet. Dort ist es wärmer, saurer und das Kohlendioxid ist höher: Alle drei verschieben die Bindungskurve nach rechts, dein Hämoglobin gibt den Sauerstoff leichter ab. Das ist der Bohr-Effekt. Im Austausch nimmst du Kohlendioxid auf, das größtenteils als Bikarbonat weitertransportiert wird.',
        frage: { q: 'Warum gibt Hämoglobin im arbeitenden Muskel mehr Sauerstoff ab?', a: ['Weil Wärme, Säure und CO₂ die Bindungskurve nach rechts verschieben', 'Weil der Blutdruck dort höher ist', 'Weil die Kapillaren enger sind', 'Weil weniger Hämoglobin vorhanden ist'], r: 0, e: 'Bohr-Effekt: Ein niedriger pH, höheres CO₂, Wärme und 2,3-BPG senken die Sauerstoffaffinität. Das Gewebe bekommt genau dort mehr, wo es arbeitet.' } },
      { titel: 'Zurück über das Venensystem', ebene: 'Körper', buehne: 'kreislauf', weg: 'M360 344h-42q-14 0-14-14c0-30 30-42 30-90', sek: 8,
        text: 'Aus den Venolen wirst du in immer größere Venen geschwemmt. Etwa zwei Drittel des gesamten Blutvolumens stehen im Niederdrucksystem: Venen sind der Speicher des Kreislaufs. Ein Umlauf dauert in Ruhe rund eine Minute, unter Belastung deutlich weniger. Dein ganzer Weg endet nicht hier, sondern wiederholt sich rund hunderttausendmal.' },
      { titel: 'Nach 120 Tagen', ebene: 'Zelle', buehne: 'zelle', weg: 'M560 90q-130 40-230 110t-130 140', sek: 9,
        text: 'Nach etwa vier Monaten wird deine Membran starr, du passt nicht mehr durch die engen Sinus der Milz. Makrophagen bauen dich ab: Das Eisen wird wiederverwendet, der Häm-Anteil über Biliverdin zu Bilirubin, das die Leber mit der Galle ausscheidet. Staut sich dieser Weg, wird die Haut gelb. Im Knochenmark entstehen währenddessen rund zwei Millionen neue Erythrozyten pro Sekunde, angetrieben von Erythropoetin aus der Niere.' },
    ],
  },
  {
    id: 'sauerstoff', titel: 'Ein Sauerstoffmolekül von der Luft bis ins Mitochondrium', held: 'O₂', farbe: '#2a6fb0',
    frage: 'Wie kommt Sauerstoff aus der Luft in die Zelle, und wofür wird er dort gebraucht?', modul: 'atmung', stufe: 2, quellen: ['physio', 'biochemie'],
    stationen: [
      { titel: 'Durch die oberen Atemwege', ebene: 'Körper', buehne: 'kreislauf', weg: 'M120 40q80 20 150 20t90 -10', sek: 8,
        text: 'Du bist eines von unzähligen Sauerstoffmolekülen und machst etwa 21 Prozent der eingeatmeten Luft aus. In der Nase wirst du erwärmt, befeuchtet und von Partikeln getrennt. Das kostet Druck: Die Nasenatmung hat einen höheren Widerstand als die Mundatmung, filtert aber besser. Der Rachen ist der gemeinsame Weg von Luft und Speise, der Kehldeckel trennt beim Schlucken.' },
      { titel: 'Verzweigung bis zur Alveole', ebene: 'Organ', buehne: 'alveole', weg: 'M60 80q120 40 200 100t180 80', sek: 9,
        text: 'Nach der Luftröhre folgen rund 23 Teilungsgenerationen. Mit jeder Teilung wird der einzelne Weg enger, die Summe aller Querschnitte aber größer: Deshalb sinkt die Strömungsgeschwindigkeit, und in den letzten Abschnitten bewegst du dich fast nur noch durch Diffusion. Die ersten 150 Milliliter des Atemzugs bleiben im Totraum und nehmen am Gasaustausch gar nicht teil.' },
      { titel: 'Diffusion über die Blut-Luft-Schranke', ebene: 'Gewebe', buehne: 'alveole', weg: 'M240 150q60 60 120 90t160 40', sek: 10,
        text: 'In der Alveole beträgt dein Partialdruck rund 100 mmHg, im ankommenden Blut nur etwa 40. Dieses Gefälle treibt dich durch die etwa 0,5 Mikrometer dünne Schranke. Die Fläche aller Alveolen zusammen entspricht etwa einem halben Tennisfeld. Verdickt sich die Schranke, etwa bei einem Lungenödem, wird zuerst der Sauerstoff knapp: Kohlendioxid diffundiert rund zwanzigmal leichter.',
        frage: { q: 'Was treibt Sauerstoff aus der Alveole ins Blut?', a: ['Der Unterschied der Partialdrücke', 'Eine Pumpe im Alveolarepithel', 'Der Blutdruck in der Kapillare', 'Der Sog des Zwerchfells'], r: 0, e: 'Der Gasaustausch ist reine Diffusion entlang des Partialdruckgefälles. Es gibt keinen aktiven Transport für Sauerstoff in der Lunge.' } },
      { titel: 'Transport im Blut', ebene: 'Molekül', buehne: 'membran', weg: 'M100 260q140 40 260-20t240-40', sek: 9,
        text: 'Nur etwa 1,5 Prozent von dir lösen sich physikalisch im Plasma, der Rest bindet an Hämoglobin. Ein Gramm Hämoglobin trägt rund 1,34 Milliliter Sauerstoff; bei 15 g/dl ergibt das etwa 20 Milliliter je Deziliter Blut. Deshalb sagt die Sättigung allein wenig aus: Bei schwerer Anämie kann sie 100 Prozent betragen, und trotzdem kommt zu wenig Sauerstoff an.' },
      { titel: 'Austritt ins Gewebe', ebene: 'Gewebe', buehne: 'kapillare', weg: 'M40 130h150q30 0 40 40t30 45', sek: 9,
        text: 'In der Kapillare ist der Partialdruck des Gewebes niedrig, oft unter 40 mmHg, in arbeitender Muskulatur noch tiefer. Du löst dich vom Hämoglobin und diffundierst durch Endothel, Interstitium und Zellmembran. Die Strecke ist kurz: Kaum eine Zelle liegt weiter als etwa 0,1 Millimeter von einer Kapillare entfernt. Myoglobin im Muskel nimmt dich zwischendurch auf, weil es eine höhere Affinität hat.' },
      { titel: 'In der Zelle', ebene: 'Zelle', buehne: 'zelle', weg: 'M80 120q140 60 240 70t200-30', sek: 8,
        text: 'Im Zytoplasma läuft die Glykolyse ohne dich ab und liefert je Glukose nur zwei ATP. Für den großen Rest wirst du gebraucht. Dein Ziel sind die Mitochondrien: In einer Herzmuskelzelle machen sie rund ein Drittel des Volumens aus, in anderen Zellen weniger. Fehlst du, schaltet die Zelle auf anaerobe Glykolyse um und produziert Laktat.' },
      { titel: 'Am Ende der Atmungskette', ebene: 'Molekül', buehne: 'energie', weg: 'M90 200q160 50 290 10t230-30', sek: 10,
        text: 'In der inneren Mitochondrienmembran reichen vier Komplexe Elektronen weiter und pumpen dabei Protonen in den Intermembranraum. Du stehst am Ende dieser Kette: Die Cytochrom-c-Oxidase überträgt die Elektronen auf dich, und mit zwei Protonen wirst du zu Wasser. Der Protonengradient treibt die ATP-Synthase. So entstehen pro Glukose rund 30 ATP statt zwei. Blausäure und Kohlenmonoxid greifen genau hier an: Die Zelle erstickt trotz vorhandenen Sauerstoffs.',
        frage: { q: 'Was entsteht am Ende der Atmungskette aus Sauerstoff?', a: ['Wasser', 'Kohlendioxid', 'Laktat', 'Bikarbonat'], r: 0, e: 'Sauerstoff ist der letzte Elektronenakzeptor; mit Protonen entsteht Wasser. Kohlendioxid stammt aus dem Citratzyklus, nicht aus der Atmungskette.' } },
    ],
  },
  {
    id: 'nahrung', titel: 'Ein Butterbrot: der Weg der Nahrung', held: 'Nährstoff', farbe: '#b57a24',
    frage: 'Was passiert mit Brot und Butter zwischen Mund und Zelle?', modul: 'verdauung', stufe: 2, quellen: ['physio', 'prometheus', 'biochemie'],
    stationen: [
      { titel: 'Im Mund', ebene: 'Organ', buehne: 'verdauung', weg: 'M95 62v24', sek: 8,
        text: 'Kauen zerkleinert und vergrößert die Oberfläche, Speichel macht gleitfähig. Die Amylase beginnt sofort, Stärke in kürzere Zuckerketten zu spalten: Deshalb schmeckt lange gekautes Brot süßlich. Fett und Eiweiß bleiben hier noch unverändert. Der Schluckakt läuft nach dem Start unwillkürlich ab und verschließt dabei Kehlkopf und Nasenrachen.' },
      { titel: 'Im Magen', ebene: 'Organ', buehne: 'verdauung', weg: 'M95 152v24', sek: 9,
        text: 'Der Magen speichert, durchmischt und säuert. Bei einem pH um 2 wirkt Pepsin und zerlegt Eiweiße, Krankheitserreger werden weitgehend abgetötet, und die Amylase des Speichels wird inaktiviert. Die eigene Wand schützt sich mit Schleim und Bikarbonat. Fettreiche Mahlzeiten bleiben deutlich länger liegen, weil die Entleerung vom Zwölffingerdarm aus gebremst wird.' },
      { titel: 'Im Zwölffingerdarm', ebene: 'Organ', buehne: 'verdauung', weg: 'M95 242h60', sek: 10,
        text: 'Hier kommen zwei Zuflüsse an: Galle aus der Leber emulgiert das Butterfett zu feinen Tröpfchen, und die Bauchspeicheldrüse liefert Lipase, Amylase, Proteasen und Bikarbonat, das die Säure neutralisiert. Die Enzyme der Bauchspeicheldrüse werden als Vorstufen ausgeschüttet und erst im Darm aktiviert; geschieht das zu früh, verdaut sich das Organ selbst, und es entsteht eine Pankreatitis.',
        frage: { q: 'Wozu dient die Galle bei der Fettverdauung?', a: ['Sie emulgiert Fett zu kleinen Tröpfchen', 'Sie spaltet Fett in Fettsäuren', 'Sie neutralisiert die Magensäure', 'Sie nimmt Fett direkt ins Blut auf'], r: 0, e: 'Gallensäuren sind Emulgatoren: Sie vergrößern die Angriffsfläche für die Lipase, spalten aber selbst nichts.' } },
      { titel: 'An der Dünndarmzotte', ebene: 'Gewebe', buehne: 'zotte', weg: 'M180 96q10 40 8 120t4 110', sek: 11,
        text: 'Falten, Zotten und Mikrovilli vergrößern die Fläche auf etwa 100 Quadratmeter. Glukose wird zusammen mit Natrium in die Zelle geschleust, Aminosäuren ähnlich. Fettsäuren und Monoglyceride gehen durch die Membran, werden in der Zelle wieder zu Fetten zusammengebaut und als Chylomikronen in das Lymphgefäß der Zotte abgegeben. Zucker und Aminosäuren nehmen dagegen den Weg über die Kapillare.' },
      { titel: 'Über die Pfortader zur Leber', ebene: 'Körper', buehne: 'verdauung', weg: 'M300 242h120q50 0 90-50', sek: 10,
        text: 'Das Blut aus dem Darm fließt nicht direkt zum Herzen, sondern erst über die Pfortader in die Leber. Dort wird Glukose zu Glykogen gespeichert, Aminosäuren werden umgebaut, Ammoniak zu Harnstoff entgiftet. Diese erste Passage betrifft auch Medikamente und Alkohol. Fette umgehen die Leber zunächst, weil sie über die Lymphe in den Blutkreislauf gelangen.' },
      { titel: 'Im Dickdarm', ebene: 'Organ', buehne: 'verdauung', weg: 'M95 332h40', sek: 8,
        text: 'Was nicht aufgenommen wurde, erreicht den Dickdarm. Hier werden Wasser und Elektrolyte zurückgewonnen, aus anderthalb Litern Speisebrei wird etwa ein Fünftel davon Stuhl. Billionen Bakterien vergären Ballaststoffe zu kurzkettigen Fettsäuren, die die Schleimhaut ernähren, und bilden Vitamin K. Fällt die Rückgewinnung aus, etwa bei einer Infektion, verliert der Körper rasch Wasser und Salze.' },
      { titel: 'In der Zelle angekommen', ebene: 'Zelle', buehne: 'energie', weg: 'M100 300q160-40 280-60t220-40', sek: 9,
        text: 'Die Glukose aus dem Brot wird mit Hilfe von Insulin in Muskel- und Fettzellen aufgenommen, in der Glykolyse gespalten und über Citratzyklus und Atmungskette zu Kohlendioxid und Wasser abgebaut. Die Fettsäuren der Butter liefern über die Betaoxidation mehr als das Doppelte an Energie pro Gramm. Was gerade nicht gebraucht wird, landet als Glykogen in Leber und Muskel oder als Fett im Fettgewebe.' },
    ],
  },
];

REISEN.push(
  {
    id: 'signal', titel: 'Ein Signal vom Finger ins Gehirn und zurück', held: 'Impuls', farbe: '#6b5b9a',
    frage: 'Wie wird aus einer Berührung ein Gefühl und eine Bewegung?', modul: 'nerven', stufe: 3, quellen: ['physio', 'duus'],
    stationen: [
      { titel: 'Am Rezeptor in der Haut', ebene: 'Gewebe', buehne: 'haut', weg: 'M120 320q40-60 120-80t200-20', sek: 9,
        text: 'Du entstehst, als ein Finger eine heiße Herdplatte berührt. Freie Nervenendigungen mit TRPV1-Kanälen öffnen sich bei Hitze, Natrium strömt ein und das Membranpotenzial steigt. Erst wenn die Schwelle von etwa −55 Millivolt erreicht ist, entsteht ein Aktionspotenzial. Bis dahin ist der Reiz nur ein lokales Rezeptorpotenzial, das stärker wird, je heißer es ist.' },
      { titel: 'Entlang des Axons', ebene: 'Zelle', buehne: 'neuron', weg: 'M80 200q150 0 280 0t260 0', sek: 10,
        text: 'Das Aktionspotenzial läuft nicht wie Strom im Draht, sondern wird an jedem Schnürring neu gebildet: saltatorische Erregungsleitung. Dicke, myelinisierte Fasern leiten bis zu 120 Meter pro Sekunde, dünne, marklose nur etwa einen. Deshalb kommt der helle, genau lokalisierte erste Schmerz vor dem dumpfen zweiten. Die Stärke des Reizes steckt nicht in der Höhe des Impulses, sondern in seiner Frequenz.',
        frage: { q: 'Wie wird die Stärke eines Reizes im Nerv verschlüsselt?', a: ['Durch die Frequenz der Aktionspotenziale', 'Durch die Höhe des Aktionspotenzials', 'Durch die Breite der Faser', 'Durch die Richtung der Leitung'], r: 0, e: 'Ein Aktionspotenzial folgt dem Alles-oder-nichts-Prinzip. Codiert wird über die Frequenz und über die Zahl erregter Fasern.' } },
      { titel: 'Umschaltung im Rückenmark', ebene: 'Organ', buehne: 'bahn', weg: 'M120 300q0-60 130-60t46 0', sek: 10,
        text: 'Das Zellkörperchen deines ersten Neurons liegt im Spinalganglion, der Fortsatz zieht über die Hinterwurzel ins Hinterhorn. Dort geschieht zweierlei: Du wirst auf das zweite Neuron umgeschaltet, das auf die Gegenseite kreuzt und nach oben zieht; gleichzeitig läuft über wenige Synapsen ein Reflexbogen zum Vorderhorn. Die Hand zuckt zurück, bevor das Gehirn überhaupt Bescheid weiß.' },
      { titel: 'Über Thalamus zur Rinde', ebene: 'Organ', buehne: 'bahn', weg: 'M296 240q120-10 180-70t124-60', sek: 9,
        text: 'Die Bahn für Schmerz und Temperatur, der Tractus spinothalamicus, endet im Thalamus. Er ist das Tor zum Bewusstsein und filtert, was weitergereicht wird. Von dort geht es in den Gyrus postcentralis, wo der Körper als Homunkulus abgebildet ist: Finger und Lippen nehmen viel Fläche ein, der Rücken wenig. Erst hier wird aus dem Impuls eine bewusste Empfindung mit Ort und Qualität.' },
      { titel: 'Die motorische Antwort', ebene: 'Organ', buehne: 'bahn', weg: 'M600 110q-120 40-180 100t-150 150', sek: 9,
        text: 'Aus dem Gyrus praecentralis zieht die Pyramidenbahn abwärts, kreuzt in der Medulla oblongata auf die Gegenseite und erreicht das Vorderhorn. Deshalb lähmt ein Schlaganfall in der linken Hemisphäre die rechte Körperhälfte. Das zweite motorische Neuron zieht als peripherer Nerv zum Muskel. Fällt das erste aus, steigt der Tonus; fällt das zweite aus, wird der Muskel schlaff und schwindet.' },
      { titel: 'An der Synapse zum Muskel', ebene: 'Molekül', buehne: 'neuron', weg: 'M400 200q90 20 160 20t60-20', sek: 10,
        text: 'An der motorischen Endplatte öffnet das Aktionspotenzial Calciumkanäle, Vesikel verschmelzen mit der Membran und schütten Acetylcholin aus. Es bindet an nikotinische Rezeptoren, Natrium strömt ein, und im Muskel läuft ein eigenes Aktionspotenzial los. Die Acetylcholinesterase baut den Botenstoff sofort wieder ab. Genau hier greifen Muskelrelaxanzien an, und hier blockieren Organophosphate den Abbau: Die Endplatte bleibt dauererregt.',
        frage: { q: 'Welcher Botenstoff wirkt an der motorischen Endplatte?', a: ['Acetylcholin', 'Noradrenalin', 'Dopamin', 'GABA'], r: 0, e: 'Die neuromuskuläre Übertragung läuft über Acetylcholin an nikotinischen Rezeptoren. Noradrenalin wirkt sympathisch an glatter Muskulatur und am Herzen.' } },
    ],
  },
  {
    id: 'medikament', titel: 'Eine Tablette: der Weg eines Medikaments', held: 'Wirkstoff', farbe: '#2f8f6f',
    frage: 'Was geschieht zwischen Schlucken und Wirkung?', modul: 'pharma', stufe: 3, quellen: ['pharma', 'physio'],
    stationen: [
      { titel: 'Zerfall und Auflösung', ebene: 'Organ', buehne: 'verdauung', weg: 'M95 152v30', sek: 8,
        text: 'Eine Tablette muss erst zerfallen und sich lösen, bevor überhaupt etwas aufgenommen werden kann. Im Magen wird kaum resorbiert, er ist vor allem Durchgang. Eine magensaftresistente Hülle schützt empfindliche Wirkstoffe und verzögert den Wirkbeginn; eine zerkaute Retardtablette gibt dagegen auf einen Schlag die ganze Menge frei, die über Stunden gedacht war.' },
      { titel: 'Aufnahme im Dünndarm', ebene: 'Gewebe', buehne: 'zotte', weg: 'M180 110q6 60 8 120t0 100', sek: 9,
        text: 'Die große Oberfläche des Dünndarms ist der Hauptort der Resorption. Kleine, fettlösliche und ungeladene Moleküle kommen leicht durch die Membran, geladene schlechter. Deshalb beeinflusst der pH-Wert die Aufnahme schwacher Säuren und Basen. Nahrung kann bremsen oder fördern, manche Transporter werden von Grapefruitsaft gehemmt.' },
      { titel: 'Erste Leberpassage', ebene: 'Organ', buehne: 'verdauung', weg: 'M300 242h120q50 0 90-50', sek: 10,
        text: 'Über die Pfortader geht alles zuerst durch die Leber. Was dort sofort abgebaut wird, erreicht den Kreislauf nie: Das ist der First-Pass-Effekt, der die Bioverfügbarkeit bestimmt. Bei manchen Wirkstoffen bleiben nur wenige Prozent übrig, deshalb sind orale Dosen oft um ein Vielfaches höher als intravenöse. Buccale, rektale und intravenöse Gabe umgehen diese Passage ganz oder teilweise.',
        frage: { q: 'Was beschreibt der First-Pass-Effekt?', a: ['Den Abbau in der Leber vor Erreichen des Kreislaufs', 'Die erste Dosis einer Therapie', 'Die Aufnahme über die Mundschleimhaut', 'Die Ausscheidung über die Niere'], r: 0, e: 'Alles aus dem Darm fließt über die Pfortader zur Leber. Ein hoher First-Pass-Effekt senkt die Bioverfügbarkeit und erklärt große Unterschiede zwischen oraler und intravenöser Dosis.' } },
      { titel: 'Verteilung im Körper', ebene: 'Körper', buehne: 'verteilung', weg: 'M100 196h150q60 0 100-110', sek: 9,
        text: 'Im Blut bindet ein Teil an Albumin; nur der freie Anteil wirkt und wird ausgeschieden. Wie weit sich ein Stoff verteilt, beschreibt das Verteilungsvolumen: Fettlösliche Stoffe verschwinden in Fett und Gewebe und haben Werte weit über dem Körpervolumen, wasserlösliche bleiben eher im Blut. Entzündetes Gewebe, schlechte Durchblutung im Schock und die Blut-Hirn-Schranke verändern das Bild erheblich.' },
      { titel: 'Am Rezeptor', ebene: 'Molekül', buehne: 'pharma', weg: 'M90 230q160-40 290-20t230 10', sek: 10,
        text: 'Am Wirkort bindet der Stoff an ein Zielmolekül, meist einen Rezeptor, einen Ionenkanal oder ein Enzym. Ein Agonist löst die Wirkung aus, ein Antagonist besetzt nur den Platz. Die Affinität entscheidet, wie fest gebunden wird, die intrinsische Aktivität, wie stark die Antwort ausfällt. Nebenwirkungen entstehen meist dort, wo dasselbe Zielmolekül in anderen Organen sitzt.' },
      { titel: 'Abbau und Ausscheidung', ebene: 'Organ', buehne: 'nephron', weg: 'M120 120q120 60 220 120t200 80', sek: 10,
        text: 'In der Leber machen Oxidation durch Cytochrom-P450-Enzyme und anschließende Kopplung an Glucuronsäure den Stoff wasserlöslich. Die Niere filtriert ihn, scheidet aktiv aus und nimmt teilweise zurück. Die Halbwertszeit sagt, wie lange die Hälfte braucht; nach vier bis fünf Halbwertszeiten ist ein Stoff praktisch verschwunden oder bei regelmäßiger Gabe der Spiegel eingependelt. Bei Nierenschwäche verlängert sich das, und dieselbe Dosis wird zur Überdosis.' },
    ],
  },
  {
    id: 'immunzelle', titel: 'Eine Abwehrzelle an einer Wunde', held: 'Granulozyt', farbe: '#4a5568',
    frage: 'Was läuft nach einer Schnittverletzung in den ersten Stunden ab?', modul: 'immun', stufe: 2, quellen: ['physio', 'herold'],
    stationen: [
      { titel: 'Die Verletzung', ebene: 'Gewebe', buehne: 'wunde', weg: 'M300 60l40 70-40 60', sek: 8,
        text: 'Ein Schnitt eröffnet Gefäße. Innerhalb von Sekunden verengen sie sich, Thrombozyten haften an freigelegtem Kollagen, werden aktiviert und bilden einen ersten Pfropf. Parallel startet die plasmatische Gerinnung und spannt ein Fibrinnetz darüber. Erst das macht den Verschluss stabil. Mit den Keimen der Haut ist jetzt eine offene Tür entstanden.' },
      { titel: 'Entzündung beginnt', ebene: 'Gewebe', buehne: 'wunde', weg: 'M300 190q-80 60-150 100t0 10', sek: 9,
        text: 'Mastzellen und Gewebemakrophagen schütten Histamin, Prostaglandine und Zytokine aus. Die Gefäße werden weit und durchlässiger: Das erklärt Rötung, Wärme und Schwellung. Mediatoren senken die Reizschwelle der Nozizeptoren, deshalb schmerzt es. Diese fünf Zeichen sind keine Panne, sondern die Voraussetzung dafür, dass Abwehrzellen und Eiweiße den Ort überhaupt erreichen.',
        frage: { q: 'Warum schwillt entzündetes Gewebe an?', a: ['Weil die Gefäße durchlässiger werden und Flüssigkeit austritt', 'Weil die Zellen sich teilen', 'Weil der Blutdruck im ganzen Körper steigt', 'Weil Lymphgefäße sich verschließen'], r: 0, e: 'Histamin und andere Mediatoren erhöhen die Permeabilität der Kapillaren. Plasma tritt ins Interstitium aus, es entsteht das Ödem.' } },
      { titel: 'Durch die Gefäßwand', ebene: 'Zelle', buehne: 'wunde', weg: 'M520 300q-100 0-180-10t-40-80', sek: 10,
        text: 'Du bist ein neutrophiler Granulozyt und rollst am entzündeten Endothel entlang, gebremst von Selektinen. Integrine lassen dich fest haften, dann zwängst du dich zwischen den Endothelzellen hindurch: Diapedese. Entlang eines Gradienten aus bakteriellen Bruchstücken und Komplementfaktoren wanderst du zur Wunde. Diese Chemotaxis bringt in wenigen Stunden Millionen Zellen an den richtigen Ort.' },
      { titel: 'Fressen und sterben', ebene: 'Zelle', buehne: 'zelle', weg: 'M100 300q120-40 220-60t280-40', sek: 9,
        text: 'Opsonine aus Antikörpern und Komplement markieren die Bakterien, du nimmst sie auf und verschmilzt das Phagosom mit Lysosomen. Sauerstoffradikale und Enzyme töten den Keim. Nach wenigen Stunden bist du selbst erschöpft; abgestorbene Granulozyten, Bakterien und Gewebereste bilden den Eiter. Makrophagen räumen auf und geben die Signale für den Umbau weiter.' },
      { titel: 'Im Lymphknoten', ebene: 'Organ', buehne: 'immun', weg: 'M100 200q150 20 280 0t220-20', sek: 10,
        text: 'Dendritische Zellen nehmen Antigene auf und wandern in den regionalen Lymphknoten. Dort präsentieren sie das Bruchstück auf MHC-Molekülen den T-Zellen. Passende Klone vermehren sich, T-Helferzellen aktivieren B-Zellen, die zu Plasmazellen werden und Antikörper bilden. Deshalb ist der Lymphknoten bei einer Infektion geschwollen und druckempfindlich: Er arbeitet.' },
      { titel: 'Heilung und Gedächtnis', ebene: 'Gewebe', buehne: 'wunde', weg: 'M150 300q80-60 150-100t200 -80', sek: 9,
        text: 'Fibroblasten bilden Kollagen, neue Kapillaren sprossen ein, die Wundränder ziehen sich zusammen. Nach Tagen schließt sich die Oberfläche, nach Wochen gewinnt die Narbe an Festigkeit, bleibt aber schwächer als unverletzte Haut. Gedächtniszellen bleiben zurück: Beim nächsten Kontakt mit demselben Erreger ist die Antwort schneller und stärker. Genau darauf beruht die Impfung.' },
    ],
  },
);
