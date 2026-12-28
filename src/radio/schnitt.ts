import type { Ebene, Struktur } from '../lib/typen';
import { EBENEN, ladeEbene, ladeStrukturen, type Daten } from '../modell/koerper';

/**
 * Berechnet Schnittbilder aus dem anatomischen 3D-Modell.
 *
 * Verfahren: Für jede Struktur werden die Dreiecke gesucht, die die Schnittebene
 * kreuzen. Jedes liefert eine Strecke; alle Strecken einer Struktur zusammen bilden
 * ihre Schnittfläche, die mit der Nichtnull-Regel gefüllt wird. Das ergibt scharfe
 * Querschnitte mit bekannter Zuordnung: Zu jeder Fläche ist die Struktur bekannt.
 *
 * Das Ergebnis ähnelt einem Computertomogramm, ist aber keines: Es gibt keine Messung,
 * keine echten Hounsfield-Einheiten, kein Rauschen, keine Schichtdicke und keine
 * Artefakte. Die Grauwerte sind feste Annahmen je Gewebegruppe.
 */
export type Richtung = 'axial' | 'koronar' | 'sagittal';

/** Angenommene Schwächungswerte je Gewebegruppe, grob an Hounsfield-Einheiten angelehnt */
export const DICHTE: Record<Ebene, number> = { haut: -60, muskeln: 48, organe: 55, gefaesse: 42, nerven: 32, lymphe: 38, skelett: 600 };
/** Große, umhüllende Gewebe zuerst, kleine und innen liegende zuletzt */
const FOLGE: Ebene[] = ['haut', 'skelett', 'muskeln', 'organe', 'lymphe', 'nerven', 'gefaesse'];
/** Luftgefüllte Strukturen werden dunkel dargestellt */
const LUFT = /lung|trachea|bronch|paranasal|maxillary sinus|frontal sinus|sphenoidal sinus|ethmoid|nasal cavity|pharynx|larynx/i;
const FETT = /skin|subcutaneous/i;

export interface Fenster { mitte: number; breite: number }
export const FENSTER: Record<string, Fenster & { t: string }> = {
  weichteil: { mitte: 50, breite: 400, t: 'Weichteilfenster' },
  knochen: { mitte: 400, breite: 1800, t: 'Knochenfenster' },
  lunge: { mitte: -500, breite: 1500, t: 'Lungenfenster' },
};

export interface Flaeche { s: Struktur; pfad: Path2D; grau: number; flaeche: number; mitte: [number, number] }

/** Achse der Richtung: 0 = x (sagittal), 1 = y (axial), 2 = z (koronar) */
export const achseVon = (r: Richtung) => (r === 'sagittal' ? 0 : r === 'axial' ? 1 : 2);


/**
 * Baut aus den einzelnen Schnittstrecken die Füllfläche.
 *
 * Jede Strecke bildet mit einem festen Bezugspunkt ein Dreieck. Addiert man alle
 * Dreiecke mit der Nichtnull-Regel auf, bleibt genau das Innere der Kontur übrig,
 * ohne dass die Strecken vorher sortiert werden müssen. Der Bezugspunkt liegt in der
 * Mitte der Struktur, damit Reste offener Netze klein und lokal bleiben.
 */
/**
 * Schließt Lücken im Umriss. Wo das Netz ein Loch hat, endet eine Strecke, ohne dass
 * eine zweite dort beginnt. Solche losen Enden werden paarweise verbunden, sonst
 * entstünden beim Füllen Streifen quer durch die Struktur.
 */
function schliesseLuecken(segs: number[]) {
  const raster = 4, taste = (x: number, y: number) => `${Math.round(x * raster)},${Math.round(y * raster)}`;
  const ein = new Map<string, [number, number, number]>(), aus = new Map<string, [number, number, number]>();
  const zaehle = (m: Map<string, [number, number, number]>, x: number, y: number) => {
    const t = taste(x, y), v = m.get(t); if (v) v[2]++; else m.set(t, [x, y, 1]);
  };
  for (let i = 0; i < segs.length; i += 4) { zaehle(aus, segs[i], segs[i + 1]); zaehle(ein, segs[i + 2], segs[i + 3]); }
  const offenEin: [number, number][] = [], offenAus: [number, number][] = [];
  for (const [t, v] of ein) { const g = aus.get(t); const fehlt = v[2] - (g ? g[2] : 0); for (let i = 0; i < fehlt; i++) offenEin.push([v[0], v[1]]); }
  for (const [t, v] of aus) { const g = ein.get(t); const fehlt = v[2] - (g ? g[2] : 0); for (let i = 0; i < fehlt; i++) offenAus.push([v[0], v[1]]); }
  if (!offenEin.length || offenEin.length > 600) return;
  const frei = offenAus.map(() => true);
  for (const [x, y] of offenEin) {
    let best = -1, bd = Infinity;
    for (let j = 0; j < offenAus.length; j++) {
      if (!frei[j]) continue;
      const dx = offenAus[j][0] - x, dy = offenAus[j][1] - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = j; }
    }
    if (best < 0) break;
    frei[best] = false;
    segs.push(x, y, offenAus[best][0], offenAus[best][1]);
  }
}

