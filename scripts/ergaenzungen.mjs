// Strukturen, die im BodyParts3D-Datensatz fehlen, als schematische Verläufe (in der App gekennzeichnet).
// Koordinaten in mm im Datensatz-System: x (rechts negativ), y (vorn negativ), z (oben).
import path from 'node:path'; import fs from 'node:fs';
import { CatmullRomCurve3, Vector3, TubeGeometry, SphereGeometry } from 'three';
const V = ([x, y, z]) => new Vector3(x, z, -y);
const geo = (g) => ({ pos: new Float32Array(g.attributes.position.array), idx: new Uint32Array(g.index.array) });
const rohr = (pts, r) => geo(new TubeGeometry(new CatmullRomCurve3(pts.map(V), false, 'centripetal'), Math.max(10, pts.length * 7), r, 8));
const ei = ([x, y, z], [rx, ry, rz], d = 14) => { const g = new SphereGeometry(1, d, Math.round(d * 0.75)); g.scale(rx, rz, ry); g.translate(x, z, -y); return geo(g); };
const fuege = (ms) => { let n = 0; const p = [], i = []; for (const m of ms) { p.push(...m.pos); i.push(...Array.from(m.idx, (v) => v + n)); n += m.pos.length / 3; } return { pos: new Float32Array(p), idx: new Uint32Array(i) }; };
const sp = (pts) => pts.map(([x, y, z]) => [-x, y, z]);

