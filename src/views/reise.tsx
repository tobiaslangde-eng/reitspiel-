import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { REISEN, type Reise, type Station } from '../reise/reisen';
import { SZENEN } from '../reise/szenen';
import { SCHEMATA } from '../schemata';
import { antworte, gibXp, profil, aendere } from '../lib/store';
import { Balken, Icon, Kopf, Quellen, Text } from '../lib/ui';

/**
 * Geführte Reisen durch den Körper: Ein Objekt wandert über schematische Bühnen
 * vom ganzen Körper bis zum Molekül. Die Bewegung lässt sich anhalten, verlangsamen
 * und Schritt für Schritt steuern.
 */
const TEMPO: [number, string][] = [[0.5, 'langsam'], [1, 'normal'], [2, 'schnell']];

function Buehne({ s, held, farbe, t }: { s: Station; held: string; farbe: string; t: number }) {
  const weg = useRef<SVGPathElement>(null);
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  useEffect(() => {
    const p = weg.current; if (!p) return;
    const l = p.getTotalLength(); if (!l) return;
    const pt = p.getPointAtLength(l * Math.max(0, Math.min(1, t)));
    setPos([pt.x, pt.y]);
  }, [t, s.weg]);
  const inhalt = SZENEN[s.buehne]?.bild ?? SCHEMATA[s.buehne]?.bild;
  const titel = SZENEN[s.buehne]?.titel ?? SCHEMATA[s.buehne]?.titel ?? s.titel;
  return <svg viewBox="0 0 700 400" class="schema rbuehne" role="img" aria-label={`${titel}. ${held} auf Station: ${s.titel}`}>
    <defs><marker id="pf" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke" /></marker></defs>
    {inhalt ? inhalt() : null}
    <path ref={weg} d={s.weg} fill="none" stroke={farbe} stroke-width="2.5" stroke-dasharray="7 6" opacity=".55" />
    <g transform={`translate(${pos[0]} ${pos[1]})`}>
      <circle r="15" fill={farbe} opacity=".22" /><circle r="9" fill={farbe} />
      <text y="-22" text-anchor="middle" style={{ fontSize: 13, fontWeight: 600 }}>{held}</text>
    </g>
  </svg>;
}

