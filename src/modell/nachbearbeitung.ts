// Umgebungsverdeckung (Ambient Occlusion) aus dem Tiefenpuffer: Spalten zwischen Organen,
// Knochenfurchen und Muskelzwischenräume werden dunkler. Das erzeugt die räumliche Tiefe,
// die eine reine Beleuchtung ohne Verdeckung nicht liefern kann.
import * as THREE from 'three';

const QUAD = new THREE.BufferGeometry();
QUAD.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
QUAD.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

const KOPF = /* glsl */`
varying vec2 vUv;
uniform sampler2D tTiefe; uniform vec2 uGroesse; uniform mat4 uProjInv; uniform float uNah; uniform float uFern;
vec3 sichtPos(vec2 uv, float d){ vec4 c = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
float tiefe(vec2 uv){ return texture2D(tTiefe, uv).x; }
`;

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Horizontbasierte Verdeckung, halbe Auflösung */
const AO_FRAG = /* glsl */`
#include <common>
${KOPF}
uniform float uRadius; uniform float uStaerke; uniform int uProben; uniform float uBrenn;
float ig(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  float d = tiefe(vUv);
  if (d >= 0.9999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = sichtPos(vUv, d);
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  // Fester Suchkreis auf dem Bildschirm: die Verdeckung bleibt beim Zoomen gleich stark
  float sr = uRadius;
  float radius = sr * (-p.z) * 2.0 / uBrenn;
  float dreh = ig(gl_FragCoord.xy) * 6.2831853;
  float summe = 0.0; float gewicht = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= uProben) break;
    float a = dreh + float(i) * 2.3999632; // goldener Winkel
    float r = sr * sqrt((float(i) + 0.5) / float(uProben));
    vec2 uv2 = vUv + vec2(cos(a), sin(a)) * r * vec2(1.0, uGroesse.x / uGroesse.y);
    if (uv2.x < 0.0 || uv2.x > 1.0 || uv2.y < 0.0 || uv2.y > 1.0) continue;
    float d2 = tiefe(uv2);
    if (d2 >= 0.9999) { gewicht += 1.0; continue; }
    vec3 q = sichtPos(uv2, d2);
    vec3 v = q - p;
    float l = length(v);
    float nv = dot(n, v / max(l, 1e-4));
    float abfall = clamp(1.0 - l / radius, 0.0, 1.0);
    summe += clamp(nv - 0.12, 0.0, 1.0) * abfall;
    gewicht += 1.0;
  }
  float ao = 1.0 - uStaerke * (summe / max(gewicht, 1.0)) * 2.6;
  gl_FragColor = vec4(clamp(ao, 0.0, 1.0), -p.z, 0.0, 1.0);
}
`;

/** Weichzeichnen der Verdeckung mit Tiefenschwelle, Tonwertabbildung und Ausgabe */
const AUS_FRAG = /* glsl */`
#include <common>
${KOPF}
vec3 nachSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(vec3(0.0031308), c)); }
uniform sampler2D tFarbe; uniform sampler2D tAo; uniform float uBelichtung; uniform float uAoMass;
vec3 aces(vec3 x){
  const mat3 ein = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 aus = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  x = ein * x; vec3 a = x * (x + 0.0245786) - 0.000090537; vec3 b = x * (0.983729 * x + 0.4329510) + 0.238081;
  return clamp(aus * (a / b), 0.0, 1.0);
}
void main(){
  vec4 farbe = texture2D(tFarbe, vUv);
  vec2 ps = 1.0 / (uGroesse * uAoMass);
  vec4 mitte = texture2D(tAo, vUv);
  float summe = mitte.x, gew = 1.0;
  for (int i = 0; i < 24; i++) {
    vec2 o = vec2(float(i % 5) - 2.0, float(i / 5) - 2.0) * ps;
    vec4 s = texture2D(tAo, vUv + o);
    float w = step(abs(s.y - mitte.y), max(mitte.y * 0.02, 1.5));
    summe += s.x * w; gew += w;
  }
  float ao = summe / gew;
  vec3 c = farbe.rgb * mix(1.0, ao, step(0.0001, farbe.a));
  gl_FragColor = vec4(nachSRGB(aces(c * uBelichtung)), farbe.a);
}
`;

export class Verdeckung {
  private szene = new THREE.Scene();
  private kam = new THREE.Camera();
  private aoZiel: THREE.WebGLRenderTarget;
  private farbZiel: THREE.WebGLRenderTarget;
  private aoMat: THREE.ShaderMaterial;
  private ausMat: THREE.ShaderMaterial;
  private netz = Object.assign(new THREE.Mesh(QUAD), { frustumCulled: false });
  constructor(private renderer: THREE.WebGLRenderer, proben = 12, public massstab = 0.5) {
    const tiefe = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    tiefe.format = THREE.DepthFormat;
    this.farbZiel = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: tiefe, samples: 4 });
    this.aoZiel = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const gemeinsam = { tTiefe: { value: tiefe }, uGroesse: { value: new THREE.Vector2(1, 1) }, uProjInv: { value: new THREE.Matrix4() }, uNah: { value: 10 }, uFern: { value: 12000 } };
    this.aoMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AO_FRAG, uniforms: { ...gemeinsam, uRadius: { value: 0.055 }, uStaerke: { value: 1.0 }, uProben: { value: proben }, uBrenn: { value: 2 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.ausMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AUS_FRAG, uniforms: { ...gemeinsam, tFarbe: { value: this.farbZiel.texture }, tAo: { value: this.aoZiel.texture }, uBelichtung: { value: 1 }, uAoMass: { value: massstab } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.szene.add(this.netz);
  }
  groesse(w: number, h: number) {
    const pr = this.renderer.getPixelRatio(), bw = Math.max(1, Math.round(w * pr)), bh = Math.max(1, Math.round(h * pr));
    this.farbZiel.setSize(bw, bh);
    this.aoZiel.setSize(Math.max(1, Math.round(bw * this.massstab)), Math.max(1, Math.round(bh * this.massstab)));
    for (const m of [this.aoMat, this.ausMat]) m.uniforms.uGroesse.value.set(bw, bh);
  }
  rendere(szene: THREE.Scene, kamera: THREE.PerspectiveCamera, belichtung: number) {
    const r = this.renderer;
    r.setRenderTarget(this.farbZiel); r.clear(); r.render(szene, kamera);
    for (const m of [this.aoMat, this.ausMat]) {
      m.uniforms.uProjInv.value.copy(kamera.projectionMatrixInverse);
      m.uniforms.uNah.value = kamera.near; m.uniforms.uFern.value = kamera.far;
    }
    this.aoMat.uniforms.uBrenn.value = kamera.projectionMatrix.elements[5];
    this.ausMat.uniforms.uBelichtung.value = belichtung;
    this.netz.material = this.aoMat; r.setRenderTarget(this.aoZiel); r.clear(); r.render(this.szene, this.kam);
    this.netz.material = this.ausMat; r.setRenderTarget(null); r.clear(); r.render(this.szene, this.kam);
  }
  staerke(v: number) { this.aoMat.uniforms.uStaerke.value = v; }
  ende() { this.farbZiel.dispose(); this.aoZiel.dispose(); this.aoMat.dispose(); this.ausMat.dispose(); QUAD.dispose(); }
}
