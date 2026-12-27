// Prüft die Lernlogik und die Inhalte. Start: npm run pruefen
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test, run } from 'node:test';
const L = await import('../src/lib/lernen.ts');
const M = await import('../src/sim/modelle.ts');
const { FAELLE } = await import('../src/patient/faelle.ts');
const { AKT } = await import('../src/patient/aktionen.ts');
const E = await import('../src/ekg/modell.ts');
const { etco2 } = await import('../src/patient/typen.ts');
const { spiegel, wirkung } = await import('../src/pharma/modell.ts');
const { lungenArt, herzArt } = await import('../src/patient/klang.ts');

test('Wiederholungsabstände wachsen und schrumpfen sinnvoll', () => {
  let k = L.plane(undefined, 2, '2026-01-01'); assert.equal(k.i, 2);
  k = L.plane(k, 2, '2026-01-03'); assert.equal(k.i, 5);
  k = L.plane(k, 2, '2026-01-08'); assert.ok(k.i >= 12 && k.i <= 14, `Abstand ${k.i}`);
  const falsch = L.plane(k, 0, '2026-01-20'); assert.equal(falsch.i, 1); assert.ok(falsch.e < k.e);
  assert.ok(L.plane(k, 3, '2026-01-20').i > L.plane(k, 1, '2026-01-20').i);
  assert.ok(L.plane(k, 2, '2027-06-01').i <= 365);
});
test('Festigkeit und Abruf liegen zwischen 0 und 1', () => {
  assert.equal(L.festigkeit(undefined), 0);
  const neu = { f: '2026-01-02', i: 1, e: 2.5, w: 1, l: 0, t: '2026-01-01' };
  const alt = { f: '2026-04-01', i: 90, e: 2.6, w: 6, l: 0, t: '2026-01-01' };
  assert.ok(L.festigkeit(alt, '2026-01-02') > L.festigkeit(neu, '2026-01-02'));
  for (const k of [neu, alt]) { const a = L.abruf(k, '2026-02-01'); assert.ok(a > 0 && a <= 1); }
});
test('Eingaben werden tolerant, aber nicht beliebig geprüft', () => {
  assert.ok(L.eingabePasst('Mitralklappe', ['Mitralklappe']));
  assert.ok(L.eingabePasst(' mitralklapppe ', ['Mitralklappe']), 'ein Tippfehler erlaubt');
  assert.ok(L.eingabePasst('Natrium', ['Natrium', 'Na']));
  assert.ok(!L.eingabePasst('Trikuspidalklappe', ['Mitralklappe']));
  assert.ok(!L.eingabePasst('70', ['80']), 'Zahlen ohne Toleranz');
  assert.ok(L.eingabePasst('K+', ['K⁺']));
  assert.ok(!L.eingabePasst('', ['Aorta']));
});
test('Fähigkeitsschätzung bewegt sich in die richtige Richtung', () => {
  let e = L.neueElo(undefined, 3, 3, true); assert.ok(e.r > 3);
  for (let i = 0; i < 12; i++) e = L.neueElo(e, 3, 3, false);
  assert.ok(e.r < 2.6, `nach vielen Fehlern ${e.r}`);
  assert.ok(L.chance(4, 2) > L.chance(2, 4));
});
test('Lernserie zählt nur Tage mit erreichtem Ziel', () => {
  const p = { ...L.neuesProfil('T', 2, 10), log: { '2026-05-01': { xp: 0, r: 10, x: 0, min: 0, wdh: 0 }, '2026-05-02': { xp: 0, r: 6, x: 5, min: 0, wdh: 0 }, '2026-05-03': { xp: 0, r: 2, x: 0, min: 0, wdh: 0 } } };
  assert.equal(L.serie(p, '2026-05-02'), 2);
  assert.equal(L.serie(p, '2026-05-03'), 2, 'der laufende Tag bricht die Serie nicht');
  assert.equal(L.serie(p, '2026-05-05'), 0);
  assert.equal(L.laengsteSerie(p), 2);
});
test('Verbuchen vergibt XP nur für Fälliges', () => {
  let p = L.neuesProfil('T', 3, 10); const f = { id: 'x-1', m: 'herz', st: 3 };
  let a = L.verbuche(p, f, true, 'mc', 2, '2026-05-01'); assert.equal(a.xp, 8); p = a.p;
  a = L.verbuche(p, f, true, 'mc', 2, '2026-05-01'); assert.equal(a.xp, 0, 'zweiter Versuch am selben Tag ohne XP');
  assert.equal(L.heuteAufgaben(a.p, '2026-05-01'), 2);
  const falsch = L.verbuche(a.p, f, false, 'mc', undefined, '2026-05-01');
  assert.equal(falsch.p.karten['x-1'].i, 1, 'falsch heißt morgen wieder');
});
test('Fragenauswahl bevorzugt Fälliges', () => {
  const p = { ...L.neuesProfil('T', 3, 10), karten: { a: { f: '2026-01-01', i: 3, e: 2.5, w: 1, l: 1, t: '2025-12-29' } } };
  const fragen = [{ id: 'a', m: 'herz', st: 3 }, { id: 'b', m: 'herz', st: 3 }, { id: 'c', m: 'herz', st: 5 }];
  assert.equal(L.waehle(p, fragen, 1, () => 0.5, '2026-05-01')[0].id, 'a');
});
test('Rang wächst mit XP', () => { assert.equal(L.rang(0).n, 1); assert.ok(L.rang(5000).n > L.rang(500).n); assert.ok(L.rang(240).bis > 240); });
test('Herzzeitvolumen hat ein Maximum und fällt danach', () => {
  const w = [60, 120, 180, 220].map((f) => M.hzv(f, 70).hzv);
  assert.ok(w[1] > w[0] && w[3] < w[1], w.join(' '));
  assert.ok(M.hzv(70, 70).hzv > 4 && M.hzv(70, 70).hzv < 6, 'Ruhe etwa 5 l/min');
});
test('Sauerstoffkurve verschiebt sich nach Bohr', () => {
  assert.ok(M.sauerstoff(95).s > 96 && M.sauerstoff(40).s > 70 && M.sauerstoff(40).s < 80);
  assert.ok(M.sauerstoff(40, 7.2).s < M.sauerstoff(40, 7.6).s, 'Säure gibt Sauerstoff leichter ab');
  assert.ok(M.sauerstoff(40, 7.2).p50 > M.sauerstoff(40, 7.6).p50);
});
test('Flache Atmung senkt die alveoläre Ventilation', () => {
  const flach = M.atmung(30, 250), normal = M.atmung(14, 500);
  assert.ok(flach.mv > normal.mv, 'Minutenvolumen höher');
  assert.ok(flach.va < normal.va, 'alveolär trotzdem niedriger');
  assert.ok(flach.paco2 > normal.paco2);
  assert.ok(normal.paco2 > 35 && normal.paco2 < 45, `Normalwert ${normal.paco2}`);
});
test('Blutverlust: Druck fällt erst spät, Puls früh', () => {
  const a = M.blutung(500), b = M.blutung(1500), c = M.blutung(2500);
  assert.ok(a.sys > 110 && a.hf > 70, 'Klasse I fast unauffällig');
  assert.ok(b.sys < a.sys && b.hf > a.hf);
  assert.ok(c.sys < 90 && c.laktat > 3);
  assert.equal(M.blutung(600).klasse, 1); assert.equal(M.blutung(1000).klasse, 2); assert.equal(M.blutung(1800).klasse, 3); assert.equal(M.blutung(2500).klasse, 4);
  assert.ok(M.blutung(1500, 5000, 'jung', true).hf < M.blutung(1500).hf, 'Betablocker dämpft den Puls');
});
test('Säure-Basen-Rechnung stimmt mit Normalwerten', () => {
  const n = M.saeureBasen(24, 40); assert.ok(Math.abs(n.p - 7.4) < 0.02, n.p); assert.ok(Math.abs(n.be) < 2);
  assert.equal(M.saeureBasen(10, 25).art, 'Azidose'); assert.equal(M.saeureBasen(10, 25).ursache, 'metabolisch');
  assert.equal(M.saeureBasen(28, 65).art, 'Azidose'); assert.equal(M.saeureBasen(28, 65).ursache, 'respiratorisch');
  assert.ok(M.saeureBasen(24, 25).p > 7.45);
});
test('Kalium verschiebt das Ruhepotential', () => {
  const tief = M.elektrolyte(140, 2.5, 2.4), hoch = M.elektrolyte(140, 7, 2.4);
  assert.ok(hoch.ruhepotential > tief.ruhepotential, 'weniger negativ bei Hyperkaliämie');
  assert.ok(hoch.warn.some((w) => /Hyperkali/.test(w)) && tief.warn.some((w) => /Hypokali/.test(w)));
  assert.equal(M.elektrolyte(140, 4.2, 2.4).warn.length, 0);
  assert.ok(M.elektrolyte(120, 4.2, 2.4).warn.length > 0);
});
test('Aktionspotential folgt dem Alles-oder-nichts-Prinzip', () => {
  assert.equal(M.nervAP(1).feuert, false);
  const stark = M.nervAP(6), mittel = M.nervAP(3);
  assert.ok(stark.feuert && mittel.feuert);
  assert.ok(Math.abs(Math.max(...stark.v) - Math.max(...mittel.v)) < 1, 'gleiche Höhe');
  assert.ok(Math.min(...stark.v) < -75, 'Nachhyperpolarisation');
  assert.ok(M.leitung(12, true) > 10 * M.leitung(1, false));
});
test('Glukosemodell bildet Typ 1 und Gesunde ab', () => {
  const g = M.glukose({ kh: 60, insulin: 0, empf: 1, minuten: 240 });
  assert.ok(Math.max(...g.bz) > 110 && Math.max(...g.bz) < 190, `Gipfel ${Math.max(...g.bz)}`);
  assert.ok(g.bz[240] < 130, 'kehrt zurück');
  const t1 = M.glukose({ kh: 60, insulin: 0, empf: 1, minuten: 240, typ: 'typ1' });
  assert.ok(t1.bz[240] > g.bz[240] + 60, 'ohne Insulin bleibt der Zucker hoch');
  const mitIns = M.glukose({ kh: 60, insulin: 6, empf: 1, minuten: 240, typ: 'typ1' });
  assert.ok(mitIns.bz[240] < t1.bz[240], 'Insulin senkt');
  const unter = M.glukose({ kh: 0, insulin: 10, empf: 1, minuten: 240, typ: 'typ1' });
  assert.ok(Math.min(...unter.bz) < 60, 'Insulin ohne Essen führt in die Hypoglykämie');
});
test('EKG-Kurve: Frequenz und Formen stimmen', () => {
  const k = M.ekgKurve({ hf: 60, sekunden: 4 });
  const spitzen = k.filter((v, i) => v > 0.8 && v >= (k[i - 1] ?? 0) && v > (k[i + 1] ?? 0)).length;
  assert.equal(spitzen, 4, `R-Zacken ${spitzen}`);
  assert.ok(Math.max(...M.ekgKurve({ hf: 70, stHebung: 0.3 })) > Math.max(...M.ekgKurve({ hf: 70 })) - 0.01);
  const vf = M.ekgKurve({ hf: 70, kammerflimmern: true });
  assert.ok(Math.max(...vf) < 0.7, 'Kammerflimmern ohne hohe R-Zacken');
});
test('Alle Patientenfälle sind vollständig und folgerichtig', () => {
  assert.equal(FAELLE.length, 14);
  const ids = new Set();
  for (const f of FAELLE) {
    assert.ok(!ids.has(f.id), `doppelte Fall-ID ${f.id}`); ids.add(f.id);
    assert.ok(f.schritte.length >= 8, `${f.id}: zu wenige Schlüsselmaßnahmen`);
    assert.ok(f.diagnosen.includes(f.richtig), `${f.id}: richtige Diagnose fehlt in der Auswahl`);
    assert.ok(f.debrief.kritisch.length >= 3 && f.debrief.anatomie.length > 150 && f.debrief.patho.length > 150, `${f.id}: Debrief zu dünn`);
    for (const s of f.schritte) assert.ok(AKT[s.id], `${f.id}: unbekannte Maßnahme ${s.id}`);
    for (const id of Object.keys(f.fehler ?? {})) assert.ok(AKT[id], `${f.id}: unbekannte Fehlermaßnahme ${id}`);
    for (const id of Object.keys(f.antwort ?? {})) assert.ok(AKT[id], `${f.id}: unbekannte Antwortmaßnahme ${id}`);
    for (const id of Object.keys(f.befunde ?? {})) assert.ok(AKT[id], `${f.id}: unbekannter Befund ${id}`);
    assert.ok(f.quellen.length > 0, `${f.id}: keine Quellen`);
    // Der Verlauf muss über 40 Minuten gültige Werte liefern, mit und ohne Maßnahmen
    for (const flags of [{}, Object.fromEntries(f.schritte.map((s) => [s.id, 0]))]) {
      for (let t = 0; t <= 40; t += 2) {
        const v = f.verlauf({ t, flags, log: [], vital: f.start, text: [] }, f);
        assert.ok(v.hf >= 0 && v.hf < 230, `${f.id}: Puls ${v.hf} bei ${t} min`);
        assert.ok(v.sys >= 0 && v.sys < 260 && v.dia >= 0 && v.dia <= v.sys + 1, `${f.id}: Druck ${v.sys}/${v.dia} bei ${t} min`);
        assert.ok(v.spo2 >= 0 && v.spo2 <= 100, `${f.id}: Sättigung ${v.spo2}`);
        assert.ok(v.af >= 0 && v.af < 60, `${f.id}: Atemfrequenz ${v.af}`);
        assert.ok(v.gcs.every((x) => x >= 1) && v.gcs[0] <= 4 && v.gcs[1] <= 5 && v.gcs[2] <= 6, `${f.id}: GCS ${v.gcs.join('/')}`);
      }
    }
    // Werden alle Schlüsselmaßnahmen rechtzeitig getan, darf sich niemand verschlechtern
    const gut = Object.fromEntries(f.schritte.map((s) => [s.id, 0]));
    Object.values(f.antwort ?? {}).forEach((a) => { if (a.flag && a.art === 'gut') gut[a.flag] = 0; });
    const spaet = f.verlauf({ t: 40, flags: gut, log: [], vital: f.start, text: [] }, f);
    assert.ok(spaet.spo2 >= f.start.spo2 - 2 || f.id === 'reanimation', `${f.id}: trotz richtiger Versorgung Abfall auf ${spaet.spo2} %`);
  }
});
test('Inhalte sind gebaut und vollständig', () => {
  const ix = JSON.parse(fs.readFileSync('public/daten/index.json', 'utf8'));
  assert.equal(ix.module.length, 21);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(ix.stand));
  const lex = JSON.parse(fs.readFileSync('public/daten/lexikon.json', 'utf8'));
  assert.ok(lex.length > 200);
  const str = JSON.parse(fs.readFileSync('public/daten/anatomie.json', 'utf8'));
  assert.ok(str.length > 900);
  for (const s of str) { assert.ok(s.de && s.f, `Struktur ohne Namen oder Funktion: ${s.id}`); assert.equal(s.b.length, 6); }
  let fragen = 0, lektionen = 0;
  for (const m of ix.module) {
    const l = JSON.parse(fs.readFileSync(`public/daten/module/${m.id}.json`, 'utf8'));
    assert.equal(l.length, m.lektionen.length, `${m.id}: Lektionszahl stimmt nicht`);
    for (const x of l) { lektionen++; fragen += x.fragen.length;
      for (const f of x.fragen) { assert.ok(f.e || f.art === 'mc', `${f.id}: keine Erklärung`); if (f.art === 'mc') assert.equal(f.a.filter((a) => a.r).length, 1, `${f.id}: nicht genau eine richtige Antwort`); }
      for (const b of x.begriffe) assert.ok(lex.some((y) => y.id === b.id), `${b.fach} fehlt im Lexikon`); }
  }
  assert.ok(lektionen >= 70 && fragen >= 300, `${lektionen} Lektionen, ${fragen} Aufgaben`);
  for (const b of lex) assert.ok(Array.isArray(b.verw), `${b.fach}: keine verwandten Begriffe`);
});
test('EKG: Frequenz und Polarität der Rhythmen stimmen', () => {
  for (const r of E.RHYTHMEN) {
    const ii = E.kurve(r, 'II', 10, 500, 0);
    const { hf } = E.frequenz(ii, 500);
    if (r.id === 'asystolie') { assert.equal(hf, 0); continue; }
    if (r.id === 'vf') continue;
    const soll = Number((r.kurz.match(/(\d+)\/min/) || [])[1]);
    if (soll) assert.ok(Math.abs(hf - soll) <= Math.max(6, soll * 0.12), `${r.id}: ${hf} statt ${soll}`);
  }
  const sinus = E.RHYTHMEN.find((r) => r.id === 'sinus');
  const flaeche = (ab) => E.kurve(sinus, ab, 2, 500, 0).reduce((a, b) => a + b, 0);
  assert.ok(flaeche('II') > 0, 'II muss überwiegend positiv sein');
  assert.ok(flaeche('aVR') < 0, 'aVR muss überwiegend negativ sein');
});
test('Monitor: Kurvenart wird aus dem Befundtext erkannt', () => {
  assert.equal(E.monitorArt('Kammerflimmern'), 'vf');
  assert.equal(E.monitorArt('Absolute Arrhythmie bei Vorhofflimmern, Frequenz 96'), 'vhf');
  assert.equal(E.monitorArt('Asystolie'), 'asystolie');
  assert.equal(E.monitorArt('Sinusrhythmus, vereinzelt Extrasystolen'), 'sinus');
  const k = E.kurve(E.monitorRhythmus('sinus', 120), 'II', 10, 500, 0);
  assert.ok(Math.abs(E.frequenz(k, 500).hf - 120) <= 8, 'freie Frequenz wird umgesetzt');
});
test('Endtidales CO2 folgt Atmung und Kreislauf', () => {
  const basis = { hf: 80, sys: 120, dia: 80, af: 14, spo2: 97, gcs: [4, 5, 6], pupillen: '', haut: '', ekg: '', auskultation: '' };
  assert.equal(etco2({ ...basis, co2: 52 }), 52, 'hinterlegter Wert hat Vorrang');
  assert.ok(Math.abs(etco2(basis) - 40) < 1, 'Ruhewert um 40 mmHg');
  assert.ok(etco2({ ...basis, af: 30 }) < 30, 'Hyperventilation senkt das CO2');
  assert.ok(etco2({ ...basis, hf: 0, sys: 0 }) < 12, 'ohne Auswurf faellt es gegen null');
});
test('Pharmakokinetik: Halbwertszeit, Bioverfuegbarkeit, Kumulation', () => {
  const o = { dosis: 100, gewicht: 70, vd: 0.5, hwz: 2, f: 1, ka: 0, gaben: 1, intervall: 8, stunden: 8, punkte: 800 };
  const a = spiegel(o);
  assert.ok(Math.abs(a.cmax - 100 / 35) < 0.05, 'Anfangskonzentration = Dosis durch Verteilungsvolumen');
  const nachZwei = a.c[Math.round(800 * (2 / 8))];
  assert.ok(Math.abs(nachZwei / a.cmax - 0.5) < 0.02, 'nach einer Halbwertszeit die Haelfte');
  const halb = spiegel({ ...o, f: 0.5 });
  assert.ok(Math.abs(halb.cmax / a.cmax - 0.5) < 0.02, 'halbe Bioverfuegbarkeit, halber Spiegel');
  const oral = spiegel({ ...o, ka: 1.2 });
  assert.ok(oral.tmax > 0.5 && oral.tmax < 4, `Maximum nach Resorption bei ${oral.tmax} h`);
  assert.ok(oral.cmax < a.cmax, 'verzoegerte Aufnahme ergibt einen niedrigeren Gipfel');
  const mehrfach = spiegel({ ...o, gaben: 5, intervall: 2, stunden: 10 });
  assert.ok(mehrfach.cmax > a.cmax * 1.5, 'Gabe im Abstand einer Halbwertszeit kumuliert');
});
test('Pharmakodynamik: Emax-Modell und Antagonisten', () => {
  assert.ok(Math.abs(wirkung(1, 1, 100, 1) - 50) < 0.001, 'bei EC50 die halbe Maximalwirkung');
  assert.ok(wirkung(1000, 1, 100, 1) > 99, 'Saettigung bei hoher Konzentration');
  assert.ok(wirkung(1, 2, 100, 1) < wirkung(1, 1, 100, 1), 'kompetitive Hemmung verschiebt nach rechts');
  assert.ok(wirkung(1000, 1, 50, 1) < 51, 'nicht kompetitive Hemmung senkt das Maximum');
});
test('Auskultation: Geraeuschart wird aus dem Befund abgeleitet', () => {
  assert.equal(lungenArt('beidseits lautes exspiratorisches Giemen'), 'giemen');
  assert.equal(lungenArt('rechts kein Atemgeraeusch'), 'fehlend');
  assert.equal(lungenArt('rechts kein Atemgeräusch'), 'fehlend');
  assert.equal(lungenArt('feinblasige Rasselgeräusche beidseits basal'), 'rasseln');
  assert.equal(lungenArt('beidseits belüftet, keine Nebengeräusche'), 'normal');
  assert.equal(herzArt('Systolikum über der Aorta', 80), 'systolikum');
});

await run;
