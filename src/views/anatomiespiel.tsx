import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as THREE from 'three';
import type { SeitenProps } from '../main';
import type { Ebene, Struktur } from '../lib/typen';
import type { Koerper } from '../modell/koerper';
import { useKoerper } from '../modell/nutze';
import { modulVon, seite, strukturSt } from '../lib/daten';
import { mische } from '../lib/lernen';
import { antworte, profil, useAlles } from '../lib/store';
import { Balken, Icon, Kopf, Text } from '../lib/ui';

const KAT: Record<string, { t: string; e: Ebene[]; f: (s: Struktur) => boolean; stern: RegExp }> = {
  organe: { t: 'Organe', e: ['organe'], f: (s) => s.e === 'organe' && !/taenia|penis|glans|papillary|corpus/.test(s.k), stern: /^(liver|stomach|spleen|gallbladder|kidney|urinary bladder|trachea|esophagus|colon|appendix|rectum|wall of heart|upper lobe|lower lobe|duodenum|jejunum|ileum|adrenal|schild|lobe of thymus)/ },
  knochen: { t: 'Knochen', e: ['skelett'], f: (s) => s.e === 'skelett' && !/disk|ligament|membrane|tooth|incisor|molar|canine|cartilage/.test(s.k), stern: /^(femur|tibia|fibula|patella|humerus|radius|ulna|scapula|clavicle|hip bone|sacrum|mandible|maxilla|frontal bone|parietal bone|occipital bone|temporal bone|zygomatic|sternum|body of sternum|manubrium|calcaneus|talus|atlas|axis)/ },
  muskeln: { t: 'Muskeln', e: ['muskeln', 'skelett'], f: (s) => s.e === 'muskeln' && !/tendon|linea|foot|hand/.test(s.k), stern: /^(sternocleido|rectus abdominis|external oblique|latissimus|gluteus maximus|gluteus medius|sartorius|rectus femoris|vastus|tibialis anterior|soleus|biceps femoris|semitend|brachioradialis|brachialis|.*(deltoid|trapezius|pectoralis major|biceps brachii|triceps brachii|gastrocnemius))/ },
  gefaesse: { t: 'Gefäße', e: ['gefaesse'], f: (s) => s.e === 'gefaesse' && !/set of|septal|marginal|posterolateral/.test(s.k), stern: /(aorta|vena cava|carotid|subclavian|renal|iliac|femoralis|brachialis|radialis|jugular|pulmonary|saphena|poplitea)/ },
  nerven: { t: 'Gehirn und Nerven', e: ['nerven'], f: (s) => s.e === 'nerven' && !/commissure|lamina|brachium|stria|foramen|canal|septum|white matter|cinereum/.test(s.k), stern: /(cerebellum|pons|medulla ob|occipital lobe|precentral|postcentral|corpus callosum|thalamus|hippocampus|pituitary|rueckenmark|ischiadicus|medianus|ulnaris|radialis|vagus|phrenicus)/ },
};
interface Aufgabe { s: Struktur; art: 'benennen' | 'finden'; wahl: Struktur[]; blick: THREE.Vector3 }
const RICHTUNG = [[0, 0, 1], [0, 0, -1], [1, 0, 0.15], [-1, 0, 0.15]].map((v) => new THREE.Vector3(...(v as [number, number, number])));
const abst = (s: Struktur) => Math.max(1.5, Math.min(9, 420 / Math.max(40, Math.hypot(s.b[3] - s.b[0], s.b[4] - s.b[1], s.b[5] - s.b[2]))));
function baue(k: Koerper, kat: string): Aufgabe[] {
  const p = profil(), K = KAT[kat], alle = k.alle.filter(K.f), jeKey = new Map<string, Struktur[]>(); alle.forEach((s) => jeKey.set(s.de, [...(jeKey.get(s.de) ?? []), s]));
  const heute = new Date().toISOString().slice(0, 10), kandidaten = [...jeKey.values()].map((l) => l[Math.floor(Math.random() * l.length)]).map((s) => { const c = p.karten[`s:${s.k}`], stern = K.stern.test(s.k); return { s, w: (c && c.f <= heute ? -5 : c ? 3 : 0) + (stern ? 0 : p.stufe <= 2 ? 6 : p.stufe === 3 ? 2 : 0.5) + Math.random() * 2.5 }; }).sort((a, b) => a.w - b.w).slice(0, 10).map((x) => x.s);
  k.geist = false; k.markiert.clear(); k.isoliert = null; k.versteckt.clear(); k.sichtbar = new Set(K.e); k.aktualisiere();
  return mische(kandidaten).map((s, i) => {
    const mitte = (x: Struktur) => (x.b[1] + x.b[4]) / 2, ander = [...jeKey.values()].map((l) => l[0]).filter((x) => x.de !== s.de);
    const nah = mische([...ander].sort((a, b) => Math.abs(mitte(a) - mitte(s)) - Math.abs(mitte(b) - mitte(s))).filter((x) => p.stufe > 2 || K.stern.test(x.k)).slice(0, 7)).slice(0, 3);
    let best = -1, blick = RICHTUNG[0]; for (const r of RICHTUNG) { k.fliegeZu([s.id], abst(s), false, r); const t = k.sichtpunkt(s, 4)?.anteil ?? 0; if (t > best + 0.08) { best = t; blick = r; } }
    return { s, art: i % 3 === 2 && best > 0.15 ? 'finden' : 'benennen', wahl: mische([s, ...nah]), blick };
  });
}
export function AnatomieSpiel({ arg, ix }: SeitenProps) {
  const i = arg.indexOf('-'), art = i < 0 ? arg : arg.slice(0, i), was = i < 0 ? '' : arg.slice(i + 1);
  if (art === 'quiz' && KAT[was]) return <Quiz kat={was} />;
  if (art === 'zuordnen' && SAETZE[was]) return <Zuordnen id={was} key={was} />;
  const quiz = art !== 'zuordnen'; void ix;
  return <><Kopf titel={quiz ? 'Anatomie-Quiz' : 'Zuordnen'} zurueck={['ueben', 'Üben']} text={quiz ? 'Erkenne markierte Strukturen oder tippe die gesuchte an. Du kannst das Modell jederzeit drehen.' : 'Ziehe die Namen auf die Punkte. Du kannst auch erst den Namen und dann den Punkt antippen.'} /><ul class="spiele">{quiz ? Object.entries(KAT).map(([id, K]) => <li><a href={`#anatomie-quiz-${id}`}><Icon n="koerper" s={28} /><span><b>{K.t}</b><small>10 Aufgaben</small></span></a></li>) : Object.entries(SAETZE).map(([id, S]) => <li><a href={`#anatomie-zuordnen-${id}`}><Icon n="ziel" s={28} /><span><b>{S.t}</b><small>{S.m.length} Strukturen</small></span></a></li>)}</ul></>;
}
const useName = () => { const { latein } = useAlles(); return { name: (s: Struktur) => (latein ? s.lat || s.de : s.de), zweit: (s: Struktur) => (latein ? s.de : s.lat) }; };
function Quiz({ kat }: { kat: string }) {
  const K = KAT[kat], { name, zweit } = useName(), [auf, setAuf] = useState<Aufgabe[]>([]), [i, setI] = useState(0), [w, setW] = useState<Struktur | null>(null), [erg, setErg] = useState<{ s: Struktur; r: boolean }[]>([]), runter = useRef<[number, number] | null>(null);
  const { canvas, k, fehler, laedt, nochmal } = useKoerper(K.e, (k) => setAuf(baue(k, kat))), a = auf[i], fertig = auf.length > 0 && i >= auf.length;
  useEffect(() => { if (!k || !a) return; k.isoliert = null; k.sichtbar = new Set(K.e); k.markiert = new Set(a.art === 'benennen' ? [a.s.id] : []); k.geist = a.art === 'benennen'; k.aktualisiere(); k.fliegeZu([a.s.id], a.art === 'finden' ? Math.max(4, abst(a.s) * 1.6) : abst(a.s), i > 0, a.blick); }, [k, a]);
  const antwort = (s: Struktur) => { if (w || !a || !k) return; setW(s); const r = s.de === a.s.de; antworte({ id: `s:${a.s.k}`, m: modulVon(a.s), st: strukturSt(a.s) }, r, 'anatomie'); setErg([...erg, { s: a.s, r }]); k.markiert = new Set([a.s.id]); k.geist = true; k.aktualisiere(); if (a.art === 'finden' && !r) k.fliegeZu([a.s.id], abst(a.s), true, a.blick); };
  if (fertig) { const r = erg.filter((x) => x.r).length; return <section class="auswertung"><h1>{r} von {erg.length} erkannt</h1><Balken w={r / erg.length} label="Ergebnis" /><div class="reihe"><button class="haupt" onClick={() => { setErg([]); setW(null); setI(0); setAuf([]); nochmal(); }}>Neue Runde</button><a class="knopf" href="#anatomie-quiz">Fertig</a></div>{r < erg.length && <><h2>Noch unsicher</h2><ul class="nachlesen">{erg.filter((x) => !x.r).map((x) => <li><p><b>{name(x.s)}</b>, <i>{zweit(x.s)}</i></p><p><Text t={x.s.f} /></p><a href={`#struktur-${x.s.id}`}>Am Körper ansehen</a></li>)}</ul></>}<div hidden><canvas ref={canvas} /></div></section>; }
  return <section class="aspiel"><header class="akopf"><a class="rund" href="#anatomie-quiz" aria-label="Quiz beenden"><Icon n="zu" /></a><Balken w={auf.length ? i / auf.length : 0} label="Fortschritt" /><span class="zaehler">{Math.min(i + 1, auf.length)} / {auf.length || 10}</span></header>
    <div class="abuehne" onPointerDown={(e) => { runter.current = [e.clientX, e.clientY]; }} onPointerUp={(e) => { const r = runter.current; if (!r || !k || a?.art !== 'finden' || w || Math.hypot(e.clientX - r[0], e.clientY - r[1]) > 6) return; const s = k.treffer(e.clientX, e.clientY); if (s) antwort(s); }}><canvas ref={canvas} aria-label="3D-Modell mit der gesuchten Struktur" />{(laedt || (!auf.length && !fehler)) && <p class="kladen" role="status">3D-Modell wird geladen</p>}{fehler && <div class="kfehler" role="alert"><p>{fehler}</p><button class="haupt" onClick={nochmal}>Erneut versuchen</button></div>}</div>
    {a && <div class="afrage"><h2 class="fq">{a.art === 'benennen' ? 'Welche Struktur ist blau markiert?' : <>Tippe auf: {name(a.s)}</>}</h2>
      {a.art === 'benennen' ? <ol class="antworten eng">{a.wahl.map((s, n) => <li><button class={`antwort ${!w ? '' : s === a.s ? 'richtig' : w === s ? 'falsch' : 'rest'}`} disabled={!!w} onClick={() => antwort(s)}><span class="nr">{n + 1}</span><span>{name(s)}{w && <small><i>{zweit(s)}</i>. <Text t={s.f} /></small>}</span></button></li>)}</ol> : !w ? <><p>Drehen und zoomen hilft. Der erste Tipp auf eine Struktur zählt.</p><button class="leise" onClick={() => antwort({ ...a.s, de: '–', id: '–' })}>Weiß ich nicht</button></> : null}
      {w && <><p class={`erklaerung ${w.de === a.s.de ? '' : 'schlecht'}`} role="status"><b>{w.de === a.s.de ? 'Richtig.' : a.art === 'finden' && w.de !== '–' ? `Das war: ${name(w)}. Die gesuchte Struktur ist jetzt blau.` : `Gesucht: ${name(a.s)}.`}</b> <Text t={a.s.f} />{a.s.c && <><br /><Text t={a.s.c} /></>}</p><button class="haupt gross" onClick={() => { setW(null); setI(i + 1); }}>{i + 1 < auf.length ? 'Weiter' : 'Auswertung'}</button></>}</div>}</section>;
}
type Satz = { t: string; e: Ebene[]; m: [RegExp, ('L' | 'R')?][]; blick: [number, number, number]; nur?: boolean };
const SAETZE: Record<string, Satz> = {
  bauch: { t: 'Organe von Brust und Bauch', e: ['organe'], m: [[/^liver/], [/^stomach/], [/^spleen/], [/^colon/], [/^wall of heart/], [/^upper lobe of lung/, 'R'], [/^trachea/], [/^urinary bladder/]], blick: [0, 0, 1] },
  arm: { t: 'Knochen von Schulter und Arm', e: ['skelett'], m: [[/^clavicle/, 'R'], [/^scapula/, 'R'], [/^humerus/, 'R'], [/^radius/, 'R'], [/^ulna/, 'R'], [/^third metacarpal/, 'R']], blick: [0, 0, 1] },
  bein: { t: 'Knochen von Becken und Bein', e: ['skelett'], m: [[/^hip bone/, 'R'], [/^femur/, 'R'], [/^patella/, 'R'], [/^tibia/, 'R'], [/^fibula/, 'R'], [/^sacrum/]], blick: [-0.3, 0, 1] },
  schaedel: { t: 'Schädelknochen', e: ['skelett'], m: [[/^frontal bone/], [/^parietal bone/, 'L'], [/^occipital bone/], [/^temporal bone/, 'L'], [/^zygomatic bone/, 'L'], [/^maxilla/, 'L'], [/^mandible/]], blick: [1, 0, 0.3] },
  handwurzel: { t: 'Handwurzelknochen', e: ['skelett'], m: [[/^scaphoid/, 'R'], [/^lunate/, 'R'], [/^triquetral/, 'R'], [/^trapezium/, 'R'], [/^trapezoid/, 'R'], [/^capitate/, 'R'], [/^hamate/, 'R']], blick: [0, 0, -1] },
  vorn: { t: 'Muskeln vorn', e: ['muskeln', 'skelett'], m: [[/^sternocleido/, 'R'], [/clavicular part of deltoid|acromial part of deltoid/, 'R'], [/pectoralis major/, 'R'], [/^external oblique/, 'R'], [/^rectus femoris/, 'R'], [/^vastus lateralis/, 'R'], [/^sartorius/, 'R'], [/^tibialis anterior/, 'R']], blick: [0, 0, 1] },
  hinten: { t: 'Muskeln hinten', e: ['muskeln', 'skelett'], m: [[/descending part of trapezius/, 'R'], [/^latissimus/, 'R'], [/^infraspinatus/, 'R'], [/^gluteus maximus/, 'R'], [/long head of biceps femoris/, 'R'], [/^semitendinosus/, 'R'], [/lateral head of gastrocnemius/, 'R']], blick: [0, 0, -1] },
  gehirn: { t: 'Gehirn von der Seite', e: ['nerven'], nur: true, m: [[/^middle frontal gyrus/, 'L'], [/^precentral gyrus/, 'L'], [/^postcentral gyrus/, 'L'], [/^occipital lobe/, 'L'], [/^middle temporal gyrus/, 'L'], [/^cerebellum/], [/^angular gyrus/, 'L']], blick: [1, 0, 0] },
  gefaesse: { t: 'Große Gefäße', e: ['gefaesse'], m: [[/^superior vena cava/], [/^arch of aorta/], [/^descending aorta/], [/^inferior vena cava/], [/^common carotid artery/, 'R'], [/^renal vein|^renal artery/, 'L'], [/^external iliac artery/, 'R'], [/^femoralis-a/, 'R']], blick: [0, 0, 1] },
};

