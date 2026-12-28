# Anatomie & Physiologie

Interaktive Lern-App für Anatomie, Physiologie und Notfallmedizin. Läuft vollständig im Browser, ohne Konto und ohne Server: Fortschritt, Notizen und Favoriten bleiben im Speicher des Geräts.

**Die App dient der Ausbildung. Sie ersetzt keine ärztliche Behandlung, keine Einsatzleitlinien und keine Verfahrensanweisungen.**

## Was drin ist

| Bereich | Umfang |
|---|---|
| Lektionen | 21 Module, 73 Lektionen, je mit Aufbau, Lage, Funktion, Blutversorgung, Innervation, Zusammenhängen, Erkrankungen, Klinik, Rettungsdienst, Zusammenfassung |
| Aufgaben | 305 Aufgaben in vier Formen (Multiple Choice mit Erklärung zu jeder Antwort, Lückentext, Reihenfolge, Fehlersuche) plus automatisch erzeugte Begriffsfragen |
| 3D-Körper | 987 Strukturen in sieben Ebenen, drehbar, Ebenen ein- und ausblendbar, Deckkraft, Schnittebene, Beschriftung deutsch oder lateinisch, Suche, Freistellen, Ausblenden |
| Spielarten | Anatomie-Quiz am 3D-Modell, Zuordnen per Ziehen oder Tippen, Multiple Choice, Lückentexte, Reihenfolge, Fehlersuche, Karteikarten, Zeit-Challenge, Prüfungsmodus, Abschlussprüfungen |
| Simulationen | 12 Modelle mit Reglern, Diagramm, Tabellenansicht und offengelegten Annahmen |
| Patientensimulator | 14 Fälle mit ABCDE, SAMPLER, OPQRST, GCS und AVPU, Monitor, Zeitdruck, veränderlichen Vitalwerten und ausführlichem Debrief |
| Lexikon | 258 Fachbegriffe mit Definition, Latein, klinischer Relevanz und Querverweisen |
| Lernsteuerung | Wiederholung mit wachsenden Abständen, Fähigkeitsschätzung je Modul, Empfehlungen, Lernplan bis zum Prüfungstermin, Tagesziel, Serie, XP, Rang, 14 Abzeichen, Statistik |
| Klinik und Diagnostik | EKG-Trainer, Labor mit 55 Werten und 8 Fallkonstellationen, Pharmakologie-Labor mit 18 Wirkstoffen, Histologie mit 18 Geweben, Schnittbild-Labor in drei Ebenen, virtuelles Krankenhaus mit 15 Fällen aus 15 Fachabteilungen |
| Animationen | 14 berechnete Bewegungsabläufe (Herzzyklus, Kreislauf, Atemmechanik, Gasaustausch, Sarkomer, Gelenk, Peristaltik, Nierenfiltration, Aktionspotenzial, Synapse, Gerinnung, Immunreaktion, Wundheilung, Hormonregelkreis), anhaltbar, verlangsambar, Phase für Phase |
| Reisen durch den Körper | 6 geführte Wege vom Organ bis zum Molekül, mit Zwischenfragen |
| Prüfungen | schriftlich, praktisch an vier Stationen, mündlich mit virtuellem Prüfer (Spracheingabe oder Text), Karriereweg mit sieben Stufen |
| Fachsprache | 104 Vorsilben, Wortstämme und Endungen; Begriffe werden in ihre Bausteine zerlegt, mit Übung und Sprachausgabe |
| Wissensnetz und Tafel | Modulgraph mit Voraussetzungen und eigenen Verbindungen, freie Zeichenfläche mit Notizzetteln |
| Eigene Unterlagen | .txt, .md, .docx, .pptx und PDF einlesen, daraus Karteikarten vorschlagen (maschinell erzeugt, fachlich ungeprüft) |
| Duell | zwei Personen an einem Gerät, zehn Runden, Punkte für Richtigkeit und Tempo |
| Lernbegleiter | freie Fragen, Erklärungen, Abfragen und Lernpläne, sofern die Umgebung ein Sprachmodell bereitstellt |

Fünf Lernstufen (Anfänger, Sanitätshelfer, Rettungssanitäter, Notfallsanitäter, Medizinstudium) steuern, welche Vertiefungen und Aufgaben erscheinen.

## Entwickeln

```bash
npm install
npm run inhalte   # content/ → public/daten/*.json, mit Validierung
npm run dev       # Entwicklungsserver
npm run pruefen   # Tests der Lernlogik, der Modelle und der Inhalte
npm run build     # Inhalte, Typprüfung, Produktionsbau nach dist/
```

