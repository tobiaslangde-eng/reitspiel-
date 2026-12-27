// Erzeugt die Web-3D-Modelle aus dem Datensatz BodyParts3D (CC BY-SA 2.1 JP).
// Aufruf: node scripts/modell.mjs <Pfad zu BodyParts3D_data> [ebene …]
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { ladeNamen, basis, seite, serie } from './namen.mjs';
import { ergaenzungen } from './ergaenzungen.mjs';
const [, , quelle, ebene] = process.argv;
const EBENEN = ['skelett', 'muskeln', 'organe', 'gefaesse', 'nerven', 'haut', 'lymphe'];
const TMP = path.join('node_modules', '.modell'); fs.mkdirSync(TMP, { recursive: true });
if (!ebene) {
  const t = EBENEN.map((e) => new Promise((ok, no) => spawn(process.execPath, [process.argv[1], quelle, e], { stdio: 'inherit' }).on('exit', (c) => (c ? no(e) : ok()))));
  await Promise.all(t);
  const alle = EBENEN.flatMap((e) => JSON.parse(fs.readFileSync(path.join(TMP, e + '.json'))));
  fs.mkdirSync('public/daten', { recursive: true });
  fs.writeFileSync('public/daten/anatomie.json', JSON.stringify(alle));
  console.log('Strukturen:', alle.length); process.exit(0);
}
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const namen = ladeNamen('content/anatomie/strukturen.txt');
const en = new Map();
for (const l of fs.readFileSync(path.join(quelle, 'parts_list_e.txt'), 'utf8').split(/\r?\n/)) { const [k, v] = l.split('\t'); if (v) en.set(k, v); }
for (const l of fs.readFileSync(path.join(quelle, 'composite_parts.txt'), 'utf8').split(/\r?\n/)) { const p = l.split('\t'); if (p[3] && !en.has(p[2])) en.set(p[2], p[3]); }
const DICHTE = { skelett: 6, muskeln: 11, organe: 4, gefaesse: 2.4, nerven: 3.2, haut: 16, lymphe: 5 };
const MAX = { skelett: 13000, muskeln: 7000, organe: 38000, gefaesse: 16000, nerven: 15000, haut: 120000, lymphe: 7000 };
// Wie oft die Oberfläche geglättet wird: die Segmentierungsdaten haben Treppenstufen in Schichtrichtung
const GLATT = { skelett: 6, muskeln: 10, organe: 12, gefaesse: 8, nerven: 8, haut: 10, lymphe: 8 };

/** Taubin-Glättung: schrumpft nicht, weil auf jeden Glättungsschritt ein leichter Aufblähschritt folgt. */
function glaette(pos, idx, runden, lam = 0.55, mu = -0.58) {
  const n = pos.length / 3;
  const grad = new Uint16Array(n), kante = new Uint32Array(idx.length * 2);
  for (let i = 0; i < idx.length; i += 3) for (let j = 0; j < 3; j++) { grad[idx[i + j]] += 2; }
  const start = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) start[i + 1] = start[i] + grad[i];
  const fuell = start.slice(0, n);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    kante[fuell[a]++] = b; kante[fuell[a]++] = c; kante[fuell[b]++] = a; kante[fuell[b]++] = c; kante[fuell[c]++] = a; kante[fuell[c]++] = b;
  }
  let p = pos, q = new Float32Array(pos.length);
  for (let r = 0; r < runden * 2; r++) {
    const f = r % 2 ? mu : lam;
    for (let i = 0; i < n; i++) {
      const s = start[i], e = start[i + 1], k = e - s;
      if (!k) { q[i * 3] = p[i * 3]; q[i * 3 + 1] = p[i * 3 + 1]; q[i * 3 + 2] = p[i * 3 + 2]; continue; }
      let x = 0, y = 0, z = 0;
      for (let j = s; j < e; j++) { const v = kante[j] * 3; x += p[v]; y += p[v + 1]; z += p[v + 2]; }
      q[i * 3] = p[i * 3] + f * (x / k - p[i * 3]);
      q[i * 3 + 1] = p[i * 3 + 1] + f * (y / k - p[i * 3 + 1]);
      q[i * 3 + 2] = p[i * 3 + 2] + f * (z / k - p[i * 3 + 2]);
    }
    const t = p; p = q; q = t;
  }
  return p;
}

