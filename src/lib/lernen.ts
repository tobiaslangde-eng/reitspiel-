// Reine Lernlogik ohne DOM: Wiederholungsabstände, Fähigkeitsschätzung, Empfehlungen, Plan, Abzeichen.
import type { Begriff, Frage, Index, LektionKurz, Modul } from './typen.ts';

export type Note = 0 | 1 | 2 | 3; // nochmal, schwer, gut, leicht
/** Wiederholungskarte. f: fällig (Tag), i: Abstand in Tagen, e: Leichtigkeit, w: Wiederholungen in Folge, l: Vergessen, t: zuletzt */
export interface Karte { f: string; i: number; e: number; w: number; l: number; t: string }
export interface TagesLog { xp: number; r: number; x: number; min: number; wdh: number }
export interface Versuch { id: string; m: string; r: boolean; d: string; o: string }
export interface Pruefung { d: string; art: string; titel: string; pct: number; n: number; sek: number; m: Record<string, [number, number]> }
export interface Meldung { d: string; ort: string; text: string }
export interface Profil {
  id: string; name: string; stufe: number; ziel: number; erstellt: string; frei: boolean; pruefung: { datum: string; module: string[] } | null;
  gelesen: Record<string, string>; bestanden: Record<string, number>; karten: Record<string, Karte>; elo: Record<string, { r: number; n: number }>;
  log: Record<string, TagesLog>; versuche: Versuch[]; favoriten: string[]; notizen: Record<string, string>; marken: Record<string, string[]>; abzeichen: Record<string, string>;
  rekorde: Record<string, number>; pruefungen: Pruefung[]; faelle: Record<string, { best: number; n: number; d: string }>; frei_test: string[]; tagesaufgabe: Record<string, number>;
  meldungen: Meldung[]; sims: string[]; reisen: string[]; netz: { v: string; z: string; t: string }[]; eigene: { id: string; frage: string; antwort: string; quelle: string; d: string }[]; tafel: { striche: { f: string; b: number; d: string }[]; zettel: { x: number; y: number; t: string; f: string }[] }; gesehen: string[]; zuletzt: string; xp: number;
}
export const STUFEN = ['', 'Anfänger', 'Sanitätshelfer', 'Rettungssanitäter', 'Notfallsanitäter', 'Medizinstudium'];
export const tag = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ausTag = (t: string) => { const [a, b, c] = t.split('-').map(Number); return new Date(a, b - 1, c, 12); };
export const plusTage = (t: string, n: number) => { const d = ausTag(t); d.setDate(d.getDate() + n); return tag(d); };
export const tageZwischen = (a: string, b: string) => Math.round((ausTag(b).getTime() - ausTag(a).getTime()) / 864e5);

export const neuesProfil = (name: string, stufe: number, ziel: number): Profil => ({
  id: Math.random().toString(36).slice(2, 10), name, stufe, ziel, erstellt: tag(), frei: stufe >= 3, pruefung: null, gelesen: {}, bestanden: {}, karten: {}, elo: {}, log: {}, versuche: [], favoriten: [], notizen: {}, marken: {},
  abzeichen: {}, rekorde: {}, pruefungen: [], faelle: {}, frei_test: [], tagesaufgabe: {}, meldungen: [], sims: [], reisen: [], netz: [], eigene: [], tafel: { striche: [], zettel: [] }, gesehen: [], zuletzt: '', xp: 0,
});

