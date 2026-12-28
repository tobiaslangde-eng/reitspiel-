/**
 * Zerlegung medizinischer Fachbegriffe in ihre Wortbestandteile.
 * Der Abgleich ist rein zeichenbasiert: Er erkennt bekannte Vorsilben, Stämme und
 * Endungen, versteht aber keine Grammatik. Unbekannte Bestandteile bleiben übrig.
 */
export interface Teil { teil: string; art: 'praefix' | 'stamm' | 'suffix'; herkunft: string; bedeutung: string; beispiel: string; erklaerung: string; gruppe: string }
export interface Fund { teil: Teil; von: number; bis: number; form: string }

/**
 * Vereinheitlicht Umlaute und Schreibvarianten (c/k/z, ph/f, y/i, th/t), damit
 * Varianten zusammenfallen. Gibt zusätzlich für jedes Zeichen der vereinheitlichten
 * Form zurück, an welcher Stelle des Originals es steht, damit sich die Zerlegung
 * in der ursprünglichen Schreibweise anzeigen lässt.
 */
export function normalMitIndex(w: string): { text: string; von: number[]; bis: number[] } {
  // "ch" wird auf das sonst unbenutzte Zeichen "x" abgebildet, damit "Chol-" (Galle)
  // und "Kol-" (Dickdarm) nach der Vereinheitlichung unterscheidbar bleiben.
  const ersatz: [RegExp, string][] = [[/^ph/, 'f'], [/^ch/, 'x'], [/^th/, 't'], [/^rh/, 'r'], [/^ä/, 'ae'], [/^ö/, 'oe'], [/^ü/, 'ue'], [/^ß/, 'ss'], [/^c(?=[aou])/, 'k'], [/^c(?=[eiy])/, 'z'], [/^c/, 'k'], [/^y/, 'i']];
  let text = '';
  const von: number[] = [], bis: number[] = [];
  for (let i = 0; i < w.length;) {
    const rest = w.slice(i).toLowerCase();
    let zeichen = rest[0], laenge = 1;
    const treffer = ersatz.find(([r]) => r.test(rest));
    if (treffer) {
      const m = rest.match(treffer[0])![0];
      laenge = m.length;
      zeichen = treffer[1];
    }
    for (const z of zeichen) if (/[a-z0-9]/.test(z)) { text += z; von.push(i); bis.push(i + laenge); }
    i += laenge;
  }
  return { text, von, bis };
}
export const normal = (w: string): string => normalMitIndex(w).text;

/** Die Schreibvarianten eines Eintrags, z. B. "pneum-/pulmo-" → ["pneum", "pulmo"] */
export function formen(t: Teil): string[] {
  const raus = new Set<string>();
  for (const roh of t.teil.split('/')) {
    const f = normal(roh);
    if (f.length < 2) continue;
    raus.add(f);
    // Kompositionsvokal: "kardi-" steht auch in "Myokard", "oligo-" in "Oligurie"
    if (f.length >= 4 && /[aoei]$/.test(f)) raus.add(f.slice(0, -1));
  }
  return [...raus];
}

export function zerlege(wort: string, teile: Teil[]): Fund[] {
  const w = normal(wort);
  const kandidaten: (Fund & { wert: number })[] = [];
  for (const t of teile) for (const f of formen(t)) {
    if (t.art === 'praefix') { if (w.startsWith(f)) kandidaten.push({ teil: t, von: 0, bis: f.length, form: f, wert: f.length + 1.5 }); continue; }
    if (t.art === 'suffix') { if (w.endsWith(f)) kandidaten.push({ teil: t, von: w.length - f.length, bis: w.length, form: f, wert: f.length + 1.5 }); continue; }
    for (let i = w.indexOf(f); i >= 0; i = w.indexOf(f, i + 1)) kandidaten.push({ teil: t, von: i, bis: i + f.length, form: f, wert: f.length });
  }
  // Treffer an der richtigen Stelle im Wort zählen mehr als bloße Länge: So gewinnt
  // "post-" gegen den zufällig enthaltenen Stamm "ost-" und "angi-" gegen "an-".
  kandidaten.sort((a, b) => b.wert - a.wert || a.von - b.von);
  const raus: Fund[] = [];
  for (const k of kandidaten) {
    if (raus.some((r) => k.von < r.bis && r.von < k.bis)) continue;
    if (raus.some((r) => r.teil.teil === k.teil.teil)) continue;
    raus.push({ teil: k.teil, von: k.von, bis: k.bis, form: k.form });
  }
  raus.sort((a, b) => a.von - b.von);
  // Ein Stamm zählt nur, wenn er an einer Wortnaht beginnt: am Wortanfang, direkt
  // hinter einem anderen Baustein oder nach einem Bindevokal. Sonst würde "Hämatothorax"
  // das zufällig enthaltene "ot-" (Ohr) als Bestandteil ausweisen.
  const naht = (f: Fund): boolean => {
    if (f.teil.art !== 'stamm' || f.von === 0) return true;
    return raus.some((r) => r !== f && r.bis <= f.von && f.von - r.bis <= 2 && /^[aeio]*$/.test(w.slice(r.bis, f.von)));
  };
  for (let i = raus.length - 1; i >= 0; i--) if (!naht(raus[i])) raus.splice(i, 1);
  return raus;
}

/** Beschreibt den Begriff in einem Satz aus den gefundenen Bedeutungen */
export function deutung(funde: Fund[]): string {
  if (!funde.length) return '';
  return funde.map((f) => `${f.teil.teil} (${f.teil.bedeutung})`).join(' + ');
}

/** Lücken, für die kein Bestandteil bekannt ist */
export function luecken(wort: string, funde: Fund[]): string[] {
  const w = normal(wort), raus: string[] = [];
  let pos = 0;
  for (const f of funde) { if (f.von > pos) raus.push(w.slice(pos, f.von)); pos = f.bis; }
  if (pos < w.length) raus.push(w.slice(pos));
  return raus.filter((x) => x.length > 1);
}
