// Physiologische Rechenmodelle der Simulationen. Bewusst einfach gehalten; die Annahmen stehen in der App.
export const reihe = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
export const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Herzzeitvolumen aus Frequenz und Schlagvolumen. Bei hoher Frequenz sinkt die Füllungszeit. */
export function hzv(hf: number, svRuhe: number, kontraktilitaet = 1) {
  // Die Systole verkürzt sich mit steigender Frequenz, die Füllung folgt einer Sättigungskurve
  const rr = 60 / hf, sys = Math.min(rr * 0.72, 0.38 * Math.sqrt(rr)), diast = rr - sys;
  const fuellung = klemm((1 - Math.exp(-diast / 0.16)) / 0.958, 0.2, 1.08);
  const sv = svRuhe * kontraktilitaet * fuellung;
  return { sv, hzv: (sv * hf) / 1000, diast, fuellung };
}
/** Mitteldruck aus Herzzeitvolumen und peripherem Widerstand; svr in dyn·s·cm⁻⁵ */
export function druck(hzvL: number, svr: number, zvd = 5) { return (hzvL * svr) / 80 + zvd; }
export const svrAus = (map: number, hzvL: number, zvd = 5) => ((map - zvd) * 80) / Math.max(0.1, hzvL);
/** Sättigungskurve des Hämoglobins (Hill-Form mit verschiebbarem p50) */
export function sauerstoff(po2: number, ph = 7.4, pco2 = 40, temp = 37, dpg = 1) {
  const p50 = 26.8 * 10 ** (-0.48 * (ph - 7.4) + 0.06 * Math.log10(pco2 / 40) + 0.024 * (temp - 37) * 0.4) * (1 + 0.3 * (dpg - 1));
  const s = 100 / (1 + (p50 / Math.max(1, po2)) ** 2.7);
  return { s, p50 };
}
export const o2Gehalt = (hb: number, sat: number, po2: number) => 1.34 * hb * (sat / 100) + 0.003 * po2;
/** Alveoläre Gasgleichung und daraus geschätzter arterieller pO₂ */
export function alveolar(fio2: number, paco2: number, pb = 760, rq = 0.8) { return fio2 * (pb - 47) - paco2 / rq; }
/** Atemmechanik: alveoläre Ventilation bestimmt das CO₂ */
export function atmung(af: number, vt: number, totraum = 150, co2Produktion = 200) {
  const mv = (af * vt) / 1000, va = (af * Math.max(0, vt - totraum)) / 1000;
  const paco2 = klemm((co2Produktion * 0.863) / Math.max(0.3, va), 10, 120);
  const pao2 = alveolar(0.21, paco2), pa = Math.max(35, pao2 - 10);
  return { mv, va, paco2, pao2, sat: sauerstoff(pa, 7.4 - (paco2 - 40) * 0.008).s, pa };
}
/** Blutzucker, Insulin und Glukagon nach einer Mahlzeit; Minutenschritte */
export function glukose(opt: { kh: number; insulin: number; empf: number; minuten: number; typ?: 'gesund' | 'typ1' | 'typ2' }) {
  const { kh, insulin: dosis, empf, minuten } = opt, typ = opt.typ ?? 'gesund', n = minuten + 1;
  const bz = [90], ins = [typ === 'typ1' ? 0 : 8], glu = [60], g: number[] = [];
  for (let t = 1; t < n; t++) {
    const auf = kh > 0 ? kh * 0.048 * (t < 150 ? Math.exp(-((t - 35) ** 2) / 1400) : 0) : 0; // Resorption als Glockenkurve
    const dosisWirkung = dosis > 0 ? dosis * 0.55 * Math.max(0, Math.exp(-((t - 90) ** 2) / 5000)) : 0;
    const reizSchwelle = typ === 'typ1' ? 999 : typ === 'typ2' ? 110 : 95, verzug = bz[Math.max(0, t - 12)];
    const eigen = klemm((verzug - reizSchwelle) * (typ === 'typ2' ? 0.22 : 0.42), 0, typ === 'typ2' ? 28 : 60);
    const i = (typ === 'typ1' ? 1.5 : 7) + eigen + dosisWirkung * 10;
    const glukagon = klemm((85 - bz[t - 1]) * 1.6 + 45, 25, 220);
    const aufnahme = (bz[t - 1] - 55) * 0.0032 * (i / 10) * empf, leber = (glukagon / 100) * 1.05 - (i / 10) * 0.5;
    bz.push(klemm(bz[t - 1] + auf - aufnahme + leber * 0.9, 25, 460)); ins.push(i); glu.push(glukagon); g.push(0);
  }
  return { bz, ins, glu };
}
/** Aktionspotential einer Nervenfaser, vereinfachtes Hodgkin-Huxley-Verhalten */
export function nervAP(reiz: number, schwelle = -55) {
  const ms = reihe(161, (i) => i * 0.05), ruhe = -70; let v = ruhe, feuert = false, t0 = 0;
  const w = ms.map((t) => {
    if (t >= 0.5 && t < 1.2) v += reiz * 8 * 0.05; else if (!feuert) v += (ruhe - v) * 0.09;
    if (!feuert && v >= schwelle && t >= 0.5) { feuert = true; t0 = t; }
    if (feuert) { const d = t - t0; v = d < 0.7 ? schwelle + (40 - schwelle) * Math.sin((d / 0.7) * (Math.PI / 2)) : d < 2.4 ? 40 - (40 + 85) * ((d - 0.7) / 1.7) ** 0.85 : Math.min(ruhe, -85 + 15 * (1 - Math.exp(-(d - 2.4) / 1.5))); }
    return klemm(v, -90, 42);
  });
  return { ms, v: w, feuert, schwelleErreicht: feuert };
}
/** Leitungsgeschwindigkeit: Myelin und Durchmesser */
export const leitung = (durchmesser: number, myelin: boolean) => (myelin ? 5.5 * durchmesser : 0.55 * Math.sqrt(durchmesser) * 1.6);
/** Erregungsleitung im Herzen: Laufzeiten der Abschnitte in ms */
export function leitungHerz(avBlock: number, schenkel: boolean, hf: number) {
  const sa = 0, av = 90 * avBlock, his = av + 35, kammer = his + (schenkel ? 65 : 25);
  return { sa, av, his, kammer, pq: his - sa + 40, qrs: kammer - his + 45, rr: 60000 / hf };
}
/** Blutverlust: Zentralisation hält den Druck, bis die Reserve erschöpft ist */
export function blutung(verlustMl: number, volumen = 5000, alter: 'jung' | 'alt' = 'jung', betablocker = false) {
  const anteil = verlustMl / volumen, reserve = alter === 'jung' ? 1 : 0.55;
  const hfMax = betablocker ? 95 : alter === 'jung' ? 165 : 130;
  const hf = klemm(70 + anteil * 330 * (betablocker ? 0.35 : 1) * reserve, 55, hfMax);
  const svrFaktor = 1 + klemm(anteil * 3.1 * reserve, 0, 1.15);
  const sv = 70 * klemm(1 - anteil * 2.25, 0.15, 1);
  const q = (sv * hf) / 1000, map = klemm(druck(q, 1100 * svrFaktor), 20, 110);
  const sys = map + (0.34 * map * klemm(1 - anteil * 1.6, 0.25, 1)) * 1.5, dia = (3 * map - sys) / 2;
  const laktat = klemm(1 + Math.max(0, anteil - 0.1) * 26, 0.6, 14), rekap = klemm(1.5 + anteil * 22, 1.5, 8);
  const klasse = anteil < 0.15 ? 1 : anteil < 0.3 ? 2 : anteil <= 0.4 ? 3 : 4;
  return { hf, map, sys, dia, q, sv, laktat, rekap, klasse, index: hf / sys };
}
/** Säure-Basen: Henderson-Hasselbalch */
export const ph = (hco3: number, pco2: number) => 6.1 + Math.log10(hco3 / (0.03 * pco2));
export function saeureBasen(hco3: number, pco2: number) {
  const p = ph(hco3, pco2), be = 0.93 * (hco3 - 24.4 + 14.8 * (p - 7.4));
  const art = p < 7.35 ? 'Azidose' : p > 7.45 ? 'Alkalose' : 'kompensiert oder normal';
  const ursache = Math.abs(hco3 - 24) * 1.4 > Math.abs(pco2 - 40) ? 'metabolisch' : 'respiratorisch';
  // Erwartete Kompensation (Faustformeln)
  const erwPco2 = 1.5 * hco3 + 8, erwHco3Akut = 24 + (pco2 - 40) * 0.1, erwHco3Chron = 24 + (pco2 - 40) * 0.35;
  return { p, be, art, ursache, erwPco2, erwHco3Akut, erwHco3Chron };
}
/** Natrium und Wasser: Verdünnung und Konzentrierung */
export function elektrolyte(na: number, k: number, ca: number) {
  const osmo = 2 * na + 5 + 1.4;
  const warn: string[] = [];
  if (na < 125) warn.push('Hirnödem möglich: Verwirrtheit, Krampfanfall');
  else if (na < 135) warn.push('Leichte Hyponatriämie: Übelkeit, Kopfschmerz, Gangunsicherheit');
  if (na > 150) warn.push('Hypernatriämie: Durst, Unruhe, trockene Schleimhäute');
  if (k < 3.5) warn.push('Hypokaliämie: U-Welle, Extrasystolen, Muskelschwäche');
  if (k > 5.5) warn.push('Hyperkaliämie: hohe spitze T-Welle, breiter QRS, Bradykardie bis Asystolie');
  if (ca < 2.1) warn.push('Hypokalzämie: Kribbeln, Tetanie, verlängerte QT-Zeit');
  if (ca > 2.7) warn.push('Hyperkalzämie: Müdigkeit, Obstipation, verkürzte QT-Zeit');
  const ruhepotential = -61.5 * Math.log10(klemm(k, 1.5, 9) / 140 * 0.95 + 0.02);
  return { osmo, warn, ruhepotential: -Math.abs(ruhepotential) };
}
/** EKG-Kurve als Punktfolge; Zeit in Sekunden */
export function ekgKurve(opt: { hf: number; pq?: number; qrs?: number; pWelle?: boolean; stHebung?: number; tInvers?: boolean; kammerflimmern?: boolean; sekunden?: number; tSpitz?: number }) {
  const { hf, pq = 0.16, qrs = 0.09, pWelle = true, stHebung = 0, tInvers = false, kammerflimmern = false, sekunden = 4, tSpitz = 1 } = opt;
  const dt = 0.004, n = Math.round(sekunden / dt), rr = 60 / hf;
  const glocke = (t: number, m: number, b: number, a: number) => a * Math.exp(-((t - m) ** 2) / (2 * b * b));
  return reihe(n, (i) => {
    const t = i * dt;
    if (kammerflimmern) return 0.35 * Math.sin(t * 2 * Math.PI * 5.5) * Math.sin(t * 2 * Math.PI * 1.7 + 1) + 0.12 * Math.sin(t * 2 * Math.PI * 11);
    const z = t % rr, qStart = pWelle ? pq : 0.06;
    let v = pWelle ? glocke(z, 0.04, 0.022, 0.15) : 0;
    v += glocke(z, qStart, 0.008, -0.08) + glocke(z, qStart + qrs * 0.35, 0.012 * (qrs / 0.09), 1.25) + glocke(z, qStart + qrs * 0.8, 0.014 * (qrs / 0.09), -0.22);
    v += stHebung * Math.min(1, Math.max(0, (z - (qStart + qrs)) / 0.04)) * Math.max(0, 1 - Math.max(0, z - (qStart + qrs + 0.2)) / 0.1);
    v += glocke(z, qStart + qrs + 0.21, 0.042 / Math.sqrt(tSpitz), 0.3 * (tInvers ? -1 : 1) * tSpitz);
    return v;
  });
}
