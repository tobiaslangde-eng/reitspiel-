import { useEffect, useRef, useState } from 'preact/hooks';
import type { Vital } from './typen';

/** Hautfarbe aus dem Befundtext: nur zur Darstellung, der Text bleibt maßgeblich */
export function hautFarbe(text: string): { f: string; k: string } {
  const t = (text || '').toLowerCase();
  if (/zyanotisch|blaurot|blau/.test(t)) return { f: '#9aa8c4', k: 'zyanotisch' };
  if (/marmoriert|fleckig/.test(t)) return { f: '#d2b3ab', k: 'marmoriert' };
  if (/blass|kaltschweiß|kalt|grau/.test(t)) return { f: '#ded3cb', k: 'blass' };
  if (/gerötet|rot|heiß|fieber/.test(t)) return { f: '#e8a890', k: 'gerötet' };
  if (/ikterisch|gelb/.test(t)) return { f: '#e0c98c', k: 'ikterisch' };
  return { f: '#e8c3a8', k: 'unauffällig' };
}
/** Pupillenweite in Millimetern je Seite, aus dem Befundtext */
export function pupillenWeite(text: string): { l: number; r: number; reaktion: boolean } {
  const t = (text || '').toLowerCase();
  const reaktion = !/keine reaktion|lichtstarr|nicht lichtreagibel|entrundet/.test(t);
  let l = 3.5, r = 3.5;
  if (/eng|miosis|stecknadel/.test(t)) { l = r = /stecknadel/.test(t) ? 1.2 : 2; }
  if (/weit|mydria|maximal/.test(t)) { l = r = /maximal/.test(t) ? 7 : 5.5; }
  if (/anisokor|seitendifferen|einseitig|links weiter/.test(t)) l = Math.min(8, l + 3);
  if (/rechts weiter/.test(t)) { r = Math.min(8, r + 3); l = 3.5; }
  return { l, r, reaktion };
}

/**
 * Darstellung des Patienten: Atembewegung nach der Atemfrequenz, Hautfarbe,
 * Augenöffnung nach dem Bewusstseinsgrad, Pupillen mit Lichtreaktion.
 * Schematisch, keine fotorealistische Abbildung.
 */
export function PatientBild({ v, sichtbar }: { v: Vital; sichtbar: { pupillen: boolean; haut: boolean } }) {
  const thorax = useRef<SVGGElement>(null);
  const [licht, setLicht] = useState(false);
  const bewegt = useRef({ af: v.af });
  bewegt.current.af = Math.max(0, v.af);
  useEffect(() => {
    let raf = 0, t0 = 0;
    const schritt = (z: number) => {
      if (!t0) t0 = z;
      const t = (z - t0) / 1000, af = bewegt.current.af;
      const g = thorax.current;
      if (g) {
        if (af <= 0) g.setAttribute('transform', 'translate(0 0) scale(1 1)');
        else {
          const ph = (t * af / 60) % 1;
          // Einatmung etwa 40 Prozent des Zyklus, danach längere Ausatmung
          const h = ph < 0.4 ? Math.sin((ph / 0.4) * Math.PI / 2) : Math.cos(((ph - 0.4) / 0.6) * Math.PI / 2);
          const s = 1 + h * 0.035;
          g.setAttribute('transform', `translate(${100 - 100 * s} ${150 - 150 * s}) scale(${s} ${s})`);
        }
      }
      raf = requestAnimationFrame(schritt);
    };
    raf = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(raf);
  }, []);
  const haut = hautFarbe(v.haut), p = pupillenWeite(v.pupillen);
  const augenOffen = v.gcs[0] >= 3;
  const weite = (mm: number) => (licht && p.reaktion ? Math.max(1.2, mm * 0.55) : mm);
  return <figure class="pbild">
    <svg viewBox="0 0 200 230" role="img" aria-label={`Patient: Atemfrequenz ${v.af} pro Minute, Haut ${haut.k}, ${augenOffen ? 'Augen geöffnet' : 'Augen geschlossen'}`}>
      <defs><radialGradient id="pg" cx="50%" cy="35%"><stop offset="0%" stop-color={haut.f} /><stop offset="100%" stop-color="#00000022" /></radialGradient></defs>
      {/* Hals und Rumpf, der Rumpf hebt und senkt sich */}
      <g ref={thorax}>
        <path d="M70 92h60v18c0 6 8 8 18 11l22 8c8 3 12 9 12 18v83H18v-83c0-9 4-15 12-18l22-8c10-3 18-5 18-11z" fill={sichtbar.haut ? haut.f : '#cfd5dd'} stroke="#00000033" />
        <path d="M100 118c-10 0-18 6-18 14v40" fill="none" stroke="#00000018" stroke-width="2" />
      </g>
      {/* Kopf */}
      <ellipse cx="100" cy="58" rx="40" ry="46" fill={sichtbar.haut ? 'url(#pg)' : '#cfd5dd'} stroke="#00000033" />
      <path d="M62 40c8-16 68-16 76 0" fill="none" stroke="#00000033" stroke-width="3" />
      {augenOffen ? <>
        <ellipse cx="84" cy="56" rx="11" ry={6.5} fill="#fdfaf6" stroke="#00000044" />
        <ellipse cx="116" cy="56" rx="11" ry={6.5} fill="#fdfaf6" stroke="#00000044" />
        <circle cx="84" cy="56" r="5.2" fill="#6b4b33" /><circle cx="116" cy="56" r="5.2" fill="#6b4b33" />
        <circle cx="84" cy="56" r={weite(p.l) / 2} fill="#101418" /><circle cx="116" cy="56" r={weite(p.r) / 2} fill="#101418" />
      </> : <>
        <path d="M73 56q11 7 22 0" fill="none" stroke="#00000066" stroke-width="2.5" />
        <path d="M105 56q11 7 22 0" fill="none" stroke="#00000066" stroke-width="2.5" />
      </>}
      <path d={v.spo2 < 88 ? 'M86 84q14 8 28 0' : 'M88 84q12 5 24 0'} fill="none" stroke={v.spo2 < 88 ? '#7d8fb3' : '#00000055'} stroke-width="3" />
    </svg>
    {sichtbar.pupillen && <figcaption>
      <button class="knopf klein" aria-pressed={licht} onMouseDown={() => setLicht(true)} onMouseUp={() => setLicht(false)} onMouseLeave={() => setLicht(false)} onTouchStart={() => setLicht(true)} onTouchEnd={() => setLicht(false)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setLicht(!licht); }}>Lampe</button>
      <span class="klein">{licht ? (p.reaktion ? 'Die Pupillen werden enger.' : 'Keine Verengung: lichtstarr.') : 'Taste halten: Lichtreaktion prüfen.'}</span>
    </figcaption>}
  </figure>;
}
