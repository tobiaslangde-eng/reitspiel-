import type { Struktur } from '../lib/typen';
const ORGAN: [RegExp, string][] = [
  [/wall of heart|papillary/, '#a5393a'], [/valve/, '#ead9c2'], [/lung/, '#d59a93'], [/trachea|bronchus/, '#cfd9dc'],
  [/liver/, '#7f3b2d'], [/gallbladder/, '#64803c'], [/stomach/, '#d68f7c'], [/duodenum/, '#cf8d72'], [/jejunum|ileum/, '#d9a08a'],
  [/colon|rectum|appendix/, '#c08069'], [/taenia/, '#e3c0ab'], [/spleen/, '#74304a'], [/kidney/, '#8c3d33'], [/adrenal/, '#d9a441'],
  [/pancrea/, '#ddb57c'], [/bladder|ureter|urethra/, '#d8b48c'], [/esophagus/, '#c97f73'], [/thymus/, '#c9a0a8'], [/eyeball/, '#f1efe9'],
  [/schilddruese/, '#a8443c'], [/ear/, '#d6a489'], [/testis|epididymis|deferent|seminal|prostate|penis/, '#d3a18d'],
];
/** Grundfarbe einer Struktur nach Gewebeart */
export function farbe(s: Struktur): string {
  const k = s.k;
  switch (s.e) {
    case 'skelett':
      if (/disk|cartilage|bp24|bp28/.test(k)) return '#b9c9c6';
      if (/gingiva/.test(k)) return '#c97a78';
      if (/tooth/.test(k)) return '#f5f1e6';
      if (/membrane|ligament/.test(k)) return '#d8d2c2';
      return '#e6d9bd';
    case 'muskeln':
      if (/tendon|linea alba|aponeurosis|retinaculum|tract|arch/.test(k)) return '#e2dacb';
      if (/labial/.test(k)) return '#b9605c';
      return ['#a8443e', '#b04a42', '#9f3f3b', '#ab4b45'][[...k].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];
    case 'organe': return ORGAN.find(([r]) => r.test(k))?.[1] ?? '#c98b78';
    case 'gefaesse':
      if (k === 'pulmonary artery') return '#3f63b5';
      if (k === 'pulmonary vein') return '#c9302f';
      return /vein|vena|sinus|-v$|saphena|cephalica|basilica|portae/.test(k) ? '#3f63b5' : '#c9302f';
    case 'nerven':
      if (/ventricle|aqueduct|foramen|canal/.test(k)) return '#5fa8c4';
      if (/plexus of cerebral/.test(k)) return '#c4545c';
      if (/white matter|callosum|fornix|commissure|capsule|stria/.test(k)) return '#eadfce';
      if (/thalamus|caudate|putamen|pallidus|amygdala|hippocampus|nucleus/.test(k)) return '#b98a86';
      if (/pituitary|pineal/.test(k)) return '#cf8f5a';
      if (s.schema || /optic/.test(k)) return '#e2bf45';
      return '#d8b3a2';
    case 'haut': return /hair|brow/.test(k) ? '#33271f' : '#d8a688';
    default: return '#5f9e5a';
  }
}