function ladeSTL(f) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(80), map = new Map(), pos = [], idx = new Uint32Array(n * 3); let k = 0;
  for (let i = 0, o = 84; i < n; i++, o += 50) {
    const t = [];
    for (let j = 0; j < 3; j++) {
      const p = o + 12 + j * 12, x = b.readFloatLE(p), y = b.readFloatLE(p + 4), z = b.readFloatLE(p + 8);
      const h = `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)}`; let v = map.get(h);
      if (v === undefined) { v = pos.length / 3; map.set(h, v); pos.push(x, z, -y); } // Y-Achse nach oben
      t.push(v);
    }
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) { idx[k++] = t[0]; idx[k++] = t[1]; idx[k++] = t[2]; }
  }
  return { pos: new Float32Array(pos), idx: idx.slice(0, k) };
}
const flaeche = ({ pos: p, idx }) => { let s = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]; s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; };
/** Hauptachse der Punktwolke (Potenzmethode auf der Kovarianzmatrix): Faserrichtung für die Oberflächenstruktur */
function hauptachse(p, n) {
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += p[i * 3]; cy += p[i * 3 + 1]; cz += p[i * 3 + 2]; }
  cx /= n; cy /= n; cz /= n;
  const c = [0, 0, 0, 0, 0, 0]; // xx xy xz yy yz zz
  for (let i = 0; i < n; i++) {
    const x = p[i * 3] - cx, y = p[i * 3 + 1] - cy, z = p[i * 3 + 2] - cz;
    c[0] += x * x; c[1] += x * y; c[2] += x * z; c[3] += y * y; c[4] += y * z; c[5] += z * z;
  }
  let v = [0.3, 0.9, 0.31];
  for (let k = 0; k < 24; k++) {
    const x = c[0] * v[0] + c[1] * v[1] + c[2] * v[2], y = c[1] * v[0] + c[3] * v[1] + c[4] * v[2], z = c[2] * v[0] + c[4] * v[1] + c[5] * v[2];
    const l = Math.hypot(x, y, z) || 1; v = [x / l, y / l, z / l];
  }
  return v;
}
const bytes = []; const varint = (v) => { v = v < 0 ? -v * 2 - 1 : v * 2; while (v > 127) { bytes.push((v & 127) | 128); v = Math.floor(v / 128); } bytes.push(v); };
const Q = 0.05; // Quantisierung in mm
const liste = []; let tris = 0;
function schreibe(m, info) {
  let { pos, idx } = m;
  const [remap, n] = MeshoptEncoder.reorderMesh(idx, true, true); // remap: alt -> neu, idx bereits umgeschrieben
  const np = new Float32Array(n * 3);
  for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) np.set(pos.subarray(i * 3, i * 3 + 3), remap[i] * 3);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let a = 0; a < 3; a++) { let v0 = 0; for (let i = 0; i < n; i++) { const f = np[i * 3 + a]; lo[a] = Math.min(lo[a], f); hi[a] = Math.max(hi[a], f); const v = Math.round(f / Q); varint(v - v0); v0 = v; } }
  let i0 = 0; for (const i of idx) { varint(i - i0); i0 = i; }
  const pa = hauptachse(np, n);
  tris += idx.length / 3;
  liste.push({ ...info, n, t: idx.length, b: [...lo, ...hi].map((x) => Math.round(x)), pa: pa.map((x) => Math.round(x * 100) / 100) });
}
for (const f of fs.readdirSync(path.join(quelle, 'stl'))) {
  if (!f.endsWith('.stl') || /nsn/.test(f) && !/14543/.test(f)) continue;
  const id = f.replace(/\.stl$/, ''), name = en.get(id.replace('nsn', '')) || '';
  const n = (id === 'BP44' || id === 'BP45' ? null : namen.get(id.toLowerCase())) || namen.get(basis(name)) || serie(basis(name));
  if (!n) { if (ebene === 'skelett') console.log('ohne Zuordnung:', id, name); continue; }
  if (n.ebene !== ebene) continue;
  const m = ladeSTL(path.join(quelle, 'stl', f));
  if (GLATT[ebene]) m.pos = glaette(m.pos, m.idx, GLATT[ebene]);
  const ziel = Math.min(MAX[ebene], 240 + Math.round(flaeche(m) / DICHTE[ebene]));
  if (m.idx.length / 3 > ziel) {
    let [idx, err] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, ziel * 3, 0.03, []);
    if (idx.length / 3 > ziel * 1.6) [idx] = MeshoptSimplifier.simplifySloppy(m.idx, m.pos, 3, null, Math.round(ziel * 1.3) * 3, 0.05);
    m.idx = idx;
  }
  if (!m.idx.length) { console.log('leer', id); continue; }
  const s = seite(name) || (id === 'BP24' || id === 'BP49' ? 'L' : id === 'BP28' || id === 'BP50' ? 'R' : '');
  schreibe(m, { id, k: basis(name) || id.toLowerCase(), e: ebene, s, de: n.de, lat: n.lat, v: n.vers, f: n.fkt, c: n.klinik });
}
for (const z of ergaenzungen(quelle, ladeSTL).filter((z) => z.e === ebene)) { const { mesh, ...info } = z; schreibe(mesh, { ...info, schema: 1 }); }
const gz = zlib.gzipSync(Uint8Array.from(bytes), { level: 9 });
fs.writeFileSync(`public/modell/${ebene}.json`, JSON.stringify(gz.toString('base64'))); // Base64 in JSON: wird überall als normale Seitendatei ausgeliefert
fs.writeFileSync(path.join(TMP, ebene + '.json'), JSON.stringify(liste));
console.log(ebene, liste.length, 'Teile', Math.round(tris / 1000) + 'k Dreiecke', Math.round(gz.length / 1024) + ' KB');
