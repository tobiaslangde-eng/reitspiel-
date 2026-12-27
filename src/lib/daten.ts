import type { Detail, Begriff, Frage, Index, Lektion, Struktur } from './typen';
const basis = import.meta.env.BASE_URL, puffer = new Map<string, Promise<unknown>>();
export function hole<T>(pfad: string): Promise<T> {
  let p = puffer.get(pfad);
  if (!p) { p = fetch(basis + pfad).then((r) => { if (!r.ok) throw new Error(`${pfad} ist nicht erreichbar (${r.status})`); return r.json(); }); p.catch(() => puffer.delete(pfad)); puffer.set(pfad, p); }
  return p as Promise<T>;
}
export const ladeIndex = () => hole<Index>('daten/index.json');
export const ladeModul = (m: string) => hole<Lektion[]>(`daten/module/${m}.json`);
export const ladeLexikon = () => hole<Begriff[]>('daten/lexikon.json');
export const ladeDetails = () => hole<Record<string, Detail>>('daten/details.json');
export const ladeAlle = async () => { const ix = await ladeIndex(); return (await Promise.all(ix.module.map((m) => ladeModul(m.id)))).flat(); };
export const ladeFragen = async (module?: string[]): Promise<Frage[]> => (module?.length ? (await Promise.all(module.map(ladeModul))).flat() : await ladeAlle()).flatMap((l) => l.fragen);
/** Ordnet eine 3D-Struktur dem passenden Lernmodul zu */
export function modulVon(s: Struktur): string {
  if (s.e === 'skelett') return 'skelett'; if (s.e === 'muskeln') return 'muskeln'; if (s.e === 'gefaesse') return 'herz'; if (s.e === 'lymphe') return 'immun'; if (s.e === 'haut') return 'sinne'; if (s.e === 'nerven') return 'nerven';
  const k = s.k; if (/heart|valve|papillary/.test(k)) return 'herz'; if (/lung|trachea|bronch|laryn|epigl/.test(k)) return 'atmung'; if (/kidney|ureter|bladder$|urethra/.test(k) && !/gall/.test(k)) return 'niere'; if (/liver|gallbladder|pancrea|bile/.test(k)) return 'leber';
  if (/adrenal|schild/.test(k)) return 'endokrin'; if (/thymus|spleen/.test(k)) return 'immun'; if (/eye|^ear/.test(k)) return 'sinne'; if (/penis|testis|epididymis|deferent|seminal|prostate/.test(k)) return 'genital'; return 'verdauung';
}
export const seite = (s: Struktur) => (s.s === 'L' ? 'links' : s.s === 'R' ? 'rechts' : '');
export const strukturSt = (s: Struktur) => (s.n > 1500 && /^(femur|humerus|tibia|liver|stomach|kidney|heart|skull|sternum|scapula)/.test(s.k) ? 1 : s.f && s.c ? 2 : 3);