/** Nächster Abstand nach dem SM-2-Prinzip mit vier Bewertungen */
export function plane(k: Karte | undefined, note: Note, heute = tag()): Karte {
  const e0 = k?.e ?? 2.5, w0 = k?.w ?? 0, i0 = k?.i ?? 0;
  if (note === 0) return { f: plusTage(heute, 1), i: 1, e: Math.max(1.3, e0 - 0.2), w: 0, l: (k?.l ?? 0) + (k ? 1 : 0), t: heute };
  const e = Math.min(3, Math.max(1.3, e0 + [0, -0.15, 0, 0.12][note]));
  // Verspätet und trotzdem gewusst: der tatsächliche Abstand zählt
  const alt = k && w0 > 0 ? Math.max(i0, Math.min(i0 * 2, tageZwischen(k.t, heute))) : 0;
  let i = w0 === 0 ? [0, 1, 2, 4][note] : w0 === 1 ? [0, 3, 5, 8][note] : Math.round(alt * [0, 1.2, e, e * 1.25][note]);
  if (w0 > 1) i = Math.max(i, i0 + 1);
  i = Math.min(365, i);
  return { f: plusTage(heute, i), i, e, w: w0 + 1, l: k?.l ?? 0, t: heute };
}
export const faellig = (p: Profil, praefix: string, heute = tag()) => Object.keys(p.karten).filter((id) => id.startsWith(praefix) && p.karten[id].f <= heute).sort((a, b) => (p.karten[a].f < p.karten[b].f ? -1 : 1));
/** Geschätzte Abrufwahrscheinlichkeit (Potenzkurve), 90 % am Fälligkeitstag */
export const abruf = (k: Karte, heute = tag()) => (k.w === 0 ? 0.35 : 1 / (1 + (Math.max(0, tageZwischen(k.t, heute)) / Math.max(1, k.i)) / 9));
/** 0–1: Wie sicher sitzt eine Karte? Volle Sicherheit erst ab 21 Tagen Abstand. */
export const festigkeit = (k: Karte | undefined, heute = tag()) => (!k || k.w === 0 ? 0 : abruf(k, heute) * Math.min(1, 0.45 + (0.55 * Math.log2(1 + k.i)) / Math.log2(22)));

export const chance = (r: number, st: number) => 1 / (1 + Math.exp(-1.1 * (r - st + 0.8)));
export function neueElo(alt: { r: number; n: number } | undefined, start: number, st: number, richtig: boolean) {
  const a = alt ?? { r: start, n: 0 }, k = Math.max(0.12, 0.5 / Math.sqrt(1 + a.n / 6));
  return { r: Math.min(5.5, Math.max(0.5, a.r + k * ((richtig ? 1 : 0) - chance(a.r, st)))), n: a.n + 1 };
}
const leererTag = (): TagesLog => ({ xp: 0, r: 0, x: 0, min: 0, wdh: 0 });
export interface Eintrag { id: string; m: string; st: number }
/** Verbucht eine Antwort. XP gibt es für Neues und Fälliges, nicht für wiederholtes Klicken. */
export function verbuche(p: Profil, f: Eintrag, richtig: boolean, modus: string, note?: Note, heute = tag()): { p: Profil; xp: number } {
  const alt = p.karten[f.id], faelligJa = !alt || alt.f <= heute, wdh = !!alt && alt.f <= heute;
  const karten = { ...p.karten };
  if (!richtig) karten[f.id] = plane(alt, 0, heute); else if (faelligJa) karten[f.id] = plane(alt, note ?? 2, heute);
  // Heute falsch, danach richtig: bleibt morgen fällig
  const xp = !faelligJa ? 0 : richtig ? (wdh ? 12 : 8) : 2, l = p.log[heute] ?? leererTag();
  return { xp, p: { ...p, karten, xp: p.xp + xp, elo: { ...p.elo, [f.m]: neueElo(p.elo[f.m], p.stufe, f.st, richtig) },
    log: { ...p.log, [heute]: { ...l, xp: l.xp + xp, r: l.r + (richtig ? 1 : 0), x: l.x + (richtig ? 0 : 1), wdh: l.wdh + (wdh ? 1 : 0) } },
    versuche: [...p.versuche, { id: f.id, m: f.m, r: richtig, d: heute, o: modus }].slice(-900) } };
}
export const bonus = (p: Profil, xp: number, heute = tag()): Profil => ({ ...p, xp: p.xp + xp, log: { ...p.log, [heute]: { ...(p.log[heute] ?? leererTag()), xp: (p.log[heute]?.xp ?? 0) + xp } } });
export const minute = (p: Profil, n = 1, heute = tag()): Profil => ({ ...p, log: { ...p.log, [heute]: { ...(p.log[heute] ?? leererTag()), min: (p.log[heute]?.min ?? 0) + n } } });

