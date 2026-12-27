// Gewebedarstellung: physikalisch basierte Materialien mit prozeduraler Oberflächenstruktur.
// Die Strukturen sind aus der Histologie abgeleitet (Muskelfasern längs der Hauptachse,
// Knochenoberfläche feinporig, Organe mit Kapselglanz) und ersetzen hochauflösende Texturdateien.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Ebene } from '../lib/typen';

export type Stufe = 'hoch' | 'mittel' | 'sparsam';

export interface GewebeArt {
  rauheit: number; klarlack: number; klarlackRauheit: number; glanz: number;
  /** Stärke der Oberflächenstruktur (Relief) */ relief: number;
  /** Grundfrequenz der Struktur in 1/mm */ feinheit: number;
  /** Längsfaserung entlang der Hauptachse (0 = keine) */ faser: number;
  /** Durchscheinen (vereinfachtes Streulicht) */ streuung: number;
  /** Farbkontrast der Struktur */ kontrast: number;
}
export const GEWEBE: Record<Ebene, GewebeArt> = {
  skelett: { rauheit: 0.66, klarlack: 0.08, klarlackRauheit: 0.6, glanz: 0.5, relief: 0.55, feinheit: 1.1, faser: 0.15, streuung: 0.08, kontrast: 0.14 },
  muskeln: { rauheit: 0.46, klarlack: 0.3, klarlackRauheit: 0.42, glanz: 0.5, relief: 0.8, feinheit: 0.6, faser: 0.95, streuung: 0.2, kontrast: 0.28 },
  organe: { rauheit: 0.44, klarlack: 0.3, klarlackRauheit: 0.3, glanz: 0.5, relief: 0.42, feinheit: 0.45, faser: 0.2, streuung: 0.3, kontrast: 0.26 },
  gefaesse: { rauheit: 0.33, klarlack: 0.5, klarlackRauheit: 0.3, glanz: 0.5, relief: 0.16, feinheit: 0.35, faser: 0.9, streuung: 0.3, kontrast: 0.14 },
  nerven: { rauheit: 0.42, klarlack: 0.4, klarlackRauheit: 0.35, glanz: 0.5, relief: 0.24, feinheit: 0.4, faser: 0.9, streuung: 0.28, kontrast: 0.16 },
  haut: { rauheit: 0.58, klarlack: 0.22, klarlackRauheit: 0.55, glanz: 0.5, relief: 0.3, feinheit: 2.4, faser: 0.1, streuung: 0.4, kontrast: 0.1 },
  lymphe: { rauheit: 0.4, klarlack: 0.35, klarlackRauheit: 0.4, glanz: 0.5, relief: 0.4, feinheit: 0.7, faser: 0.5, streuung: 0.3, kontrast: 0.18 },
};

const RAUSCHEN = /* glsl */`
float hs31(vec3 p){ p = fract(p * 0.3183099 + vec3(.11, .37, .73)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rsch(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hs31(i), hs31(i + vec3(1,0,0)), f.x), mix(hs31(i + vec3(0,1,0)), hs31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hs31(i + vec3(0,0,1)), hs31(i + vec3(1,0,1)), f.x), mix(hs31(i + vec3(0,1,1)), hs31(i + vec3(1,1,1)), f.x), f.y), f.z); }
const mat3 DREH = mat3(0.80, 0.36, -0.48, -0.48, 0.80, -0.36, 0.36, 0.48, 0.80); // bricht die Achsenausrichtung des Rauschens
float fbm(vec3 p){ vec3 q = p; float v = rsch(q) * 0.56; q = DREH * q * 2.07; v += rsch(q) * 0.29; q = DREH * q * 2.13; return v + rsch(q) * 0.15; }
`;

/** Höhenfeld der Gewebeoberfläche an einem Punkt (Modellkoordinaten in mm) */
const RELIEF = /* glsl */`
float gewebe(vec3 p, vec3 achse){
  float f = uFeinheit * 0.08;
  vec3 laengs = achse * dot(p, achse);
  vec3 quer = p - laengs;
  // Fasern: quer fein, längs gestreckt
  float fasern = fbm(quer * f * 3.0 + laengs * f * 0.2);
  float grob = fbm(p * f * 0.5);
  float fein = rsch(DREH * p * f * 4.5);
  return mix(grob, fasern, uFaser) * 0.84 + fein * 0.16;
}
`;

