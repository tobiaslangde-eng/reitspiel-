// Rendert die Lektions-Illustrationen aus dem 3D-Modell. Voraussetzung: Vite-Server auf Port 5199, Playwright, Python mit Pillow.
// Aufruf: node scripts/illustrationen.cjs [Name …]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const S = {
  // name: [sichtbare Muster, Geist-/Transparenzebenen {ebene:opazität}, Blickrichtung, Fokusmuster, Rand, Schnitt?]
  hero: { zeige: ['e:muskeln', 'e:skelett', 'e:gefaesse', 'e:organe', 'e:nerven'], aus: ['e:muskeln&s:L', 'trapezius|pectoralis|abdominis|oblique&s:L'], blick: [-0.12, 0.02, 1], fokus: ['e:skelett'], rand: 0.98, w: 760, h: 1500, spalt: 1 },
  lage: { zeige: ['e:haut', 'e:skelett'], op: { haut: 0.35 }, blick: [0.3, 0.05, 1], fokus: ['e:skelett'], rand: 1, w: 800, h: 1100 },
  herz: { zeige: ['wall of heart|coronary|cardiac vein|veins of ventricle|coronary sinus|aorta|brachiocephalic a|common carotid|subclavian a|superior vena|pulmonary'], aus: ['descending'], blick: [0.12, 0.08, 1], fokus: ['wall of heart|ascending aorta|arch of'], rand: 1.02 },
  herzinnen: { zeige: ['wall of heart|valve|papillary|ascending aorta'], blick: [0.35, 0.1, 1], fokus: ['wall of heart'], rand: 1, schnitt: ['z', 118] },
  koronarien: { zeige: ['coronary|wall of heart|ascending aorta'], op: { organe: 0.35 }, blick: [0.1, 0.05, 1], fokus: ['wall of heart'], rand: 0.98 },
  gefaesse: { zeige: ['e:gefaesse', 'e:skelett', 'wall of heart|kidney'], op: { skelett: 0.22 }, blick: [0, 0, 1], fokus: ['e:skelett'], rand: 1, w: 800, h: 1200 },
  thoraxgefaesse: { zeige: ['aorta|vena cava|brachiocephalic|carotid|subclavian|jugular|pulmonary|celiac|hepatic|splenic|renal|mesenteric|iliac (artery|vein)|portae', 'wall of heart|kidney|spleen'], blick: [0.1, 0, 1], fokus: ['aorta|carotid|common iliac (artery|vein)'], rand: 0.95, h: 1000 },
  lunge: { zeige: ['lung|trachea|bronchus|thyroid cart'], op: { organe: 0.999 }, blick: [0.1, 0, 1], fokus: ['lung|trachea'], rand: 0.9 },
  bronchien: { zeige: ['trachea|bronchus|thyroid cart|hyoid bone|pulmonary (artery|vein)'], blick: [0.1, 0, 1], fokus: ['trachea|bronchus'], rand: 0.9 },
  zwerchfell: { zeige: ['diaphragm|rib$|costal cartilage|sternum|manubrium|xiphoid|bp24|bp28|thoracic vertebra', 'lung'], op: { skelett: 0.55 }, blick: [0.25, 0, 1], fokus: ['rib$|diaphragm'], rand: 0.9 },
  kehlkopf: { zeige: ['thyroid cartilage|hyoid bone|trachea|schilddruese|mandible|common carotid|carotis|jugular'], aus: [], blick: [0.35, 0.05, 1], fokus: ['thyroid cartilage|hyoid|schilddruese'], rand: 1.7 },
  gehirn: { zeige: ['e:nerven'], aus: ['^S-'], blick: [1, 0.12, 0.25], fokus: ['e:nerven!schema'], rand: 0.86 },
  gehirnschnitt: { zeige: ['e:nerven'], aus: ['^S-'], blick: [1, 0.05, 0.1], fokus: ['e:nerven!schema'], rand: 0.86, schnitt: ['x', 2] },
  basalganglien: { zeige: ['thalamus|caudate|putamen|pallidus|hippocampus|amygdala|ventricle|fornix|midbrain|pons|medulla|cerebellum|callosum|pituitary|optic|pineal'], aus: ['wall|papillary|posterior veins|septal'], blick: [0.8, 0.2, 0.7], fokus: ['caudate|cerebellum|callosum|pons'], rand: 0.9 },
  nerven: { zeige: ['e:nerven', 'e:skelett'], op: { skelett: 0.22 }, blick: [0, 0, 1], fokus: ['e:skelett'], rand: 1, w: 800, h: 1200 },
  rueckenmark: { zeige: ['rueckenmark|cauda$|spinalnerven|vertebra$|atlas|axis$|sacrum|medulla|pons|cerebellum|midbrain'], op: { skelett: 0.4 }, blick: [0.8, 0.05, -0.6], fokus: ['vertebra$|atlas|sacrum'], rand: 0.98, w: 700, h: 1100 },
  muskelnvorn: { zeige: ['e:muskeln', 'e:skelett', 'eyeball'], blick: [-0.15, 0, 1], fokus: ['e:skelett'], rand: 1, w: 800, h: 1200 },
  muskelnhinten: { zeige: ['e:muskeln', 'e:skelett'], blick: [0.15, 0, -1], fokus: ['e:skelett'], rand: 1, w: 800, h: 1200 },
  arm: { zeige: ['biceps brachii|triceps brachii|brachialis$|brachioradialis|deltoid|pronator|carpi|digitorum superf|palmaris|pollicis|digitorum$|humerus|scapula|clavicle|radius|ulna$|metacarpal|phalanx.*(finger|thumb)|scaphoid|lunate|capitate|hamate|trapez|pisiform|triquetral|coracobr&s:R'], aus: ['part of trapezius'], blick: [-0.5, 0, 1], fokus: ['humerus|radius|ulna$|metacarpal&s:R'], rand: 1, w: 700, h: 1100 },
  bein: { zeige: ['femoris|vastus|sartorius|gracilis|adductor (l|m|b)|gastrocnemius|soleus|tibialis (a|p)|fibularis|gluteus|hallucis longus|digitorum longus|calcaneal|femur|tibia$|fibula$|patella|hip bone|talus|calcaneus|metatarsal|cuneiform|navicular|cuboid|toe|tensor|iliotibial|pectineus&s:R'], aus: ['finger|thumb|hand|carpi|pollicis|digitorum (sup|prof)'], blick: [-0.55, 0, 1], fokus: ['femur|tibia$|calcaneus|hip bone&s:R'], rand: 1, w: 600, h: 1200 },
  skelett: { zeige: ['e:skelett'], blick: [0.2, 0, 1], fokus: ['e:skelett'], rand: 1, w: 800, h: 1200 },
  schaedel: { zeige: ['frontal bone|parietal bone|occipital bone|temporal bone|sphenoid|ethmoid|maxilla|mandible|zygomatic bone|nasal bone|lacrimal|palatine|concha|vomer|tooth|atlas|axis$|cervical vertebra|hyoid bone'], aus: ['intervert'], blick: [0.75, 0.08, 1], fokus: ['frontal bone|occipital bone|mandible|parietal'], rand: 0.95 },
  wirbelsaeule: { zeige: ['vertebra|atlas|axis|sacrum|hip bone'], op: {}, aus: ['e:muskeln'], blick: [0.9, 0.05, 0.55], fokus: ['vertebra$|atlas|sacrum'], rand: 0.98, w: 700, h: 1100 },
  thorax: { zeige: ['rib$|costal cartilage|sternum|manubrium|xiphoid|bp24|bp28|thoracic vertebra|clavicle|scapula$'], aus: ['disk'], blick: [0.35, 0.05, 1], fokus: ['rib$|clavicle'], rand: 0.92 },
  knie: { zeige: ['femur|tibia$|fibula$|patella|popliteus|interosseous membrane of leg&s:R'], blick: [-0.45, 0.1, 1], fokus: ['patella&s:R'], rand: 3.6 },
  hand: { zeige: ['metacarpal|phalanx.*(finger|thumb)|scaphoid|lunate|capitate|hamate|trapezi|trapezoid|pisiform|triquetral|radius|ulna$&s:R'], blick: [0, 0, 1], fokus: ['metacarpal|scaphoid|phalanx.*(finger|thumb)&s:R'], rand: 0.95 },
  becken: { zeige: ['hip bone|sacrum|femur|fifth lumbar|fourth lumbar|iliac (artery|vein)|urinary bladder'], blick: [0.2, 0.15, 1], fokus: ['hip bone|sacrum'], rand: 0.92 },
  verdauung: { zeige: ['esophagus|stomach|duodenum|jejunum|ileum|colon|taenia|appendix|rectum|liver|gallbladder|pancrea|spleen', 'e:haut'], aus: ['hair|brow'], op: { haut: 0.14 }, blick: [0, 0, 1], fokus: ['esophagus|rectum|liver|colon'], rand: 0.92, w: 800, h: 1100 },
  magen: { zeige: ['esophagus|stomach|duodenum|pancrea|spleen'], blick: [0.1, 0, 1], fokus: ['stomach|duodenum|pancreas'], rand: 0.95 },
  darm: { zeige: ['duodenum|jejunum|ileum|colon|taenia|appendix|rectum'], blick: [0, 0, 1], fokus: ['colon|rectum'], rand: 0.92 },
  leber: { zeige: ['liver|gallbladder|pancrea|duodenum|portae|splenic|hepatic|mesenteric|spleen|celiac|aorta|vena cava'], aus: ['ascending|arch|superior vena'], blick: [0.1, -0.45, 1], fokus: ['liver|pancreas|gallbladder'], rand: 0.95 },
  niere: { zeige: ['kidney|adrenal|ureter|bladder|renal|inferior vena|descending aorta|common iliac'], aus: ['gall'], blick: [0.1, 0, 1], fokus: ['kidney|ureter|bladder'], rand: 0.92, h: 1000 },
  endokrin: { zeige: ['pituitary|pineal|hypothalamus|schilddruese|adrenal|pancreas|testis|thymus', 'e:haut'], aus: ['hair|brow'], op: { haut: 0.14 }, blick: [0, 0, 1], fokus: ['pituitary|testis|pancreas'], rand: 0.92, w: 800, h: 1100 },
  immun: { zeige: ['e:lymphe', 'thymus|spleen|appendix', 'e:haut'], aus: ['hair|brow'], op: { haut: 0.14 }, blick: [0, 0, 1], fokus: ['ln-hals|ln-leiste'], rand: 0.95, w: 800, h: 1100 },
  auge: { zeige: ['eyeball|optic|frontal bone|maxilla|zygomatic bone|nasal bone|sphenoid|ethmoid|lacrimal'], op: { skelett: 0.35 }, blick: [0.6, 0.5, 1], fokus: ['eyeball|optic'], rand: 1 },
  haut: { zeige: ['e:haut'], blick: [0.5, 0.05, 1], fokus: ['hair'], rand: 1.5 },
  genital: { zeige: ['testis|epididymis|deferent|seminal|prostate|urethra|bladder|penis|hip bone|sacrum'], aus: ['gall'], op: { skelett: 0.3 }, blick: [0.75, 0.05, 0.9], fokus: ['testis|bladder|prostate'], rand: 1.05 },
};
(async () => {
  const nur = process.argv.slice(2), namen = Object.keys(S).filter((n) => !nur.length || nur.includes(n)), out = 'public/bilder', tmp = 'node_modules/.bilder'; fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const teil = async (liste) => {
    const p = await b.newPage({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 2 }); await p.goto('http://localhost:5199/render.html'); await p.waitForFunction('window.bereit', null, { timeout: 90000 });
    for (const n of liste) {
      const s = S[n]; await p.setViewportSize({ width: s.w ?? 900, height: s.h ?? 760 });
      const leer = await p.evaluate(async (s) => {
        const passt = (st, m) => { const [r, seite] = m.split('&s:'); if (seite && st.s !== seite) return false; if (r === '^S-') return !!st.schema; if (r === 'e:nerven!schema') return st.e === 'nerven' && !st.schema; return r.startsWith('e:') ? st.e === r.slice(2) : new RegExp(r).test(st.k); };
        const w = (l) => k.alle.filter((x) => (l || []).some((m) => passt(x, m)));
        const aus = new Set(w(s.aus).map((x) => x.id)); let z = w(s.zeige).filter((x) => !aus.has(x.id) || (s.spalt && x.e !== 'muskeln'));
        if (s.spalt) z = z.filter((x) => x.e !== 'muskeln' || (x.b[0] + x.b[3]) / 2 < 0 && x.b[3] < 25);
        k.sichtbar = new Set(); k.isoliert = new Set(z.map((x) => x.id)); k.deckkraft = s.op || {};
        k.schnitt.achse = null; k.aktualisiere(); if (s.schnitt) k.setzeSchnitt(...s.schnitt); k.groesse();
        const f = w(s.fokus).map((x) => x.id); k.fliegeZu(f, s.rand, false, new THREE.Vector3(...s.blick));
        // Bildausschnitt eng an die projizierte Hülle legen
        const B = k.box(f), P = []; for (let i = 0; i < 8; i++) P.push(new THREE.Vector3(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z));
        for (let i = 0; i < 6; i++) { k.jetzt(); const q = P.map((v) => v.clone().project(k.kamera)); const m = Math.max(...q.map((v) => Math.max(Math.abs(v.x), Math.abs(v.y)))); const t = k.steuerung.target; k.kamera.position.sub(t).multiplyScalar(m / 0.97 * (s.rand < 1 ? 1 : s.rand)).add(t); }
        k.jetzt(); await new Promise((r) => setTimeout(r, 60)); return z.length === 0;
      }, s);
      if (leer) console.log('LEER', n);
      await p.screenshot({ path: `${tmp}/${n}.png`, omitBackground: true });
    }
  };
  await Promise.all([0, 1, 2].map((i) => teil(namen.filter((_, j) => j % 3 === i)))); await b.close();
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
for n in sys.argv[3:]:
  im=Image.open(f'{sys.argv[1]}/{n}.png').convert('RGBA'); bb=im.getbbox()
  if bb: im=im.crop(bb)
  im.thumbnail((1300,1800),Image.LANCZOS)
  im.save(f'{sys.argv[2]}/{n}.webp',quality=80,method=6)`, tmp, out, ...namen]);
  console.log(namen.length, 'Illustrationen'); 
})();