export const heuteAufgaben = (p: Profil, heute = tag()) => { const l = p.log[heute]; return l ? l.r + l.x : 0; };
/** Lernserie: Tage mit erreichtem Ziel; der laufende Tag bricht sie nicht */
export function serie(p: Profil, heute = tag()) { let n = 0, t = heute; if (heuteAufgaben(p, t) < p.ziel) t = plusTage(t, -1); while (heuteAufgaben(p, t) >= p.ziel) { n++; t = plusTage(t, -1); } return n; }
export function laengsteSerie(p: Profil) { let best = 0, n = 0, vor = ''; for (const t of Object.keys(p.log).filter((t) => heuteAufgaben(p, t) >= p.ziel).sort()) { n = vor && tageZwischen(vor, t) === 1 ? n + 1 : 1; best = Math.max(best, n); vor = t; } return best; }
export const rang = (xp: number) => { const n = Math.floor(Math.sqrt(xp / 60)) + 1; return { n, von: 60 * (n - 1) ** 2, bis: 60 * n ** 2 }; };

export const erledigt = (p: Profil, l: string) => (p.bestanden[l] ?? 0) >= 60;
export const modulAnteil = (p: Profil, m: Modul) => m.lektionen.filter((l) => erledigt(p, l.id)).length / m.lektionen.length;
export const istOffen = (p: Profil, m: Modul, ix: Index) => p.frei || p.frei_test.includes(m.id) || m.vor.every((v) => modulAnteil(p, ix.module.find((x) => x.id === v)!) >= 0.5);
/** Wissensstand eines Moduls (0–1): mittlere Festigkeit aller Aufgaben */
export function wissen(p: Profil, m: Modul, heute = tag()) { if (!m.nf) return 0; let s = 0; for (const l of m.lektionen) for (let i = 1; i <= l.nf; i++) s += festigkeit(p.karten[`${l.id}-${i}`], heute); return s / m.nf; }
export function quote(p: Profil, m: string, letzte = 40) { const v = p.versuche.filter((x) => x.m === m).slice(-letzte); return v.length ? { n: v.length, q: v.filter((x) => x.r).length / v.length } : null; }
export function schwaechen(p: Profil, ix: Index) { return ix.module.map((m) => ({ m, q: quote(p, m.id) })).filter((x) => x.q && x.q.n >= 5 && x.q.q < 0.75).sort((a, b) => a.q!.q - b.q!.q); }
export function staerken(p: Profil, ix: Index) { return ix.module.map((m) => ({ m, q: quote(p, m.id) })).filter((x) => x.q && x.q.n >= 5 && x.q.q >= 0.8).sort((a, b) => b.q!.q - a.q!.q); }

