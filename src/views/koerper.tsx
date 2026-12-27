import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import type { Ebene, Struktur } from '../lib/typen';
import type { Bewegt, Koerper } from '../modell/koerper';
import { EBENEN } from '../modell/koerper';
import { EBENEN_NAMEN, passend, useKoerper } from '../modell/nutze';
import { farbe } from '../modell/farben';
import { BEWEGUNGEN } from '../modell/bewegungen';
import { PATHOLOGIEN, wendeAn, type Veraenderung } from '../modell/pathologie';
import { ladeDetails, ladeLexikon, seite } from '../lib/daten';
import type { Detail } from '../lib/typen';
import { einstellung, melde, useAlles } from '../lib/store';
import { normiere } from '../lib/lernen';
import { Dialog, Favorit, FehlerMelden, Icon, Notiz, Quellen, Text, Wahl } from '../lib/ui';

interface Etikett { s: Struktur; x: number; y: number; lx: number; ly: number; links: boolean }
/** Tastet das Bild ab: Nur was wirklich zu sehen ist, bekommt eine Beschriftung */
function etiketten(k: Koerper, name: (s: Struktur) => string): Etikett[] {
  const r = k.canvas.getBoundingClientRect(), nx = 9, ny = 15, f = new Map<string, { s: Struktur; x: number; y: number; n: number }>(), schmal = r.width < 640;
  for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) { const x = (i / nx) * r.width * (schmal ? 0.7 : 0.6) + r.width * (schmal ? 0.15 : 0.2), y = (j / ny) * r.height, s = k.treffer(r.left + x, r.top + y); if (!s || s.k === 'skin') continue; const a = f.get(s.id); if (a) { a.n++; if (a.n % 2) { a.x = x; a.y = y; } } else f.set(s.id, { s, x, y, n: 1 }); }
  void name;
  const max = Math.floor((r.height - 90) / 30), wahl = [...f.values()].sort((a, b) => b.n - a.n).slice(0, Math.min(schmal ? 10 : 22, max * 2)), mitte = r.width / 2;
  const L = wahl.filter((a) => a.x < mitte), R = wahl.filter((a) => a.x >= mitte); while (L.length > max) R.push(L.pop()!); while (R.length > max) L.push(R.pop()!);
  const setze = (l: typeof wahl, links: boolean) => { l.sort((a, b) => a.y - b.y); let y = 26; const e = l.map((a) => { y = Math.max(y, a.y); const t = { s: a.s, x: a.x, y: a.y, lx: links ? r.width * (schmal ? 0.3 : 0.2) : r.width * (schmal ? 0.7 : 0.8), ly: y, links }; y += 30; return t; }); const ueber = y - 30 - (r.height - 40); if (ueber > 0) { let grenze = r.height - 40; for (let i = e.length - 1; i >= 0; i--) { e[i].ly = Math.min(e[i].ly, grenze); grenze = e[i].ly - 30; } } return e; };
  return [...setze(L, true), ...setze(R, false)];
}

/** Schritte der virtuellen Sektion: von außen nach innen */
const SEKTION: { ebenen: Ebene[]; titel: string; text: string }[] = [
  { ebenen: ['haut'], titel: 'Haut und Unterhaut', text: 'Die Haut ist das größte Organ. Unter der Epidermis liegen Dermis mit Gefäßen, Nerven und Drüsen und darunter das Unterhautfettgewebe. Beim Präparieren wird sie als erstes abgetragen; darunter erscheint die oberflächliche Körperfaszie.' },
  { ebenen: ['muskeln'], titel: 'Muskulatur', text: 'Nach der Faszie liegen die Skelettmuskeln frei. Jeder Muskel hat Ursprung und Ansatz; seine Zugrichtung entspricht der Faserrichtung, die du an der Oberfläche erkennst. Zwischen den Muskeln verlaufen die Leitungsbahnen in Gefäß-Nerven-Straßen.' },
  { ebenen: ['gefaesse', 'nerven'], titel: 'Gefäße und Nerven', text: 'Arterien, Venen und Nerven ziehen meist gemeinsam. Arterien liegen geschützt, Venen oft doppelt angelegt und oberflächlich, Nerven folgen den Gefäßen. Ihre Lage erklärt, welche Strukturen bei einer Verletzung gemeinsam betroffen sind.' },
  { ebenen: ['organe'], titel: 'Eingeweide', text: 'Nach Eröffnen von Brust- und Bauchhöhle liegen die Organe in ihrer natürlichen Lage. Beachte Nachbarschaften: Die Leber liegt dem Zwerchfell an, die Nieren liegen retroperitoneal, das Herz liegt im Mediastinum hinter dem Brustbein.' },
  { ebenen: ['skelett'], titel: 'Skelett', text: 'Zuletzt bleibt das Skelett. Es gibt die Form vor, schützt Gehirn, Rückenmark, Herz und Lunge, dient als Hebelsystem für die Muskeln und ist Speicher für Calcium und Phosphat.' },
];

