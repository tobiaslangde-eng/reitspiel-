import { useEffect, useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { ladeFragen } from '../lib/daten';
import type { Frage } from '../lib/typen';
import { aendere, gibXp, usePr } from '../lib/store';
import { Icon, Kopf, Text } from '../lib/ui';

/**
 * Duell: zwei Personen spielen abwechselnd am selben Gerät. Es gibt bewusst keine
 * Verbindung zu anderen Geräten; dafür wäre ein Server nötig, der nicht Teil
 * dieser Anwendung ist. Die Bestenliste steht im eigenen Profil.
 */
const RUNDEN = 10, ZEIT = 20;
const mische = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

type Phase = 'aufbau' | 'uebergabe' | 'frage' | 'ergebnis' | 'ende';
interface Spieler { name: string; punkte: number; richtig: number }

export function DuellSeite({ ix }: SeitenProps) {
  const p = usePr();
  const [namen, setNamen] = useState<[string, string]>([p?.name || 'Spieler 1', 'Spieler 2']);
  const [modul, setModul] = useState('');
  const [fragen, setFragen] = useState<Frage[]>([]);
  const [phase, setPhase] = useState<Phase>('aufbau');
  const [runde, setRunde] = useState(0);
  const [dran, setDran] = useState(0);
  const [spieler, setSpieler] = useState<Spieler[]>([]);
  const [wahl, setWahl] = useState<number | null>(null);
  const [rest, setRest] = useState(ZEIT);
  const [laedt, setLaedt] = useState(false);
  const uhr = useRef<number | null>(null);

  const stoppe = () => { if (uhr.current) { clearInterval(uhr.current); uhr.current = null; } };
  useEffect(() => stoppe, []);
  useEffect(() => {
    if (phase !== 'frage') { stoppe(); return; }
    setRest(ZEIT);
    uhr.current = window.setInterval(() => setRest((r) => { if (r <= 1) { stoppe(); antworteNun(-1); return 0; } return r - 1; }), 1000);
    return stoppe;
  }, [phase, runde, dran]);

  const start = async () => {
    setLaedt(true);
    try {
      const alle = (await ladeFragen(modul ? [modul] : undefined)).filter((f) => f.art === 'mc' && (f.a?.length ?? 0) >= 3);
      // Auch die Antworten mischen: In den Daten steht die richtige oft an erster Stelle.
      setFragen(mische(alle).slice(0, RUNDEN * 2).map((f) => ({ ...f, a: mische(f.a!) })));
      setSpieler([{ name: namen[0].trim() || 'Spieler 1', punkte: 0, richtig: 0 }, { name: namen[1].trim() || 'Spieler 2', punkte: 0, richtig: 0 }]);
      setRunde(0); setDran(0); setWahl(null); setPhase('uebergabe');
    } finally { setLaedt(false); }
  };

  const frage = fragen[runde * 2 + dran];
  const antworteNun = (i: number) => {
    stoppe(); setWahl(i);
    const richtig = i >= 0 && !!frage?.a?.[i]?.r;
    // Punkte: 100 für die richtige Antwort, dazu bis zu 50 für die verbliebene Zeit
    const punkte = richtig ? 100 + Math.round((rest / ZEIT) * 50) : 0;
    setSpieler((s) => s.map((x, j) => (j === dran ? { ...x, punkte: x.punkte + punkte, richtig: x.richtig + (richtig ? 1 : 0) } : x)));
    setPhase('ergebnis');
  };
  const weiter = () => {
    setWahl(null);
    if (dran === 0) { setDran(1); setPhase('uebergabe'); return; }
    if (runde + 1 >= RUNDEN) { ende(); return; }
    setRunde(runde + 1); setDran(0); setPhase('uebergabe');
  };
  const ende = () => {
    setPhase('ende');
    const best = Math.max(...spieler.map((s) => s.punkte));
    const ichBin = spieler.findIndex((s) => s.name === (p?.name || 'Spieler 1'));
    if (ichBin >= 0) {
      const meine = spieler[ichBin].punkte;
      aendere((pr) => ({ ...pr, rekorde: { ...pr.rekorde, duell: Math.max(pr.rekorde.duell ?? 0, meine) } }));
      if (meine >= best) gibXp(25, 'Duell gewonnen');
      else gibXp(10, 'Duell gespielt');
    }
  };

  if (phase === 'aufbau') return <>
    <Kopf nr="Teil V · Übungen" titel="Duell" text="Zwei Personen, ein Gerät: abwechselnd je zehn Fragen, Punkte für richtige Antworten und für Tempo." />
    <section class="duellaufbau">
      <div class="reihe">
        <label>Spieler 1<input value={namen[0]} onInput={(e) => setNamen([(e.target as HTMLInputElement).value, namen[1]])} /></label>
        <label>Spieler 2<input value={namen[1]} onInput={(e) => setNamen([namen[0], (e.target as HTMLInputElement).value])} /></label>
      </div>
      <label>Themenbereich
        <select value={modul} onChange={(e) => setModul((e.target as HTMLSelectElement).value)}>
          <option value="">Alle Module gemischt</option>
          {ix.module.map((m) => <option value={m.id}>{m.titel}</option>)}
        </select>
      </label>
      <button class="haupt" onClick={start} disabled={laedt}>{laedt ? 'Fragen werden geladen …' : 'Duell starten'}</button>
      {(p?.rekorde.duell ?? 0) > 0 && <p class="klein">Eigene Bestleistung: {p!.rekorde.duell} Punkte.</p>}
      <p class="klein">Beide spielen an diesem Gerät. Ein Duell über das Netz ist nicht enthalten: Dafür wäre ein Server nötig, der Spielstände zwischen Geräten vermittelt. Diese Anwendung speichert alles nur lokal.</p>
    </section>
  </>;

  if (phase === 'uebergabe') return <>
    <Kopf nr="Teil V · Übungen" titel="Duell" text={`Runde ${runde + 1} von ${RUNDEN}`} />
    <div class="uebergabe gross">
      <p class="klein">Gerät weitergeben an</p>
      <p class="grossname">{spieler[dran].name}</p>
      <p>{spieler.map((s) => `${s.name}: ${s.punkte}`).join('   ·   ')}</p>
      <button class="haupt" onClick={() => setPhase('frage')}>Bereit</button>
    </div>
  </>;

  if (phase === 'ende') {
    const sieger = spieler[0].punkte === spieler[1].punkte ? null : spieler[0].punkte > spieler[1].punkte ? spieler[0] : spieler[1];
    return <>
      <Kopf titel="Duell beendet" text={sieger ? `${sieger.name} gewinnt.` : 'Unentschieden.'} />
      <ul class="duellstand">{spieler.map((s) => <li class={sieger?.name === s.name ? 'sieger' : ''}>
        <b>{s.name}</b><span>{s.punkte} Punkte</span><span class="klein">{s.richtig} von {RUNDEN} richtig</span>
      </li>)}</ul>
      <div class="reihe"><button class="haupt" onClick={() => setPhase('aufbau')}>Noch ein Duell</button><a class="knopf" href="#ueben">Zurück zum Üben</a></div>
    </>;
  }

  if (!frage) return <><Kopf nr="Teil V · Übungen" titel="Duell" /><p>Für diesen Themenbereich sind nicht genug Fragen vorhanden. <button class="knopf" onClick={() => setPhase('aufbau')}>Zurück</button></p></>;
  return <>
    <Kopf titel={`Runde ${runde + 1} · ${spieler[dran].name}`} text={`${spieler.map((s) => `${s.name} ${s.punkte}`).join(' · ')}`} />
    {phase === 'frage' && <div class="uhr"><div class="uhrbalken"><i style={{ width: `${(rest / ZEIT) * 100}%` }} /></div><span>{rest} s</span></div>}
    <p class="dfrage"><Text t={frage.q} /></p>
    <ol class="antworten">{frage.a!.map((a, i) => <li>
      <button class={`antwort${wahl === null ? '' : a.r ? ' richtig' : wahl === i ? ' falsch' : ' rest'}`} disabled={phase !== 'frage'} onClick={() => antworteNun(i)}>
        <span class="nr">{'ABCD'[i]}</span><span><Text t={a.t} /></span>
      </button></li>)}</ol>
    {phase === 'ergebnis' && <>
      <p class="erklaerung"><Icon n={wahl !== null && frage.a![wahl]?.r ? 'haken' : 'info'} s={18} /> <Text t={frage.e} /></p>
      <button class="haupt" onClick={weiter}>Weiter</button>
    </>}
  </>;
}