/** Lektionen, die zu Stufe, Voraussetzungen und Prüfungsthemen passen */
export function naechsteLektionen(p: Profil, ix: Index, n = 3): LektionKurz[] {
  const pr = p.pruefung?.module ?? [];
  const offen = ix.module.filter((m) => istOffen(p, m, ix)).flatMap((m, mi) => m.lektionen.filter((l) => !erledigt(p, l.id) && l.st <= Math.max(2, p.stufe)).map((l, li) => ({ l, w: (p.gelesen[l.id] ? -30 : 0) + (pr.includes(m.id) ? -100 : 0) + (p.zuletzt.startsWith(m.id + '-') ? -20 : 0) + (modulAnteil(p, m) > 0 ? -8 : 0) + Math.abs(l.st - Math.min(p.stufe, 3)) * 2 + mi + li * 0.6 })));
  return offen.sort((a, b) => a.w - b.w).slice(0, n).map((x) => x.l);
}
export interface Empfehlung { art: 'wdh' | 'karten' | 'schwach' | 'lektion' | 'pruefung'; titel: string; grund: string; ziel: string }
export function empfehlungen(p: Profil, ix: Index, heute = tag()): Empfehlung[] {
  const r: Empfehlung[] = [], fq = Object.keys(p.karten).filter((id) => p.karten[id].f <= heute && !id.startsWith('b:') && !id.startsWith('s:')).length, fb = faellig(p, 'b:', heute).length;
  if (fq) r.push({ art: 'wdh', titel: `${fq} ${fq === 1 ? 'Aufgabe' : 'Aufgaben'} wiederholen`, grund: 'Heute fällig, bevor du sie vergisst.', ziel: 'spiel-wiederholung' });
  if (fb) r.push({ art: 'karten', titel: `${fb} ${fb === 1 ? 'Karteikarte' : 'Karteikarten'} fällig`, grund: 'Fachbegriffe im passenden Abstand auffrischen.', ziel: 'karten' });
  const s = schwaechen(p, ix)[0]; if (s) r.push({ art: 'schwach', titel: `${s.m.titel} festigen`, grund: `Zuletzt ${Math.round(s.q!.q * 100)} % richtig.`, ziel: `spiel-mc-${s.m.id}` });
  for (const l of naechsteLektionen(p, ix, 2)) r.push({ art: 'lektion', titel: l.titel, grund: p.gelesen[l.id] ? 'Gelesen, Wissenscheck noch offen.' : `Passt zu deiner Stufe, etwa ${l.min} Minuten.`, ziel: `lektion-${l.id}` });
  if (p.pruefung) { const d = tageZwischen(heute, p.pruefung.datum); if (d >= 0 && d <= 21) r.push({ art: 'pruefung', titel: 'Probeprüfung schreiben', grund: d === 0 ? 'Deine Prüfung ist heute.' : `Noch ${d} ${d === 1 ? 'Tag' : 'Tage'} bis zur Prüfung.`, ziel: 'pruefung' }); }
  return r;
}
export interface Plantag { d: string; wdh: number; lektionen: LektionKurz[]; probe: boolean }
/** Lernplan für die nächsten Tage: fällige Wiederholungen plus neue Lektionen passend zu Tagesziel und Prüfungstermin */
export function lernplan(p: Profil, ix: Index, tage = 7, heute = tag()): Plantag[] {
  const frist = p.pruefung ? tageZwischen(heute, p.pruefung.datum) : -1, alle = naechsteLektionen(p, ix, 99);
  const pr = p.pruefung && frist >= 0 ? alle.filter((l) => p.pruefung!.module.includes(l.m)) : [];
  const liste = pr.length ? [...pr, ...alle.filter((l) => !pr.includes(l))] : alle;
  const lernTage = frist > 3 ? frist - 2 : Math.max(1, frist), proTag = pr.length ? Math.max(1, Math.ceil(pr.length / lernTage)) : p.ziel >= 30 ? 2 : 1;
  let z = 0;
  return Array.from({ length: tage }, (_, i) => {
    const d = plusTage(heute, i), wdh = Object.values(p.karten).filter((k) => (i === 0 ? k.f <= d : k.f === d)).length, nach = frist >= 0 && i > frist, kurzVor = frist >= 0 && i <= frist && i > frist - 2;
    const lektionen = kurzVor ? [] : liste.slice(z, (z += nach ? 1 : proTag));
    return { d, wdh, lektionen, probe: frist >= 0 && i <= frist && (i === frist - 1 || i === frist - 4) };
  });
}
/** Wählt n Aufgaben: Fälliges und früher Falsches zuerst, dann passend zur geschätzten Fähigkeit */
export function waehle(p: Profil, fragen: Frage[], n: number, zufall = Math.random, heute = tag()): Frage[] {
  const gewaehlt = fragen.map((f) => { const k = p.karten[f.id], r = p.elo[f.m]?.r ?? p.stufe, faelligJa = k && k.f <= heute; return { f, w: (faelligJa ? -4 - Math.min(2, k.l) : k ? 2.5 : 0) + Math.abs(f.st - r) + zufall() * 1.6 }; }).sort((a, b) => a.w - b.w).slice(0, n).map((x) => x.f);
  return verzahne(gewaehlt);
}
/**
 * Verzahnt eine Aufgabenfolge: Aufeinanderfolgende Aufgaben sollen möglichst aus
 * verschiedenen Modulen und Lektionen stammen. Das Durchmischen der Themen
 * (Interleaving) erschwert das Üben kurzfristig und verbessert das Behalten,
 * weil bei jeder Aufgabe erst das passende Vorgehen abgerufen werden muss.
 * Die Reihenfolge nach Dringlichkeit bleibt so weit wie möglich erhalten.
 */