export function KoerperSeite({ arg, ix }: SeitenProps) {
  const a = useAlles(), spr = a.sprache;
  const [aus, setAus] = useState<Struktur | null>(null), [sicht, setSicht] = useState<Ebene[]>(['muskeln', 'skelett']), [deck, setDeck] = useState<Partial<Record<Ebene, number>>>({}), [iso, setIso] = useState<Struktur[] | null>(null), [weg, setWeg] = useState<Struktur[]>([]);
  const [et, setEt] = useState<Etikett[] | null>(null), [beschriftet, setB] = useState(false), [q, setQ] = useState(''), [tafel, setTafel] = useState<'' | 'ebenen' | 'schnitt' | 'bewegung' | 'vergleich' | 'sektion'>(innerWidth > 900 ? 'ebenen' : ''), [schnitt, setS] = useState<{ a: 'x' | 'y' | 'z' | null; w: number }>({ a: null, w: 0 }), [wartet, setW] = useState(false), [hilfe, setH] = useState(false), [titel, setTitel] = useState('');
  const [bew, setBew] = useState(''), [takt, setTakt] = useState(0), [tempo, setTempo] = useState(1), [patho, setPatho] = useState<Veraenderung | null>(null), [schritt, setSchritt] = useState(0), [buehne, setBuehne] = useState(false), [merk, setMerk] = useState<Struktur[]>([]);
  const { canvas, k, fehler, laedt, nochmal } = useKoerper(['muskeln', 'skelett']), runter = useRef<{ x: number; y: number } | null>(null), ruhe = useRef(0), bes = useRef(false); bes.current = beschriftet;
  const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const name = (s: Struktur) => (spr === 'lat' ? s.lat || s.de : spr === 'en' ? gross(s.k) : s.de);
  const zweit = (s: Struktur) => (spr === 'de' ? s.lat : spr === 'lat' ? s.de : s.de);
  const voll = (s: Struktur) => `${name(s)}${seite(s) ? `, ${seite(s)}` : ''}`;
  // Zustand → 3D-Szene
  useEffect(() => { if (!k) return; let an = true; const noetig = [...new Set([...sicht, ...(iso ?? []).map((s) => s.e), ...(aus ? [aus.e] : []), ...merk.map((s) => s.e)])].filter((e) => !k.ebenen.has(e)); setW(noetig.length > 0);
    k.lade(noetig).then(() => { if (!an) return; setW(false); k.sichtbar = new Set(sicht); k.deckkraft = deck; k.isoliert = iso ? new Set(iso.map((s) => s.id)) : null; k.versteckt = new Set(weg.map((s) => s.id)); k.markiert = new Set([...merk.map((s) => s.id), ...(aus ? [aus.id] : [])]); k.aktualisiere(); neuBeschriften(); }, (e) => { setW(false); melde(e.message); }); return () => { an = false; }; }, [k, sicht, deck, iso, weg, aus, merk]);
  useEffect(() => { if (!k) return; k.setzeSchnitt(schnitt.a, schnitt.w); neuBeschriften(); }, [k, schnitt]);
  useEffect(() => { if (k) k.buehne = buehne; }, [k, buehne]);
  useEffect(() => { if (k) k.tempo = tempo; }, [k, tempo]);
  // Bewegungen und Krankheitsbilder teilen sich die Verformung je Struktur
  useEffect(() => { if (!k) return; let an = true;
    const art = BEWEGUNGEN.find((b) => b.id === bew);
    const noetig = (art?.ebenen ?? []).filter((e) => !k.ebenen.has(e as Ebene)) as Ebene[];
    k.lade(noetig).then(() => { if (!an) return;
      const karte = new Map<string, Bewegt>();
      if (art) { const r = art.baue(k.alle, takt || art.takt || 60); r.karte.forEach((v, id) => karte.set(id, v)); if (r.erregung) k.starteErregung(r.erregung, 280, 240); else k.stoppeErregung(); } else k.stoppeErregung();
      if (patho) { const r = wendeAn(patho, k.alle); r.anim.forEach((v, id) => karte.set(id, v)); k.farbwahl = r.farben; } else k.farbwahl = new Map();
      k.setzeBewegung(karte); k.aktualisiere();
    }); return () => { an = false; }; }, [k, bew, takt, patho]);
  const neuBeschriften = () => { if (!k) return; clearTimeout(ruhe.current); if (!bes.current) { setEt(null); return; } setEt((e) => (e?.length ? [] : e)); ruhe.current = window.setTimeout(() => bes.current && setEt(etiketten(k, name)), 260); };
  useEffect(() => { if (!k) return; k.beiFrame = neuBeschriften; neuBeschriften(); return () => { k.beiFrame = null; clearTimeout(ruhe.current); }; }, [k, beschriftet, spr]);
  const waehle = (s: Struktur, flug = true) => { setAus(s); setQ(''); if (!sicht.includes(s.e) && !(iso?.some((x) => x.id === s.id))) { setSicht((v) => [...v, s.e]); if (iso) setIso([...iso, s]); } if (weg.some((x) => x.id === s.id)) setWeg((v) => v.filter((x) => x.id !== s.id)); if (flug && k) void k.lade([s.e]).then(() => k.fliegeZu([s.id], 2.4)); };
  // Adresse: struktur-ID oder koerper-lektion-ID
  useEffect(() => { if (!k || !arg) return;
    if (arg === 'erregung' || arg === 'herzschlag') { const b = BEWEGUNGEN.find((x) => x.id === arg)!; const ids = new Set(b.baue(k.alle, b.takt ?? 70).karte.keys()), teile = k.alle.filter((s) => ids.has(s.id)); setBew(arg); setTakt(b.takt ?? 0); setSicht(['organe']); setIso(teile); setTafel('bewegung'); setTitel(b.titel); void k.lade(['organe']).then(() => k.fliegeZu(teile.map((s) => s.id), 1.6)); return; }
    if (arg.startsWith('lektion-')) { const l = ix.module.flatMap((m) => m.lektionen).find((x) => x.id === arg.slice(8)); if (!l) return; const z = passend(l.modell, k.alle); if (!z.length) return; const e = l.modell.split(',').filter((x) => (EBENEN as string[]).includes(x)) as Ebene[]; setTitel(l.titel); setAus(null); setWeg([]);
      if (e.length && z.every((s) => e.includes(s.e))) { setIso(null); setSicht(e); if (e.includes('haut') && e.length > 1) setDeck({ haut: 0.25 }); k.ansicht('vorn'); } else { setSicht([...new Set(z.map((s) => s.e))]); setIso(z); void k.lade([...new Set(z.map((s) => s.e))]).then(() => k.fliegeZu(z.map((s) => s.id), 1.25)); } }
    else { const s = k.perId.get(arg); if (s) { setIso(null); setTitel(''); setSicht(s.e === 'muskeln' ? ['muskeln', 'skelett'] : s.e === 'organe' ? ['organe', 'gefaesse'] : [s.e]); waehle(s); } } }, [k, arg]);
  const treffer = useMemo(() => { const n = normiere(q); if (!k || n.length < 2) return []; return k.alle.map((s) => { const d = normiere(s.de), l = normiere(s.lat), e = normiere(s.k); return { s, w: d.startsWith(n) || l.startsWith(n) || e.startsWith(n) ? 0 : ` ${d} ${l} ${e}`.includes(` ${n}`) ? 1 : (d + l + e).includes(n) ? 2 : 9 }; }).filter((x) => x.w < 9).sort((x, y) => x.w - y.w).slice(0, 12).map((x) => x.s); }, [q, k]);
  const [lex, setLex] = useState<{ id: string; fach: string }[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  useEffect(() => { if (!aus) return setDetail(null); let an = true; ladeDetails().then((d) => an && setDetail(d[aus.k] ?? d[aus.k.replace(/^(left|right) /, '')] ?? null), () => setDetail(null)); return () => { an = false; }; }, [aus]);
  useEffect(() => { if (!aus) return setLex([]); let an = true; const w = [normiere(aus.de), normiere(aus.lat)].filter(Boolean); ladeLexikon().then((l) => an && setLex(l.filter((b) => [b.fach, b.de, b.lat].map(normiere).some((x) => x && (w.includes(x) || (x.length > 4 && w.some((y) => y.split(' ').includes(x)))))).slice(0, 3)), () => setLex([])); return () => { an = false; }; }, [aus]);
  const lek = useMemo(() => (aus && k ? ix.module.flatMap((m) => m.lektionen).filter((l) => l.modell.split(',').some((x) => x && !(EBENEN as string[]).includes(x) && aus.k.includes(x))).slice(0, 3) : []), [aus, k]);
  const reset = () => { setAus(null); setSicht(['muskeln', 'skelett']); setDeck({}); setIso(null); setWeg([]); setS({ a: null, w: 0 }); setTitel(''); setBew(''); setPatho(null); setBuehne(false); setMerk([]); setSchritt(0); k?.ansicht('vorn'); };
  const zeigeNur = (e: Ebene) => { setIso(null); setTitel(''); setSicht([e]); };
  /** Benachbarte Gefäß- oder Nervenabschnitte zu einer Kette verbinden */
  const verfolge = (s: Struktur) => {
    if (!k) return; const art = /vein|vena|sinus|-v$|saphena|cephalica|basilica|portae/.test(s.k) ? 'v' : 'a';
    const kandidaten = k.alle.filter((x) => x.e === s.e && (s.e !== 'gefaesse' || (/vein|vena|sinus|-v$|saphena|cephalica|basilica|portae/.test(x.k) ? 'v' : 'a') === art));
    const nah = (x: Struktur, y: Struktur, r = 14) => x.b[0] - r < y.b[3] && y.b[0] - r < x.b[3] && x.b[1] - r < y.b[4] && y.b[1] - r < x.b[4] && x.b[2] - r < y.b[5] && y.b[2] - r < x.b[5];
    const kette = new Set([s.id]); let neu = [s];
    for (let runde = 0; runde < 6 && neu.length; runde++) { const naechste = kandidaten.filter((x) => !kette.has(x.id) && neu.some((y) => nah(x, y))); naechste.forEach((x) => kette.add(x.id)); neu = naechste; }
    const liste = k.alle.filter((x) => kette.has(x.id));
    setIso(liste); setSicht([...new Set(liste.map((x) => x.e))]); setTitel(`Verlauf ab ${s.de}: ${liste.length} Abschnitte`);
    void k.lade([...new Set(liste.map((x) => x.e))]).then(() => k.fliegeZu(liste.map((x) => x.id), 1.2));
    if (s.e === 'gefaesse') setBew('puls');
  };
  const entnehmen = (s: Struktur) => { setIso([s]); setSicht([s.e]); setWeg([]); setBuehne(true); setTitel(`Entnommen: ${s.de}`); void k?.lade([s.e]).then(() => k.fliegeZu([s.id], 1.5)); };
  const art = BEWEGUNGEN.find((b) => b.id === bew);
  return <div class="kviewer"><h1 class="nurleser">Anatomielabor</h1>
    <div class="kflaeche" onPointerDown={(e) => { runter.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={(e) => { const r = runter.current; runter.current = null; if (!k || !r || e.target !== canvas.current || Math.hypot(e.clientX - r.x, e.clientY - r.y) > 6) return; const s = k.treffer(e.clientX, e.clientY); if (s) waehle(s, false); else setAus(null); }}>
      <canvas ref={canvas} tabIndex={0} aria-label="3D-Körper. Mit Pfeiltasten drehen, mit Plus und Minus zoomen. Strukturen findest du auch über die Suche." onKeyDown={(e) => { if (!k) return; const t: Record<string, () => void> = { ArrowLeft: () => k.drehe(-0.2), ArrowRight: () => k.drehe(0.2), '+': () => k.zoom(0.8), '-': () => k.zoom(1.25), Escape: () => setAus(null) }; if (t[e.key]) { e.preventDefault(); t[e.key](); } }} />
      {et && et.length > 0 && <div class="etiketten"><svg aria-hidden="true">{et.map((x) => <><path d={`M${x.lx} ${x.ly}L${x.x} ${x.y}`} /><circle cx={x.x} cy={x.y} r="3" /></>)}</svg>{et.map((x) => <button class={x.links ? 'li' : 're'} style={{ top: `${x.ly}px`, [x.links ? 'right' : 'left']: x.links ? `calc(100% - ${x.lx - 4}px)` : `${x.lx + 4}px` }} onClick={() => waehle(x.s, false)}>{name(x.s)}</button>)}</div>}
      {(laedt || wartet) && <p class="kladen" role="status">3D-Modell wird geladen</p>}{fehler && <div class="kfehler" role="alert"><p>{fehler}</p><button class="haupt" onClick={nochmal}>Erneut versuchen</button><p>Die Inhalte findest du auch in den <a href="#lernen">Lektionen</a>.</p></div>}
      {(bew || patho) && <div class="klauf"><span class="marke">{patho ? 'Schematische Veränderung' : art?.titel}</span>{bew && <div class="ktempo" role="group" aria-label="Tempo">{([['Pause', 0], ['0,25×', 0.25], ['0,5×', 0.5], ['1×', 1]] as const).map(([t, v]) => <button aria-pressed={tempo === v} onClick={() => setTempo(v)}>{t}</button>)}</div>}</div>}
    </div>
    <div class="ksuche"><label class="suchfeld"><Icon n="suche" s={20} /><input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Struktur suchen" aria-label="Struktur suchen" onKeyDown={(e) => { if (e.key === 'Enter' && treffer[0]) waehle(treffer[0]); }} /></label>{q.length > 1 && <ul class="treffer">{treffer.map((s) => <li><button onClick={() => waehle(s)}><b>{voll(s)}</b><small>{zweit(s)}</small></button></li>)}{!treffer.length && k && <li class="klein">Nichts gefunden</li>}</ul>}{titel && <p class="ktitel">{titel}</p>}</div>
    <div class="kwerk" role="toolbar" aria-label="Werkzeuge">
      <button aria-pressed={tafel === 'ebenen'} onClick={() => setTafel(tafel === 'ebenen' ? '' : 'ebenen')}><Icon n="ebenen" />Ebenen</button>
      <button aria-pressed={beschriftet} onClick={() => setB(!beschriftet)}><Icon n="flagge" />Namen</button>
      <button aria-pressed={tafel === 'schnitt'} onClick={() => setTafel(tafel === 'schnitt' ? '' : 'schnitt')}><Icon n="schnitt" />Schnitt</button>
      <button aria-pressed={tafel === 'bewegung'} onClick={() => setTafel(tafel === 'bewegung' ? '' : 'bewegung')}><Icon n="puls" />Bewegung</button>
      <button aria-pressed={tafel === 'sektion'} onClick={() => setTafel(tafel === 'sektion' ? '' : 'sektion')}><Icon n="lupe" />Sektion</button>
      <button aria-pressed={tafel === 'vergleich'} onClick={() => setTafel(tafel === 'vergleich' ? '' : 'vergleich')}><Icon n="herz" />Vergleich</button>
      <button aria-pressed={buehne} onClick={() => setBuehne(!buehne)}><Icon n="drehen" />Drehen</button>
      <button onClick={reset}><Icon n="wdh" />Zurück&shy;setzen</button>
      <button onClick={() => setH(true)}><Icon n="info" />Hilfe</button>
    </div>
    <div class="kblick" role="group" aria-label="Ansicht">{([['vorn', 'Vorn'], ['hinten', 'Hinten'], ['rechts', 'Rechts'], ['links', 'Links'], ['oben', 'Oben']] as const).map(([v, t]) => <button onClick={() => k?.ansicht(v)}>{t}</button>)}<button aria-label="Näher" onClick={() => k?.zoom(0.75)}><Icon n="plus" s={18} /></button><button aria-label="Weiter weg" onClick={() => k?.zoom(1.33)}><Icon n="minus" s={18} /></button></div>
    {tafel === 'ebenen' && <section class="ktafel"><header><h2>Ebenen</h2><button class="rund" aria-label="Ebenen schließen" onClick={() => setTafel('')}><Icon n="zu" s={18} /></button></header><ul>{EBENEN.map((e) => { const an = sicht.includes(e); return <li><button class="kschalt" aria-pressed={an} onClick={() => { setIso(null); setSicht(an ? sicht.filter((x) => x !== e) : [...sicht, e]); }}><i style={{ background: k ? farbe(k.alle.find((s) => s.e === e)!) : 'gray' }} class={an ? 'an' : ''} /><span>{EBENEN_NAMEN[e]}</span><Icon n={an ? 'auge' : 'augezu'} s={20} /></button>{an && <div class="kdeck"><input type="range" min={10} max={100} step={5} value={(deck[e] ?? 1) * 100} aria-label={`Deckkraft ${EBENEN_NAMEN[e]}`} onInput={(x) => setDeck({ ...deck, [e]: +x.currentTarget.value / 100 })} /><button class="link" onClick={() => zeigeNur(e)}>Nur diese</button></div>}</li>; })}</ul>
      <Wahl name="Sprache" wert={spr} optionen={[['de', 'Deutsch'], ['lat', 'Latein'], ['en', 'English']]} setze={(w) => einstellung({ sprache: w as 'de', latein: w === 'lat' })} />
      {merk.length > 0 && <p class="kweg">{merk.length} gemerkt. <button class="link" onClick={() => setMerk([])}>Leeren</button></p>}
      {weg.length > 0 && <p class="kweg">{weg.length} ausgeblendet. <button class="link" onClick={() => setWeg(weg.slice(0, -1))}>Letzte zeigen</button> <button class="link" onClick={() => setWeg([])}>Alle zeigen</button></p>}{iso && <p class="kweg">{iso.length} {iso.length === 1 ? 'Struktur' : 'Strukturen'} freigestellt. <button class="link" onClick={() => { setIso(null); setTitel(''); }}>Aufheben</button></p>}</section>}
    {tafel === 'schnitt' && <section class="ktafel"><header><h2>Schnittebene</h2><button class="rund" aria-label="Schnitt schließen" onClick={() => setTafel('')}><Icon n="zu" s={18} /></button></header><Wahl name="Ebene" wert={schnitt.a ?? 'aus'} optionen={[['aus', 'Aus'], ['x', 'Sagittal'], ['z', 'Frontal'], ['y', 'Transversal']]} setze={(w) => setS(w === 'aus' ? { a: null, w: 0 } : { a: w as 'x', w: w === 'y' ? 1200 : w === 'z' ? 95 : 0 })} />{schnitt.a && <label class="feld">Position<input type="range" min={{ x: -250, y: 0, z: -60 }[schnitt.a]} max={{ x: 250, y: 1640, z: 260 }[schnitt.a]} step={2} value={schnitt.w} onInput={(e) => setS({ ...schnitt, w: +e.currentTarget.value })} /></label>}<p class="klein">Die Ebene schneidet das Modell auf. Flächen innen sind hohl, weil das Modell aus Oberflächen besteht. Für echte Schnittbilder siehe <a href="#bildgebung">Bildgebung</a>.</p></section>}
    {tafel === 'bewegung' && <section class="ktafel"><header><h2>Bewegung</h2><button class="rund" aria-label="Bewegung schließen" onClick={() => setTafel('')}><Icon n="zu" s={18} /></button></header>
      <ul class="kliste">{BEWEGUNGEN.map((b) => <li><button class="kschalt" aria-pressed={bew === b.id} onClick={() => { const an = bew === b.id; setBew(an ? '' : b.id); setTakt(b.takt ?? 0); setTempo(1);
        if (!an && k) { const ids = new Set(b.baue(k.alle, b.takt ?? 60).karte.keys()), teile = k.alle.filter((s) => ids.has(s.id));
          setSicht((v) => [...new Set([...v, ...teile.map((s) => s.e)])]);
          if (iso) setIso([...iso, ...teile.filter((s) => !iso.some((x) => x.id === s.id))]); } }}><span>{b.titel}</span><Icon n={bew === b.id ? 'pause' : 'play'} s={18} /></button></li>)}</ul>
      {art && <><label class="feld">{art.id === 'atmung' ? 'Atemzüge pro Minute' : art.id === 'peristaltik' ? 'Wellen pro Minute' : 'Herzfrequenz'}: {takt || art.takt}<input type="range" min={art.id === 'atmung' ? 6 : art.id === 'peristaltik' ? 2 : 35} max={art.id === 'atmung' ? 40 : art.id === 'peristaltik' ? 20 : 180} value={takt || art.takt} onInput={(e) => setTakt(+e.currentTarget.value)} /></label>
        <p>{art.erklaerung}</p><p class="klein"><b>Grenzen des Modells:</b> {art.grenze}</p></>}
      {!art && <p class="klein">Wähle einen Vorgang. Die Bewegungen laufen am 3D-Modell und lassen sich anhalten und verlangsamen.</p>}</section>}
    {tafel === 'sektion' && <section class="ktafel"><header><h2>Virtuelle Sektion</h2><button class="rund" aria-label="Sektion schließen" onClick={() => setTafel('')}><Icon n="zu" s={18} /></button></header>
      <p class="klein">Schicht für Schicht von außen nach innen, wie im Präparierkurs.</p>
      <ol class="ksektion">{SEKTION.map((s, i) => <li aria-current={i === schritt ? 'step' : undefined}><button class="kschalt" onClick={() => { setSchritt(i); setIso(null); setPatho(null); setSicht(SEKTION.slice(i).flatMap((x) => x.ebenen)); setDeck({}); }}><span>{i + 1}. {s.titel}</span></button></li>)}</ol>
      <p>{SEKTION[schritt].text}</p>
      <div class="reihe"><button class="knopf" disabled={schritt === 0} onClick={() => { const i = schritt - 1; setSchritt(i); setSicht(SEKTION.slice(i).flatMap((x) => x.ebenen)); }}>Schicht zurück</button><button class="haupt" disabled={schritt === SEKTION.length - 1} onClick={() => { const i = schritt + 1; setSchritt(i); setSicht(SEKTION.slice(i).flatMap((x) => x.ebenen)); }}>Schicht abtragen</button></div></section>}
    {tafel === 'vergleich' && <section class="ktafel"><header><h2>Gesund und verändert</h2><button class="rund" aria-label="Vergleich schließen" onClick={() => setTafel('')}><Icon n="zu" s={18} /></button></header>
      <ul class="kliste">{PATHOLOGIEN.map((p) => <li><button class="kschalt" aria-pressed={patho?.id === p.id} onClick={() => { const an = patho?.id === p.id; setPatho(an ? null : p); if (!an && k) { const r = wendeAn(p, k.alle); setSicht([...new Set(k.alle.filter((s) => r.ids.includes(s.id)).map((s) => s.e))]); setIso(k.alle.filter((s) => r.ids.includes(s.id))); setTimeout(() => k.fliegeZu(r.ids, 1.4), 60); } else { setIso(null); } }}><span>{p.titel}</span><small>{p.organ}</small></button></li>)}</ul>
      {patho && <div class="kpatho"><p><b>Am Modell:</b> {patho.sicht}</p><p><b>Pathophysiologie:</b> {patho.patho}</p><p><b>Klinisch:</b> {patho.klinik}</p><Quellen k={patho.quelle} ix={ix} /><p class="klein">Schematische Verformung des gesunden Modells, keine Patientendaten und keine Bildgebung. Größenänderungen sind sichtbar überzeichnet.</p><div class="reihe"><button class="knopf" onClick={() => setPatho(null)}>Gesunden Zustand zeigen</button></div></div>}</section>}
    {aus && <section class="kinfo" aria-live="polite"><header><div><h2>{name(aus)}</h2><p>{zweit(aus)}{seite(aus) && `, ${seite(aus)}`}</p></div><Favorit id={`s:${aus.id}`} name={aus.de} /><button class="rund" aria-label="Schließen" onClick={() => setAus(null)}><Icon n="zu" /></button></header>
      <div class="reihe"><button class="knopf" onClick={() => k?.fliegeZu([aus.id], 1.6)}><Icon n="ziel" s={18} />Heran</button><button class="knopf" aria-pressed={!!iso} onClick={() => setIso(iso ? null : [aus])}>{iso ? 'Umgebung zeigen' : 'Freistellen'}</button><button class="knopf" onClick={() => entnehmen(aus)}>Entnehmen</button><button class="knopf" onClick={() => { setWeg([...weg, aus]); setAus(null); }}><Icon n="augezu" s={18} />Ausblenden</button>
        {(aus.e === 'gefaesse' || aus.e === 'nerven') && <button class="knopf" onClick={() => verfolge(aus)}>Verlauf verfolgen</button>}
        <button class="knopf" aria-pressed={merk.some((m) => m.id === aus.id)} onClick={() => setMerk((m) => (m.some((x) => x.id === aus.id) ? m.filter((x) => x.id !== aus.id) : [...m, aus]))}><Icon n="flagge" s={18} />Merken</button></div>
      <dl>
        <dt>Deutsch · Latein · English</dt><dd>{aus.de} · <i lang="la">{aus.lat}</i> · <span lang="en">{gross(aus.k)}</span></dd>
        <dt>Funktion</dt><dd><Text t={aus.f} /></dd>
        {aus.v && <><dt>{aus.e === 'muskeln' ? 'Innervation und Versorgung' : 'Versorgung'}</dt><dd><Text t={aus.v} /></dd></>}
        {detail?.lage && <><dt>Lage</dt><dd><Text t={detail.lage} /></dd></>}
        {detail?.arterie && <><dt>Arterielle Versorgung</dt><dd><Text t={detail.arterie} /></dd></>}
        {detail?.vene && <><dt>Venöser Abfluss</dt><dd><Text t={detail.vene} /></dd></>}
        {detail?.lymphe && <><dt>Lymphabfluss</dt><dd><Text t={detail.lymphe} /></dd></>}
        {detail?.nerv && <><dt>Innervation</dt><dd><Text t={detail.nerv} /></dd></>}
        {detail?.nachbarn && <><dt>Nachbarschaft</dt><dd><Text t={detail.nachbarn} /></dd></>}
        {aus.c && <><dt>Klinik</dt><dd><Text t={aus.c} /></dd></>}
        {detail?.notfall && <><dt>Notfallmedizin</dt><dd><Text t={detail.notfall} /></dd></>}
        <dt>Gehört zu</dt><dd>{EBENEN_NAMEN[aus.e]}{aus.schema ? '. Verlauf schematisch ergänzt, nicht aus Bilddaten.' : ''}</dd>
      </dl>
      {detail?.quelle ? <Quellen k={detail.quelle} ix={ix} /> : <p class="klein">Ausführliche Angaben zu Blutversorgung, Lymphabfluss und Nachbarschaft sind für die wichtigsten Strukturen hinterlegt.</p>}
      {(lek.length > 0 || lex.length > 0) && <p>{lek.map((l) => <a class="kverweis" href={`#lektion-${l.id}`}>Lektion: {l.titel}</a>)}{lex.map((b) => <a class="kverweis" href={`#begriff-${b.id}`}>Lexikon: {b.fach}</a>)}</p>}<Notiz id={`s:${aus.id}`} /><FehlerMelden ort={`3D-Struktur „${aus.de}“ (${aus.id})`} /></section>}
    {hilfe && <Dialog titel="Anatomielabor bedienen" zu={() => setH(false)}><ul class="punkte"><li>Drehen: ziehen oder Pfeiltasten</li><li>Zoomen: zwei Finger, Mausrad oder Plus und Minus</li><li>Verschieben: zwei Finger oder rechte Maustaste</li><li>Struktur antippen: Informationen, Freistellen, Entnehmen, Ausblenden</li><li>Namen: beschriftet, was gerade sichtbar ist</li><li>Bewegung: Herzschlag, Erregungsleitung, Atmung, Peristaltik, Puls</li><li>Sektion: Schichten von außen nach innen abtragen</li><li>Vergleich: schematisch veränderte Organe</li></ul><p class="klein">Modell: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan. Grundlage ist ein männlicher Körper. Gliedmaßengefäße, periphere Nerven, Rückenmark, Schilddrüse und Lymphbahnen sind schematisch ergänzt. Rechts und links gelten aus Sicht des Körpers.</p></Dialog>}</div>;
}
