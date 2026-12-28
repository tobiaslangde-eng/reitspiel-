import type { JSX } from 'preact';
import { Kasten, L, Pf, T } from '../schemata';

/**
 * Schematische Bühnen für die Reisen durch den Körper. Alle im Format 700 × 400,
 * damit sie sich mit den vorhandenen Lehrschemata mischen lassen.
 * Es sind Schemata, keine maßstäblichen Abbildungen.
 */
export const SZENEN: Record<string, { titel: string; bild: () => JSX.Element }> = {
  kreislauf: {
    titel: 'Großer und kleiner Kreislauf, schematisch', bild: () => <>
      <Kasten x={300} y={30} w={120} h={48} t="Lunge" f="#cfe3f3" />
      <Kasten x={300} y={180} w={120} h={60} t="Herz" u="rechts | links" f="#f3cfd4" />
      <Kasten x={300} y={330} w={120} h={48} t="Körper" f="#dfe7d8" />
      {/* Kleiner Kreislauf: rechtes Herz zur Lunge und zurück zum linken Herz */}
      <path d="M330 180C330 130 300 120 300 90q0-16 14-16h40" class="spf" stroke="#3b6ea5" fill="none" />
      <path d="M406 74h30q14 0 14 16c0 30-30 40-30 90" class="spf" stroke="#c1121f" fill="none" />
      {/* Großer Kreislauf */}
      <path d="M392 240c0 48 30 60 30 90q0 14-14 14h-40" class="spf" stroke="#c1121f" fill="none" />
      <path d="M318 344h-40q-14 0-14-14c0-30 30-42 30-90" class="spf" stroke="#3b6ea5" fill="none" />
      <T x={196} y={120} t="sauerstoffarm" s={13} w={500} a="start" />
      <T x={470} y={120} t="sauerstoffreich" s={13} w={500} a="start" />
      <T x={196} y={300} t="zurück zum Herzen" s={13} w={500} a="start" />
      <T x={470} y={300} t="zu den Organen" s={13} w={500} a="start" />
    </>,
  },
  herz4: {
    titel: 'Herz mit vier Räumen, schematisch', bild: () => <>
      <path d="M250 60h190q40 0 40 40v200q0 40-40 40H250q-40 0-40-40V100q0-40 40-40Z" fill="#f6dfe2" stroke="#b03a4a" stroke-width="3" />
      <path d="M345 60v280" stroke="#b03a4a" stroke-width="3" />
      <path d="M210 170h135M345 170h136" stroke="#b03a4a" stroke-width="2" stroke-dasharray="7 5" />
      <T x={278} y={120} t="rechter Vorhof" s={13} w={500} /><T x={278} y={250} t="rechte Kammer" s={13} w={500} />
      <T x={412} y={120} t="linker Vorhof" s={13} w={500} /><T x={412} y={250} t="linke Kammer" s={13} w={500} />
      <L p={[345, 170]} q={[560, 150]} t="Klappenebene" />
      <Pf d="M150 110h58" c="#3b6ea5" /><T x={100} y={106} t="aus dem Körper" s={12.5} w={400} a="start" />
      <Pf d="M210 300h-60" c="#3b6ea5" /><T x={100} y={322} t="zur Lunge" s={12.5} w={400} a="start" />
      <Pf d="M482 110h58" c="#c1121f" /><T x={545} y={106} t="aus der Lunge" s={12.5} w={400} a="start" />
      <Pf d="M540 300h-58" c="#c1121f" /><T x={545} y={322} t="in die Aorta" s={12.5} w={400} a="start" />
    </>,
  },
  kapillare: {
    titel: 'Kapillarbett im Gewebe, schematisch', bild: () => <>
      <path d="M40 130h120q20 0 24 18 10 44 40 44t40-44q4-18 24-18t24 18q10 44 40 44t40-44q4-18 24-18h150" fill="none" stroke="#c1121f" stroke-width="10" opacity=".85" />
      <path d="M40 300h120q20 0 24-18 10-44 40-44t40 44q4 18 24 18t24-18q10-44 40-44t40 44q4 18 24 18h150" fill="none" stroke="#3b6ea5" stroke-width="12" opacity=".85" />
      {[205, 300, 395].map((x) => <g><circle cx={x} cy={215} r="26" fill="#dfe7d8" stroke="#6d8f5a" stroke-width="2" /><circle cx={x} cy={215} r="9" fill="#6d8f5a" /></g>)}
      <T x={90} y={110} t="Arteriole" s={13} w={500} a="start" /><T x={90} y={330} t="Venole" s={13} w={500} a="start" />
      <L p={[300, 189]} q={[300, 120]} t="Gewebezellen" a="middle" />
      <T x={620} y={215} t="Austausch" s={12.5} w={400} a="middle" />
    </>,
  },
  verdauung: {
    titel: 'Weg der Nahrung, schematisch', bild: () => <>
      <Kasten x={40} y={40} w={110} h={44} t="Mund" f="#f3e6cf" />
      <Kasten x={40} y={130} w={110} h={44} t="Magen" f="#f3d9cf" />
      <Kasten x={40} y={220} w={110} h={44} t="Dünndarm" f="#e8dfc0" />
      <Kasten x={40} y={310} w={110} h={44} t="Dickdarm" f="#ded0bb" />
      <Kasten x={300} y={220} w={120} h={44} t="Pfortader" f="#cfd9ef" />
      <Kasten x={520} y={160} w={130} h={54} t="Leber" u="erste Station" f="#e2cfd4" />
      <Kasten x={520} y={290} w={130} h={44} t="Körperkreislauf" f="#dfe7d8" />
      <Pf d="M95 86v38" /><Pf d="M95 176v38" /><Pf d="M95 266v38" />
      <Pf d="M152 242h142" /><Pf d="M422 240l92-48" /><Pf d="M585 216v68" />
      <T x={225} y={214} t="aufgenommene Stoffe" s={12.5} w={400} />
    </>,
  },
  zotte: {
    titel: 'Dünndarmzotte, schematisch', bild: () => <>
      <path d="M120 360V150q0-70 60-70t60 70v210Z" fill="#f0d6c4" stroke="#b5683f" stroke-width="3" />
      <path d="M330 360V150q0-70 60-70t60 70v210Z" fill="#f0d6c4" stroke="#b5683f" stroke-width="3" />
      <path d="M180 330V170q0-26 16-26" fill="none" stroke="#c1121f" stroke-width="7" />
      <path d="M196 330V170q0-26-16-26" fill="none" stroke="#3b6ea5" stroke-width="7" />
      <path d="M390 150v180" stroke="#d6c35a" stroke-width="7" />
      {[0, 1, 2, 3, 4, 5].map((i) => <path d={`M${146 + i * 14} 96v-16`} stroke="#b5683f" stroke-width="3" />)}
      <L p={[180, 100]} q={[300, 60]} t="Mikrovilli (Bürstensaum)" />
      <L p={[188, 250]} q={[70, 220]} t="Kapillare" a="end" />
      <L p={[390, 250]} q={[560, 220]} t="Lymphgefäß für Fette" />
      <T x={285} y={385} t="Darmwand" s={12.5} w={400} />
    </>,
  },
  bahn: {
    titel: 'Vom Rezeptor zur Großhirnrinde, schematisch', bild: () => <>
      <circle cx={600} cy={110} r="78" fill="#e7e1f2" stroke="#6b5b9a" stroke-width="3" />
      <path d="M560 54q40 20 80 0" fill="none" stroke="#6b5b9a" stroke-width="3" />
      <rect x={250} y={60} width={46} height={300} rx="20" fill="#eee6da" stroke="#a08a6a" stroke-width="3" />
      <rect x={60} y={300} width={120} height={60} rx="10" fill="#f6dfd2" stroke="#b5683f" stroke-width="2" />
      <path d="M120 300q0-60 130-60" fill="none" stroke="#c98c3a" stroke-width="6" />
      <path d="M296 240q120-10 180-70" fill="none" stroke="#6b5b9a" stroke-width="6" />
      <T x={120} y={336} t="Haut, Rezeptor" s={12.5} w={500} /><T x={273} y={386} t="Rückenmark" s={12.5} w={500} />
      <L p={[600, 70]} q={[470, 40]} t="Gyrus postcentralis" a="end" />
      <T x={430} y={210} t="Thalamus" s={12.5} w={400} /><circle cx={470} cy={190} r="14" fill="#c9b7e8" />
    </>,
  },
  wunde: {
    titel: 'Wunde und Entzündung, schematisch', bild: () => <>
      <rect x={60} y={60} width={580} height={70} fill="#f6ddc9" stroke="#b5683f" stroke-width="2" />
      <rect x={60} y={130} width={580} height={120} fill="#f2e3d6" stroke="#b5683f" stroke-width="2" />
      <path d="M300 60l40 70-40 60-40-60Z" fill="#fff" stroke="#b03a4a" stroke-width="2" />
      <path d="M60 300h580" stroke="#c1121f" stroke-width="16" opacity=".8" />
      <path d="M300 292q-10-40 0-62" fill="none" stroke="#c1121f" stroke-width="4" stroke-dasharray="6 4" />
      {[150, 420, 520].map((x) => <circle cx={x} cy={300} r="11" fill="#f0f2f6" stroke="#4a5568" stroke-width="2" />)}
      <L p={[300, 110]} q={[500, 40]} t="Wunde" />
      <L p={[420, 300]} q={[560, 350]} t="Blutgefäß mit Abwehrzellen" a="end" />
      <T x={120} y={100} t="Oberhaut" s={12.5} w={400} /><T x={120} y={200} t="Lederhaut" s={12.5} w={400} />
    </>,
  },
  verteilung: {
    titel: 'Verteilung eines Wirkstoffs, schematisch', bild: () => <>
      <Kasten x={40} y={170} w={120} h={54} t="Blut" u="frei und gebunden" f="#f3cfd4" />
      <Kasten x={260} y={50} w={150} h={50} t="Wirkort" f="#dfe7d8" />
      <Kasten x={260} y={170} w={150} h={50} t="Fettgewebe" f="#f1e7cd" />
      <Kasten x={260} y={290} w={150} h={50} t="Muskel" f="#e5dfd0" />
      <Kasten x={520} y={110} w={130} h={50} t="Leber" f="#e2cfd4" />
      <Kasten x={520} y={240} w={130} h={50} t="Niere" f="#cfd9ef" />
      <Pf d="M165 185l88-110" /><Pf d="M165 197h88" /><Pf d="M165 210l88 85" />
      <Pf d="M415 80l100 40" /><Pf d="M415 310l100-50" />
      <T x={585} y={180} t="Abbau" s={12.5} w={400} /><T x={585} y={315} t="Ausscheidung" s={12.5} w={400} />
    </>,
  },
};
