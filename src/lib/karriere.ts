// Karriereweg: sieben Stufen, die sich allein aus dem tatsächlichen Lernstand ergeben.
// Es sind Stufen innerhalb dieser Anwendung und keine Berufsqualifikation; die
// Namen lehnen sich an Ausbildungsstationen an, weil sie den Umfang gut beschreiben.
import type { Index } from './typen.ts';
import type { Profil } from './lernen.ts';

/** Eine Lektion gilt als abgeschlossen, wenn ihr Wissenscheck mit mindestens 60 Prozent bestanden wurde (wie in lernen.ts) */
const erledigt = (p: Profil, l: string) => (p.bestanden[l] ?? 0) >= 60;

export interface Anforderung { text: string; stand: (p: Profil, ix: Index) => [number, number] }
export interface Stufe { id: string; titel: string; rolle: string; text: string; anforderungen: Anforderung[] }

const lektionen = (p: Profil) => Object.keys(p.bestanden).filter((l) => erledigt(p, l)).length;
const faelle = (p: Profil, pct: number) => Object.values(p.faelle).filter((f) => f.best >= pct).length;
const pruefungen = (p: Profil, pct: number, n = 10) => p.pruefungen.filter((x) => x.pct >= pct && x.n >= n).length;
const art = (p: Profil, a: string, pct = 0) => p.pruefungen.filter((x) => x.art === a && x.pct >= pct).length;
const karten = (p: Profil, tage: number) => Object.values(p.karten).filter((k) => k.i >= tage).length;
const module = (p: Profil, ix: Index) => ix.module.filter((m) => m.lektionen.every((l) => erledigt(p, l.id))).length;

export const STUFEN: Stufe[] = [
  {
    id: 'einstieg', titel: 'Einstieg', rolle: 'Erste Orientierung',
    text: 'Die Sprache der Anatomie und der Aufbau des Körpers im Überblick.',
    anforderungen: [
      { text: '3 Lektionen abschließen', stand: (p) => [lektionen(p), 3] },
      { text: '20 Inhalte mindestens einmal wiederholen', stand: (p) => [Object.values(p.karten).filter((k) => k.w > 0).length, 20] },
    ],
  },
  {
    id: 'helfer', titel: 'Grundlagen', rolle: 'Sanitätshelfer',
    text: 'Zellen, Gewebe, Lage und Richtung sitzen; erste Organsysteme sind bekannt.',
    anforderungen: [
      { text: '12 Lektionen abschließen', stand: (p) => [lektionen(p), 12] },
      { text: '2 Module vollständig abschließen', stand: (p, ix) => [module(p, ix), 2] },
      { text: '30 Inhalte über 5 Tage behalten', stand: (p) => [karten(p, 5), 30] },
    ],
  },
  {
    id: 'rs', titel: 'Organsysteme', rolle: 'Rettungssanitäter',
    text: 'Herz, Kreislauf, Atmung und Nervensystem im Zusammenhang.',
    anforderungen: [
      { text: '25 Lektionen abschließen', stand: (p) => [lektionen(p), 25] },
      { text: '5 Module vollständig abschließen', stand: (p, ix) => [module(p, ix), 5] },
      { text: '6 Simulationen bearbeiten', stand: (p) => [new Set(p.sims.filter((s) => !s.startsWith('anim:'))).size, 6] },
      { text: '2 Patientenfälle mit mindestens 70 % lösen', stand: (p) => [faelle(p, 70), 2] },
    ],
  },
  {
    id: 'nfs', titel: 'Klinisches Denken', rolle: 'Notfallsanitäter',
    text: 'Befunde zusammenführen, Differenzialdiagnosen abwägen, strukturiert handeln.',
    anforderungen: [
      { text: '40 Lektionen abschließen', stand: (p) => [lektionen(p), 40] },
      { text: '6 Patientenfälle mit mindestens 70 % lösen', stand: (p) => [faelle(p, 70), 6] },
      { text: '4 Fälle im virtuellen Krankenhaus abschließen', stand: (p) => [art(p, 'station'), 4] },
      { text: '1 Prüfung mit mindestens 75 % bestehen', stand: (p) => [pruefungen(p, 75), 1] },
    ],
  },
  {
    id: 'diagnostik', titel: 'Diagnostik', rolle: 'Fachweiterbildung',
    text: 'EKG, Labor, Schnittbilder und Mikroskopie sicher einordnen.',
    anforderungen: [
      { text: '55 Lektionen abschließen', stand: (p) => [lektionen(p), 55] },
      { text: '10 Module vollständig abschließen', stand: (p, ix) => [module(p, ix), 10] },
      { text: '1 praktische Prüfung an Stationen bestehen', stand: (p) => [art(p, 'praxis', 70), 1] },
      { text: '8 Animationen ansehen', stand: (p) => [p.sims.filter((s) => s.startsWith('anim:')).length, 8] },
    ],
  },
  {
    id: 'lehre', titel: 'Vertiefung', rolle: 'Praxisanleitung',
    text: 'Erklären können, was man verstanden hat: Fachsprache und mündliche Prüfung.',
    anforderungen: [
      { text: '65 Lektionen abschließen', stand: (p) => [lektionen(p), 65] },
      { text: '2 mündliche Prüfungen mit mindestens 70 % bestehen', stand: (p) => [art(p, 'muendlich', 70), 2] },
      { text: '150 Inhalte über 14 Tage behalten', stand: (p) => [karten(p, 14), 150] },
      { text: '12 Patientenfälle mit mindestens 80 % lösen', stand: (p) => [faelle(p, 80), 12] },
    ],
  },
  {
    id: 'examen', titel: 'Prüfungsreife', rolle: 'Abschluss',
    text: 'Alle Module abgeschlossen, Wissen stabil, Prüfungen sicher bestanden.',
    anforderungen: [
      { text: 'Alle Module vollständig abschließen', stand: (p, ix) => [module(p, ix), ix.module.length] },
      { text: '5 Prüfungen mit mindestens 85 % bestehen', stand: (p) => [pruefungen(p, 85), 5] },
      { text: '300 Inhalte über 21 Tage behalten', stand: (p) => [karten(p, 21), 300] },
      { text: '15 Fälle im virtuellen Krankenhaus abschließen', stand: (p) => [art(p, 'station'), 15] },
    ],
  },
];

export interface StufenStand { stufe: Stufe; erfuellt: boolean; teile: { text: string; ist: number; soll: number }[]; anteil: number }

/** Wertet jede Stufe gegen den echten Lernstand aus. Nichts wird geschätzt. */
export function karriere(p: Profil, ix: Index): { stufen: StufenStand[]; erreicht: number } {
  const stufen = STUFEN.map((stufe) => {
    const teile = stufe.anforderungen.map((a) => { const [ist, soll] = a.stand(p, ix); return { text: a.text, ist: Math.min(ist, soll), soll }; });
    const anteil = teile.reduce((s, t) => s + Math.min(1, t.ist / t.soll), 0) / teile.length;
    return { stufe, teile, erfuellt: teile.every((t) => t.ist >= t.soll), anteil };
  });
  // Erreicht ist die höchste Stufe, bis zu der alle vorherigen erfüllt sind.
  let erreicht = 0;
  for (const s of stufen) { if (!s.erfuellt) break; erreicht++; }
  return { stufen, erreicht };
}
