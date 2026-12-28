import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { baueNetz, folgen, wurzeln, type Kante } from '../lib/netz';
import { aendere, usePr } from '../lib/store';
import { Icon, Kopf } from '../lib/ui';

/**
 * Wissensnetz: Module als Karten, Voraussetzungen als Pfeile. Der Fortschritt in
 * den Knoten stammt aus den tatsächlich gelesenen Lektionen des Profils; es werden
 * keine Werte geschätzt. Eigene Verbindungen lassen sich ergänzen und beschriften.
 */
const GRUPPENFARBE: Record<string, string> = {
  Grundlagen: '#5b7fa8', Organsysteme: '#b05154', Bewegungsapparat: '#8a6a3b', Physiologie: '#4e8c87', Klinik: '#6f5ba3',
};
const farbe = (g: string) => GRUPPENFARBE[g] ?? '#5b7fa8';

export function NetzSeite({ ix }: SeitenProps) {
  const p = usePr();
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [verbinde, setVerbinde] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const eigene: Kante[] = useMemo(() => (p?.netz ?? []).map((k) => ({ von: k.v, zu: k.z, text: k.t })), [p?.netz]);
  const netz = useMemo(() => baueNetz(ix, eigene), [ix, eigene]);
  const fortschritt = (id: string) => {
    const m = ix.module.find((x) => x.id === id);
    if (!m || !p) return 0;
    const gelesen = m.lektionen.filter((l) => p.gelesen[l.id]).length;
    return m.lektionen.length ? gelesen / m.lektionen.length : 0;
  };
  // Beim Öffnen in die Mitte des Netzes scrollen, damit die Einstiegsmodule zu sehen sind
  useEffect(() => { const b = box.current; if (b) b.scrollTo({ top: Math.max(0, (netz.hoehe * zoom - b.clientHeight) / 2) }); }, [netz.hoehe]);
  useEffect(() => { if (gewaehlt && box.current) { const k = netz.knoten.find((x) => x.id === gewaehlt); if (k) box.current.scrollTo({ left: Math.max(0, k.x * zoom - box.current.clientWidth / 2), behavior: 'smooth' }); } }, [gewaehlt]);

  const m = gewaehlt ? ix.module.find((x) => x.id === gewaehlt) : null;
  const hervor = new Set<string>(gewaehlt ? [gewaehlt, ...wurzeln(ix, gewaehlt), ...folgen(ix, gewaehlt)] : []);
  const verbinden = (id: string) => {
    if (!verbinde) { setVerbinde(id); return; }
    if (verbinde === id) { setVerbinde(null); return; }
    aendere((pr) => ({ ...pr, netz: [...(pr.netz ?? []), { v: verbinde, z: id, t: '' }] }));
    setVerbinde(null);
  };
  return <>
    <Kopf nr="Persönlicher Teil" titel="Wissensnetz" text="Wie die Module zusammenhängen: Pfeile zeigen, worauf ein Thema aufbaut. Eigene Verbindungen lassen sich ergänzen." />
    <div class="netzleiste">
      <div class="wahl" role="group" aria-label="Vergrößerung">
        <button onClick={() => setZoom(Math.max(0.5, +(zoom - 0.15).toFixed(2)))} aria-label="Verkleinern">−</button>
        <button onClick={() => setZoom(1)} aria-pressed={zoom === 1}>{Math.round(zoom * 100)} %</button>
        <button onClick={() => setZoom(Math.min(1.6, +(zoom + 0.15).toFixed(2)))} aria-label="Vergrößern">+</button>
      </div>
      <button class={`knopf${verbinde ? ' aktiv' : ''}`} onClick={() => setVerbinde(verbinde ? null : (gewaehlt ?? netz.knoten[0].id))}>
        <Icon n="plus" s={16} /> {verbinde ? 'Zweites Modul wählen' : 'Eigene Verbindung'}
      </button>
      <a class="knopf" href="#tafel"><Icon n="buch" s={16} /> Tafel öffnen</a>
      {(p?.netz?.length ?? 0) > 0 && <span class="klein">{p!.netz!.length} eigene Verbindung{p!.netz!.length === 1 ? '' : 'en'}</span>}
    </div>
    <div class="netzbox" ref={box}>
      <svg class="netz" width={netz.breite * zoom} height={netz.hoehe * zoom} viewBox={`0 0 ${netz.breite} ${netz.hoehe}`} role="img" aria-label="Netz der Module und ihrer Voraussetzungen">
        <defs>
          <marker id="pfeilnetz" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0 0L9 4.5L0 9z" fill="currentColor" /></marker>
        </defs>
        {netz.kanten.map((k) => {
          const a = netz.knoten.find((x) => x.id === k.von)!, b = netz.knoten.find((x) => x.id === k.zu)!;
          const stark = hervor.has(k.von) && hervor.has(k.zu);
          const mx = (a.x + b.x) / 2;
          return <g class={`kante${k.eigen ? ' eigen' : ''}${gewaehlt ? (stark ? ' stark' : ' blass') : ''}`}>
            <path d={`M${a.x + 97} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${b.x - 103} ${b.y}`} fill="none" marker-end="url(#pfeilnetz)" />
            {k.text && <text x={mx} y={(a.y + b.y) / 2 - 7} text-anchor="middle">{k.text}</text>}
          </g>;
        })}
        {netz.knoten.map((k) => {
          const f = fortschritt(k.id), c = farbe(k.gruppe);
          const aktiv = gewaehlt === k.id, blass = gewaehlt !== null && !hervor.has(k.id);
          return <g class={`nknoten${aktiv ? ' aktiv' : ''}${blass ? ' blass' : ''}${verbinde === k.id ? ' verbinde' : ''}`} transform={`translate(${k.x - 95} ${k.y - 30})`}
            tabIndex={0} role="button" aria-label={`${k.titel}, ${Math.round(f * 100)} Prozent gelesen`}
            onClick={() => (verbinde ? verbinden(k.id) : setGewaehlt(aktiv ? null : k.id))}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); verbinde ? verbinden(k.id) : setGewaehlt(aktiv ? null : k.id); } }}>
            <rect width="190" height="60" rx="12" fill="var(--flaeche)" stroke={c} stroke-width={aktiv ? 2.5 : 1.3} />
            <rect x="0" y="0" width="5" height="60" rx="2.5" fill={c} />
            <title>{`${k.titel} · ${k.gruppe}`}</title>
            <text x="15" y="24" class="ntitel">{k.titel.length > 25 ? k.titel.slice(0, 24) + '…' : k.titel}</text>
            <text x="15" y="41" class="nklein">{k.lektionen} Lektionen</text>
            <rect x="15" y="47" width="160" height="6" rx="3" fill="var(--linie)" />
            {f > 0 && <rect x="15" y="47" width={160 * f} height="6" rx="3" fill={c} />}
          </g>;
        })}
      </svg>
    </div>
    {m && <section class="netzdetail">
      <h2>{m.titel}</h2>
      <p>{m.intro}</p>
      <p class="klein">Baut auf: {(m.vor ?? []).length ? m.vor.map((v) => ix.module.find((x) => x.id === v)?.titel).join(', ') : 'nichts – ein Einstiegsmodul'}. Führt zu: {folgen(ix, m.id).length ? folgen(ix, m.id).map((v) => ix.module.find((x) => x.id === v)?.titel).join(', ') : 'keinem weiteren Modul'}.</p>
      <p class="klein">Gelesen: {m.lektionen.filter((l) => p?.gelesen[l.id]).length} von {m.lektionen.length} Lektionen.</p>
      <div class="reihe">
        <a class="haupt" href={`#modul-${m.id}`}>Modul öffnen</a>
        <button class="knopf" onClick={() => { setVerbinde(m.id); }}>Verbindung von hier aus</button>
      </div>
    </section>}
    {(p?.netz?.length ?? 0) > 0 && <section class="eigenliste">
      <h2>Eigene Verbindungen</h2>
      <ul>{p!.netz!.map((k, i) => <li>
        <span>{ix.module.find((x) => x.id === k.v)?.titel} → {ix.module.find((x) => x.id === k.z)?.titel}</span>
        <input value={k.t} placeholder="Beschriftung, zum Beispiel: liefert den Sauerstoff" aria-label="Beschriftung der Verbindung"
          onInput={(e) => { const t = (e.target as HTMLInputElement).value; aendere((pr) => ({ ...pr, netz: (pr.netz ?? []).map((x, j) => (j === i ? { ...x, t } : x)) })); }} />
        <button class="knopf klein" onClick={() => aendere((pr) => ({ ...pr, netz: (pr.netz ?? []).filter((_, j) => j !== i) }))}>Entfernen</button>
      </li>)}</ul>
    </section>}
  </>;
}
