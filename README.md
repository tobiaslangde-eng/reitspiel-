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
  views/            Seiten: Start, Lernen, Körper, Üben, Lexikon, Statistik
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

## Lizenzen und Quellen

Das 3D-Modell stammt aus **BodyParts3D, © The Database Center for Life Science licensed under [CC Attribution-Share Alike 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)** (Mitsuhashi N et al., *BodyParts3D: 3D structure database for anatomical concepts*, Nucleic Acids Research 2009;37:D782–D785, [doi:10.1093/nar/gkn613](https://doi.org/10.1093/nar/gkn613)). Die Geometrie wurde vereinfacht, zusammengefasst, eingefärbt, deutsch und lateinisch benannt und um schematische Strukturen ergänzt. **Das bearbeitete Modell in `public/modell/`, `public/daten/anatomie.json` und alle daraus gerenderten Bilder in `public/bilder/` stehen unter derselben Lizenz CC BY-SA 2.1 JP.**

Schriften: [Literata](https://fonts.google.com/specimen/Literata) und [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), SIL Open Font License 1.1.

Fachliche Grundlage sind die in `content/quellen.txt` genannten Lehrbücher und Leitlinien; sie werden in der App bei jeder Lektion und jedem Fall angezeigt.

## Datenschutz

Es gibt kein Konto, keine Anmeldung und keine Übertragung von Lerndaten. Alles liegt in `localStorage` des Browsers. Eine Sicherung zum Umzug auf ein anderes Gerät erstellt man im Profil als Text.
