// Übersetzt content/module/*.txt in validierte JSON-Daten unter public/daten. Format: siehe README.
import fs from 'node:fs'; import path from 'node:path';
const STAND = '2026-12-27';
const TEILE = { a: 'aufbau', l: 'lage', f: 'funktion', b: 'blut', n: 'nerv', z: 'zusammenhang', k: 'krank', c: 'klinik', r: 'rettung', s: 'fazit' };
const fehler = []; const slug = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const zwei = (s, ort) => { const i = s.indexOf(' :: '); if (i < 0) { fehler.push(`${ort}: „::“ fehlt in „${s.slice(0, 60)}“`); return [s, '']; } return [s.slice(0, i).trim(), s.slice(i + 4).trim()]; };
const quellen = Object.fromEntries(fs.readFileSync('content/quellen.txt', 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [k, t, u] = l.split('|').map((x) => x.trim()); return [k, { t, ...(u ? { u } : {}) }]; }));
const module = [], lektionen = [], begriffe = [];
for (const datei of fs.readdirSync('content/module').filter((f) => f.endsWith('.txt')).sort()) {
  let mod = null, L = null, teil = null, frage = null, n = 0;
  for (const roh of fs.readFileSync(path.join('content/module', datei), 'utf8').split('\n')) {
    n++; const z = roh.trimEnd(), ort = `${datei}:${n}`; if (!z.trim()) continue;
    if (z.startsWith('# ')) { const [id, titel, lat, bild, gruppe, vor, q] = z.slice(2).split('|').map((x) => x.trim()); mod = { id, titel, lat, bild, gruppe, vor: vor === '-' ? [] : vor.split(','), quellen: q.split(','), intro: '', lektionen: [], nf: 0 }; q.split(',').forEach((k) => quellen[k] || fehler.push(`${ort}: Quelle ${k} unbekannt`)); module.push(mod); L = null; continue; }
    if (z.startsWith('## ')) { const [id, titel, st, min, bild, modell, vor] = z.slice(3).split('|').map((x) => x.trim()); L = { id: `${mod.id}-${id}`, m: mod.id, titel, st: +st, min: +min, bild, modell: modell === '-' ? '' : modell, vor: !vor || vor === '-' ? [] : vor.split(',').map((v) => v.trim().replace('.', '-')), intro: '', teile: {}, fragen: [], begriffe: [] }; lektionen.push(L); teil = null; continue; }
    if (!L) { mod.intro += (mod.intro ? ' ' : '') + z; continue; }
    if (/^@[a-z]$/.test(z)) { teil = z[1]; if (!TEILE[teil] && !'tq'.includes(teil)) fehler.push(`${ort}: Abschnitt ${z}`); continue; }
    if (!teil) { L.intro += (L.intro ? ' ' : '') + z; continue; }
    if (teil === 't') { const p = z.split('|'); if (p.length !== 5) { fehler.push(`${ort}: Begriff braucht 5 Felder`); continue; } const b = { id: slug(p[0]), fach: p[0], de: p[1], lat: p[2], def: p[3], klinik: p[4], l: L.id, m: mod.id }; if (begriffe.some((x) => x.id === b.id)) fehler.push(`${ort}: Begriff doppelt: ${p[0]}`); begriffe.push(b); L.begriffe.push(b); continue; }
    if (teil === 'q') {
      let m;
      if ((m = z.match(/^([+-]) (.*)$/))) { const [t, e] = zwei(m[2], ort); frage.a.push({ t, r: m[1] === '+', e }); continue; }
      if (!(m = z.match(/^([?LRXO]) ([1-5]) (.*)$/))) { fehler.push(`${ort}: Frage nicht lesbar`); continue; }
      frage = { id: `${L.id}-${L.fragen.length + 1}`, m: mod.id, l: L.id, st: +m[2] };
      const p = m[3].split(' :: ').map((x) => x.trim());
      if (m[1] === '?') Object.assign(frage, { art: 'mc', q: m[3], a: [], e: '' });
      if (m[1] === 'L') { const l = p[0].match(/\[\[(.+?)\]\]/); if (!l || p.length !== 2) fehler.push(`${ort}: Lücke/Erklärung fehlt`); else Object.assign(frage, { art: 'luecke', q: p[0].replace(/\[\[.+?\]\]/, '____'), loesung: l[1].split('/').map((x) => x.trim()), e: p[1] }); }
      if (m[1] === 'R') { if (p.length !== 3) fehler.push(`${ort}: Reihenfolge braucht 3 Teile`); else Object.assign(frage, { art: 'reihe', q: p[0], reihe: p[1].split(' > ').map((x) => x.trim()), e: p[2] }); }
      if (m[1] === 'X') { if (p.length !== 3) fehler.push(`${ort}: Fehlersuche braucht 3 Teile`); else Object.assign(frage, { art: 'fehler', wahr: false, q: p[0], korrekt: p[1], e: p[2] }); }
      if (m[1] === 'O') Object.assign(frage, { art: 'fehler', wahr: true, q: p[0], e: p[1] ?? '' });
      L.fragen.push(frage); continue;
    }
    let st = 0, t = z; const m = t.match(/^([2-5])\|(.*)$/); if (m) { st = +m[1]; t = m[2]; }
    const art = t.startsWith('- ') ? 'li' : t.startsWith('! ') ? 'warn' : t.startsWith('N ') ? 'norm' : 'p';
    (L.teile[TEILE[teil]] ??= []).push({ st, art, t: art === 'p' ? t : t.slice(2) });
  }
}
const fehler2 = [];
const ids = new Set(lektionen.map((l) => l.id)), bilder = new Set(fs.readdirSync('public/bilder').map((f) => f.replace('.webp', '')));
const schemata = new Set([...fs.readFileSync('src/schemata.tsx', 'utf8').matchAll(/^  (\w+): \{ titel/gm)].map((m) => m[1]));
const pruefeBild = (b, o) => { if (b.startsWith('schema:') ? !schemata.has(b.slice(7)) : !bilder.has(b)) fehler.push(`${o}: Bild ${b} fehlt`); };
module.forEach((m) => { pruefeBild(m.bild, m.id); m.vor.forEach((v) => module.some((x) => x.id === v) || fehler.push(`${m.id}: Voraussetzung ${v}`)); });
for (const l of lektionen) {
  pruefeBild(l.bild, l.id); l.vor.forEach((v) => ids.has(v) || fehler.push(`${l.id}: Voraussetzung ${v} unbekannt`));
  for (const t of ['aufbau', 'klinik', 'rettung', 'fazit']) if (!l.teile[t] && !(t === 'aufbau' && l.teile.funktion)) fehler.push(`${l.id}: Abschnitt ${t} fehlt`);
  if (l.fragen.length < 4) fehler.push(`${l.id}: nur ${l.fragen.length} Fragen`); if (l.begriffe.length < 2) fehler.push(`${l.id}: zu wenige Begriffe`);
  for (const f of l.fragen) if (f.art === 'mc' && (f.a.length !== 4 || f.a.filter((a) => a.r).length !== 1 || f.a.some((a) => !a.e))) fehler.push(`${f.id}: MC unvollständig`);
}
// Verwandte Begriffe: gegenseitige Erwähnung, danach gleiche Lektion
for (const b of begriffe) { const text = `${b.def} ${b.klinik} ${b.de}`.toLowerCase(); const nenn = begriffe.filter((x) => x !== b && x.fach.length > 3 && (text.includes(x.fach.toLowerCase()) || `${x.def} ${x.klinik}`.toLowerCase().includes(b.fach.toLowerCase()) && b.fach.length > 3)); b.verw = [...new Set([...nenn, ...begriffe.filter((x) => x !== b && x.l === b.l)].map((x) => x.id))].slice(0, 6); }
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
for (const m of module) { m.lektionen = lektionen.filter((l) => l.m === m.id).map(({ id, m, titel, st, min, bild, modell, intro, fragen }) => ({ id, m, titel, st, min, bild, modell, intro, nf: fragen.length })); m.nf = m.lektionen.reduce((a, l) => a + l.nf, 0); }
fs.mkdirSync('public/daten/module', { recursive: true });
fs.writeFileSync('public/daten/index.json', JSON.stringify({ stand: STAND, quellen, module }));
for (const m of module) fs.writeFileSync(`public/daten/module/${m.id}.json`, JSON.stringify(lektionen.filter((l) => l.m === m.id)));
fs.writeFileSync('public/daten/lexikon.json', JSON.stringify(begriffe));
// Ausführliche Strukturangaben für das Anatomielabor
const FELDER = ['lage', 'arterie', 'vene', 'lymphe', 'nerv', 'nachbarn', 'notfall', 'quelle'];
const details = {};
for (const z of fs.readFileSync('content/anatomie/details.txt', 'utf8').split('\n')) {
  if (!z.trim() || z[0] === '#') continue;
  const sp = z.split('|').map((x) => x.trim());
  if (sp.length !== FELDER.length + 1) { fehler2.push(`details ${sp[0]}: ${sp.length - 1} statt ${FELDER.length} Felder`); continue; }
  const d = {}; FELDER.forEach((f, i) => { const w = sp[i + 1]; if (w && w !== '-' && w !== '–') d[f] = w; });
  if (d.quelle) d.quelle.split(',').map((x) => x.trim()).forEach((k) => quellen[k] || fehler2.push(`details ${sp[0]}: Quelle ${k} unbekannt`));
  details[sp[0]] = d;
}
const bekannt = new Set(JSON.parse(fs.readFileSync('public/daten/anatomie.json', 'utf8')).map((s) => s.k));
for (const k of Object.keys(details)) if (!bekannt.has(k)) fehler2.push(`details: Struktur ${k} gibt es im Modell nicht`);
fs.writeFileSync('public/daten/details.json', JSON.stringify(details));

// Laborwerte und Fallbeispiele
const lz = fs.readFileSync('content/labor.txt', 'utf8').split('\n');
const werte = [], laborfaelle = []; let imFall = false;
for (const z of lz) {
  if (z.startsWith('## FAELLE')) { imFall = true; continue; }
  if (!z.trim() || z[0] === '#') continue;
  const sp = z.split('|').map((x) => x.trim());
  if (!imFall) {
    if (sp.length !== 11) { fehler2.push(`labor ${sp[0]}: ${sp.length} statt 11 Felder`); continue; }
    const [k, name, einheit, m, w, kind, gruppe, bedeutung, hoch, tief, q] = sp;
    q.split(',').map((x) => x.trim()).forEach((x) => quellen[x] || fehler2.push(`labor ${k}: Quelle ${x} unbekannt`));
    werte.push({ k, name, einheit, m, w, kind: kind === '-' ? '' : kind, gruppe, bedeutung, hoch: hoch === '–' ? '' : hoch, tief: tief === '–' ? '' : tief, q });
  } else {
    if (sp.length !== 9) { fehler2.push(`laborfall ${sp[0]}: ${sp.length} statt 9 Felder`); continue; }
    const [id, titel, person, klinik, roh, auff, dx, deutung, q] = sp;
    const v = {}; roh.split(/\s+/).filter(Boolean).forEach((p2) => { const [a, b] = p2.split('='); v[a] = b; });
    q.split(',').map((x) => x.trim()).forEach((x) => quellen[x] || fehler2.push(`laborfall ${id}: Quelle ${x} unbekannt`));
    laborfaelle.push({ id, titel, person, klinik, v, auff: auff.split(/\s+/).filter(Boolean), dx, deutung, q });
  }
}
const kennt = new Set(werte.map((w) => w.k));
for (const f of laborfaelle) { for (const k of Object.keys(f.v)) if (!kennt.has(k)) fehler2.push(`laborfall ${f.id}: Wert ${k} unbekannt`); for (const k of f.auff) if (!f.v[k]) fehler2.push(`laborfall ${f.id}: auffällig ${k} ohne Wert`); }
if (new Set(werte.map((w) => w.gruppe)).size > 12) fehler2.push('labor: zu viele Gruppen');
// Wirkstoffe
const PF = ['k', 'name', 'gruppe', 'ziel', 'wirkung', 'eintritt', 'hwz', 'vd', 'elimination', 'bv', 'dosis', 'nw', 'ww', 'ki', 'breite', 'q'];
const stoffe = [];
for (const z of fs.readFileSync('content/pharma.txt', 'utf8').split('\n')) {
  if (!z.trim() || z[0] === '#') continue;
  const sp = z.split('|').map((x) => x.trim());
  if (sp.length !== PF.length) { fehler2.push(`pharma ${sp[0]}: ${sp.length} statt ${PF.length} Felder`); continue; }
  const o = {}; PF.forEach((f, i) => (o[f] = sp[i]));
  o.hwz = o.hwz === '–' ? 0 : Number(o.hwz.replace(',', '.'));
  o.vd = Number(o.vd.replace(',', '.'));
  o.bv = o.bv === '–' ? 0 : Number(String(o.bv).match(/\d+/)?.[0] ?? 0);
  if (!isFinite(o.vd) || o.vd <= 0) fehler2.push(`pharma ${o.k}: Verteilungsvolumen fehlt`);
  o.q.split(',').map((x) => x.trim()).forEach((x) => quellen[x] || fehler2.push(`pharma ${o.k}: Quelle ${x} unbekannt`));
  stoffe.push(o);
}
fs.writeFileSync('public/daten/pharma.json', JSON.stringify(stoffe));
// Gewebe
const HF = ['k', 'name', 'lat', 'gruppe', 'merkmale', 'vorkommen', 'funktion', 'klinik', 'q'];
const gewebe = [];
for (const z of fs.readFileSync('content/histologie.txt', 'utf8').split('\n')) {
  if (!z.trim() || z[0] === '#') continue;
  const sp = z.split('|').map((x) => x.trim());
  if (sp.length !== HF.length) { fehler2.push(`histologie ${sp[0]}: ${sp.length} statt ${HF.length} Felder`); continue; }
  const o = {}; HF.forEach((f, i) => (o[f] = sp[i]));
  o.q.split(',').map((x) => x.trim()).forEach((x) => quellen[x] || fehler2.push(`histologie ${o.k}: Quelle ${x} unbekannt`));
  gewebe.push(o);
}
const gezeichnet = fs.readFileSync('src/histo/zeichnen.ts', 'utf8');
for (const g of gewebe) if (!new RegExp(`\\n  ${g.k}: \\(`).test(gezeichnet)) fehler2.push(`histologie ${g.k}: kein Schnittbild in src/histo/zeichnen.ts`);
fs.writeFileSync('public/daten/histologie.json', JSON.stringify(gewebe));
// Fragen der mündlichen Prüfung
const muendlich = []; let mf = null;
for (const roh of fs.readFileSync('content/muendlich.txt', 'utf8').split('\n')) {
  const z = roh.trim();
  if (!z || z[0] === '#') continue;
  if (z[0] === '@') {
    const [id, modul, stufe, q] = z.slice(1).split('|').map((x) => x.trim());
    mf = { id, modul, stufe: Number(stufe), q, frage: '', punkte: [], muster: '' };
    q.split(',').map((x) => x.trim()).forEach((x) => quellen[x] || fehler2.push(`muendlich ${id}: Quelle ${x} unbekannt`));
    muendlich.push(mf); continue;
  }
  if (!mf) { fehler2.push(`muendlich: Zeile ohne Frage: ${z.slice(0, 30)}`); continue; }
  if (z.startsWith('F:')) mf.frage = z.slice(2).trim();
  else if (z.startsWith('M:')) mf.muster = z.slice(2).trim();
  else if (z.startsWith('B:')) {
    const [name, syn, nach] = z.slice(2).split('|').map((x) => x.trim());
    if (!name || !syn || !nach) { fehler2.push(`muendlich ${mf.id}: Punkt unvollständig`); continue; }
    mf.punkte.push({ name, syn: syn.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean), nach });
  } else fehler2.push(`muendlich ${mf.id}: unbekannte Zeile ${z.slice(0, 20)}`);
}
for (const f of muendlich) {
  if (!f.frage || !f.muster) fehler2.push(`muendlich ${f.id}: Frage oder Musterantwort fehlt`);
  if (f.punkte.length < 4) fehler2.push(`muendlich ${f.id}: nur ${f.punkte.length} Bewertungspunkte`);
  if (!(f.stufe >= 1 && f.stufe <= 5)) fehler2.push(`muendlich ${f.id}: Stufe ungültig`);
  if (!module.some((m) => m.id === f.modul)) fehler2.push(`muendlich ${f.id}: Modul ${f.modul} unbekannt`);
  const m = f.muster.toLowerCase();
  for (const p of f.punkte) if (!p.syn.some((x) => m.includes(x))) fehler2.push(`muendlich ${f.id}: Musterantwort enthält "${p.name}" nicht`);
}
if (new Set(muendlich.map((f) => f.id)).size !== muendlich.length) fehler2.push('muendlich: doppelte Kennung');
fs.writeFileSync('public/daten/muendlich.json', JSON.stringify(muendlich));
// Fälle des virtuellen Krankenhauses
const klinik = []; let kf = null;
for (const roh of fs.readFileSync('content/klinik.txt', 'utf8').split('\n')) {
  const z = roh.trim();
  if (!z || z[0] === '#') continue;
  if (z[0] === '@') {
    const [id, abt, abtName, stufe, q] = z.slice(1).split('|').map((x) => x.trim());
    kf = { id, abt, abtName, stufe: Number(stufe), q, titel: '', person: null, grund: '', vital: {}, anamnese: [], unters: [], diag: [], dd: [], mass: [], verlauf: '', lern: [] };
    q.split(',').map((x) => x.trim()).forEach((x) => quellen[x] || fehler2.push(`klinik ${id}: Quelle ${x} unbekannt`));
    klinik.push(kf); continue;
  }
  if (!kf) { fehler2.push(`klinik: Zeile ohne Fall: ${z.slice(0, 30)}`); continue; }
  const rest = z.slice(2).trim(), teile = rest.split('|').map((x) => x.trim());
  switch (z.slice(0, 2)) {
    case 'T:': kf.titel = rest; break;
    case 'P:': {
      const [spanne, g, text] = teile;
      const [von, bis] = spanne.split('-').map(Number);
      if (!(von > 0 && bis >= von)) fehler2.push(`klinik ${kf.id}: Altersspanne ${spanne}`);
      if (!['m', 'w', 'beide'].includes(g)) fehler2.push(`klinik ${kf.id}: Geschlecht ${g}`);
      kf.person = { von, bis, g, text }; break;
    }
    case 'V:': kf.grund = rest; break;
    case 'W:': for (const t of rest.split(';')) { const [k, v] = t.split('=').map((x) => x.trim()); if (k) kf.vital[k] = v; } break;
    case 'A:': kf.anamnese.push({ f: teile[0], a: teile[1] }); break;
    case 'U:': kf.unters.push({ f: teile[0], a: teile[1] }); break;
    case 'D:': kf.diag.push({ f: teile[0], a: teile[1], noetig: teile[2] === '1' }); break;
    case 'X:': kf.dd.push({ f: teile[0], richtig: teile[1] === '1', a: teile[2] }); break;
    case 'M:': kf.mass.push({ f: teile[0], richtig: teile[1] === '1', a: teile[2] }); break;
    case 'E:': kf.verlauf = rest; break;
    case 'L:': kf.lern.push(rest); break;
    default: fehler2.push(`klinik ${kf.id}: unbekannte Zeile ${z.slice(0, 20)}`);
  }
}
for (const f of klinik) {
  if (!f.titel || !f.grund || !f.verlauf || !f.person) fehler2.push(`klinik ${f.id}: Pflichtangabe fehlt`);
  for (const [n, l, min] of [['Anamnese', f.anamnese, 5], ['Untersuchung', f.unters, 4], ['Diagnostik', f.diag, 5], ['Differenzialdiagnosen', f.dd, 4], ['Maßnahmen', f.mass, 5], ['Lernpunkte', f.lern, 2]])
    if (l.length < min) fehler2.push(`klinik ${f.id}: nur ${l.length} ${n}`);
  for (const l of [...f.anamnese, ...f.unters]) if (!l.f || !l.a) fehler2.push(`klinik ${f.id}: unvollständige Zeile`);
  for (const d of f.diag) if (!d.f || !d.a) fehler2.push(`klinik ${f.id}: Diagnostik unvollständig`);
  if (f.dd.filter((x) => x.richtig).length !== 1) fehler2.push(`klinik ${f.id}: genau eine richtige Diagnose nötig`);
  if (f.mass.filter((x) => x.richtig).length < 3) fehler2.push(`klinik ${f.id}: zu wenige angezeigte Maßnahmen`);
  if (f.mass.filter((x) => !x.richtig).length < 2) fehler2.push(`klinik ${f.id}: zu wenige nicht angezeigte Maßnahmen`);
  if (!f.diag.some((d) => d.noetig) || !f.diag.some((d) => !d.noetig)) fehler2.push(`klinik ${f.id}: Diagnostik ohne Gewichtung`);
  for (const k of Object.keys(f.vital)) if (!['rr', 'hf', 'af', 'spo2', 'temp', 'bz', 'gcs'].includes(k)) fehler2.push(`klinik ${f.id}: Vitalwert ${k} unbekannt`);
  if (Object.keys(f.vital).length < 6) fehler2.push(`klinik ${f.id}: zu wenige Vitalwerte`);
}
if (new Set(klinik.map((f) => f.abt)).size !== klinik.length) fehler2.push('klinik: jede Abteilung nur einmal');
fs.writeFileSync('public/daten/klinik.json', JSON.stringify(klinik));
// Wortbestandteile der Fachsprache
const TF = ['teil', 'art', 'herkunft', 'bedeutung', 'beispiel', 'erklaerung', 'gruppe'];
const termini = [];
for (const z of fs.readFileSync('content/terminologie.txt', 'utf8').split('\n')) {
  if (!z.trim() || z[0] === '#') continue;
  const sp = z.split('|').map((x) => x.trim());
  if (sp.length !== TF.length) { fehler2.push(`terminologie ${sp[0]}: ${sp.length} statt ${TF.length} Felder`); continue; }
  const o = {}; TF.forEach((f, i) => (o[f] = sp[i]));
  if (!['praefix', 'stamm', 'suffix'].includes(o.art)) fehler2.push(`terminologie ${o.teil}: Art ${o.art} unbekannt`);
  if (!['gr', 'lat', 'gr/lat'].includes(o.herkunft)) fehler2.push(`terminologie ${o.teil}: Herkunft ${o.herkunft} unbekannt`);
  if (o.art === 'suffix' && !o.teil.startsWith('-')) fehler2.push(`terminologie ${o.teil}: Suffix ohne Bindestrich`);
  if (o.art === 'praefix' && !o.teil.endsWith('-')) fehler2.push(`terminologie ${o.teil}: Präfix ohne Bindestrich`);
  if (!o.beispiel || !o.erklaerung || !o.bedeutung) fehler2.push(`terminologie ${o.teil}: Angabe fehlt`);
  termini.push(o);
}
if (termini.length < 50) fehler2.push(`terminologie: nur ${termini.length} Bestandteile`);
if (new Set(termini.map((t) => t.teil)).size !== termini.length) fehler2.push('terminologie: doppelter Bestandteil');
fs.writeFileSync('public/daten/terminologie.json', JSON.stringify(termini));
if (fehler2.length) { console.error(fehler2.join('\n')); process.exit(1); }
fs.writeFileSync('public/daten/labor.json', JSON.stringify({ werte, faelle: laborfaelle }));
console.log(`${Object.keys(details).length} Strukturdetails, ${werte.length} Laborwerte, ${laborfaelle.length} Laborfälle, ${stoffe.length} Wirkstoffe, ${gewebe.length} Gewebe, ${muendlich.length} Prüfungsfragen, ${klinik.length} Klinikfälle, ${termini.length} Wortbestandteile`);
console.log(`${module.length} Module, ${lektionen.length} Lektionen, ${lektionen.reduce((a, l) => a + l.fragen.length, 0)} Aufgaben, ${begriffe.length} Lexikonbegriffe`);
