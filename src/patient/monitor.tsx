import { useEffect, useMemo, useRef } from 'preact/hooks';
import { kurve, monitorArt, monitorRhythmus } from '../ekg/modell';
import { etco2, type Vital } from './typen';

const ABTAST = 250, FENSTER = 6;          // Sekunden auf dem Bildschirm

/** Pulswelle am Finger (Plethysmogramm): steiler Anstieg, dikrote Welle, langsamer Abfall */
function pleth(ph: number) {
  const g = (x: number, b: number) => Math.exp(-(x * x) / (2 * b * b));
  return g(ph - 0.17, 0.075) + 0.34 * g(ph - 0.37, 0.06) + 0.1 * g(ph - 0.52, 0.09);
}
/** Kapnogramm: Phase I Totraum, II steiler Anstieg, III Plateau mit leichtem Anstieg, dann Abfall */
function kapno(ph: number) {
  if (ph < 0.08) return 0;
  if (ph < 0.2) return ((ph - 0.08) / 0.12) ** 0.6;
  if (ph < 0.58) return 0.93 + 0.07 * ((ph - 0.2) / 0.38);
  if (ph < 0.66) return Math.max(0, 1 - (ph - 0.58) / 0.08);
  return 0;
}

export interface Kanal { k: 'ekg' | 'pleth' | 'co2'; an: boolean }

/**
 * Patientenmonitor mit laufenden Kurven. Die EKG-Kurve stammt aus demselben
 * Vektormodell wie der EKG-Trainer, Pulswelle und Kapnogramm sind nachgebildete
 * Kurvenformen. Keine Patientenaufzeichnung.
 */
export function Kurven({ v, kanaele, laeuft = true }: { v: Vital; kanaele: Kanal[]; laeuft?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hf = Math.max(0, Math.round(v.hf));
  const art = monitorArt(v.ekg);
  // EKG als nahtlos wiederholbarer Abschnitt: ganze Anzahl Herzzyklen
  const daten = useMemo(() => {
    const rr = hf > 0 ? 60 / hf : 1, zyklen = Math.max(1, Math.round(FENSTER / rr)), dauer = art === 'vf' || art === 'asystolie' ? FENSTER : zyklen * rr;
    const werte = kurve(monitorRhythmus(art, hf || 60), 'II', dauer, ABTAST, 0.008);
    return { werte, dauer };
  }, [hf, art]);
  const wertRef = useRef({ v, daten, art });
  wertRef.current = { v, daten, art };

  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    const N = c.width, hoehe = c.height, spur = hoehe / Math.max(1, kanaele.filter((k) => k.an).length || 1);
    const puffer = kanaele.map(() => new Float32Array(N).fill(NaN));
    let pos = 0, t = 0, letzte = 0, laufend = true;
    const farbe = { ekg: '#39e07a', pleth: '#45c8f0', co2: '#f4e26a' };
    const wert = (k: Kanal['k'], zeit: number) => {
      const { v: vv, daten: d } = wertRef.current;
      if (k === 'ekg') { const i = Math.floor((zeit % d.dauer) * ABTAST) % d.werte.length; return d.werte[i] * 0.55; }
      if (k === 'pleth') { if (!vv.hf || /flimmern|asystolie|pulslos/i.test(vv.ekg)) return 0; const rr = 60 / Math.max(vv.hf, 20); return pleth((zeit % rr) / rr) * (vv.sys < 80 ? 0.45 : 0.85) - 0.3; }
      const ra = 60 / Math.max(vv.af, 4), m = etco2(vv) / 55;
      return kapno((zeit % ra) / ra) * m * 1.5 - 0.65;
    };
    const male = () => {
      ctx.clearRect(0, 0, N, hoehe);
      ctx.lineWidth = 2; ctx.lineJoin = 'round';
      let reihe = 0;
      kanaele.forEach((kan, ki) => {
        if (!kan.an) return;
        const mitte = spur * reihe + spur / 2; reihe++;
        ctx.strokeStyle = farbe[kan.k]; ctx.beginPath();
        let neu = true;
        for (let i = 0; i < N; i++) {
          const idx = (pos + i) % N, y = puffer[ki][idx];
          const x = i;
          if (Number.isNaN(y)) { neu = true; continue; }
          const py = mitte - y * (spur * 0.42);
          if (neu) { ctx.moveTo(x, py); neu = false; } else ctx.lineTo(x, py);
        }
        ctx.stroke();
      });
    };
    const schritt = (zeit: number) => {
      if (!laufend) return;
      if (!laeuft) { male(); raf = requestAnimationFrame(schritt); letzte = zeit; return; }
      const dt = Math.min(0.25, letzte ? (zeit - letzte) / 1000 : 0); letzte = zeit;
      const n = Math.round(dt * (N / FENSTER));
      for (let i = 0; i < n; i++) {
        t += FENSTER / N;
        kanaele.forEach((kan, ki) => { puffer[ki][pos] = kan.an ? wert(kan.k, t) : NaN; for (let j = 1; j <= 9; j++) puffer[ki][(pos + j) % N] = NaN; });  // Löschbalken vor der Schreibstelle
        pos = (pos + 1) % N;
      }
      male();
      raf = requestAnimationFrame(schritt);
    };
    let raf = requestAnimationFrame(schritt);
    const sichtbar = () => { if (document.hidden) { laufend = false; } else if (!laufend) { laufend = true; letzte = 0; raf = requestAnimationFrame(schritt); } };
    document.addEventListener('visibilitychange', sichtbar);
    return () => { laufend = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', sichtbar); };
  }, [kanaele.map((k) => `${k.k}${k.an}`).join(), laeuft]);

  const n = kanaele.filter((k) => k.an).length || 1;
  return <canvas ref={canvas} width={760} height={n * 64} class="mkurven" aria-hidden="true" />;
}

export const kurvenText = (v: Vital, kanaele: Kanal[]) => kanaele.filter((k) => k.an).map((k) => (k.k === 'ekg' ? `EKG: ${v.ekg}, ${v.hf}/min` : k.k === 'pleth' ? `Pulskurve, Sättigung ${Math.round(v.spo2)} Prozent` : `Kapnografie, ${Math.round(etco2(v))} mmHg`)).join('. ');