export function verzahne(fragen: Frage[]): Frage[] {
  // Nach Modul gruppieren, Reihenfolge innerhalb der Gruppe bleibt erhalten.
  const gruppen = new Map<string, Frage[]>();
  for (const f of fragen) gruppen.set(f.m, [...(gruppen.get(f.m) ?? []), f]);
  const raus: Frage[] = [];
  let zuletzt = '';
  while (raus.length < fragen.length) {
    // Aus der größten Gruppe nehmen, die nicht die zuletzt verwendete ist: So
    // bleibt am Ende keine Reihe gleicher Themen übrig.
    const offen = [...gruppen.entries()].filter(([, v]) => v.length);
    const wahl = offen.filter(([m]) => m !== zuletzt).sort((a, b) => b[1].length - a[1].length)[0] ?? offen[0];
    const [m, liste] = wahl;
    const vor = raus[raus.length - 1];
    let i = vor && vor.m === m ? liste.findIndex((f) => f.l !== vor.l) : 0;
    if (i < 0) i = 0;
    raus.push(liste.splice(i, 1)[0]);
    zuletzt = m;
  }
  return raus;
}

export function mische<T>(a: readonly T[], zufall = Math.random): T[] { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
export const samen = (s: string) => { let h = 1779033703; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 3432918353); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
/** Fachbegriff-Frage mit Erklärung für jede Antwort aus dem Lexikon */
export function begriffFrage(b: Begriff, alle: Begriff[], st: number, zufall = Math.random): Frage {
  const nah = mische(alle.filter((x) => x.m === b.m && x.id !== b.id && !b.def.includes(x.fach) && !x.def.includes(b.fach)), zufall), fern = mische(alle.filter((x) => x.m !== b.m), zufall);
  const a = [b, ...[...nah, ...fern].slice(0, 3)];
  return { id: `b:${b.id}`, m: b.m, l: b.l, art: 'mc', st, q: `Welcher Fachbegriff ist gemeint? ${b.def}`, e: b.klinik, a: a.map((x) => ({ t: x.fach, r: x === b, e: x.def })) };
}
export const normiere = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).replace(/[⁺+]/g, '+').replace(/[^a-z0-9+,.%/ -]/g, '').replace(/^(der|die|das|den|dem|ein|eine) /, '').replace(/[\s.-]+/g, ' ').trim();
function abstand(a: string, b: string) { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let v = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, v + (a[i - 1] === b[j - 1] ? 0 : 1)); v = t; } } return d[b.length]; }
/** Vergleicht eine Eingabe; kleine Tippfehler sind bei langen Wörtern erlaubt, bei Zahlen nicht */
export function eingabePasst(e: string, loesungen: string[]) { const x = normiere(e); if (!x) return false; return loesungen.some((l) => { const y = normiere(l); if (x === y) return true; if (/\d/.test(y) || y.length < 6) return false; return abstand(x, y) <= (y.length > 10 ? 2 : 1); }); }

