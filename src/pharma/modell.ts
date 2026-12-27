/** Rechenmodelle für das Pharmakologie-Labor. Lerninhalt, keine Therapieempfehlung. */
export type Weg = 'iv' | 'im' | 'po';
export const WEGE: [Weg, string][] = [['iv', 'intravenös'], ['im', 'intramuskulär'], ['po', 'oral']];
/** Aufnahmegeschwindigkeit je Applikationsweg (Resorptionskonstante in 1/h) */
export const KA: Record<Weg, number> = { iv: 0, im: 4, po: 1.2 };

/**
 * Ein-Kompartiment-Modell mit Resorption erster Ordnung.
 * Annahmen: sofortige, gleichmäßige Verteilung im Verteilungsvolumen, lineare Kinetik
 * (die Elimination ist proportional zur Konzentration), keine Sättigung, keine aktiven Metaboliten.
 */
export function spiegel(opt: { dosis: number; gewicht: number; vd: number; hwz: number; f: number; ka: number; gaben: number; intervall: number; stunden: number; punkte?: number }) {
  const { dosis, gewicht, vd, hwz, f, ka, gaben, intervall, stunden, punkte = 240 } = opt;
  const ke = Math.LN2 / Math.max(hwz, 0.01), V = vd * gewicht;              // Liter
  const c0 = (dosis * f) / V;                                              // mg/l je Gabe
  const t = Array.from({ length: punkte + 1 }, (_, i) => (i * stunden) / punkte);
  const c = t.map((x) => {
    let s = 0;
    for (let g = 0; g < gaben; g++) {
      const d = x - g * intervall; if (d < 0) continue;
      s += ka > 0 && Math.abs(ka - ke) > 1e-6 ? c0 * (ka / (ka - ke)) * (Math.exp(-ke * d) - Math.exp(-ka * d)) : c0 * Math.exp(-ke * d);
    }
    return s;
  });
  const imax = c.reduce((a, v, i) => (v > c[a] ? i : a), 0);
  return { t, c, cmax: c[imax], tmax: t[imax], ke, V };
}

/** Konzentrations-Wirkungs-Kurve nach dem Emax-Modell (Hill-Gleichung) */
export function wirkung(c: number, ec50: number, emax = 100, n = 1) { return (emax * c ** n) / (ec50 ** n + c ** n); }