/** Prozedurale Struktur, Streulicht und Zustandsfarben in das Standardmaterial einhängen */
export interface Bewegung { zeit: { value: number }; erregung: { value: THREE.Vector4 } }
/** Geteilte Uniformwerte für alle Ebenen: Zeit und Erregungsfront */
export const bewegung: Bewegung = { zeit: { value: 0 }, erregung: { value: new THREE.Vector4(0, 0, 0, -1) } };

export function baueMaterial(e: Ebene, zustand: THREE.DataTexture, achsen: THREE.DataTexture, zentren: THREE.DataTexture, anim: THREE.DataTexture, stufe: Stufe): THREE.MeshPhysicalMaterial {
  const g = GEWEBE[e], fein = stufe !== 'sparsam';
  const mat = new THREE.MeshPhysicalMaterial({
    roughness: g.rauheit, metalness: 0, side: THREE.DoubleSide,
    clearcoat: fein ? g.klarlack : 0, clearcoatRoughness: g.klarlackRauheit,
  });
  mat.userData.ebene = e;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.zustand = { value: zustand };
    sh.uniforms.achsen = { value: achsen };
    sh.uniforms.zentren = { value: zentren };
    sh.uniforms.anim = { value: anim };
    sh.uniforms.uZeit = bewegung.zeit;
    sh.uniforms.uErregung = bewegung.erregung;
    sh.uniforms.uRelief = { value: fein ? g.relief : 0 };
    sh.uniforms.uFeinheit = { value: g.feinheit };
    sh.uniforms.uFaser = { value: g.faser };
    sh.uniforms.uStreuung = { value: g.streuung };
    sh.uniforms.uKontrast = { value: fein ? g.kontrast : 0 };
    mat.userData.sh = sh;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float teil; uniform sampler2D zustand; uniform sampler2D achsen; uniform sampler2D zentren; uniform sampler2D anim;
        uniform float uZeit; uniform vec4 uErregung;
        varying vec4 vZ; varying vec3 vAchse; varying vec3 vModell; varying float vLaengs; varying float vFluss; varying float vErregt;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ivec2 px = ivec2(int(teil + .5), 0);
        vZ = texelFetch(zustand, px, 0);
        vAchse = normalize(texelFetch(achsen, px, 0).xyz * 2.0 - 1.0 + vec3(1e-4));
        vModell = position;
        vec4 zt = texelFetch(zentren, px, 0);   // xyz Schwerpunkt, w halbe Länge
        vec4 bw = texelFetch(anim, px, 0);      // x Art, y Stärke, z Phase, w Frequenz (Hz)
        vLaengs = dot(position - zt.xyz, vAchse) / max(zt.w, 1.0);
        vFluss = 0.0; vErregt = 0.0;
        if (bw.x > 0.5) {
          float t = uZeit * bw.w + bw.z;
          float ph = fract(t);
          if (bw.x < 1.5) {
            // Herzschlag: schnelle Systole, langsame Füllung
            float s = -bw.y * (exp(-ph * 7.0) * sin(ph * 9.0) * 2.2);
            transformed = zt.xyz + (position - zt.xyz) * (1.0 + s);
          } else if (bw.x < 2.5) {
            // Atmung: Thorax hebt und weitet sich
            float s = bw.y * (sin(6.2831853 * t) * 0.5 + 0.5);
            transformed = zt.xyz + (position - zt.xyz) * vec3(1.0 + s * 0.55, 1.0 + s * 0.2, 1.0 + s);
            transformed.y += s * 4.0;
          } else if (bw.x < 3.5) {
            // Peristaltik: Einschnürung wandert längs
            float w = sin(6.2831853 * (t - vLaengs * 1.4));
            transformed = zt.xyz + (position - zt.xyz) * (1.0 - bw.y * max(w, 0.0));
          } else if (bw.x < 4.5) {
            // Pulswelle: Gefäßwand weitet sich kurz
            float w = max(0.0, sin(6.2831853 * (t - vLaengs * 0.7)));
            transformed = zt.xyz + (position - zt.xyz) * (1.0 + bw.y * w * w);
          } else if (bw.x < 5.5) {
            vFluss = fract(t - vLaengs * 0.55);  // Strömungsbänder, keine Verformung
          } else {
            transformed = zt.xyz + (position - zt.xyz) * (1.0 + bw.y);  // dauerhafte Größenänderung
          }
        }
        if (uErregung.w > 0.0 && bw.x > 0.5) {
          float d = distance(position, uErregung.xyz);
          vErregt = clamp(1.0 - abs(d - uErregung.w) / 34.0, 0.0, 1.0);
        }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (vZ.a < .1) gl_Position = vec4(2., 2., 2., 1.);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vZ; varying vec3 vAchse; varying vec3 vModell; varying float vLaengs; varying float vFluss; varying float vErregt;
        uniform float uRelief; uniform float uFeinheit; uniform float uFaser; uniform float uStreuung; uniform float uKontrast;
        ${RAUSCHEN}${RELIEF}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 fz = pow(vZ.rgb, vec3(2.2));
        float hoehe = 0.0;
        #ifdef STRUKTUR
          hoehe = gewebe(vModell, vAchse) - 0.5;
          fz *= 1.0 + hoehe * uKontrast * 2.0;
        #endif
        if (vFluss > 0.0) {
          float band = smoothstep(0.42, 0.5, abs(fract(vLaengs * 2.5 - vFluss * 2.0) - 0.5));
          fz = mix(fz, fz * 1.9 + vec3(0.06), band * 0.75);
        }
        if (vErregt > 0.0) fz = mix(fz, vec3(1.0, 0.82, 0.3), vErregt * 0.6);
        if (vZ.a < .5) { ivec2 rp = ivec2(gl_FragCoord.xy) % 4; if ((rp.x + rp.y * 2) % 4 != 0) discard; fz = mix(fz, vec3(dot(fz, vec3(.33))), .8); }
        diffuseColor.rgb = fz;`)
      // Relief über die Ableitung des Höhenfelds (Bump-Mapping ohne Texturdatei)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifdef STRUKTUR
        {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float dhx = dFdx(hoehe), dhy = dFdy(hoehe);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          if (abs(det) > 1e-7) normal = normalize(normal - uRelief * 14.0 * (r1 * dhx + r2 * dhy) / det);
        }
        #endif`)
      // Vereinfachtes Streulicht: dünne Gewebe leuchten im Gegenlicht
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 streu = vec3(0.0);
          #pragma unroll_loop_start
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
            streu += directionalLights[i].color * pow(saturate(dot(geometryViewDir, -directionalLights[i].direction)), 2.0)
              * (0.35 + 0.65 * saturate(dot(-geometryNormal, directionalLights[i].direction)));
          }
          #pragma unroll_loop_end
          reflectedLight.indirectDiffuse += streu * uStreuung * diffuseColor.rgb;
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vZ.a > .9) totalEmissiveRadiance += vZ.rgb * vec3(.24);`);
  };
  if (fein) mat.defines = { ...mat.defines, STRUKTUR: '' };
  return mat;
}

let umgebungsLicht: THREE.Texture | null = null;
/** Studio-Umgebung für realistische Reflexe; einmal erzeugt und geteilt */
export function umgebung(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (!umgebungsLicht) {
    const pm = new THREE.PMREMGenerator(renderer);
    umgebungsLicht = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  return umgebungsLicht;
}

/** Grafikstufe aus den Fähigkeiten des Geräts schätzen */
export function stufeRaten(): Stufe {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return 'sparsam';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || '');
    const weich = /swiftshader|software|llvmpipe|angle \(google/i.test(name);
    const kerne = navigator.hardwareConcurrency || 4;
    const schmal = Math.min(screen.width, screen.height) < 500;
    if (weich || kerne <= 2) return 'sparsam';
    if (schmal || kerne <= 4 || devicePixelRatio > 2.5) return 'mittel';
    return 'hoch';
  } catch { return 'mittel'; }
}