export interface Abzeichen { id: string; titel: string; text: string; zeichen: string; stand: (p: Profil, ix: Index) => [number, number] }
const anzahl = (p: Profil, praefix: (id: string) => boolean, tage: number) => Object.entries(p.karten).filter(([id, k]) => praefix(id) && k.i >= tage).length;
export const ABZEICHEN: Abzeichen[] = [
  { id: 'erster', titel: 'Erste Lektion', text: 'Einen Wissenscheck bestehen', zeichen: 'lektion', stand: (p) => [Object.keys(p.bestanden).filter((l) => erledigt(p, l)).length, 1] },
  { id: 'zehn', titel: 'Solide Basis', text: '10 Lektionen abschließen', zeichen: 'lektion', stand: (p) => [Object.keys(p.bestanden).filter((l) => erledigt(p, l)).length, 10] },
  { id: 'alle', titel: 'Vollständige Anamnese', text: '50 Lektionen abschließen', zeichen: 'lektion', stand: (p) => [Object.keys(p.bestanden).filter((l) => erledigt(p, l)).length, 50] },
  { id: 'gedaechtnis', titel: 'Langzeitgedächtnis', text: '25 Inhalte über 14 Tage behalten', zeichen: 'gehirn', stand: (p) => [anzahl(p, () => true, 14), 25] },
  { id: 'latein', titel: 'Fachsprache', text: '50 Fachbegriffe über 5 Tage behalten', zeichen: 'buch', stand: (p) => [anzahl(p, (i) => i.startsWith('b:'), 5), 50] },
  { id: 'praeparat', titel: 'Präparierkurs', text: '40 Strukturen am 3D-Körper richtig bestimmen', zeichen: 'koerper', stand: (p) => [Object.entries(p.karten).filter(([i, k]) => i.startsWith('s:') && k.w > 0).length, 40] },
  { id: 'serie7', titel: 'Sinusrhythmus', text: '7 Tage in Folge das Tagesziel erreichen', zeichen: 'puls', stand: (p) => [Math.max(laengsteSerie(p), 0), 7] },
  { id: 'serie30', titel: 'Ruhepuls', text: '30 Tage in Folge das Tagesziel erreichen', zeichen: 'puls', stand: (p) => [laengsteSerie(p), 30] },
  { id: 'fehler', titel: 'Aus Fehlern gelernt', text: '15 früher falsche Aufgaben sicher lösen', zeichen: 'wdh', stand: (p) => [Object.values(p.karten).filter((k) => k.l > 0 && k.w >= 2).length, 15] },
  { id: 'labor', titel: 'Labortag', text: 'Alle 12 Simulationen bearbeiten', zeichen: 'sim', stand: (p) => [new Set(p.sims).size, 12] },
  { id: 'einsatz', titel: 'Erster Einsatz', text: 'Einen Patientenfall mit mindestens 70 % lösen', zeichen: 'patient', stand: (p) => [Object.values(p.faelle).filter((f) => f.best >= 70).length, 1] },
  { id: 'schicht', titel: 'Zwölf-Stunden-Schicht', text: '10 Patientenfälle mit mindestens 70 % lösen', zeichen: 'patient', stand: (p) => [Object.values(p.faelle).filter((f) => f.best >= 70).length, 10] },
  { id: 'pruefung', titel: 'Prüfungsreif', text: 'Eine Prüfung mit mindestens 80 % bestehen', zeichen: 'pruefung', stand: (p) => [p.pruefungen.filter((x) => x.pct >= 80 && x.n >= 10).length, 1] },
  { id: 'examen', titel: 'Staatsexamen', text: '10 Abschlussprüfungen bestehen', zeichen: 'pruefung', stand: (p) => [Object.keys(p.abzeichen).filter((a) => a.startsWith('modul:')).length, 10] },
];
export function pruefeAbzeichen(p: Profil, ix: Index): { p: Profil; neu: Abzeichen[] } {
  const neu = ABZEICHEN.filter((a) => { if (p.abzeichen[a.id]) return false; const [s, z] = a.stand(p, ix); return s >= z; });
  return neu.length ? { p: { ...p, abzeichen: { ...p.abzeichen, ...Object.fromEntries(neu.map((a) => [a.id, tag()])) } }, neu } : { p, neu };
}