Weitere Skripte, die nur bei Änderungen am Modell oder an den Bildern nötig sind:

```bash
npm run modell <pfad-zu-BodyParts3D_data>   # erzeugt public/modell/*.json und public/daten/anatomie.json
npm run bilder                              # rendert public/bilder/*.webp (benötigt laufenden Dev-Server auf Port 5199)
```

## Aufbau

```
content/            Inhalte als Textdateien (Quelle der Wahrheit)
  module/*.txt      21 Module mit Lektionen, Begriffen und Aufgaben
  quellen.txt       Quellenverzeichnis
scripts/            Bau- und Prüfskripte (Inhalte, 3D-Modell, Illustrationen, Tests)
src/
  lib/              Typen, Datenzugriff, Speicher, Lernlogik (reine Funktionen)
  modell/           3D-Darstellung auf three.js
  views/            Seiten: Start, Lernen, Körper, Üben, Klinik, Lexikon, Statistik,
                    Animationen, Reisen, Prüfungen, Karriere, Fachsprache, Wissensnetz,
                    Tafel, eigene Unterlagen, Duell, Lernbegleiter
  anim/             14 berechnete Animationen als reine Funktionen über die Zykluszeit
  reise/            geführte Wege durch den Körper
  pruefung/         mündliche Prüfung, Fachsprache (Zerlegung von Begriffen)
  sim/              Simulationen mit Diagrammbausteinen
  patient/          Patientensimulator: Fälle, Maßnahmen, Oberfläche
  schemata.tsx      15 beschriftete SVG-Lehrzeichnungen
public/
  daten/            erzeugte JSON-Dateien
  modell/           gepackte Geometrie der Gewebeebenen
  bilder/           gerenderte Illustrationen
```

### Format der Inhaltsdateien

```
# modulId | Titel | Latein | bild | Gruppe | vorausgesetzte Module | Quellenschlüssel
Einleitungstext des Moduls

## lektionId | Titel | Stufe | Minuten | bild | 3D-Auswahl | vorausgesetzte Lektionen
Einleitungstext der Lektion

@a Aufbau   @l Lage   @f Funktion   @b Blutversorgung   @n Innervation
@z Zusammenhänge   @k Erkrankungen   @c Klinik   @r Rettungsdienst   @s Zusammenfassung
@t Begriffe   @q Aufgaben

- Listenpunkt            **fett**, _lateinisch_
4| Nur ab Stufe 4        N Normwert mit Hinweis       ! Warnhinweis
Fach|Deutsch|Latein|Definition|Klinik                      (unter @t)
? 2 Frage                                                  (Multiple Choice)
+ richtige Antwort :: Erklärung
- falsche Antwort :: Erklärung
L 2 Satz mit [[Lösung/Alternative]] :: Erklärung            (Lückentext)
R 3 Titel :: erst > dann > zuletzt :: Erklärung             (Reihenfolge)
X 2 Falsche Aussage :: Berichtigung :: Erklärung            (Fehlersuche)
```

`npm run inhalte` prüft dabei unter anderem: Pflichtabschnitte, genau eine richtige Antwort je Multiple-Choice-Frage, vorhandene Bilder und Schemata, bekannte Quellenschlüssel, existierende Voraussetzungen, eindeutige Begriffe und eine Mindestzahl an Aufgaben je Lektion.

## Qualität und Grenzen