function flaechePfad(segs: number[], bx: number, by: number): Path2D {
  schliesseLuecken(segs);
  const p = new Path2D();
  for (let i = 0; i < segs.length; i += 4) {
    p.moveTo(bx, by); p.lineTo(segs[i], segs[i + 1]); p.lineTo(segs[i + 2], segs[i + 3]); p.closePath();
  }
  return p;
}
export class Schnitt {
  alle: Struktur[] = [];
  perId = new Map<string, Struktur>();
  daten = new Map<Ebene, Daten>();
  /** Ausdehnung des Modells in Millimetern: [min, max] je Achse */
  box: [number[], number[]] = [[-330, 0, -50], [330, 1671, 240]];
  richtung: Richtung = 'axial';
  lage = 1000;
  fenster: Fenster = { ...FENSTER.weichteil };
  kontrast = false;
  aus = new Set<Ebene>();
  flaechen: Flaeche[] = [];
  /** Millimeter je Bildpunkt */
  massstab = 1;
  private versatz: [number, number] = [0, 0];
  private fertig = false;

  async lade(fortschritt?: (n: number, von: number) => void) {
    this.alle = await ladeStrukturen();
    this.alle.forEach((s) => this.perId.set(s.id, s));
    let n = 0;
    for (const e of EBENEN) {
      this.daten.set(e, await ladeEbene(e, this.alle));
      fortschritt?.(++n, EBENEN.length);
    }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const s of this.alle) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], s.b[a]); hi[a] = Math.max(hi[a], s.b[a + 3]); }
    this.box = [lo, hi];
    this.fertig = true;
    this.lage = this.mitte();
  }
  get geladen() { return this.fertig; }
  achse() { return achseVon(this.richtung); }
  /** Ausdehnung des Modells quer und längs zum Bild, in Millimetern */
  spannen(): [number, number] {
    const [hu, hv] = this.bildAchsen();
    return [this.box[1][hu] - this.box[0][hu], this.box[1][hv] - this.box[0][hv]];
  }
  grenzen(): [number, number] { const a = this.achse(); return [Math.ceil(this.box[0][a] + 2), Math.floor(this.box[1][a] - 2)]; }
  mitte() { const [a, b] = this.grenzen(); return Math.round(this.richtung === 'axial' ? a + (b - a) * 0.62 : (a + b) / 2); }

  /** Grauwert eines Gewebes im eingestellten Fenster, 0 bis 1 */
  grauwert(e: Ebene, s?: Struktur) {
    let hu = DICHTE[e];
    if (s && LUFT.test(s.k)) hu = -820;
    else if (s && FETT.test(s.k)) hu = -95;
    else if (e === 'gefaesse' && this.kontrast) hu = 320;
    const { mitte, breite } = this.fenster;
    return Math.max(0, Math.min(1, (hu - (mitte - breite / 2)) / breite));
  }

  /** Die beiden Bildachsen: [waagerecht, senkrecht, waagerecht umkehren, senkrecht umkehren] */
  bildAchsen(): [number, number, boolean, boolean] {
    // Radiologische Konvention: links im Bild ist die rechte Körperseite
    if (this.richtung === 'axial') return [0, 2, false, true];        // x nach rechts, z (vorn) nach oben
    if (this.richtung === 'koronar') return [0, 1, false, true];      // x nach rechts, y (oben) nach oben
    return [2, 1, true, true];                                        // z (vorn) nach links, y nach oben
  }

  /**
   * Berechnet die Schnittflächen für die eingestellte Ebene.
   * Nur Strukturen, deren Hüllquader die Ebene kreuzt, werden geprüft.
   */
  berechne(breitePx: number, hoehePx: number) {
    if (!this.fertig) return;
    const a = this.achse(), [hu, hv, umU, umV] = this.bildAchsen();
    const lo = this.box[0], hi = this.box[1];
    const spanU = hi[hu] - lo[hu], spanV = hi[hv] - lo[hv], rand = 1.04;
    this.massstab = Math.max((spanU * rand) / breitePx, (spanV * rand) / hoehePx);
    const mU = (lo[hu] + hi[hu]) / 2, mV = (lo[hv] + hi[hv]) / 2;
    const su = umU ? -1 : 1, sv = umV ? -1 : 1;
    this.versatz = [breitePx / 2 - (su * mU) / this.massstab, hoehePx / 2 - (sv * mV) / this.massstab];
    const pu = (w: number) => (su * w) / this.massstab + this.versatz[0];
    const pv = (w: number) => (sv * w) / this.massstab + this.versatz[1];

    const out: Flaeche[] = [];
    for (const e of FOLGE) {
      if (this.aus.has(e)) continue;
      const d = this.daten.get(e); if (!d) continue;
      for (const s of this.alle) {
        if (s.e !== e) continue;
        if (this.lage < s.b[a] || this.lage > s.b[a + 3]) continue;
        const b = d.bereich.get(s.id); if (!b) continue;
        const segs: number[] = [];
        let flaeche = 0, sx = 0, sy = 0, n = 0;
        const [i0, anzahl] = b, pos = d.pos, idx = d.idx, L = this.lage;
        let u1 = 0, v1 = 0, u2 = 0, v2 = 0, k = 0;
        const kante = (P: number, Q: number, dP: number, dQ: number) => {
          if ((dP > 0) === (dQ > 0)) return;
          const t = dP / (dP - dQ);
          const u = pos[P + hu] + (pos[Q + hu] - pos[P + hu]) * t;
          const v = pos[P + hv] + (pos[Q + hv] - pos[P + hv]) * t;
          if (k === 0) { u1 = u; v1 = v; k = 1; } else if (k === 1) { u2 = u; v2 = v; k = 2; }
        };
        for (let i = i0; i < i0 + anzahl; i += 3) {
          const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3;
          const dA = pos[A + a] - L, dB = pos[B + a] - L, dC = pos[C + a] - L;
          if ((dA > 0 && dB > 0 && dC > 0) || (dA <= 0 && dB <= 0 && dC <= 0)) continue;
          k = 0;
          // Schnittpunkte auf den Kanten in fester Reihenfolge: so bleibt die Umlaufrichtung erhalten
          kante(A, B, dA, dB); kante(B, C, dB, dC); kante(C, A, dC, dA);
          if (k !== 2) continue;
          const x1 = pu(u1), y1 = pv(v1), x2 = pu(u2), y2 = pv(v2);
          segs.push(x1, y1, x2, y2);
          flaeche += (x1 * y2 - x2 * y1) / 2;
          sx += (x1 + x2) / 2; sy += (y1 + y2) / 2; n++;
        }
        if (!n) continue;
        const bx = pu((s.b[hu] + s.b[hu + 3]) / 2), by = pv((s.b[hv] + s.b[hv + 3]) / 2);
        const pfad = flaechePfad(segs, bx, by);
        out.push({ s, pfad, grau: this.grauwert(e, s), flaeche: Math.abs(flaeche), mitte: [sx / n, sy / n] });
      }
    }
    this.flaechen = out;
  }

  /** Zeichnet das berechnete Schnittbild */
  male(c: CanvasRenderingContext2D, breite: number, hoehe: number) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, breite, hoehe);
    for (const f of this.flaechen) {
      const g = Math.round(f.grau * 255);
      c.fillStyle = `rgb(${g},${g},${g})`;
      c.fill(f.pfad, 'nonzero');
    }
  }

  /** Welche Struktur liegt an dieser Bildstelle? Die kleinste Fläche gewinnt. */
  trefferAn(c: CanvasRenderingContext2D, x: number, y: number): Struktur | null {
    let best: Flaeche | null = null;
    for (const f of this.flaechen) {
      if (!c.isPointInPath(f.pfad, x, y, 'nonzero')) continue;
      if (!best || f.flaeche < best.flaeche) best = f;
    }
    return best?.s ?? null;
  }
  /** Bildposition einer Struktur im aktuellen Schnitt */
  ortVon(id: string): [number, number] | null {
    const f = this.flaechen.find((x) => x.s.id === id);
    return f ? f.mitte : null;
  }
}
