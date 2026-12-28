import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { FENSTER, Schnitt, type Richtung } from '../radio/schnitt';
import type { Ebene, Struktur } from '../lib/typen';
import { Icon, Kopf, Wahl, zahl } from '../lib/ui';
import { antworte, einstellungen } from '../lib/store';

const RICHTUNGEN: [Richtung, string][] = [['axial', 'axial (quer)'], ['koronar', 'koronar (frontal)'], ['sagittal', 'sagittal (längs)']];
const GRUPPEN: [Ebene, string][] = [['skelett', 'Knochen'], ['organe', 'Organe'], ['muskeln', 'Muskeln'], ['gefaesse', 'Gefäße'], ['nerven', 'Nerven'], ['lymphe', 'Lymphe'], ['haut', 'Haut und Unterhaut']];
/** Strukturen, die sich für die Suchübung gut eignen: groß genug und eindeutig */
/** Strukturen, die im Übungsmodus gesucht werden: groß genug, um im Schnitt sicher getroffen zu werden */
const UEBUNG = ['FMA7274', 'FMA7197', 'FMA7196', 'FMA7148', 'FMA7204', 'FMA15900', 'FMA7394', 'FMA7487', 'FMA13072', 'FMA7333', 'FMA7337', 'FMA7131', 'S-schilddruese', 'FMA24474', 'FMA13295', 'FMA13322'];

