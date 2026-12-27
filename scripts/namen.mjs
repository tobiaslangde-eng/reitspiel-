// Ordnet BodyParts3D-Bezeichnungen deutschen und lateinischen Namen zu.
import fs from 'node:fs';
const ORD = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
const num = (s) => ORD.indexOf(s) + 1;
const ROM = ['', 'I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const FINGER = { thumb: ['Daumen','I'], index: ['Zeigefinger','II'], middle: ['Mittelfinger','III'], ring: ['Ringfinger','IV'], little: ['Kleiner Finger','V'] };
const ZEHE = { big: ['Großzehe','I'], second: ['2. Zehe','II'], third: ['3. Zehe','III'], fourth: ['4. Zehe','IV'], little: ['Kleinzehe','V'] };
const PH = { proximal: ['Grundglied','proximalis'], middle: ['Mittelglied','media'], distal: ['Endglied','distalis'] };

export function ladeNamen(datei) {
  const map = new Map(); let ebene = '';
  for (const l of fs.readFileSync(datei, 'utf8').split('\n')) {
    if (!l.trim() || l[0] === '#') continue;
    if (l.startsWith('== ')) { ebene = l.slice(3).trim(); continue; }
    const [k, de, lat, vers, fkt, klinik] = l.split('|');
    map.set(k, { ebene, de, lat, vers: vers || '', fkt: fkt || '', klinik: klinik || '' });
  }
  return map;
}
export const basis = (en) => en.toLowerCase().replace(/\b(left|right) /g, '').trim();
export const seite = (en) => /\bleft\b/i.test(en) ? 'L' : /\bright\b/i.test(en) ? 'R' : '';

/** Regelmäßig benannte Serien (Wirbel, Rippen, Zähne, Phalangen …) */
export function serie(b) {
  let m; const S = 'skelett', M = 'muskeln';
  const r = (ebene, de, lat, vers = '', fkt = '', klinik = '') => ({ ebene, de, lat, vers, fkt, klinik });
  if ((m = b.match(/^(\w+) (cervical|thoracic|lumbar) vertebra$/))) {
    const n = num(m[1]); const [k, d, l] = { cervical: ['C','Halswirbel','cervicalis'], thoracic: ['Th','Brustwirbel','thoracica'], lumbar: ['L','Lendenwirbel','lumbalis'] }[m[2]];
    return r(S, `${n}. ${d} (${k}${n})`, `Vertebra ${l} ${ROM[n]}`, '', 'Trägt den Rumpf und umschließt das Rückenmark im Wirbelkanal', m[2] === 'lumbar' ? 'Osteoporotische Frakturen sind an Brust- und Lendenwirbelsäule häufig' : 'Bei Trauma: Bewegungseinschränkung bis zum Ausschluss einer Verletzung');
  }
  if ((m = b.match(/^intervertebral disk of (?:(\w+) (cervical|thoracic|lumbar) vertebra|axis)$/))) {
    const n = m[1] ? num(m[1]) : 2, k = m[2] ? { cervical: 'C', thoracic: 'Th', lumbar: 'L' }[m[2]] : 'C';
    return r(S, `Bandscheibe unter ${k}${n}`, 'Discus intervertebralis', '', 'Stoßdämpfer aus Anulus fibrosus und Nucleus pulposus', k === 'L' ? 'Bandscheibenvorfall am häufigsten in den Segmenten L4/L5 und L5/S1' : '');
  }
  if ((m = b.match(/^(\w+) rib$/))) { const n = num(m[1]); if (n) return r(S, `${n}. Rippe`, `Costa ${ROM[n]}`, '', n <= 7 ? 'Wahre Rippe: eigener Knorpel zum Brustbein' : n <= 10 ? 'Falsche Rippe: Ansatz über den Rippenbogen' : 'Freie Rippe ohne Verbindung zum Brustbein', 'Rippenfraktur: atemabhängiger Schmerz, an Pneumothorax denken. Am Unterrand verlaufen Gefäße und Nerv'); }
  if ((m = b.match(/^(\w+) costal cartilage$/))) { const n = num(m[1]); return r(S, `${n}. Rippenknorpel`, `Cartilago costalis ${ROM[n]}`, '', 'Elastische Verbindung zwischen Rippe und Brustbein'); }
  if ((m = b.match(/^(\w+) (metacarpal|metatarsal) bone$/))) { const n = num(m[1]), h = m[2] === 'metacarpal'; return r(S, `${n}. Mittel${h ? 'hand' : 'fuß'}knochen`, `Os ${m[2] === 'metacarpal' ? 'metacarpi' : 'metatarsi'} ${ROM[n]}`, '', h ? 'Skelett der Mittelhand' : 'Teil des Fußgewölbes', h && n === 5 ? 'Subkapitale Fraktur: „Boxerfraktur“' : !h && n === 5 ? 'Basisfraktur nach Umknicktrauma' : ''); }
  if ((m = b.match(/^(proximal|middle|distal) phalanx of (\w+)(?: (finger|toe))?$/))) { const t = m[3] === 'toe', [d, z] = (t ? ZEHE : FINGER)[m[2]], [p, pl] = PH[m[1]]; return r(S, `${p}, ${d}`, `Phalanx ${pl} ${t ? 'pedis' : 'manus'} ${z}`, '', t ? 'Zehenglied' : 'Fingerglied'); }
  if ((m = b.match(/^(upper|lower) (.*) secondary (.*) tooth$/)) || (m = b.match(/^(upper|lower)( )secondary (canine) tooth$/))) {
    const o = m[1] === 'upper' ? 'oben' : 'unten';
    const z = { 'central incisor': ['Mittlerer Schneidezahn','Dens incisivus medialis'], 'lateral incisor': ['Seitlicher Schneidezahn','Dens incisivus lateralis'], canine: ['Eckzahn','Dens caninus'], 'first premolar': ['1. Vorbackenzahn','Dens premolaris I'], 'second premolar': ['2. Vorbackenzahn','Dens premolaris II'], 'first molar': ['1. Backenzahn','Dens molaris I'], 'second molar': ['2. Backenzahn','Dens molaris II'] }[`${m[2].trim()} ${m[3]}`.trim()];
    if (z) return r(S, `${z[0]}, ${o}`, z[1], '', 'Zerkleinerung der Nahrung', 'Ausgeschlagener Zahn: feucht in Zahnrettungsbox lagern, Wurzel nicht berühren');
  }
  if ((m = b.match(/^(\w+) lumbrical of foot$/))) return r(M, `${num(m[1])}. Regenwurmmuskel des Fußes`, `M. lumbricalis pedis ${ROM[num(m[1])]}`, num(m[1]) === 1 ? 'N. plantaris medialis' : 'N. plantaris lateralis', 'Beugt die Zehengrundgelenke');
  if ((m = b.match(/^(\w+) plantar interosseous of foot$/))) return r(M, `${num(m[1])}. Sohlenseitiger Zwischenknochenmuskel`, `M. interosseus plantaris ${ROM[num(m[1])]}`, 'N. plantaris lateralis', 'Führt die Zehen zusammen');
  return null;
}
