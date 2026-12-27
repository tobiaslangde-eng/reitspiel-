/**
 * Erzeugt schematische Gewebeschnitte im Browser.
 * Die Bilder sind gezeichnet, nicht fotografiert: Sie geben Bauprinzip, Anordnung
 * und Größenverhältnisse wieder, nicht das Aussehen eines echten Präparats.
 * Die Farbgebung folgt der Hämatoxylin-Eosin-Färbung: Kerne blauviolett, Zytoplasma
 * und Fasern rosa bis rot.
 */
export interface Marke { x: number; y: number; t: string }
export interface Bild { marken: Marke[] }

const KERN = '#5b3b74', ZYTO = '#f0bfc4', ZYTO2 = '#e49aa6', FASER = '#efa7b0', GRUND = '#fbeef0', LUMEN = '#fdf9fa';

/** Deterministischer Zufall, damit ein Präparat bei jedem Aufruf gleich aussieht */
export function zufall(saat: number) {
  let s = saat >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function kern(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, dreh: number, farbe = KERN) {
  c.save(); c.translate(x, y); c.rotate(dreh);
  c.fillStyle = farbe; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff22'; c.beginPath(); c.ellipse(-rx * 0.25, -ry * 0.25, rx * 0.35, ry * 0.3, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}
function zelle(c: CanvasRenderingContext2D, pfad: () => void, fuell = ZYTO) {
  c.beginPath(); pfad(); c.fillStyle = fuell; c.fill(); c.strokeStyle = '#c98a95'; c.lineWidth = 1; c.stroke();
}
function hintergrund(c: CanvasRenderingContext2D, w: number, h: number, farbe = GRUND) { c.fillStyle = farbe; c.fillRect(0, 0, w, h); }
/** Feine Textur, damit die Fläche nicht leer wirkt */
function koernung(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, dichte = 0.00035, farbe = '#d9939f44') {
  c.fillStyle = farbe;
  for (let i = 0; i < w * h * dichte; i++) { const x = r() * w, y = r() * h, s = 0.6 + r() * 1.2; c.fillRect(x, y, s, s); }
}

type Zeichner = (c: CanvasRenderingContext2D, w: number, h: number, r: () => number, zoom: number) => Marke[];

export const GEWEBE: Record<string, Zeichner> = {
  plattenepithel: (c, w, h, r) => {
    hintergrund(c, w, h);
    const basis = h * 0.72;
    c.fillStyle = '#f6dfe3'; c.fillRect(0, basis, w, h - basis);                       // Bindegewebe darunter
    for (let i = 0; i < 60; i++) { c.strokeStyle = '#e2a3ad'; c.beginPath(); const y = basis + r() * (h - basis); c.moveTo(r() * w, y); c.quadraticCurveTo(r() * w, y + 8, r() * w, y + 2); c.stroke(); }
    const schichten = 7;
    let y = basis - 12;
    for (let s2 = 0; s2 < schichten; s2++) {
      const breite = 20 + s2 * 7, hoehe = 15 - s2 * 1.5;
      for (let x = -14; x < w + 24; x += breite) {
        const xx = x + (s2 % 2) * breite * 0.5 + r() * 3;
        zelle(c, () => c.ellipse(xx, y, breite * 0.54, hoehe * 0.9, 0, 0, Math.PI * 2), s2 > 4 ? '#f7d4d8' : ZYTO);
        kern(c, xx, y, Math.max(3, 6 - s2 * 0.5), Math.max(2, 5 - s2 * 0.55), s2 < 2 ? Math.PI / 2 : 0);
      }
      y -= hoehe * 1.7;                                                                // Schichten liegen direkt aufeinander
    }
    c.strokeStyle = '#b9707f'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, basis - 2); c.lineTo(w, basis - 2); c.stroke();
    return [{ x: w * 0.22, y: basis - 14, t: 'Basalzellschicht: hochprismatisch, teilungsaktiv' }, { x: w * 0.6, y: y + 20, t: 'abgeflachte Zellen, noch mit Kern' }, { x: w * 0.8, y: basis + 22, t: 'Bindegewebe (Lamina propria)' }];
  },
  hornhaut: (c, w, h, r) => {
    hintergrund(c, w, h);
    const basis = h * 0.74;
    c.fillStyle = '#f6dfe3'; c.fillRect(0, basis, w, h - basis);
    let y = basis - 12;
    for (let s2 = 0; s2 < 5; s2++) {
      const breite = 22 + s2 * 6, hoehe = 15 - s2 * 1.8;
      for (let x = -14; x < w + 24; x += breite) {
        const xx = x + (s2 % 2) * breite * 0.5 + r() * 2;
        zelle(c, () => c.ellipse(xx, y, breite * 0.54, hoehe * 0.9, 0, 0, Math.PI * 2), s2 === 4 ? '#e9c3c9' : ZYTO);
        kern(c, xx, y, 5.6 - s2 * 0.5, 4.8 - s2 * 0.6, s2 === 0 ? Math.PI / 2 : 0);
        if (s2 === 4) for (let k = 0; k < 6; k++) { c.fillStyle = '#6b4b77'; c.fillRect(xx - 7 + r() * 14, y - 5 + r() * 10, 2, 2); }   // Keratohyalinkörner
      }
      y -= hoehe * 1.7;
    }
    const koernerY = y + 12;
    // Hornschicht: kernlose, flache Schuppen über der Körnerschicht
    for (let hy = y - 4; hy > Math.max(6, y - 90); hy -= 9) {
      c.beginPath(); for (let x = 0; x <= w; x += 12) c.lineTo(x, hy + Math.sin(x / 18 + hy) * 2.2);
      c.lineTo(w, hy + 7); for (let x = w; x >= 0; x -= 12) c.lineTo(x, hy + 7 + Math.sin(x / 18 + hy) * 2.2);
      c.closePath(); c.fillStyle = '#f7e4cf'; c.fill(); c.strokeStyle = '#e0c3a6'; c.lineWidth = 1.4; c.stroke();
    }
    return [{ x: w * 0.3, y: Math.max(14, y - 46), t: 'Hornschicht: kernlose, keratingefüllte Zellen' }, { x: w * 0.68, y: koernerY, t: 'Körnerschicht mit Keratohyalingranula' }, { x: w * 0.2, y: basis - 14, t: 'Basalschicht auf der Basalmembran' }];
  },
  zylinderepithel: (c, w, h, r) => {
    hintergrund(c, w, h, LUMEN);
    const basis = h * 0.74;
    c.fillStyle = '#f6dfe3'; c.fillRect(0, basis, w, h - basis);
    koernung(c, w, h, r, 0.0002);
    for (let x = 0; x < w; x += 26) {
      const becher = (x / 26) % 4 === 2;
      zelle(c, () => c.rect(x + 1, h * 0.3, 24, basis - h * 0.3), becher ? '#eaf2f7' : ZYTO);
      if (becher) { zelle(c, () => c.ellipse(x + 13, h * 0.42, 10, 13, 0, 0, Math.PI * 2), '#dceaf3'); kern(c, x + 13, basis - 16, 4, 6, 0); }
      else {
        kern(c, x + 13, basis - 18, 5, 8.5, 0);
        c.strokeStyle = '#d4868f'; c.lineWidth = 1.2;                                   // Bürstensaum
        for (let m = 0; m < 10; m++) { c.beginPath(); c.moveTo(x + 2 + m * 2.4, h * 0.3); c.lineTo(x + 2 + m * 2.4, h * 0.3 - 7); c.stroke(); }
      }
    }
    c.strokeStyle = '#b9707f'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, basis); c.lineTo(w, basis); c.stroke();
    return [{ x: w * 0.1, y: h * 0.24, t: 'Bürstensaum aus Mikrovilli' }, { x: w * 0.52, y: h * 0.42, t: 'Becherzelle: hell, schleimgefüllt' }, { x: w * 0.3, y: basis - 20, t: 'basal liegende, längliche Kerne' }];
  },
  flimmerepithel: (c, w, h, r) => {
    hintergrund(c, w, h, LUMEN);
    const basis = h * 0.76;
    c.fillStyle = '#f6dfe3'; c.fillRect(0, basis, w, h - basis);
    for (let x = 0; x < w; x += 22) {
      const becher = (x / 22) % 5 === 3;
      zelle(c, () => c.rect(x + 1, h * 0.26, 20, basis - h * 0.26), becher ? '#e7f1f6' : ZYTO);
      kern(c, x + 11, basis - 14 - ((x / 22) % 3) * 13, 5, 7, 0);                        // Kerne in verschiedenen Höhen
      if (!becher) { c.strokeStyle = '#c77b86'; c.lineWidth = 1; for (let m = 0; m < 9; m++) { c.beginPath(); c.moveTo(x + 2 + m * 2.2, h * 0.26); c.quadraticCurveTo(x + 2 + m * 2.2 + 3, h * 0.26 - 7, x + 2 + m * 2.2 + 1, h * 0.26 - 13); c.stroke(); } }
    }
    c.strokeStyle = '#b9707f'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, basis); c.lineTo(w, basis); c.stroke();
    return [{ x: w * 0.15, y: h * 0.16, t: 'Kinozilien, schlagen rachenwärts' }, { x: w * 0.68, y: h * 0.4, t: 'Becherzelle bildet den Schleimfilm' }, { x: w * 0.35, y: basis - 10, t: 'Kerne in mehreren Reihen: mehrreihig, nicht mehrschichtig' }];
  },
  uebergangsepithel: (c, w, h, r) => {
    hintergrund(c, w, h, LUMEN);
    const basis = h * 0.8;
    c.fillStyle = '#f6dfe3'; c.fillRect(0, basis, w, h - basis);
    for (let x = -10; x < w + 20; x += 54) { zelle(c, () => c.ellipse(x + 27, h * 0.3, 27, 17, 0, 0, Math.PI * 2), '#f3cdd3'); kern(c, x + 18, h * 0.3, 5, 4.5, 0); kern(c, x + 36, h * 0.3, 5, 4.5, 0); }   // Deckzellen, oft zweikernig
    for (let s = 1; s < 4; s++) for (let x = -10; x < w + 20; x += 24) { const y = h * 0.3 + 18 + s * 15, xx = x + (s % 2) * 12 + r() * 2; zelle(c, () => c.ellipse(xx, y, 11, 8, 0, 0, Math.PI * 2)); kern(c, xx, y, 4.5, 4, 0); }
    return [{ x: w * 0.3, y: h * 0.28, t: 'Deckzellen, häufig mit zwei Kernen' }, { x: w * 0.7, y: h * 0.62, t: 'mehrere Zelllagen, bei Dehnung flacher' }];
  },
  bindegewebe: (c, w, h, r) => {
    hintergrund(c, w, h);
    c.lineWidth = 3;
    for (let i = 0; i < (w * h) / 900; i++) {                                            // geschlängelte Kollagenfasern
      c.strokeStyle = i % 3 === 0 ? '#e8949f' : FASER; c.beginPath();
      let x = r() * w, y = r() * h; c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.35) * 60; y += (r() - 0.5) * 34; c.quadraticCurveTo(x - 14, y + (r() - 0.5) * 20, x, y); }
      c.stroke();
    }
    for (let i = 0; i < (w * h) / 9000; i++) { const x = r() * w, y = r() * h; kern(c, x, y, 7, 2.6, r() * Math.PI); }   // Fibroblasten
    for (let i = 0; i < (w * h) / 40000; i++) { const x = r() * w, y = r() * h; kern(c, x, y, 4.5, 4.5, 0, '#4a2f63'); }   // Abwehrzellen
    koernung(c, w, h, r);
    return [{ x: w * 0.3, y: h * 0.3, t: 'geschlängelte Kollagenfasern in alle Richtungen' }, { x: w * 0.7, y: h * 0.6, t: 'Fibroblast mit schmalem Kern' }, { x: w * 0.5, y: h * 0.82, t: 'viel Grundsubstanz zwischen den Zellen' }];
  },
  sehne: (c, w, h, r) => {
    hintergrund(c, w, h, '#fbe9ea');
    for (let y = 4; y < h; y += 7) {
      c.strokeStyle = y % 14 === 0 ? '#e08d99' : FASER; c.lineWidth = 4.5;
      c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 20) c.lineTo(x, y + Math.sin(x / 30 + y) * 1.6); c.stroke();
    }
    for (let reihe = 0; reihe < 6; reihe++) { const y = 20 + reihe * (h - 30) / 6; for (let x = 10; x < w; x += 46 + r() * 20) kern(c, x, y, 9, 2.2, 0); }
    return [{ x: w * 0.25, y: h * 0.25, t: 'parallele Kollagenbündel in Zugrichtung' }, { x: w * 0.6, y: h * 0.55, t: 'Fibrozyten in Reihen zwischen den Bündeln' }];
  },
  fettgewebe: (c, w, h, r) => {
    hintergrund(c, w, h, '#fdf5f3');
    const zellen: [number, number, number][] = [];
    for (let i = 0; i < (w * h) / 180; i++) {
      const x = r() * w, y = r() * h, rad = 28 + r() * 18;
      if (zellen.some(([a, b, rr]) => Math.hypot(a - x, b - y) < (rad + rr) * 0.72)) continue;
      zellen.push([x, y, rad]);
    }
    for (const [x, y, rad] of zellen) {
      zelle(c, () => c.ellipse(x, y, rad, rad * (0.8 + r() * 0.3), r(), 0, Math.PI * 2), '#fffdfa');
      const a = r() * Math.PI * 2; kern(c, x + Math.cos(a) * rad * 0.8, y + Math.sin(a) * rad * 0.75, 5, 3, a);     // Kern an den Rand gedrängt
    }
    return [{ x: zellen[0]?.[0] ?? w / 2, y: zellen[0]?.[1] ?? h / 2, t: 'Fettzelle: Fett herausgelöst, Zelle wirkt leer' }, { x: w * 0.7, y: h * 0.7, t: 'randständiger Kern (Siegelringform)' }];
  },
  knorpel: (c, w, h, r) => {
    hintergrund(c, w, h, '#eef0f8');
    koernung(c, w, h, r, 0.0004, '#c9c3e033');
    for (let i = 0; i < (w * h) / 4200; i++) {
      const x = 30 + r() * (w - 60), y = 30 + r() * (h - 60), n = r() < 0.5 ? 2 : r() < 0.8 ? 4 : 1;
      c.beginPath(); c.ellipse(x, y, 26, 22, 0, 0, Math.PI * 2); c.fillStyle = '#d9d2ec'; c.fill();           // dunklerer Knorpelhof
      for (let k = 0; k < n; k++) {
        const dx = n === 1 ? 0 : (k % 2 ? 1 : -1) * 10, dy = n <= 2 ? 0 : (k < 2 ? -9 : 9);
        zelle(c, () => c.ellipse(x + dx, y + dy, 9, 7.5, 0, 0, Math.PI * 2), '#f6eef2');
        kern(c, x + dx, y + dy, 4, 3.4, 0);
      }
    }
    return [{ x: w * 0.3, y: h * 0.3, t: 'isogene Gruppe: Tochterzellen in einer Höhle' }, { x: w * 0.65, y: h * 0.6, t: 'glasige Grundsubstanz, keine Gefäße' }];
  },
  knochen: (c, w, h, r) => {
    hintergrund(c, w, h, '#f2e3d8');
    // Schaltlamellen zwischen den Osteonen
    c.strokeStyle = '#e3c7ae'; c.lineWidth = 3;
    for (let i = 0; i < 40; i++) { c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.quadraticCurveTo(x + 40, y + 20, x + 90, y + (r() - 0.5) * 50); c.stroke(); }
    const osteone: [number, number][] = [];
    const schritt = 112;
    for (let gy = 0; gy < h + schritt; gy += schritt) for (let gx = 0; gx < w + schritt; gx += schritt) {
      const x = gx + (r() - 0.5) * 34 + (Math.round(gy / schritt) % 2) * schritt * 0.5, y = gy + (r() - 0.5) * 26;
      const rad = 38 + r() * 12;
      osteone.push([x, y]);
      for (let k = Math.round(rad / 9); k >= 1; k--) { c.beginPath(); c.arc(x, y, k * 9, 0, Math.PI * 2); c.strokeStyle = k % 2 ? '#d9b79b' : '#c99f81'; c.lineWidth = 3.5; c.stroke(); }
      c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fillStyle = '#f7efe6'; c.fill(); c.strokeStyle = '#b98f6e'; c.lineWidth = 1.5; c.stroke();   // Havers-Kanal
      for (let k = 0; k < 14; k++) { const a2 = r() * Math.PI * 2, d = 15 + r() * (rad - 16); kern(c, x + Math.cos(a2) * d, y + Math.sin(a2) * d, 3.4, 1.8, a2, '#6a4a3a'); }
    }
    const mitte = osteone.reduce((best, p) => (Math.hypot(p[0] - w / 2, p[1] - h / 2) < Math.hypot(best[0] - w / 2, best[1] - h / 2) ? p : best), osteone[0] ?? [w / 2, h / 2]);
    return [{ x: mitte[0], y: mitte[1], t: 'Havers-Kanal mit Gefäß und Nerv' }, { x: mitte[0] + 36, y: mitte[1] + 28, t: 'konzentrische Lamellen = ein Osteon' }, { x: mitte[0] - 46, y: mitte[1] - 40, t: 'Osteozyten in Knochenhöhlen' }];
  },
  skelettmuskel: (c, w, h, r) => {
    hintergrund(c, w, h, '#fbeced');
    const fh = 62, fasern = Math.ceil(h / fh);
    for (let f = 0; f < fasern; f++) {
      const y = f * fh + 3;
      c.fillStyle = f % 2 ? '#f0b0b6' : ZYTO2; c.fillRect(0, y, w, fh - 6);
      c.strokeStyle = '#c4737e'; c.lineWidth = 1.1;
      for (let x = 0; x < w; x += 6) { c.globalAlpha = 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + fh - 6); c.stroke(); c.globalAlpha = 1; }     // Querstreifung
      for (let x = 10; x < w; x += 55 + r() * 40) kern(c, x, y + (r() < 0.5 ? 6 : fh - 12), 9, 3.6, 0);                                                   // randständige Kerne
    }
    return [{ x: w * 0.3, y: h * 0.2, t: 'regelmäßige Querstreifung' }, { x: w * 0.6, y: h * 0.5, t: 'Kerne am Rand der Faser, zahlreich' }];
  },
  herzmuskel: (c, w, h, r) => {
    hintergrund(c, w, h, '#fbeced');
    const fh = 74, fasern = Math.ceil(h / fh);
    for (let f = 0; f < fasern; f++) {
      const y = f * fh + 6, hh = fh - 12;
      c.fillStyle = ZYTO2; c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= w; x += 30) c.lineTo(x, y + Math.sin(x / 70 + f) * 4);
      for (let x = w; x >= 0; x -= 30) c.lineTo(x, y + hh + Math.sin(x / 70 + f) * 4);
      c.closePath(); c.fill();
      c.strokeStyle = '#c4737e'; c.lineWidth = 1; for (let x = 0; x < w; x += 7) { c.globalAlpha = 0.45; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + hh); c.stroke(); c.globalAlpha = 1; }
      c.strokeStyle = '#8c3f52'; c.lineWidth = 3.4;                                                            // Glanzstreifen
      for (let x = 40; x < w; x += 95 + r() * 40) { c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x - 5, y + hh / 2); c.lineTo(x + 4, y + hh - 1); c.stroke(); }
      for (let x = 24; x < w; x += 78 + r() * 30) kern(c, x, y + hh / 2, 9, 6, 0);                            // mittig liegende Kerne
    }
    return [{ x: w * 0.25, y: h * 0.3, t: 'Glanzstreifen: elektrische Kopplung der Zellen' }, { x: w * 0.6, y: h * 0.52, t: 'Kern liegt mittig' }, { x: w * 0.4, y: h * 0.78, t: 'verzweigte Fasern, quergestreift' }];
  },
  glattemuskel: (c, w, h, r) => {
    hintergrund(c, w, h, '#fbeced');
    for (let i = 0; i < (w * h) / 1500; i++) {
      const x = r() * w, y = r() * h, l = 42 + r() * 26, dreh = (r() - 0.5) * 0.5;
      c.save(); c.translate(x, y); c.rotate(dreh);
      zelle(c, () => c.ellipse(0, 0, l / 2, 6.5, 0, 0, Math.PI * 2), ZYTO);
      c.restore();
      kern(c, x, y, 7.5, 2.4, dreh);
    }
    return [{ x: w * 0.3, y: h * 0.35, t: 'spindelförmige Zellen, keine Querstreifung' }, { x: w * 0.65, y: h * 0.6, t: 'stäbchenförmiger Kern in der Zellmitte' }];
  },
  nerv: (c, w, h, r) => {
    hintergrund(c, w, h, '#f7eef0');
    const faszikel: [number, number, number][] = [[w * 0.3, h * 0.38, 105], [w * 0.72, h * 0.62, 88]];
    for (const [fx, fy, fr] of faszikel) {
      c.beginPath(); c.arc(fx, fy, fr, 0, Math.PI * 2); c.fillStyle = '#fdf6f7'; c.fill();
      c.strokeStyle = '#cf8c97'; c.lineWidth = 6; c.stroke();                                                   // Perineurium
      for (let i = 0; i < 90; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (fr - 14), x = fx + Math.cos(a) * d, y = fy + Math.sin(a) * d, rad = 4 + r() * 7;
        c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = '#fffafa'; c.fill(); c.strokeStyle = '#d79aa4'; c.lineWidth = 1.6; c.stroke();   // Markscheide
        c.beginPath(); c.arc(x, y, rad * 0.4, 0, Math.PI * 2); c.fillStyle = '#b9707f'; c.fill();                                                       // Axon
      }
      for (let i = 0; i < 10; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (fr - 10); kern(c, fx + Math.cos(a) * d, fy + Math.sin(a) * d, 4.5, 2, a); }
    }
    return [{ x: faszikel[0][0], y: faszikel[0][1] - 60, t: 'Faszikel, umhüllt vom Perineurium' }, { x: faszikel[0][0] + 20, y: faszikel[0][1] + 10, t: 'Axon mit heller Markscheide' }, { x: w * 0.12, y: h * 0.85, t: 'Epineurium zwischen den Bündeln' }];
  },
  blut: (c, w, h, r) => {
    hintergrund(c, w, h, '#fdf7f6');
    for (let i = 0; i < (w * h) / 420; i++) {
      const x = r() * w, y = r() * h, rad = 10 + r() * 2;
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = '#e9929a'; c.fill();
      c.beginPath(); c.arc(x, y, rad * 0.45, 0, Math.PI * 2); c.fillStyle = '#f6c7cb'; c.fill();                 // zentrale Aufhellung
    }
    const leukos: [number, number, string][] = [[w * 0.28, h * 0.32, 'seg'], [w * 0.66, h * 0.6, 'lympho'], [w * 0.5, h * 0.78, 'seg'], [w * 0.8, h * 0.22, 'mono']];
    for (const [x, y, art] of leukos) {
      c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2); c.fillStyle = '#f3dfe6'; c.fill(); c.strokeStyle = '#c0909c'; c.stroke();
      if (art === 'seg') for (let k = 0; k < 3; k++) kern(c, x - 7 + k * 7, y + (k % 2 ? 5 : -5), 5.5, 4.5, 0);   // gelappter Kern
      else if (art === 'lympho') kern(c, x, y, 12, 11, 0);
      else kern(c, x, y, 11, 9, 0.6, '#4a2f63');
    }
    for (let i = 0; i < (w * h) / 9000; i++) { const x = r() * w, y = r() * h; c.beginPath(); c.arc(x, y, 3.2, 0, Math.PI * 2); c.fillStyle = '#8f5d7d'; c.fill(); }   // Thrombozyten
    return [{ x: w * 0.12, y: h * 0.12, t: 'Erythrozyt: kernlos, zentrale Aufhellung' }, { x: leukos[0][0], y: leukos[0][1], t: 'segmentkerniger Granulozyt' }, { x: leukos[1][0], y: leukos[1][1], t: 'Lymphozyt: fast nur Kern' }];
  },
  lunge: (c, w, h, r) => {
    hintergrund(c, w, h, '#fdf9fa');
    c.strokeStyle = '#e59aa6'; c.lineWidth = 3;
    const punkte: [number, number][] = [];
    for (let i = 0; i < (w * h) / 1600; i++) punkte.push([r() * w, r() * h]);
    for (const [x, y] of punkte) {                                                            // Alveolarsepten als Blasenwände
      const rad = 16 + r() * 26;
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < 5; k++) { const a = r() * Math.PI * 2; kern(c, x + Math.cos(a) * rad, y + Math.sin(a) * rad, 3, 1.6, a); }
    }
    // Bronchiolus mit eigener Muskelschicht
    const bx = w * 0.26, by = h * 0.3;
    c.beginPath(); c.arc(bx, by, 62, 0, Math.PI * 2); c.fillStyle = '#fdf9fa'; c.fill(); c.strokeStyle = '#cf8c97'; c.lineWidth = 9; c.stroke();
    c.beginPath(); c.arc(bx, by, 54, 0, Math.PI * 2); c.strokeStyle = '#b9707f'; c.lineWidth = 3; c.stroke();
    for (let a = 0; a < Math.PI * 2; a += 0.22) kern(c, bx + Math.cos(a) * 54, by + Math.sin(a) * 54, 4, 2.4, a + Math.PI / 2);
    return [{ x: bx, y: by, t: 'Bronchiolus mit glatter Muskulatur' }, { x: w * 0.7, y: h * 0.55, t: 'Alveolen: weite Lufträume' }, { x: w * 0.55, y: h * 0.8, t: 'Septum mit Kapillaren: Gasaustauschstrecke' }];
  },
  niere: (c, w, h, r) => {
    hintergrund(c, w, h, '#fbeef0');
    for (let i = 0; i < (w * h) / 3000; i++) {                                               // Tubuli
      const x = r() * w, y = r() * h, rad = 17 + r() * 10;
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = '#f3c3c9'; c.fill(); c.strokeStyle = '#d2929b'; c.lineWidth = 1.4; c.stroke();
      c.beginPath(); c.arc(x, y, rad * 0.42, 0, Math.PI * 2); c.fillStyle = '#fdf8f9'; c.fill();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; kern(c, x + Math.cos(a) * rad * 0.7, y + Math.sin(a) * rad * 0.7, 3.6, 3, 0); }
    }
    const koerper: [number, number][] = [[w * 0.32, h * 0.34], [w * 0.74, h * 0.66]];
    for (const [x, y] of koerper) {
      c.beginPath(); c.arc(x, y, 58, 0, Math.PI * 2); c.fillStyle = '#fdf8f9'; c.fill(); c.strokeStyle = '#c0858f'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.arc(x, y, 44, 0, Math.PI * 2); c.fillStyle = '#eeb2bb'; c.fill();                                                               // Glomerulus
      c.strokeStyle = '#c4737e'; c.lineWidth = 5;
      for (let k = 0; k < 9; k++) { c.beginPath(); const a = r() * 6.3, b = r() * 6.3; c.moveTo(x + Math.cos(a) * 38, y + Math.sin(a) * 38); c.quadraticCurveTo(x, y, x + Math.cos(b) * 38, y + Math.sin(b) * 38); c.stroke(); }
      for (let k = 0; k < 18; k++) { const a = r() * 6.3, d = r() * 40; kern(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 4, 3.2, 0); }
    }
    return [{ x: koerper[0][0], y: koerper[0][1], t: 'Glomerulus: Kapillarknäuel, hier wird filtriert' }, { x: koerper[0][0] + 52, y: koerper[0][1] - 30, t: 'Bowman-Kapselraum' }, { x: w * 0.55, y: h * 0.15, t: 'Tubulusquerschnitte mit Bürstensaum' }];
  },
  leber: (c, w, h, r) => {
    hintergrund(c, w, h, '#fbeef0');
    const cx = w * 0.5, cy = h * 0.5;
    for (let a = 0; a < Math.PI * 2; a += 0.17) {                                              // Zellbalken strahlen zur Zentralvene
      c.save(); c.translate(cx, cy); c.rotate(a);
      for (let d = 46; d < Math.min(w, h) * 0.52; d += 19) {
        zelle(c, () => c.rect(d, -8, 17, 16), ZYTO);
        kern(c, d + 8, 0, 4.4, 4, 0);
      }
      c.restore();
    }
    c.beginPath(); c.arc(cx, cy, 40, 0, Math.PI * 2); c.fillStyle = '#f7dde2'; c.fill(); c.strokeStyle = '#c0858f'; c.lineWidth = 2.4; c.stroke();
    for (let a = 0; a < Math.PI * 2; a += 0.3) kern(c, cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, 4, 2, a + Math.PI / 2);
    // Periportalfeld
    const px = w * 0.13, py = h * 0.17;
    c.beginPath(); c.arc(px, py, 44, 0, Math.PI * 2); c.fillStyle = '#f6e3e6'; c.fill();
    const trias: [number, number, number, string][] = [[px - 14, py - 10, 13, '#e39aa4'], [px + 16, py - 6, 18, '#cf8c97'], [px - 2, py + 18, 10, '#cdb07a']];
    for (const [x, y, rad, f] of trias) { c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = '#fdf8f9'; c.fill(); c.strokeStyle = f; c.lineWidth = 4; c.stroke(); }
    return [{ x: cx, y: cy, t: 'Zentralvene: hier fließt das Blut ab' }, { x: cx + 70, y: cy - 60, t: 'Zellbalken aus Hepatozyten, dazwischen Sinusoide' }, { x: px, y: py, t: 'Periportalfeld: Arterie, Pfortaderast, Gallengang' }];
  },
};

/** Zeichnet ein Präparat in einen Canvas und gibt die Beschriftungspunkte zurück */
export function male(c: CanvasRenderingContext2D, id: string, w: number, h: number, saat = 7): Marke[] {
  const f = GEWEBE[id]; if (!f) { hintergrund(c, w, h); return []; }
  c.save(); c.clearRect(0, 0, w, h);
  const marken = f(c, w, h, zufall(saat), 1);
  c.restore();
  return marken;
}
export const GEWEBE_IDS = Object.keys(GEWEBE);
