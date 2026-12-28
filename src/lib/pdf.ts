// Text aus PDF-Dateien. pdf.js wird erst geladen, wenn tatsächlich eine PDF-Datei
// eingelesen wird, damit der übrige Teil der Anwendung klein bleibt.

/** Liest den Text aller Seiten. fortschritt meldet die gerade gelesene Seite. */
export async function textAusPdf(buf: ArrayBuffer, fortschritt?: (seite: number, von: number) => void): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // Der Leseprozess läuft in einem eigenen Hintergrundfaden, damit die Oberfläche
  // bei langen Dateien bedienbar bleibt. Die Datei liegt im eigenen Paket bei.
  const { default: werkzeug } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = werkzeug;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf)}).promise;
  const seiten: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    fortschritt?.(i, doc.numPages);
    const inhalt = await (await doc.getPage(i)).getTextContent();
    // Stücke zu Zeilen zusammenfassen: pdf.js liefert sie einzeln mit Positionen.
    let zeile = '', letztesY: number | null = null;
    const zeilen: string[] = [];
    for (const s of inhalt.items as { str: string; transform: number[]; hasEOL?: boolean }[]) {
      const y = Math.round(s.transform[5]);
      if (letztesY !== null && Math.abs(y - letztesY) > 3) { zeilen.push(zeile.trim()); zeile = ''; }
      zeile += s.str + (s.hasEOL ? ' ' : '');
      letztesY = y;
    }
    if (zeile.trim()) zeilen.push(zeile.trim());
    seiten.push(zeilen.filter(Boolean).join('\n'));
  }
  doc.cleanup();
  return seiten.join('\n\n');
}
