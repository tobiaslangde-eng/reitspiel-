import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Ebene, Struktur } from '../lib/typen';
import { farbe } from './farben';
import { baueMaterial, bewegung, stufeRaten, umgebung, type Stufe } from './material';
import { Verdeckung } from './nachbearbeitung';

export const EBENEN: Ebene[] = ['haut', 'muskeln', 'gefaesse', 'nerven', 'lymphe', 'organe', 'skelett'];
const Q = 0.05;
const cache = new Map<Ebene, Promise<Daten>>();
export interface Daten { pos: Float32Array; nor: Int8Array; idx: Uint32Array; part: Uint16Array; bereich: Map<string, [number, number]> }
let strukturen: Promise<Struktur[]> | null = null;
export const basisPfad = import.meta.env.BASE_URL;
export const ladeStrukturen = () => (strukturen ??= fetch(`${basisPfad}daten/anatomie.json`).then((r) => { if (!r.ok) throw new Error('Anatomiedaten nicht erreichbar'); return r.json(); }).catch((e) => { strukturen = null; throw e; }));

async function entpacke(r: Response): Promise<Uint8Array> {
  const b64 = (await r.json()) as string, bin = atob(b64), roh = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) roh[i] = bin.charCodeAt(i);
  if (roh[0] !== 0x1f || roh[1] !== 0x8b) return roh; // bereits durch den Server entpackt
  return new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