* Inhalte wurden mit KI-Unterstützung auf Grundlage etablierten Lehrbuchwissens erstellt. Einzelne Leitlinienpunkte (Reanimation ERC 2025, Sepsis SSC 2026, Status epilepticus, COPD GOLD 2026, Polytrauma) wurden gegen die aktuellen Quellen geprüft. **Eine fachärztliche Durchsicht hat nicht stattgefunden.**
* Normwerte gelten für gesunde Erwachsene und schwanken nach Alter, Methode und Labor. Vereinfachungen sind in der App gekennzeichnet.
* Simulationen rechnen mit bewusst einfachen Modellen; die Annahmen stehen bei jeder Simulation.
* Das 3D-Modell beruht auf einem männlichen Körper. Weibliche Geschlechtsorgane sind als Schema dargestellt. Gefäße und Nerven der Gliedmaßen, Rückenmark, Schilddrüse und Lymphbahnen sind schematisch ergänzt und am Eintrag gekennzeichnet.
* Maßnahmen im Patientensimulator sind mit der üblichen Mindestqualifikation versehen. Verbindlich sind die Vorgaben des jeweiligen Rettungsdienstbereichs und der ärztlichen Leitung.
* Über „Fehler melden“ lässt sich zu jeder Lektion, Aufgabe und Struktur ein Hinweis festhalten und als GitHub-Issue weitergeben.
* Schnittbilder, EKG-Streifen und Mikroskopbilder sind **im Browser berechnet beziehungsweise schematisch gezeichnet**. Es sind keine Aufnahmen von Patientinnen und Patienten und keine Präparatfotos; die Seiten sagen das jeweils selbst.
* Die Zerlegung von Fachbegriffen gleicht Zeichenfolgen mit bekannten Wortbausteinen ab. Sie kennt keine Grammatik und kann bei ungewöhnlichen Wörtern danebenliegen; nicht zugeordnete Teile bleiben sichtbar.
* Die mündliche Prüfung bewertet über Stichwörter und versteht den Sinn der Sätze nicht. Die Spracherkennung stammt vom Browser; in Chrome und Edge wird die Aufnahme beim Hersteller verarbeitet. Die Prüfung lässt sich jederzeit per Texteingabe führen.
* Kartenvorschläge aus eigenen Unterlagen entstehen rein formal aus Satzmustern. Sie sind **nicht fachlich geprüft** und in der Liste dauerhaft so gekennzeichnet. Für eingescannte Seiten und Bilder gibt es keine Texterkennung.
* Der Lernbegleiter nutzt ausschließlich einen Zugang, den die umgebende Plattform bereitstellt. Die Anwendung enthält **keinen API-Schlüssel**; als eigenständige Internetseite bleibt der Bereich abgeschaltet und nennt die Voraussetzungen. Antworten eines Sprachmodells sind nicht fachlich geprüft.
* Die sieben Stufen des Karrierewegs gelten nur innerhalb der Anwendung. Sie sind **keine Berufsqualifikation** und kein Nachweis gegenüber Dritten.
* Das Duell wird an einem Gerät gespielt. Ein Spiel über das Netz, gemeinsame Ranglisten und das Synchronisieren zwischen Geräten sind **nicht enthalten**: Dafür wäre ein Server nötig, der Spielstände vermittelt und Konten verwaltet. Die Anwendung speichert bewusst alles nur lokal; ein Umzug geht über die Sicherung im Profil.

## Lizenzen und Quellen

Das 3D-Modell stammt aus **BodyParts3D, © The Database Center for Life Science licensed under [CC Attribution-Share Alike 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)** (Mitsuhashi N et al., *BodyParts3D: 3D structure database for anatomical concepts*, Nucleic Acids Research 2009;37:D782–D785, [doi:10.1093/nar/gkn613](https://doi.org/10.1093/nar/gkn613)). Die Geometrie wurde vereinfacht, zusammengefasst, eingefärbt, deutsch und lateinisch benannt und um schematische Strukturen ergänzt. **Das bearbeitete Modell in `public/modell/`, `public/daten/anatomie.json` und alle daraus gerenderten Bilder in `public/bilder/` stehen unter derselben Lizenz CC BY-SA 2.1 JP.**

PDF-Dateien liest [pdf.js](https://mozilla.github.io/pdf.js/) (Apache License 2.0), das erst beim ersten PDF nachgeladen wird.

Schriften: [Literata](https://fonts.google.com/specimen/Literata) und [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), SIL Open Font License 1.1.

Fachliche Grundlage sind die in `content/quellen.txt` genannten Lehrbücher und Leitlinien; sie werden in der App bei jeder Lektion und jedem Fall angezeigt.

## Datenschutz

Es gibt kein Konto, keine Anmeldung und keine Übertragung von Lerndaten. Alles liegt in `localStorage` des Browsers. Eine Sicherung zum Umzug auf ein anderes Gerät erstellt man im Profil als Text.

Eigene Unterlagen werden im Browser gelesen und verlassen das Gerät nicht. Die Spracherkennung der mündlichen Prüfung ist eine Funktion des Browsers; in Chrome und Edge wird die Aufnahme dafür beim Hersteller verarbeitet, weshalb die Seite darauf hinweist und eine Texteingabe anbietet. Der Lernbegleiter sendet die Frage an das Sprachmodell der umgebenden Plattform, zusammen mit der Lernstufe und den Titeln offener Module, aber ohne Namen und ohne sonstige persönliche Angaben.

Offline: Nach dem ersten Laden hält ein Service Worker die Anwendung im Zwischenspeicher, sodass sie ohne Verbindung startet. Innerhalb der Artefakt-Umgebung von claude.ai wird er nicht registriert.
