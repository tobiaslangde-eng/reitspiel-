import { useRef, useState } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { textAusDocx, textAusPptx, vorschlaege, zusammenfassung, type Vorschlag } from '../lib/einlesen';
import { aendere, antworte, melde, usePr } from '../lib/store';
import { Icon, Kopf } from '../lib/ui';

/**
 * Eigene Unterlagen: Text-, Word-, Präsentations- und PDF-Dateien werden im
 * Browser gelesen. Nichts wird hochgeladen. Aus dem Text werden Karteikarten
 * vorgeschlagen; diese Vorschläge sind maschinell erzeugt und fachlich ungeprüft.
 */
export interface EigeneKarte { id: string; frage: string; antwort: string; quelle: string; d: string }

const ENDUNG = (n: string) => n.toLowerCase().split('.').pop() ?? '';

export function UnterlagenSeite({ ix }: SeitenProps) {
  const p = usePr();
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [stand, setStand] = useState('');
  const [fehler, setFehler] = useState('');
  const [neu, setNeu] = useState<Vorschlag[]>([]);
  const [uebung, setUebung] = useState<{ i: number; auf: boolean } | null>(null);
  const feld = useRef<HTMLInputElement>(null);
  const karten: EigeneKarte[] = p?.eigene ?? [];
  void ix;

  const lies = async (f: File) => {
    setFehler(''); setNeu([]); setText(''); setName(f.name); setStand('Datei wird gelesen …');
    try {
      const e = ENDUNG(f.name);
      let t = '';
      if (e === 'txt' || e === 'md' || e === 'csv') t = await f.text();
      else if (e === 'docx') t = await textAusDocx(await f.arrayBuffer());
      else if (e === 'pptx') t = await textAusPptx(await f.arrayBuffer());
      else if (e === 'pdf') { setStand('PDF wird gelesen, das kann einen Moment dauern …'); const { textAusPdf } = await import('../lib/pdf'); t = await textAusPdf(await f.arrayBuffer(), (s, v) => setStand(`PDF wird gelesen: Seite ${s} von ${v}`)); }
      else if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(e)) { setFehler('Bilddateien lassen sich hier nicht auswerten: Dafür wäre eine Texterkennung nötig, die diese Anwendung nicht enthält. Bitte den Text der Abbildung von Hand einfügen.'); setStand(''); return; }
      else if (e === 'doc' || e === 'ppt') { setFehler('Die alten Formate .doc und .ppt lassen sich nicht lesen. Bitte die Datei in Word oder PowerPoint als .docx beziehungsweise .pptx speichern.'); setStand(''); return; }
      else { setFehler(`Das Format .${e} wird nicht unterstützt. Möglich sind .txt, .md, .docx, .pptx und .pdf.`); setStand(''); return; }
      if (!t.trim()) { setFehler('In der Datei wurde kein Text gefunden. Bei eingescannten Seiten liegt nur ein Bild vor; dafür wäre eine Texterkennung nötig.'); setStand(''); return; }
      const v = vorschlaege(t, f.name);
      setText(t.slice(0, 40000)); setNeu(v); setStand(zusammenfassung(t, v));
    } catch (x) {
      setFehler(`Die Datei konnte nicht gelesen werden: ${x instanceof Error ? x.message : String(x)}`);
      setStand('');
    }
  };
  const uebernimm = (v: Vorschlag[]) => {
    const d = new Date().toISOString().slice(0, 10);
    aendere((pr) => ({ ...pr, eigene: [...(pr.eigene ?? []), ...v.map((x, i) => ({ id: `e${Date.now()}${i}`, ...x, d }))] }));
    setNeu([]);
    melde(`${v.length} Karte${v.length === 1 ? '' : 'n'} übernommen`, 'info');
  };
  const weg = (id: string) => aendere((pr) => ({ ...pr, eigene: (pr.eigene ?? []).filter((k) => k.id !== id) }));

  return <>
    <Kopf nr="Persönlicher Teil" titel="Eigene Unterlagen" text="Skript, Mitschrift oder Foliensatz einlesen und daraus Karteikarten machen. Die Dateien bleiben auf diesem Gerät." />
    <section class="einleseblock">
      <input ref={feld} type="file" accept=".txt,.md,.csv,.docx,.pptx,.pdf" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) lies(f); }} />
      <p class="klein">Unterstützt: Textdateien (.txt, .md, .csv), Word (.docx), PowerPoint (.pptx) und PDF mit eingebettetem Text. Eingescannte Seiten und Bilder enthalten keinen auslesbaren Text; eine Texterkennung ist nicht enthalten.</p>
      {stand && <p class="stand" role="status">{stand}</p>}
      {fehler && <p class="warnblock" role="alert"><Icon n="warnung" s={18} /> <span>{fehler}</span></p>}
    </section>

    {neu.length > 0 && <section class="vorschlagblock">
      <h2>{neu.length} Kartenvorschläge aus {name}</h2>
      <p class="warnblock"><Icon n="warnung" s={18} /> <span>Diese Karten wurden maschinell aus dem Text gebildet. Sie sind <b>nicht fachlich geprüft</b> und können den Sinn verfehlen. Bitte vor dem Lernen durchsehen und bei Bedarf einzelne Vorschläge verwerfen.</span></p>
      <ul class="vorschlagliste">{neu.map((v, i) => <li>
        <div><b>{v.frage}</b><span>{v.antwort}</span></div>
        <button class="knopf klein" onClick={() => setNeu(neu.filter((_, j) => j !== i))}>Verwerfen</button>
      </li>)}</ul>
      <div class="reihe"><button class="haupt" onClick={() => uebernimm(neu)}>Alle {neu.length} übernehmen</button><button class="knopf" onClick={() => setNeu([])}>Alle verwerfen</button></div>
    </section>}

    {text && <details class="volltext"><summary>Gelesenen Text ansehen ({text.split(/\s+/).filter(Boolean).length} Wörter)</summary><pre>{text}</pre></details>}

    <section class="eigenekarten">
      <h2>Eigene Karten <small>({karten.length})</small></h2>
      {!karten.length ? <p class="klein">Noch keine eigenen Karten. Oben eine Datei einlesen oder eine Karte von Hand anlegen.</p> : <>
        <div class="reihe"><button class="haupt" onClick={() => setUebung({ i: 0, auf: false })} disabled={!karten.length}>Eigene Karten üben</button></div>
        <ul class="kartenliste">{karten.map((k) => <li>
          <div><b>{k.frage}</b><span>{k.antwort}</span><small>aus {k.quelle}, eingelesen am {k.d} · maschinell erzeugt, fachlich ungeprüft</small></div>
          <button class="knopf klein" onClick={() => weg(k.id)}>Löschen</button>
        </li>)}</ul>
      </>}
      <HandKarte />
    </section>

    {uebung && karten.length > 0 && <div class="uebungskarte">
      <p class="klein">Karte {uebung.i + 1} von {karten.length} · aus {karten[uebung.i % karten.length].quelle}</p>
      <p class="kfrage">{karten[uebung.i % karten.length].frage}</p>
      {uebung.auf ? <>
        <p class="kantwort">{karten[uebung.i % karten.length].antwort}</p>
        <div class="reihe">
          {(['Nochmal', 'Schwer', 'Gut', 'Leicht'] as const).map((n, g) => <button class="knopf" onClick={() => {
            antworte({ id: `eigen:${karten[uebung.i % karten.length].id}`, m: 'eigene', st: 1 }, g >= 2, 'eigene', g as 0 | 1 | 2 | 3);
            setUebung(uebung.i + 1 < karten.length ? { i: uebung.i + 1, auf: false } : null);
            if (uebung.i + 1 >= karten.length) melde('Alle eigenen Karten durchgearbeitet', 'info');
          }}>{n}</button>)}
        </div>
      </> : <button class="haupt" onClick={() => setUebung({ ...uebung, auf: true })}>Antwort zeigen</button>}
      <button class="knopf" onClick={() => setUebung(null)}>Beenden</button>
    </div>}
  </>;
}

/** Karte von Hand anlegen, ohne Datei */
function HandKarte() {
  const [f, setF] = useState(''), [a, setA] = useState('');
  return <form class="handkarte" onSubmit={(e) => {
    e.preventDefault();
    if (f.trim().length < 3 || a.trim().length < 3) return;
    aendere((pr) => ({ ...pr, eigene: [...(pr.eigene ?? []), { id: `e${Date.now()}`, frage: f.trim(), antwort: a.trim(), quelle: 'selbst geschrieben', d: new Date().toISOString().slice(0, 10) }] }));
    setF(''); setA(''); melde('Karte angelegt', 'info');
  }}>
    <h3>Karte selbst schreiben</h3>
    <label>Vorderseite<input value={f} onInput={(e) => setF((e.target as HTMLInputElement).value)} placeholder="Frage oder Begriff" /></label>
    <label>Rückseite<input value={a} onInput={(e) => setA((e.target as HTMLInputElement).value)} placeholder="Antwort" /></label>
    <button class="knopf" type="submit" disabled={f.trim().length < 3 || a.trim().length < 3}>Hinzufügen</button>
  </form>;
}