function Lauf({ r, ix }: { r: Reise; ix: SeitenProps['ix'] }) {
  const [i, setI] = useState(0), [t, setT] = useState(0), [an, setAn] = useState(true), [tempo, setTempo] = useState(1);
  const [gewaehlt, setGewaehlt] = useState<number | null>(null), [gesehen, setGesehen] = useState<string[]>([]);
  const s = r.stationen[i], letzte = useRef(0);
  useEffect(() => { setT(0); setGewaehlt(null); letzte.current = 0; }, [i]);
  useEffect(() => {
    if (!an) return;
    let id = 0, vor = performance.now();
    const schritt = (jetzt: number) => {
      const d = (jetzt - vor) / 1000; vor = jetzt;
      setT((x) => {
        const neu = x + (d * tempo) / s.sek;
        if (neu >= 1) { if (!s.frage && i + 1 < r.stationen.length) { setTimeout(() => setI(i + 1), 400); } else setAn(false); return 1; }
        return neu;
      });
      id = requestAnimationFrame(schritt);
    };
    id = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(id);
  }, [an, tempo, i, s]);
  // Abgeschlossene Reisen merken und einmal Erfahrung gutschreiben
  useEffect(() => {
    if (i !== r.stationen.length - 1 || t < 0.99) return;
    const p = profil();
    if (p.reisen.includes(r.id)) return;
    aendere((x) => ({ ...x, reisen: [...x.reisen, r.id] }));
    gibXp(20, 'Reise abgeschlossen');
  }, [i, t]);
  const modul = ix.module.find((m) => m.id === r.modul);
  const antwortGeben = (k: number) => {
    if (gewaehlt !== null || !s.frage) return;
    setGewaehlt(k); setGesehen([...gesehen, `${r.id}:${i}`]);
    antworte({ id: `reise:${r.id}:${i}`, m: r.modul, st: r.stufe }, k === s.frage.r, 'reise');
  };
  return <article class="reiseseite">
    <Kopf titel={r.titel} text={r.frage} zurueck={['reise', 'Reisen durch den Körper']} />
    <div class="rkopf"><span class="rebene">{s.ebene}</span><Balken w={(i + t) / r.stationen.length} label="Fortschritt" /><span class="klein">Station {i + 1} von {r.stationen.length}</span></div>
    <div class="rbuehnebox"><Buehne s={s} held={r.held} farbe={r.farbe} t={t} /></div>
    <div class="reihe rsteuer">
      <button class="knopf" onClick={() => setAn(!an)} aria-pressed={an}><Icon n={an ? 'pause' : 'play'} s={18} />{an ? 'Pause' : 'Weiter'}</button>
      <button class="knopf" disabled={i === 0} onClick={() => setI(i - 1)}>Vorherige Station</button>
      <button class="knopf" disabled={i + 1 >= r.stationen.length} onClick={() => setI(i + 1)}>Nächste Station</button>
      <div class="wahl" role="group" aria-label="Tempo">{TEMPO.map(([v, n]) => <button aria-pressed={tempo === v} onClick={() => setTempo(v)}>{n}</button>)}</div>
    </div>
    <section class="rtext"><h2>{s.titel}</h2><p><Text t={s.text} /></p></section>
    {s.frage && <section class="rfrage"><h3>Zwischenfrage</h3><p>{s.frage.q}</p>
      <ul class="antworten">{s.frage.a.map((o, k) => <li><button class={`antwort${gewaehlt === null ? '' : k === s.frage!.r ? ' richtig' : k === gewaehlt ? ' falsch' : ' rest'}`} disabled={gewaehlt !== null} onClick={() => antwortGeben(k)}><span class="nr">{'ABCD'[k]}</span><span>{o}</span></button></li>)}</ul>
      {gewaehlt !== null && <p class={`erklaerung${gewaehlt === s.frage.r ? '' : ' schlecht'}`}>{s.frage.e}</p>}
      {gewaehlt !== null && i + 1 < r.stationen.length && <button class="haupt" onClick={() => setI(i + 1)}>Weiterreisen</button>}</section>}
    <nav class="rstationen"><h3>Alle Stationen</h3><ol>{r.stationen.map((x, k) => <li><button aria-current={k === i} onClick={() => setI(k)}><b>{x.titel}</b><small>{x.ebene}</small></button></li>)}</ol></nav>
    {modul && <p><a class="knopf" href={`#modul-${modul.id}`}>Zum Modul {modul.titel}</a></p>}
    <p class="klein">Die Bühnen sind Schemata: Sie zeigen Zusammenhänge und Reihenfolgen, keine maßstäblichen Größen und keine echten Wege einzelner Moleküle.</p>
    <Quellen k={r.quellen.join(', ')} ix={ix} />
  </article>;
}

export function ReiseSeite({ arg, ix }: SeitenProps) {
  const r = REISEN.find((x) => x.id === arg);
  if (r) return <Lauf key={r.id} r={r} ix={ix} />;
  const fertig = profil().reisen;
  return <>
    <Kopf nr="Teil III · Physiologie" titel="Reisen durch den Körper" text="Begleite ein rotes Blutkörperchen, ein Sauerstoffmolekül, eine Mahlzeit, ein Nervensignal, eine Tablette oder eine Abwehrzelle. Jede Reise führt vom ganzen Körper bis zum Molekül und lässt sich anhalten." zurueck={['klinik', 'Klinik']} />
    <ul class="spiele">{REISEN.map((x) => <li><a href={`#reise-${x.id}`}><Icon n={fertig.includes(x.id) ? 'haken' : 'play'} s={28} /><span><b>{x.titel}</b><small>{x.frage} · {x.stationen.length} Stationen</small></span></a></li>)}</ul>
  </>;
}