/** Dekodiert eine Gewebeebene (Varint-Deltas) und berechnet weiche Normalen */
export function ladeEbene(e: Ebene, alle: Struktur[]): Promise<Daten> {
  let p = cache.get(e);
  if (!p) {
    p = fetch(`${basisPfad}modell/${e}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`Ebene ${e} nicht erreichbar`);
      const b = await entpacke(r), teile = alle.filter((s) => s.e === e);
      const nv = teile.reduce((a, s) => a + s.n, 0), ni = teile.reduce((a, s) => a + s.t, 0);
      const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni), part = new Uint16Array(nv), nor = new Float32Array(nv * 3), n8 = new Int8Array(nv * 4);
      const bereich = new Map<string, [number, number]>(); let o = 0, v0 = 0, i0 = 0;
      const lies = () => { let x = 0, f = 1, c: number; do { c = b[o++]; x += (c & 127) * f; f *= 128; } while (c > 127); return x & 1 ? -(x + 1) / 2 : x / 2; };
      teile.forEach((s, pi) => {
        for (let a = 0; a < 3; a++) { let v = 0; for (let i = 0; i < s.n; i++) { v += lies(); pos[(v0 + i) * 3 + a] = v * Q; } }
        part.fill(pi, v0, v0 + s.n); let q = 0;
        for (let i = 0; i < s.t; i++) { q += lies(); idx[i0 + i] = q + v0; }
        bereich.set(s.id, [i0, s.t]); v0 += s.n; i0 += s.t;
      });
      for (let i = 0; i < ni; i += 3) {
        const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3;
        const ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2], vx = pos[C] - pos[A], vy = pos[C + 1] - pos[A + 1], vz = pos[C + 2] - pos[A + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const k of [A, B, C]) { nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz; }
      }
      for (let i = 0; i < nv; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let a = 0; a < 3; a++) n8[i * 4 + a] = (nor[i * 3 + a] / l) * 127; }
      return { pos, nor: n8, idx, part, bereich };
    });
    p.catch(() => cache.delete(e)); cache.set(e, p);
  }
  return p;
}
interface EbeneSzene { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; tex: THREE.DataTexture; achsen: THREE.DataTexture; zentren: THREE.DataTexture; anim: THREE.DataTexture; teile: Struktur[]; d: Daten; farben: THREE.Color[] }
export interface Bewegt { art: 1 | 2 | 3 | 4 | 5 | 6; staerke: number; frequenz: number; phase?: number }
export type Zustand = 'normal' | 'markiert' | 'geist' | 'aus';
const CODE: Record<Zustand, number> = { aus: 0, geist: 85, normal: 170, markiert: 255 };

export class Koerper {
  szene = new THREE.Scene(); kamera = new THREE.PerspectiveCamera(28, 1, 10, 12000); renderer: THREE.WebGLRenderer; steuerung: OrbitControls;
  ebenen = new Map<Ebene, EbeneSzene>(); alle: Struktur[] = []; perId = new Map<string, Struktur>();
  sichtbar = new Set<Ebene>(); deckkraft: Partial<Record<Ebene, number>> = {}; versteckt = new Set<string>(); isoliert: Set<string> | null = null; markiert = new Set<string>(); /** Nicht markierte Teile nur angedeutet zeichnen */ geist = false; /** Letzter Trefferpunkt in Modellkoordinaten */ punkt = new THREE.Vector3();
  /** Dreht die Kamera langsam um das Modell */ buehne = false;
  /** Laufende Bewegungen je Struktur */ bewegt = new Map<string, Bewegt>(); /** 0 = angehalten, 1 = Echtzeit */ tempo = 1; private letzte = 0;
  private schmutzig = true; private raf = 0; private flug: { t: number; vonZ: THREE.Vector3; zuZ: THREE.Vector3; vonP: THREE.Vector3; zuP: THREE.Vector3 } | null = null;
  schnitt = { achse: null as null | 'x' | 'y' | 'z', wert: 0 }; private ebene = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  beiFrame: (() => void) | null = null; private ro: ResizeObserver;
  private schluessel = new THREE.DirectionalLight('#fff4ea', 1.9);
  stufe: Stufe; ao: Verdeckung | null = null;
  constructor(public canvas: HTMLCanvasElement, opt: { alpha?: boolean; preserve?: boolean; stufe?: Stufe } = {}) {
    this.stufe = opt.stufe ?? stufeRaten();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.stufe !== 'sparsam', alpha: opt.alpha ?? true, preserveDrawingBuffer: opt.preserve, powerPreference: 'high-performance' });
    const maxPr = this.stufe === 'hoch' ? 2 : this.stufe === 'mittel' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, maxPr)); this.renderer.localClippingEnabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    if (this.stufe !== 'sparsam') { this.ao = new Verdeckung(this.renderer, this.stufe === 'hoch' ? 16 : 10, this.stufe === 'hoch' ? 1 : 0.5); this.ao.staerke(1.6); }
    // Studio-Umgebung: sorgt für weiche Reflexe und Tiefe statt flacher Flächen
    this.szene.environment = umgebung(this.renderer); this.szene.environmentIntensity = 0.62;
    const kante = new THREE.DirectionalLight('#bcd3ff', 1.1); kante.position.set(-900, 500, -1400);
    const unten = new THREE.DirectionalLight('#ffd9c4', 0.35); unten.position.set(300, -800, 600);
    this.schluessel.position.set(-500, 700, 1200);
    this.kamera.add(this.schluessel, kante, unten); this.szene.add(this.kamera, new THREE.HemisphereLight('#eef3ff', '#6b5a52', 0.5));
    this.steuerung = new OrbitControls(this.kamera, canvas); const s = this.steuerung;
    s.enableDamping = true; s.dampingFactor = 0.12; s.minDistance = 90; s.maxDistance = 6000; s.zoomToCursor = true; s.addEventListener('change', () => (this.schmutzig = true));
    s.addEventListener('start', () => (this.flug = null));
    this.ansicht('vorn', false);
    this.ro = new ResizeObserver(() => this.groesse()); this.ro.observe(canvas.parentElement ?? canvas); this.groesse();
    const lauf = (t: number) => { this.raf = requestAnimationFrame(lauf); this.tick(t); }; this.raf = requestAnimationFrame(lauf);
  }
  groesse() { const p = this.canvas.parentElement ?? this.canvas, w = p.clientWidth || 1, h = p.clientHeight || 1; this.renderer.setSize(w, h, false); this.canvas.style.width = '100%'; this.canvas.style.height = '100%'; this.kamera.aspect = w / h; this.kamera.updateProjectionMatrix(); this.ao?.groesse(w, h); this.schmutzig = true; }
  /** Bewegungen je Struktur setzen (leere Karte: alles ruhig) */
  setzeBewegung(b: Map<string, Bewegt>) {
    this.bewegt = b;
    for (const z of this.ebenen.values()) {
      const a = z.anim.image.data as Float32Array; a.fill(0);
      z.teile.forEach((s, i) => { const x = b.get(s.id); if (x) a.set([x.art, x.staerke, x.phase ?? 0, x.frequenz], i * 4); });
      z.anim.needsUpdate = true;
    }
    this.schmutzig = true;
  }
  /** Erregungsfront: breitet sich kugelförmig vom Ursprung aus (Reizleitung) */
  starteErregung(ursprung: THREE.Vector3, tempo = 300, weite = 260) { this.erregung = { p: ursprung.clone(), tempo, weite, t: 0 }; }
  stoppeErregung() { this.erregung = null; }
  private erregung: { p: THREE.Vector3; tempo: number; weite: number; t: number } | null = null;
  private tick(t: number) {
    const dt = this.letzte ? Math.min(0.1, (t - this.letzte) / 1000) : 0; this.letzte = t;
    if (this.bewegt.size && this.tempo > 0) { bewegung.zeit.value += dt * this.tempo; this.schmutzig = true; }
    if (this.erregung) {
      const er = this.erregung; er.t += dt * Math.max(this.tempo, 0.0001);
      const r = er.t * er.tempo;
      if (r > er.weite) { er.t = 0; }
      bewegung.erregung.value.set(er.p.x, er.p.y, er.p.z, r);
      this.schmutzig = true;
    } else if (bewegung.erregung.value.w >= 0) bewegung.erregung.value.w = -1;
    if (this.buehne && !this.flug) { this.drehe(dt * 0.45); }
    const f = this.flug;
    if (f) { if (!f.t) f.t = t; const u = Math.min(1, (t - f.t) / 650), k = 1 - (1 - u) ** 3; this.steuerung.target.lerpVectors(f.vonZ, f.zuZ, k); this.kamera.position.lerpVectors(f.vonP, f.zuP, k); if (u >= 1) this.flug = null; this.schmutzig = true; }
    this.steuerung.update();
    if (this.schmutzig) { this.schmutzig = false; this.male(); this.beiFrame?.(); }
  }
  private male() {
    this.kamera.updateMatrixWorld();
    if (this.ao) this.ao.rendere(this.szene, this.kamera, this.renderer.toneMappingExposure);
    else this.renderer.render(this.szene, this.kamera);
  }
  zeichne() { this.schmutzig = true; }
  jetzt() { this.steuerung.update(); this.male(); }
  async lade(ebenen: Ebene[]) {
    if (!this.alle.length) { this.alle = await ladeStrukturen(); this.alle.forEach((s) => this.perId.set(s.id, s)); }
    await Promise.all(ebenen.filter((e) => !this.ebenen.has(e)).map(async (e) => {
      const d = await ladeEbene(e, this.alle); if (this.ebenen.has(e)) return;
      const teile = this.alle.filter((s) => s.e === e), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true)); g.setAttribute('teil', new THREE.BufferAttribute(new Float32Array(d.part), 1)); g.setIndex(new THREE.BufferAttribute(d.idx, 1));
      const tex = new THREE.DataTexture(new Uint8Array(teile.length * 4), teile.length, 1, THREE.RGBAFormat); tex.needsUpdate = true;
      // Hauptachse jedes Teils: Richtung der Faserstruktur
      const ad = new Uint8Array(teile.length * 4);
      teile.forEach((s, i) => { const a = s.pa ?? [0, 1, 0]; for (let k = 0; k < 3; k++) ad[i * 4 + k] = Math.round((a[k] * 0.5 + 0.5) * 255); ad[i * 4 + 3] = 255; });
      const achsen = new THREE.DataTexture(ad, teile.length, 1, THREE.RGBAFormat); achsen.needsUpdate = true;
      // Schwerpunkt und halbe Länge je Teil: Bezugspunkt für Bewegungen
      const zd = new Float32Array(teile.length * 4);
      teile.forEach((s, i) => { const c = [(s.b[0] + s.b[3]) / 2, (s.b[1] + s.b[4]) / 2, (s.b[2] + s.b[5]) / 2]; zd.set(c, i * 4); zd[i * 4 + 3] = Math.max(8, Math.hypot(s.b[3] - s.b[0], s.b[4] - s.b[1], s.b[5] - s.b[2]) / 2); });
      const zentren = new THREE.DataTexture(zd, teile.length, 1, THREE.RGBAFormat, THREE.FloatType); zentren.minFilter = zentren.magFilter = THREE.NearestFilter; zentren.needsUpdate = true;
      const anim = new THREE.DataTexture(new Float32Array(teile.length * 4), teile.length, 1, THREE.RGBAFormat, THREE.FloatType); anim.minFilter = anim.magFilter = THREE.NearestFilter; anim.needsUpdate = true;
      const mat = baueMaterial(e, tex, achsen, zentren, anim, this.stufe);
      const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = e === 'haut' ? 5 : e === 'muskeln' ? 4 : 0; this.szene.add(mesh);
      this.ebenen.set(e, { mesh, mat, tex, achsen, zentren, anim, teile, d, farben: teile.map((s) => new THREE.Color(farbe(s))) });
      if (this.bewegt.size) this.setzeBewegung(this.bewegt);
    }));
    this.aktualisiere();
  }
  zustand(s: Struktur): Zustand {
    if (this.versteckt.has(s.id)) return 'aus';
    if (this.markiert.has(s.id)) return 'markiert';
    if (this.isoliert && !this.isoliert.has(s.id)) return 'aus';
    return this.sichtbar.has(s.e) ? (this.geist ? 'geist' : 'normal') : this.isoliert?.has(s.id) ? 'normal' : 'aus';
  }
  /** Abweichende Farbe für einzelne Strukturen, etwa im Krankheitsvergleich */
  farbwahl = new Map<string, string>();
  aktualisiere() {
    for (const [e, z] of this.ebenen) {
      const a = z.tex.image.data as Uint8Array; let einer = false;
      z.teile.forEach((s, i) => { const st = this.zustand(s), eigen = this.farbwahl.get(s.id), c = eigen ? new THREE.Color(eigen) : z.farben[i]; let hex = c.getHex(THREE.SRGBColorSpace); if (st === 'markiert') hex = 0x1f9ed6; a.set([hex >> 16, (hex >> 8) & 255, hex & 255, CODE[st]], i * 4); if (st !== 'aus') einer = true; });
      z.tex.needsUpdate = true; z.mesh.visible = einer;
      const o = this.deckkraft[e] ?? 1, tr = o < 1; if (z.mat.transparent !== tr) { z.mat.transparent = tr; z.mat.needsUpdate = true; } z.mat.opacity = o;
      const cp = this.schnitt.achse ? [this.ebene] : null; if (!!z.mat.clippingPlanes !== !!cp) z.mat.needsUpdate = true; z.mat.clippingPlanes = cp;
    }
    this.schmutzig = true;
  }
  setzeSchnitt(achse: null | 'x' | 'y' | 'z', wert: number) {
    this.schnitt = { achse, wert }; const n = { x: [-1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }[achse ?? 'x'] as [number, number, number];
    this.ebene.set(new THREE.Vector3(...n), wert); this.aktualisiere();
  }
  box(ids: Iterable<string>) { const b = new THREE.Box3(); for (const id of ids) { const s = this.perId.get(id); if (s) { b.expandByPoint(new THREE.Vector3(s.b[0], s.b[1], s.b[2])); b.expandByPoint(new THREE.Vector3(s.b[3], s.b[4], s.b[5])); } } return b; }
  fliegeZu(ids: Iterable<string>, rand = 1.35, animiert = true, richtung?: THREE.Vector3) {
    const b = this.box(ids); if (b.isEmpty()) return; const m = b.getCenter(new THREE.Vector3()), r = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 14);
    const d = (r * rand) / Math.sin((this.kamera.fov / 2) * (Math.PI / 180)) / Math.min(1, this.kamera.aspect);
    const dir = richtung?.clone().normalize() ?? this.kamera.position.clone().sub(this.steuerung.target).normalize(); this.setzeBlick(m, m.clone().addScaledVector(dir, d), animiert);
  }
  setzeBlick(ziel: THREE.Vector3, pos: THREE.Vector3, animiert = true) {
    if (animiert && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.flug = { t: 0, vonZ: this.steuerung.target.clone(), zuZ: ziel, vonP: this.kamera.position.clone(), zuP: pos };
    else { this.steuerung.target.copy(ziel); this.kamera.position.copy(pos); this.steuerung.update(); }
    this.schmutzig = true;
  }
  ansicht(a: 'vorn' | 'hinten' | 'links' | 'rechts' | 'oben', animiert = true, bereich: [number, number] = [0, 1650]) {
    const dir = { vorn: [0, 0, 1], hinten: [0, 0, -1], links: [1, 0, 0], rechts: [-1, 0, 0], oben: [0, 1, 0.001] }[a], h = bereich[1] - bereich[0], z = new THREE.Vector3(0, (bereich[0] + bereich[1]) / 2, 95);
    const d = (h * 0.56) / Math.tan((this.kamera.fov / 2) * (Math.PI / 180)) * Math.max(1, 0.46 / this.kamera.aspect); this.setzeBlick(z, z.clone().add(new THREE.Vector3(...(dir as [number, number, number])).multiplyScalar(d)), animiert);
  }
  zoom(f: number) { const t = this.steuerung.target; this.setzeBlick(t.clone(), t.clone().add(this.kamera.position.clone().sub(t).multiplyScalar(f))); }
  drehe(rad: number) { const t = this.steuerung.target; this.setzeBlick(t.clone(), t.clone().add(this.kamera.position.clone().sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), rad)), false); }
  /** Strahltest gegen sichtbare Teile: erst Hüllquader, dann Dreiecke */
  treffer(x: number, y: number): Struktur | null {
    const r = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.kamera);
    let best = Infinity, fund: Struktur | null = null; const bx = new THREE.Box3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3();
    for (const [e, z] of this.ebenen) {
      if ((this.deckkraft[e] ?? 1) < 0.6) continue;
      for (const s of z.teile) {
        const st = this.zustand(s); if (st === 'aus' || st === 'geist') continue;
        bx.min.set(s.b[0] - 1, s.b[1] - 1, s.b[2] - 1); bx.max.set(s.b[3] + 1, s.b[4] + 1, s.b[5] + 1); if (!ray.ray.intersectsBox(bx)) continue;
        const [i0, n] = z.d.bereich.get(s.id)!, { idx, pos } = z.d;
        for (let i = i0; i < i0 + n; i += 3) {
          if (ray.ray.intersectTriangle(A.fromArray(pos, idx[i] * 3), B.fromArray(pos, idx[i + 1] * 3), C.fromArray(pos, idx[i + 2] * 3), false, P)) {
            if (this.schnitt.achse && this.ebene.distanceToPoint(P) < 0) continue;
            const d = P.distanceTo(ray.ray.origin); if (d < best) { best = d; fund = s; this.punkt.copy(P); }
          }
        }
      }
    }
    return fund;
  }
  projiziere(s: Struktur) { const v = new THREE.Vector3((s.b[0] + s.b[3]) / 2, (s.b[1] + s.b[4]) / 2, (s.b[2] + s.b[5]) / 2).project(this.kamera); return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight, vorn: v.z < 1 }; }
  zuBild(p: THREE.Vector3) { const v = p.clone().project(this.kamera); return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight }; }
  /** Prüft auf einem Raster über der Hülle, wo die Struktur wirklich zu sehen ist */
  sichtpunkt(s: Struktur, n = 6): { v: THREE.Vector3; anteil: number } | null {
    this.kamera.updateMatrixWorld(); const r = this.canvas.getBoundingClientRect(), ecken = Array.from({ length: 8 }, (_, i) => this.zuBild(new THREE.Vector3(s.b[i & 1 ? 3 : 0], s.b[i & 2 ? 4 : 1], s.b[i & 4 ? 5 : 2])));
    const x0 = Math.max(4, Math.min(...ecken.map((e) => e.x))), x1 = Math.min(r.width - 4, Math.max(...ecken.map((e) => e.x))), y0 = Math.max(4, Math.min(...ecken.map((e) => e.y))), y1 = Math.min(r.height - 4, Math.max(...ecken.map((e) => e.y)));
    const f: { x: number; y: number; v: THREE.Vector3 }[] = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0), y = y0 + ((j + 0.5) / n) * (y1 - y0); if (this.treffer(r.left + x, r.top + y)?.id === s.id) f.push({ x, y, v: this.punkt.clone() }); }
    if (!f.length) return null; const mx = f.reduce((a, p) => a + p.x, 0) / f.length, my = f.reduce((a, p) => a + p.y, 0) / f.length; f.sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my)); return { v: f[0].v, anteil: f.length / (n * n) };
  }
  ende() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.steuerung.dispose(); for (const z of this.ebenen.values()) { z.mesh.geometry.dispose(); z.mat.dispose(); z.tex.dispose(); z.achsen.dispose(); z.zentren.dispose(); z.anim.dispose(); } this.ao?.ende(); this.renderer.dispose(); }
}
