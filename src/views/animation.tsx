import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { SZENEN, type Szene } from '../anim/szenen';
import { aendere, gibXp, profil } from '../lib/store';
import { Balken, Icon, Kopf, Quellen, Text } from '../lib/ui';

/**
 * Animierte Anatomie: Vorgänge laufen als Zyklus ab und lassen sich anhalten,
 * verlangsamen und Phase für Phase durchgehen. Die Zeichnungen sind Schemata,
 * berechnet aus der Zykluszeit.
 */
const TEMPO: [number, string][] = [[0.25, 'sehr langsam'], [0.5, 'langsam'], [1, 'normal']];

function Lauf({ s, ix }: { s: Szene; ix: SeitenProps['ix'] }) {
  const [t, setT] = useState(0), [an, setAn] = useState(true), [tempo, setTempo] = useState(1);
  const [schritt, setSchritt] = useState<number | null>(null);
  const roh = useRef(0), gemerkt = useRef(false);
  useEffect(() => {
    if (!an) return;
    let id = 0, vor = performance.now();
    const f = (jetzt: number) => {
      const d = (jetzt - vor) / 1000; vor = jetzt;
      setT((x) => {
        let n = x + (d * tempo) / s.sek;
        if (schritt !== null) {
          const von = schritt === 0 ? 0 : s.phasen[schritt - 1].bis, bis = s.phasen[schritt].bis;
          if (n >= bis) n = von;
        } else if (n >= 1) n = 0;
        return n;
      });
      id = requestAnimationFrame(f);
    };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [an, tempo, schritt, s]);
  // Einmal als gesehen vermerken
  useEffect(() => {
    const p = profil();
    if (gemerkt.current || p.sims.includes(`anim:${s.id}`)) return;
    gemerkt.current = true;
    aendere((x) => ({ ...x, sims: [...x.sims, `anim:${s.id}`] }));
    gibXp(8, 'Animation angesehen');
  }, [s.id]);
  roh.current = t;
  const aktiv = s.phasen.findIndex((p) => t < p.bis);
  const phase = s.phasen[aktiv === -1 ? s.phasen.length - 1 : aktiv];
  const waehleSchritt = (k: number) => {
    setSchritt(k === schritt ? null : k);
    setT(k === 0 ? 0 : s.phasen[k - 1].bis);
    setAn(true);
  };
  return <article class="animseite">
    <Kopf titel={s.titel} text={s.frage} zurueck={['animation', 'Animierte Anatomie']} />
    <div class="animbox"><svg viewBox="0 0 700 400" class="schema animbuehne" role="img" aria-label={`${s.titel}. Aktuelle Phase: ${phase.titel}`}>
      <defs><marker id="pf" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke" /></marker></defs>
      {s.bild(t)}
    </svg></div>
    <Balken w={t} label="Position im Zyklus" />
    <div class="reihe asteuer">
      <button class="knopf" onClick={() => setAn(!an)} aria-pressed={an}><Icon n={an ? 'pause' : 'play'} s={18} />{an ? 'Pause' : 'Abspielen'}</button>
      <button class="knopf" onClick={() => { setAn(false); setT(Math.max(0, t - 0.02)); }}>Bild zurück</button>
      <button class="knopf" onClick={() => { setAn(false); setT(Math.min(0.999, t + 0.02)); }}>Bild vor</button>
      <div class="wahl" role="group" aria-label="Tempo">{TEMPO.map(([v, n]) => <button aria-pressed={tempo === v} onClick={() => setTempo(v)}>{n}</button>)}</div>
    </div>
    <section class="aphase"><h2>{phase.titel}</h2><p><Text t={phase.text} /></p></section>
    <nav class="aphasen"><h3>Phasen einzeln ansehen</h3>
      <ol>{s.phasen.map((p, k) => <li><button aria-pressed={schritt === k} aria-current={phase === p} onClick={() => waehleSchritt(k)}>{p.titel}</button></li>)}</ol>
      {schritt !== null && <p class="klein">Diese Phase läuft in Schleife. Noch einmal auf die Phase tippen, um den ganzen Zyklus zu zeigen.</p>}
    </nav>
    <section class="ahinweise"><h3>Worauf es ankommt</h3><ul class="lernpunkte">{s.hinweise.map((h) => <li>{h}</li>)}</ul></section>
    <p class="klein">Schematische Darstellung: Die Animation zeigt Reihenfolge und Zusammenhang, keine maßstäblichen Größen und keine gemessenen Geschwindigkeiten.</p>
    <Quellen k={s.quellen} ix={ix} />
  </article>;
}

export function AnimationSeite({ arg, ix }: SeitenProps) {
  const s = SZENEN.find((x) => x.id === arg);
  if (s) return <Lauf key={s.id} s={s} ix={ix} />;
  const p = profil();
  return <>
    <Kopf nr="Teil III · Physiologie" titel="Animierte Anatomie" text="Vierzehn Vorgänge als Bewegung: anhalten, verlangsamen, Bild für Bild oder Phase für Phase durchgehen. Jede Phase ist beschrieben." zurueck={['klinik', 'Klinik']} />
    <ul class="animliste">{SZENEN.map((x) => <li><a href={`#animation-${x.id}`}>
      <span class="avorschau"><svg viewBox="0 0 700 400" aria-hidden="true" class="schema">{x.bild(0.35)}</svg></span>
      <b>{x.titel}</b><small>{x.frage}</small>
      {p.sims.includes(`anim:${x.id}`) && <span class="best">angesehen</span>}
    </a></li>)}</ul>
  </>;
}