export function RadioSeite({ ix }: SeitenProps) {
  const leinwand = useRef<HTMLCanvasElement>(null), huelle = useRef<HTMLDivElement>(null);
  const schnitt = useRef<Schnitt | null>(null);
  const [stand, setStand] = useState<'laden' | 'fertig' | 'fehler'>('laden');
  const [meldung, setMeldung] = useState('Modell wird geladen');
  const [richtung, setRichtung] = useState<Richtung>('axial');
  const [lage, setLage] = useState(0), [grenzen, setGrenzen] = useState<[number, number]>([0, 1]);
  const [fenster, setFenster] = useState('weichteil');
  const [kontrast, setKontrast] = useState(false);
  const [aus, setAus] = useState<Ebene[]>([]);
  const [treffer, setTreffer] = useState<Struktur | null>(null);
  const [marke, setMarke] = useState<{ x: number; y: number } | null>(null);
  const [modus, setModus] = useState<'ansehen' | 'suchen'>('ansehen');
  const [ziel, setZiel] = useState<Struktur | null>(null), [antwort, setAntwort] = useState<'' | 'richtig' | 'falsch'>('');
  const [punkte, setPunkte] = useState({ gut: 0, n: 0 });

  /** Bildgröße an die Spaltenbreite und die Blickrichtung anpassen, dann neu rechnen und zeichnen */
  const zeichne = () => {
    const s = schnitt.current, c = leinwand.current, h = huelle.current;
    if (!s || !c || !h || !s.geladen) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // Bildformat aus der tatsächlichen Ausdehnung des Körpers in dieser Ebene
    const [spU, spV] = s.spannen();
    const maxH = Math.max(320, Math.min(760, Math.round(innerHeight * 0.74)));
    let b = Math.max(240, Math.round(h.clientWidth)), hh = Math.round((b * spV) / spU);
    if (hh > maxH) { hh = maxH; b = Math.max(200, Math.min(b, Math.round((hh * spU) / spV) + 28)); }
    c.style.width = `${b}px`; c.style.height = `${hh}px`;
    if (c.width !== b * dpr || c.height !== hh * dpr) { c.width = b * dpr; c.height = hh * dpr; }
    const ctx = c.getContext('2d'); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.berechne(b, hh);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, b, hh);
    for (const f of s.flaechen) { const g = Math.round(f.grau * 255); ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fill(f.pfad, 'nonzero'); }
  };
  useEffect(() => {
    let tot = false;
    const s = new Schnitt();
    schnitt.current = s;
    s.lade((n, von) => setMeldung(`Gewebe ${n} von ${von} geladen`)).then(() => {
      if (tot) return;
      setStand('fertig'); setGrenzen(s.grenzen()); setLage(s.lage); zeichne();
    }, (e: Error) => { if (!tot) { setStand('fehler'); setMeldung(e.message); } });
    const beiGroesse = () => zeichne();
    addEventListener('resize', beiGroesse);
    return () => { tot = true; removeEventListener('resize', beiGroesse); };
  }, []);

  useEffect(() => {
    const s = schnitt.current; if (!s || stand !== 'fertig') return;
    s.richtung = richtung; setGrenzen(s.grenzen());
    const [a, b] = s.grenzen(); const neu = Math.min(b, Math.max(a, s.mitte()));
    s.lage = neu; setLage(neu); setTreffer(null); setMarke(null); zeichne();
  }, [richtung, stand]);

  useEffect(() => {
    const s = schnitt.current; if (!s || stand !== 'fertig') return;
    s.lage = lage; s.fenster = { ...FENSTER[fenster] }; s.kontrast = kontrast; s.aus = new Set(aus);
    zeichne();
  }, [lage, fenster, kontrast, aus, stand]);

  const neueAufgabe = () => {
    const s = schnitt.current; if (!s) return;
    const moeglich = UEBUNG.map((id) => s.perId.get(id)).filter((x): x is Struktur => !!x);
    if (!moeglich.length) return;
    const z = moeglich[Math.floor(Math.random() * moeglich.length)];
    setZiel(z); setAntwort(''); setTreffer(null); setMarke(null);
    // Schnitt in die Mitte der gesuchten Struktur legen, damit sie zu finden ist
    const mitte = z.b ? [(z.b[0] + z.b[3]) / 2, (z.b[1] + z.b[4]) / 2, (z.b[2] + z.b[5]) / 2] : null;
    if (mitte) { const a = s.achse(); const [lo, hi] = s.grenzen(); const v = Math.round(Math.min(hi, Math.max(lo, mitte[a]))); s.lage = v; setLage(v); }
    zeichne();
  };
  useEffect(() => { if (modus === 'suchen' && stand === 'fertig' && !ziel) neueAufgabe(); }, [modus, stand]);

  const klick = (e: MouseEvent) => {
    const s = schnitt.current, c = leinwand.current; if (!s || !c || stand !== 'fertig') return;
    const r = c.getBoundingClientRect(), ctx = c.getContext('2d'); if (!ctx) return;
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const t = s.trefferAn(ctx, x * r.width, y * r.height);
    setTreffer(t); setMarke({ x, y });
    if (modus === 'suchen' && ziel && !antwort) {
      const ok = t?.id === ziel.id;
      setAntwort(ok ? 'richtig' : 'falsch');
      setPunkte((p) => ({ gut: p.gut + (ok ? 1 : 0), n: p.n + 1 }));
      antworte({ id: `schnitt:${ziel.id}`, m: 'koerper', st: 4 }, ok, 'schnitt');
    }
  };

  const spr = einstellungen().sprache;
  const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const name = (s: Struktur) => (spr === 'lat' ? s.lat || s.de : spr === 'en' ? gross(s.k) : s.de);
  return <div class="radioseite">
    <Kopf nr="Klinik · Schnittbildanatomie" titel="Schnittbild-Labor" zurueck={['klinik', 'Klinik']} text="Schnitte durch den Körper in allen drei Ebenen: Schicht für Schicht durchblättern, Gewebe ein- und ausblenden, Strukturen antippen und benennen lassen." />
    <p class="hinweis"><Icon n="info" s={20} /><span><b>Aus dem anatomischen Modell berechnet, kein Patientenbild.</b> Die Graustufen sind feste Annahmen je Gewebegruppe, keine gemessenen Schwächungswerte, und es gibt weder echte Hounsfield-Einheiten noch Teilvolumeneffekte oder Artefakte. Zum Lesen echter Computertomogramme, Kernspin- oder Ultraschallbilder braucht es einen Bilddatensatz mit passender Lizenz und einen DICOM-Betrachter; beides ist hier nicht enthalten.</span></p>
    <Wahl name="Modus" klasse="breit" wert={modus} optionen={[['ansehen', 'Schichten ansehen'], ['suchen', 'Strukturen finden']]} setze={(v) => { setModus(v as 'ansehen' | 'suchen'); setAntwort(''); }} />
    <div class="radiolayout">
      <div class="radiobild" ref={huelle}>
        <canvas ref={leinwand} onClick={klick} aria-label={`Schnittbild, ${richtung}, Höhe ${lage} Millimeter`} role="img" />
        {stand === 'laden' && <div class="radioladen" role="status"><span class="kreisel" />{meldung}</div>}
        {stand === 'fehler' && <div class="radioladen">{meldung}</div>}
        {marke && <span class="radiomarke" style={{ left: `${marke.x * 100}%`, top: `${marke.y * 100}%` }} />}
        {stand === 'fertig' && <>
          <span class="rorient ro-o">{richtung === 'axial' ? 'vorn' : 'oben'}</span>
          <span class="rorient ro-u">{richtung === 'axial' ? 'hinten' : 'unten'}</span>
          <span class="rorient ro-l">{richtung === 'sagittal' ? 'vorn' : 'rechts'}</span>
          <span class="rorient ro-r">{richtung === 'sagittal' ? 'hinten' : 'links'}</span>
          <span class="rmass">{richtung === 'axial' ? 'Höhe' : richtung === 'koronar' ? 'Tiefe' : 'Abstand von der Mitte'}: {zahl(lage, 0)} mm</span>
        </>}
      </div>
      <div class="radiowerk">
        <Wahl name="Ebene" wert={richtung} optionen={RICHTUNGEN} setze={(v) => setRichtung(v as Richtung)} />
        <label class="rregler"><span>Schicht</span>
          <input type="range" min={grenzen[0]} max={grenzen[1]} step={2} value={lage} disabled={stand !== 'fertig'}
            onInput={(e) => setLage(Number((e.target as HTMLInputElement).value))} />
          <small>{grenzen[0]} bis {grenzen[1]} mm</small></label>
        <Wahl name="Fenster" wert={fenster} optionen={Object.entries(FENSTER).map(([k, v]) => [k, v.t] as [string, string])} setze={setFenster} />
        <p class="klein">Mitte {FENSTER[fenster].mitte}, Breite {FENSTER[fenster].breite}. Ein breites Fenster zeigt viele Dichten grob, ein enges wenige fein: Deshalb sieht man Knochen und Weichteile nie gleich gut.</p>
        <button class="knopf" aria-pressed={kontrast} onClick={() => setKontrast(!kontrast)}><Icon n={kontrast ? 'auge' : 'augezu'} s={18} />Kontrastmittel in den Gefäßen</button>
        <fieldset class="rgruppen"><legend>Gewebe</legend>
          {GRUPPEN.map(([e, t]) => <label><input type="checkbox" checked={!aus.includes(e)} onChange={(ev) => setAus((a) => ((ev.target as HTMLInputElement).checked ? a.filter((x) => x !== e) : [...a, e]))} />{t}</label>)}
        </fieldset>
        {modus === 'ansehen' ? <div class="rtreffer">
          <h3>Angetippte Struktur</h3>
          {treffer ? <><p><b>{name(treffer)}</b></p>{treffer.lat && <p class="lat">{treffer.lat}</p>}
            <p class="klein">{GRUPPEN.find(([e]) => e === treffer.e)?.[1]}</p>
            <a class="knopf" href={`#struktur-${treffer.id}`}>Im Anatomielabor ansehen</a></>
            : <p class="klein">Tippe im Bild auf eine Fläche. Es wird bestimmt, welche Struktur an dieser Stelle geschnitten ist.</p>}
        </div> : <div class="rtreffer">
          <h3>Gesucht</h3>
          {ziel && <p><b>{ziel.de}</b>{ziel.lat && <span class="lat"> ({ziel.lat})</span>}</p>}
          {antwort && <p class={antwort === 'richtig' ? 'tgut' : 'tschlecht'}>{antwort === 'richtig' ? 'Richtig getroffen.' : `Hier liegt ${treffer ? name(treffer) : 'keine erkannte Struktur'}.`}</p>}
          <p class="klein">{punkte.gut} von {punkte.n} richtig. Die Schicht ist so gewählt, dass die gesuchte Struktur im Bild liegt.</p>
          <button class="haupt" onClick={neueAufgabe}>{antwort ? 'Nächste Struktur' : 'Andere Struktur'}</button>
        </div>}
      </div>
    </div>
    <section class="rhinweis">
      <h2>Wie das Bild entsteht</h2>
      <p>Die Kamera blickt senkrecht auf die gewählte Ebene, alles davor wird abgeschnitten. Für jedes Gewebenetz wird gezählt, wie oft seine Oberfläche zwischen Blickrichtung und Ebene liegt: Eine ungerade Zahl bedeutet, dass die Ebene im Inneren verläuft. Diese Flächen werden in der Graustufe der Gewebegruppe gefüllt, dichteres Gewebe überdeckt weicheres. So entsteht aus dem Oberflächenmodell ein Schnittbild.</p>
      <p>Im Unterschied zu einem Computertomogramm gibt es hier keine Messung: Jede Gewebegruppe hat einen festen angenommenen Wert, innerhalb eines Organs ist alles gleich hell. Echte Bilder zeigen Dichteunterschiede im Organ, Rauschen, Bewegungs- und Metallartefakte und eine Schichtdicke, über die gemittelt wird.</p>
      <p class="klein">Grundlage ist das Modell von BodyParts3D, © The Database Center for Life Science, lizenziert unter CC Attribution-Share Alike 2.1 Japan. Es bildet einen erwachsenen männlichen Körper ab.</p>
    </section>
  </div>;
}