/** Schiebt Punkte auseinander, die einander im Bild überdecken, damit jeder anklickbar bleibt */
function entzerre(punkte: { x: number; y: number }[], abstand = 44, breite = 0, hoehe = 0) {
  const p = punkte.map((q) => ({ ...q }));
  const halte = (q: { x: number; y: number }) => {
    if (breite > 60) q.x = Math.min(breite - 24, Math.max(24, q.x));
    if (hoehe > 60) q.y = Math.min(hoehe - 24, Math.max(24, q.y));
  };
  for (let runde = 0; runde < 12; runde++) {
    let bewegt = false;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      let dx = p[j].x - p[i].x, dy = p[j].y - p[i].y;
      let d = Math.hypot(dx, dy);
      if (d >= abstand) continue;
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      const schub = (abstand - d) / 2 / d;
      p[i].x -= dx * schub; p[i].y -= dy * schub;
      p[j].x += dx * schub; p[j].y += dy * schub;
      bewegt = true;
    }
    p.forEach(halte);
    if (!bewegt) break;
  }
  p.forEach(halte);
  return p;
}

function Zuordnen({ id }: { id: string }) {
  const S = SAETZE[id], { name, zweit } = useName(), [ziele, setZ] = useState<{ s: Struktur; v: THREE.Vector3 }[]>([]), [pos, setPos] = useState<{ x: number; y: number }[]>([]), [zu, setZu] = useState<Record<number, string>>({}), [wahl, setWahl] = useState(''), [zieh, setZieh] = useState<{ id: string; x: number; y: number } | null>(null), [fertig, setF] = useState(false), start = useRef<{ id: string; x: number; y: number } | null>(null);
  const { canvas, k, fehler, laedt, nochmal } = useKoerper(S.e, (k) => {
    if (S.nur) k.isoliert = new Set(k.alle.filter((s) => s.e === 'nerven' && !s.schema).map((s) => s.id)); k.aktualisiere();
    const l = S.m.map(([r, s]) => k.alle.filter((x) => r.test(x.k) && (!s || !x.s || x.s === s)).sort((a, b) => b.t - a.t)[0]).filter(Boolean);
    k.fliegeZu(l.map((s) => s.id), 0.98, false, new THREE.Vector3(...S.blick)); setZ(l.map((s) => ({ s, p: k.sichtpunkt(s, 12) })).filter((x) => x.p).map((x) => ({ s: x.s, v: x.p!.v })));
  });
  useEffect(() => { if (!k || !ziele.length) return; const f = () => { const r = canvas.current?.getBoundingClientRect(); setPos(entzerre(ziele.map((z) => k.zuBild(z.v)), 44, r?.width ?? 0, r?.height ?? 0)); }; k.beiFrame = f; f(); return () => { k.beiFrame = null; }; }, [k, ziele]);
  const chips = useMemo(() => mische(ziele.map((z) => z.s)), [ziele]), frei = chips.filter((s) => !Object.values(zu).includes(s.id));
  const lege = (n: number, sid: string) => { if (fertig || !sid) return; const x = { ...zu }; for (const i in x) if (x[i] === sid) delete x[i]; x[n] = sid; setZu(x); setWahl(''); };
  const pinBei = (x: number, y: number) => { const r = canvas.current!.getBoundingClientRect(); let best = -1, d = 46; pos.forEach((p, i) => { const e = Math.hypot(p.x + r.left - x, p.y + r.top - y); if (e < d) { d = e; best = i; } }); return best; };
  const pruefe = () => { ziele.forEach((z, i) => antworte({ id: `s:${z.s.k}`, m: modulVon(z.s), st: strukturSt(z.s) }, zu[i] === z.s.id, 'zuordnen')); setF(true); };
  const r = ziele.filter((z, i) => zu[i] === z.s.id).length;
  return <section class="aspiel zuordnen" onPointerMove={(e) => { const s = start.current; if (!s) return; if (zieh || Math.hypot(e.clientX - s.x, e.clientY - s.y) > 7) setZieh({ id: s.id, x: e.clientX, y: e.clientY }); }} onPointerUp={(e) => { const s = start.current; start.current = null; if (zieh && s) { const n = pinBei(e.clientX, e.clientY); if (n >= 0) lege(n, s.id); setZieh(null); } }} onPointerCancel={() => { start.current = null; setZieh(null); }}>
    <header class="akopf"><a class="rund" href="#anatomie-zuordnen" aria-label="Beenden"><Icon n="zu" /></a><h1>{S.t}</h1><span class="zaehler">{Object.keys(zu).length} / {ziele.length}</span></header>
    <div class="abuehne"><canvas ref={canvas} aria-label="3D-Modell mit nummerierten Punkten" />{pos.map((p, i) => { const s = ziele.find((z) => z.s.id === zu[i])?.s, ok = fertig && zu[i] === ziele[i].s.id; return <button class={`pin ${s ? 'belegt' : ''} ${fertig ? (ok ? 'richtig' : 'falsch') : ''}`} style={{ left: `${p.x}px`, top: `${p.y}px` }} aria-label={`Punkt ${i + 1}${s ? `: ${name(s)}` : ', leer'}`} onClick={() => { if (fertig) return; if (wahl) lege(i, wahl); else if (s) { const x = { ...zu }; delete x[i]; setZu(x); setWahl(s.id); } }}>{i + 1}{s && <span>{name(s)}</span>}</button>; })}{(laedt || (!ziele.length && !fehler)) && <p class="kladen" role="status">3D-Modell wird geladen</p>}{fehler && <div class="kfehler" role="alert"><p>{fehler}</p><button class="haupt" onClick={nochmal}>Erneut versuchen</button></div>}</div>
    <div class="afrage">{!fertig ? <><p class="klein">Rechts und links gelten aus Sicht des Körpers. Belegte Punkte antippen, um sie zu lösen.</p><div class="chips">{frei.map((s) => <button class={`chip ${wahl === s.id ? 'an' : ''} ${zieh?.id === s.id ? 'weg' : ''}`} aria-pressed={wahl === s.id} onPointerDown={(e) => { (e.target as Element).releasePointerCapture?.(e.pointerId); start.current = { id: s.id, x: e.clientX, y: e.clientY }; }} onClick={() => setWahl(wahl === s.id ? '' : s.id)}>{name(s)}</button>)}</div><button class="haupt gross" disabled={!ziele.length || Object.keys(zu).length < ziele.length} onClick={pruefe}>Prüfen</button></>
      : <><h2>{r} von {ziele.length} richtig</h2><ol class="loesungen">{ziele.map((z, i) => <li class={zu[i] === z.s.id ? 'ok' : 'nein'}><b>{i + 1}. {name(z.s)}</b>{seite(z.s) && ` (${seite(z.s)})`}, <i>{zweit(z.s)}</i><br /><small><Text t={z.s.f} /></small></li>)}</ol><div class="reihe"><button class="haupt" onClick={() => { setF(false); setZu({}); setWahl(''); }}>Noch einmal</button><a class="knopf" href="#anatomie-zuordnen">Anderes Thema</a></div></>}</div>
    {zieh && <span class="chip schwebt" style={{ left: `${zieh.x}px`, top: `${zieh.y}px` }}>{name(ziele.find((z) => z.s.id === zieh.id)!.s)}</span>}</section>;
}