/** Verlauf des Wirbelkanals: größte Lücke in der Medianebene jedes Wirbels */
function kanal(q, lade) {
  const ids = [12519,12520,12521,12522,12523,12524,12525,9165,9187,9209,9248,9922,9945,9968,9991,10014,10037,10059,10081,13072,13073,13074,13075,13076], out = [];
  for (const id of ids) {
    const f = path.join(q, 'stl', `FMA${id}.stl`); if (!fs.existsSync(f)) continue;
    const { pos } = lade(f), ys = []; let z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < pos.length; i += 3) if (Math.abs(pos[i]) < 3) { ys.push(-pos[i + 2]); z0 = Math.min(z0, pos[i + 1]); z1 = Math.max(z1, pos[i + 1]); }
    ys.sort((a, b) => a - b); let g = 0, y = 0; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > g) { g = ys[i] - ys[i - 1]; y = (ys[i] + ys[i - 1]) / 2; }
    if (g > 6) out.push([0, y, (z0 + z1) / 2 + 4]);
  }
  return out;
}
export function ergaenzungen(q, lade) {
  const L = [];
  const paar = (e, k, de, lat, v, f, c, ...teile) => { for (const [s, m] of [['R', (x) => x], ['L', sp]]) L.push({ id: `S-${k}-${s}`, k, e, s, de, lat, v, f, c, mesh: fuege(teile.map(([p, r]) => rohr(m(p), r))) }); };
  const G = 'gefaesse', N = 'nerven';
  paar(G, 'axillaris', 'Achselarterie', 'A. axillaris', '', 'Versorgt Schulter und Arm', 'Gefährdet bei vorderer Schulterluxation', [[[-85,-110,1345],[-125,-100,1328],[-150,-92,1290]], 3.2]);
  paar(G, 'brachialis-a', 'Armarterie', 'A. brachialis', '', 'Versorgt den Oberarm, teilt sich in der Ellenbeuge', 'Blutdruckmessung nach Riva-Rocci; Pulskontrolle beim Säugling; Druckpunkt am Oberarm innen', [[[-150,-92,1290],[-172,-92,1200],[-190,-98,1110],[-216,-114,1045]], 2.6]);
  paar(G, 'radialis-a', 'Speichenarterie', 'A. radialis', '', 'Versorgt die daumenseitige Hand', 'Klassische Pulstaststelle am Handgelenk; fehlender Radialispuls als grober Hinweis auf Zentralisation', [[[-216,-114,1045],[-248,-122,980],[-266,-132,880],[-268,-134,815],[-272,-118,795]], 1.8]);
  paar(G, 'ulnaris-a', 'Ellenarterie', 'A. ulnaris', '', 'Versorgt die kleinfingerseitige Hand und den oberflächlichen Hohlhandbogen', '', [[[-216,-114,1045],[-226,-120,960],[-240,-132,870],[-243,-134,815],[-254,-140,770]], 1.8]);
  paar(G, 'carotis-i', 'Innere Halsschlagader', 'A. carotis interna', '', 'Versorgt Großhirn und Auge', 'Stenose am Abgang ist eine wichtige Schlaganfallursache', [[[-20,-108,1385],[-27,-98,1430],[-26,-92,1480],[-14,-108,1520]], 2.4]);
  paar(G, 'carotis-e', 'Äußere Halsschlagader', 'A. carotis externa', '', 'Versorgt Gesicht, Kopfhaut und harte Hirnhaut', '', [[[-20,-108,1385],[-33,-108,1430],[-48,-95,1480],[-60,-90,1530]], 2]);
  paar(G, 'femoralis-a', 'Oberschenkelarterie', 'A. femoralis', '', 'Hauptarterie des Beins', 'Tastbar in der Leiste; Zugangsweg für Herzkatheter; bei starker Blutung Tourniquet proximal', [[[-50,-160,828],[-60,-163,800],[-66,-146,700],[-54,-116,580],[-54,-76,480]], 3.4]);
  paar(G, 'poplitea', 'Kniekehlenarterie', 'A. poplitea', '', 'Fortsetzung der A. femoralis in der Kniekehle', 'Gefährdet bei Knieluxation', [[[-54,-76,480],[-70,-46,425],[-76,-42,365]], 2.8]);
  paar(G, 'tibialis-p', 'Hintere Schienbeinarterie', 'A. tibialis posterior', '', 'Versorgt Wade und Fußsohle', 'Pulstaststelle hinter dem Innenknöchel', [[[-76,-42,365],[-76,-46,250],[-62,-52,120],[-52,-66,55],[-56,-100,25]], 2]);
  paar(G, 'tibialis-a', 'Vordere Schienbeinarterie und Fußrückenarterie', 'A. tibialis anterior, A. dorsalis pedis', '', 'Versorgt Schienbeinloge und Fußrücken', 'Fußpuls auf dem Fußrücken: Kontrolle von Durchblutung (DMS) nach Schienung', [[[-76,-42,365],[-94,-72,345],[-98,-88,230],[-84,-104,95],[-80,-130,58],[-76,-162,34]], 1.8]);
  paar(G, 'femoralis-v', 'Oberschenkelvene', 'V. femoralis', '', 'Tiefe Beinvene, liegt in der Leiste medial der Arterie', 'Tiefe Beinvenenthrombose als Ursache der Lungenembolie', [[[-42,-154,826],[-50,-156,800],[-58,-138,700],[-47,-106,580],[-48,-66,480],[-64,-40,425],[-70,-36,365]], 3.6]);
  paar(G, 'saphena', 'Große Rosenvene', 'V. saphena magna', '', 'Längste oberflächliche Vene, mündet in die V. femoralis', 'Varizen; Entnahme für Bypassoperationen', [[[-46,-92,55],[-40,-92,200],[-26,-70,400],[-30,-116,600],[-50,-164,790]], 1.8]);
  paar(G, 'cephalica', 'Kopfvene des Arms', 'V. cephalica', '', 'Oberflächliche Vene der Daumenseite', 'Häufig genutzt für periphere Venenzugänge an Handgelenk und Unterarm', [[[-280,-112,800],[-284,-112,900],[-262,-128,1030],[-240,-120,1130],[-205,-122,1270],[-160,-134,1330],[-105,-125,1348]], 1.8]);
  paar(G, 'basilica', 'Königsvene', 'V. basilica', '', 'Oberflächliche Vene der Kleinfingerseite', '', [[[-240,-100,800],[-216,-92,900],[-198,-104,1040],[-176,-90,1150],[-158,-88,1270]], 1.8]);
  L.push({ id: 'S-portae', k: 'portae', e: G, s: '', de: 'Pfortader', lat: 'V. portae hepatis', v: '', f: 'Leitet nährstoffreiches Blut aus Magen, Darm und Milz zur Leber', c: 'Pfortaderhochdruck bei Leberzirrhose: Aszites, Ösophagusvarizen', mesh: rohr([[-6,-128,1068],[-18,-124,1095],[-36,-122,1122]], 5) });
  const K = kanal(q, lade), oben = [[0,-72,1480], ...K];
  const mark = oben.filter((p) => p[2] > 1040), cauda = K.filter((p) => p[2] <= 1060);
  L.push({ id: 'S-mark', k: 'rueckenmark', e: N, s: '', de: 'Rückenmark', lat: 'Medulla spinalis', v: 'A. spinalis anterior, Aa. spinales posteriores', f: 'Leitet Signale zwischen Gehirn und Körper, Schaltstelle der Reflexe', c: 'Endet beim Erwachsenen etwa auf Höhe L1/L2; Querschnittverletzung: spinaler/neurogener Schock', mesh: rohr(mark, 4.8) });
  L.push({ id: 'S-cauda', k: 'cauda', e: N, s: '', de: 'Pferdeschweif', lat: 'Cauda equina', v: '', f: 'Nervenwurzeln unterhalb des Rückenmarks', c: 'Kauda-Syndrom: Reithosenanästhesie, Blasen- und Mastdarmstörung, neurochirurgischer Notfall', mesh: fuege([-2.5, 0, 2.5].map((d) => rohr([...cauda.map(([x, y, z]) => [d, y, z]), [d * 2, cauda.at(-1)[1] + 8, cauda.at(-1)[2] - 35]], 1.4))) });
  const nr = K.map(([, y, z], i) => [i, y, z]);
  for (const [s, f] of [['R', -1], ['L', 1]]) L.push({ id: `S-spinal-${s}`, k: 'spinalnerven', e: N, s, de: 'Spinalnerven und Zwischenrippennerven', lat: 'Nn. spinales, Nn. intercostales', v: '', f: 'Versorgen je ein Dermatom und Myotom', c: 'Dermatome: Th4 Brustwarze, Th10 Nabel, L1 Leiste', mesh: fuege(nr.map(([i, y, z]) => i >= 7 && i <= 18 ? rohr([[0,y,z],[f*22,y+2,z-4],[f*62,y+14,z-10],[f*98,y-26,z-34],[f*104,y-62,z-56]], 1.1) : rohr([[0,y,z],[f*20,y-4,z-6],[f*32,y-14,z-14]], 1.4))) });
  paar(N, 'plexus-b', 'Armnervengeflecht', 'Plexus brachialis (C5–Th1)', '', 'Bündelt die Nerven für Schulter und Arm', 'Schädigung bei Motorradunfällen; interskalenäre Blockade', ...[[1428,-66],[1414,-62],[1400,-60],[1385,-58],[1364,-56]].map(([z, y]) => [[[-14,y,z],[-34,y-16,z-8],[-72,-98,1362],[-120,-92,1332]], 1.6]));
  paar(N, 'medianus', 'Mittelarmnerv', 'N. medianus', '', 'Beuger des Unterarms, Daumenballen; Gefühl Daumen bis halber Ringfinger (palmar)', 'Karpaltunnelsyndrom; Ausfall: Schwurhand', [[[-120,-92,1332],[-150,-98,1290],[-176,-100,1200],[-196,-106,1110],[-210,-116,1045],[-240,-124,900],[-256,-134,810],[-258,-146,770]], 1.7]);
  paar(N, 'ulnaris-n', 'Ellennerv', 'N. ulnaris', '', 'Kleine Handmuskeln; Gefühl kleiner Finger und halber Ringfinger', '„Musikknochen“ am Epicondylus medialis; Ausfall: Krallenhand', [[[-120,-92,1332],[-152,-88,1280],[-174,-78,1150],[-188,-62,1055],[-208,-84,1000],[-236,-122,870],[-244,-132,812],[-248,-140,775]], 1.7]);
  paar(N, 'radialis-n', 'Speichennerv', 'N. radialis', '', 'Alle Strecker an Ober- und Unterarm; Gefühl Handrücken daumenseitig', 'Ausfall: Fallhand; gefährdet bei Humerusschaftfraktur', [[[-120,-92,1332],[-150,-74,1280],[-180,-44,1200],[-224,-64,1120],[-242,-102,1050],[-262,-112,960],[-280,-116,850],[-278,-108,790]], 1.7]);
  paar(N, 'femoralis-n', 'Oberschenkelnerv', 'N. femoralis (L2–L4)', '', 'Hüftbeuger und Kniestrecker; Gefühl Oberschenkelvorderseite', 'Patellarsehnenreflex (L3/L4)', [[[-30,-72,975],[-52,-100,910],[-66,-146,840],[-72,-160,800],[-84,-146,730],[-82,-140,640]], 2]);
  paar(N, 'ischiadicus', 'Ischiasnerv', 'N. ischiadicus (L4–S3)', '', 'Dickster Nerv des Körpers, versorgt Beinbeuger, Unterschenkel und Fuß', 'Ischialgie; Injektionen daher ventroglutäal statt dorsoglutäal', [[[-26,-46,905],[-46,-36,870],[-72,-22,820],[-84,-26,740],[-82,-44,590],[-78,-44,470]], 3.2]);
  paar(N, 'tibialis-n', 'Schienbeinnerv', 'N. tibialis', '', 'Wadenmuskulatur und Fußsohle', 'Ausfall: Zehenspitzenstand unmöglich', [[[-78,-44,470],[-78,-34,410],[-80,-38,300],[-66,-46,120],[-56,-60,52],[-62,-100,22]], 2]);
  paar(N, 'fibularis-n', 'Wadenbeinnerv', 'N. fibularis communis', '', 'Fuß- und Zehenheber', 'Druckschaden am Fibulakopf (Gips, Lagerung): Fußheberschwäche', [[[-78,-44,470],[-102,-38,410],[-120,-52,378],[-114,-80,345],[-104,-92,220],[-88,-106,90],[-84,-140,50]], 1.7]);
  paar(N, 'phrenicus', 'Zwerchfellnerv', 'N. phrenicus (C3–C5)', '', 'Motorische Versorgung des Zwerchfells', 'Verletzung oberhalb C3–C5 führt zum Ausfall der Zwerchfellatmung', [[[-20,-68,1428],[-34,-92,1390],[-34,-108,1350],[-44,-112,1290],[-52,-116,1240],[-56,-116,1206]], 1.3]);
  paar(N, 'vagus', 'Vagusnerv', 'N. vagus (X)', '', 'Hauptnerv des Parasympathikus für Brust- und Bauchorgane', 'Vagusreiz senkt die Herzfrequenz', [[[-10,-80,1492],[-26,-90,1460],[-27,-104,1400],[-22,-108,1345],[-20,-90,1290],[-10,-86,1220],[-2,-106,1170]], 1.4]);
  L.push({ id: 'S-schilddruese', k: 'schilddruese', e: 'organe', s: '', de: 'Schilddrüse', lat: 'Glandula thyroidea', v: 'A. thyroidea superior und inferior', f: 'Bildet T3 und T4 (Stoffwechsel) sowie Calcitonin', c: 'Hyperthyreose, Hypothyreose, Struma', mesh: fuege([ei([-17,-112,1398],[8,9,21]), ei([17,-112,1398],[8,9,21]), ei([0,-124,1388],[14,3.5,6])]) });
  const Ly = 'lymphe';
  const knoten = (k, de, lat, f, c, pts) => { for (const [s, m] of [['R', (x) => x], ['L', sp]]) L.push({ id: `S-${k}-${s}`, k, e: Ly, s, de, lat, v: '', f, c, mesh: fuege([...m(pts).map((p, i) => ei(p, [3.6 + (i % 3), 3.2, 5 + (i % 2) * 1.5], 9)), rohr(m(pts), 0.9)]) }); };
  knoten('ln-hals', 'Halslymphknoten', 'Nodi lymphoidei cervicales', 'Filtern Lymphe aus Kopf und Hals', 'Schwellung bei Infekten der oberen Atemwege; Virchow-Knoten links supraklavikulär', [[-46,-100,1470],[-42,-108,1450],[-38,-106,1430],[-36,-110,1410],[-36,-108,1390],[-42,-112,1370],[-56,-112,1362]]);
  knoten('ln-achsel', 'Achsellymphknoten', 'Nodi lymphoidei axillares', 'Filtern Lymphe aus Arm und Brust', 'Wächterlymphknoten beim Mammakarzinom', [[-112,-104,1330],[-126,-92,1312],[-134,-104,1296],[-136,-86,1282],[-134,-98,1262]]);
  knoten('ln-leiste', 'Leistenlymphknoten', 'Nodi lymphoidei inguinales', 'Filtern Lymphe aus Bein, Gesäß und äußerem Genitale', '', [[-94,-160,846],[-80,-168,832],[-64,-172,818],[-50,-170,802],[-52,-168,780]]);
  knoten('lymph-bein', 'Lymphgefäße des Beins', 'Vasa lymphatica membri inferioris', 'Führen Lymphe entlang der V. saphena magna zur Leiste', 'Lymphödem nach Entfernung der Leistenlymphknoten', [[-42,-88,60],[-36,-88,200],[-30,-62,400],[-34,-108,600],[-52,-168,780]]);
  L.push({ id: 'S-ductus', k: 'ductus-thoracicus', e: Ly, s: '', de: 'Milchbrustgang', lat: 'Ductus thoracicus', v: '', f: 'Größtes Lymphgefäß, mündet in den linken Venenwinkel', c: 'Verletzung: Chylothorax', mesh: rohr([[2,-86,1040],[3,-88,1120],[4,-76,1220],[2,-72,1300],[14,-86,1365],[26,-106,1366],[25,-112,1352]], 1.7) });
  return L;
}
