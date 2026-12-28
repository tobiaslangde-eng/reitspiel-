// Eigene Unterlagen einlesen: Text aus Textdateien, Word- und Präsentationsdateien
// gewinnen und daraus Karteikarten vorschlagen. Alles läuft im Browser; es werden
// keine Dateien hochgeladen.

/** Ein Eintrag im Verzeichnis einer ZIP-Datei (Word- und Präsentationsdateien sind ZIP-Archive) */
interface ZipEintrag { name: string; von: number; komprimiert: number; art: number }

/** Liest das zentrale Verzeichnis einer ZIP-Datei */
export function zipVerzeichnis(buf: ArrayBuffer): ZipEintrag[] {
  const d = new DataView(buf), u8 = new Uint8Array(buf);
  // Ende des zentralen Verzeichnisses suchen (Signatur PK\x05\x06), von hinten
  let ende = -1;
  for (let i = u8.length - 22; i >= 0 && i > u8.length - 65557; i--) if (d.getUint32(i, true) === 0x06054b50) { ende = i; break; }
  if (ende < 0) throw new Error('Keine gültige ZIP-Datei');
  const anzahl = d.getUint16(ende + 10, true);
  let p = d.getUint32(ende + 16, true);
  const raus: ZipEintrag[] = [];
  for (let i = 0; i < anzahl && p + 46 <= u8.length; i++) {
    if (d.getUint32(p, true) !== 0x02014b50) break;
    const art = d.getUint16(p + 10, true), komprimiert = d.getUint32(p + 20, true);
    const nl = d.getUint16(p + 28, true), el = d.getUint16(p + 30, true), kl = d.getUint16(p + 32, true);
    const kopf = d.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    raus.push({ name, von: kopf, komprimiert, art });
    p += 46 + nl + el + kl;
  }
  return raus;
}

/** Entpackt eine Datei aus dem Archiv */
export async function zipDatei(buf: ArrayBuffer, e: ZipEintrag): Promise<string> {
  const d = new DataView(buf), u8 = new Uint8Array(buf);
  if (d.getUint32(e.von, true) !== 0x04034b50) throw new Error('Beschädigter Archiveintrag');
  const nl = d.getUint16(e.von + 26, true), el = d.getUint16(e.von + 28, true);
  const start = e.von + 30 + nl + el;
  const roh = u8.subarray(start, start + e.komprimiert);
  if (e.art === 0) return new TextDecoder().decode(roh);
  if (e.art !== 8) throw new Error(`Nicht unterstützte Komprimierung (${e.art})`);
  const strom = new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(await new Response(strom).arrayBuffer());
}

const entschaerfe = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
/** Holt den sichtbaren Text aus einem XML-Teil, Absatz für Absatz */
export function textAusXml(xml: string, feld: string, absatz: string): string {
  const absaetze = xml.split(new RegExp(`<${absatz}[ >]`)).slice(1);
  const zeilen = absaetze.map((a) => {
    const stuecke = [...a.matchAll(new RegExp(`<${feld}[^>]*>([^<]*)</${feld}>`, 'g'))].map((m) => entschaerfe(m[1]));
    return stuecke.join('').trim();
  });
  return zeilen.filter(Boolean).join('\n');
}

export async function textAusDocx(buf: ArrayBuffer): Promise<string> {
  const v = zipVerzeichnis(buf);
  const e = v.find((x) => x.name === 'word/document.xml');
  if (!e) throw new Error('In der Datei ist kein Word-Dokument enthalten');
  return textAusXml(await zipDatei(buf, e), 'w:t', 'w:p');
}

export async function textAusPptx(buf: ArrayBuffer): Promise<string> {
  const v = zipVerzeichnis(buf).filter((x) => /^ppt\/slides\/slide\d+\.xml$/.test(x.name))
    .sort((a, b) => (+a.name.replace(/\D/g, '')) - (+b.name.replace(/\D/g, '')));
  if (!v.length) throw new Error('In der Datei sind keine Folien enthalten');
  const teile: string[] = [];
  for (const [i, e] of v.entries()) teile.push(`Folie ${i + 1}\n${textAusXml(await zipDatei(buf, e), 'a:t', 'a:p')}`);
  return teile.join('\n\n');
}

export interface Vorschlag { frage: string; antwort: string; quelle: string }

const WEG = /^(abbildung|tabelle|quelle|seite|folie|inhalt|kapitel)\b/i;
/**
 * Schlägt Karteikarten aus einem Text vor. Erkannt werden Doppelpunkt-Zeilen
 * ("Mitralklappe: zwischen linkem Vorhof und linker Kammer") und Sätze mit
 * Definitionsmuster ("Die Systole ist die Auswurfphase"). Das Verfahren ist rein
 * sprachlich-formal: Es prüft nichts auf fachliche Richtigkeit.
 */
export function vorschlaege(text: string, quelle: string, hoechstens = 60): Vorschlag[] {
  const raus: Vorschlag[] = [];
  const sehen = new Set<string>();
  const zeilen = text.split('\n').map((z) => z.trim()).filter(Boolean);
  const nimm = (frage: string, antwort: string) => {
    frage = frage.trim().replace(/^[-•*\d.\s]+/, '').trim();
    antwort = antwort.trim().replace(/\s+/g, ' ');
    if (frage.length < 3 || frage.length > 70 || antwort.length < 12 || antwort.length > 300) return;
    if (WEG.test(frage) || sehen.has(frage.toLowerCase())) return;
    sehen.add(frage.toLowerCase());
    raus.push({ frage, antwort, quelle });
  };
  for (const z of zeilen) {
    if (raus.length >= hoechstens) break;
    const dp = z.match(/^([^:]{3,70}):\s+(.{12,300})$/);
    if (dp) { nimm(dp[1], dp[2]); continue; }
    for (const satz of z.split(/(?<=[.!?])\s+/)) {
      const def = satz.match(/^(?:Der|Die|Das|Ein|Eine)?\s*([A-ZÄÖÜ][\wÄÖÜäöüß\- ]{2,50}?)\s+(?:ist|sind|bezeichnet|bedeutet|beschreibt|versteht man|nennt man)\s+(.{12,250}?)[.;]?$/);
      if (def) nimm(def[1], def[2]);
    }
  }
  return raus;
}

/** Fasst zusammen, was aus einer Datei geworden ist */
export const zusammenfassung = (text: string, v: Vorschlag[]) =>
  `${text.split(/\s+/).filter(Boolean).length} Wörter gelesen, ${v.length} Kartenvorschläge gefunden`;
