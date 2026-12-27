// Physiologische Bewegungen am 3D-Modell. Die Verformungen sind maßstäblich grob
// an die realen Bewegungsamplituden angelehnt und didaktisch überzeichnet, wo eine
// echte Amplitude am Bildschirm nicht sichtbar wäre. Das steht bei jeder Bewegung dabei.
import * as THREE from 'three';
import type { Struktur } from '../lib/typen';
import type { Bewegt } from './koerper';

export interface BewegungsArt {
  id: string; titel: string; ebenen: string[]; erklaerung: string; grenze: string;
  /** Takt in Vorgängen pro Minute, wenn sinnvoll */ takt?: number;
  baue(alle: Struktur[], takt: number): { karte: Map<string, Bewegt>; erregung?: THREE.Vector3 };
}

const treffer = (alle: Struktur[], re: RegExp) => alle.filter((s) => re.test(s.k));
const setze = (karte: Map<string, Bewegt>, liste: Struktur[], b: Bewegt) => { for (const s of liste) karte.set(s.id, b); return karte; };
const mitte = (l: Struktur[]) => {
  const b = new THREE.Box3();
  for (const s of l) { b.expandByPoint(new THREE.Vector3(s.b[0], s.b[1], s.b[2])); b.expandByPoint(new THREE.Vector3(s.b[3], s.b[4], s.b[5])); }
  return b;
};

export const BEWEGUNGEN: BewegungsArt[] = [
  {
    id: 'herzschlag', titel: 'Herzschlag', ebenen: ['organe'], takt: 70,
    erklaerung: 'Die Kammerwand zieht sich in der Systole in etwa 0,3 Sekunden zusammen und füllt sich in der Diastole langsamer wieder. Das Modell verkleinert dazu die Herzwand um wenige Prozent und folgt dem typischen zeitlichen Verlauf: schnelles Zusammenziehen, langsames Füllen.',
    grenze: 'Das Modell bewegt die ganze Herzwand gleichmäßig. In Wirklichkeit verkürzen sich die Muskelfasern spiralig, die Herzspitze bleibt fast ortsfest und die Ventilebene wandert nach unten. Vorhöfe und Kammern schlagen zeitversetzt.',
    baue(alle, takt) {
      const karte = new Map<string, Bewegt>();
      setze(karte, treffer(alle, /wall of heart|papillary|interventricular septum/), { art: 1, staerke: 0.065, frequenz: takt / 60 });
      setze(karte, treffer(alle, /valve/), { art: 1, staerke: 0.12, frequenz: takt / 60, phase: 0.08 });
      return { karte };
    },
  },
  {
    id: 'erregung', titel: 'Erregungsleitung im Herzen', ebenen: ['organe'], takt: 70,
    erklaerung: 'Die Erregung beginnt im Sinusknoten an der Einmündung der oberen Hohlvene, läuft über die Vorhöfe zum AV-Knoten, von dort über das His-Bündel, die Tawara-Schenkel und die Purkinje-Fasern zur Kammermuskulatur. Die wandernde Front zeigt, warum sich die Kammern von der Herzspitze her zusammenziehen.',
    grenze: 'Die Front läuft hier gleichmäßig kugelförmig vom Sinusknoten aus. Das echte Reizleitungssystem leitet in den Bahnen deutlich schneller (bis 4 m/s) als im Arbeitsmyokard (etwa 1 m/s) und verzögert im AV-Knoten um etwa 0,1 Sekunden.',
    baue(alle, takt) {
      const karte = new Map<string, Bewegt>();
      setze(karte, treffer(alle, /wall of heart|papillary|interventricular septum/), { art: 1, staerke: 0.045, frequenz: takt / 60, phase: 0.12 });
      const herz = mitte(treffer(alle, /wall of heart/));
      // Sinusknoten: rechts oben hinten an der Einmündung der oberen Hohlvene
      const p = new THREE.Vector3(herz.min.x + (herz.max.x - herz.min.x) * 0.22, herz.max.y - 6, herz.min.z + (herz.max.z - herz.min.z) * 0.35);
      return { karte, erregung: p };
    },
  },
  {
    id: 'atmung', titel: 'Atmung', ebenen: ['organe', 'skelett', 'muskeln'], takt: 14,
    erklaerung: 'Bei der Einatmung zieht sich das Zwerchfell zusammen und tritt tiefer, die Rippen heben sich und der Brustkorb wird weiter. Der Druck im Pleuraspalt wird negativer, die Lunge folgt der Brustwand und füllt sich. Die Ausatmung läuft in Ruhe passiv über die Rückstellkräfte ab.',
    grenze: 'Die Lunge wird hier gleichmäßig gedehnt. Tatsächlich belüften sich die unteren Abschnitte stärker als die Spitzen, und die Rippenbewegung ist oben eine Pump-, unten eine Eimerhenkelbewegung.',
    baue(alle, takt) {
      const karte = new Map<string, Bewegt>();
      setze(karte, treffer(alle, / lung$/), { art: 2, staerke: 0.1, frequenz: takt / 60 });
      setze(karte, treffer(alle, / rib$|costal cartilage|sternum|manubrium|xiphoid/), { art: 2, staerke: 0.028, frequenz: takt / 60 });
      setze(karte, treffer(alle, /diaphragm/), { art: 2, staerke: 0.05, frequenz: takt / 60, phase: 0.04 });
      setze(karte, treffer(alle, /intercostal/), { art: 2, staerke: 0.03, frequenz: takt / 60 });
      return { karte };
    },
  },
  {
    id: 'peristaltik', titel: 'Peristaltik', ebenen: ['organe'], takt: 9,
    erklaerung: 'Ringmuskulatur zieht sich hinter dem Speisebrei zusammen, die Längsmuskulatur verkürzt den Abschnitt davor: eine Einschnürung wandert in Richtung After. Im Dünndarm mischen zusätzlich Segmentationsbewegungen, im Dickdarm schieben wenige Massenbewegungen am Tag den Inhalt weiter.',
    grenze: 'Die Welle läuft hier mit gleicher Geschwindigkeit durch alle Abschnitte. In Wirklichkeit ist die Speiseröhre in Sekunden durchlaufen, der Dünndarm braucht Stunden, der Dickdarm bis zu einem Tag.',
    baue(alle, takt) {
      const karte = new Map<string, Bewegt>();
      setze(karte, treffer(alle, /esophagus/), { art: 3, staerke: 0.16, frequenz: takt / 60 });
      setze(karte, treffer(alle, /stomach/), { art: 3, staerke: 0.07, frequenz: takt / 60 });
      setze(karte, treffer(alle, /duodenum|jejunum|ileum/), { art: 3, staerke: 0.1, frequenz: takt / 60 });
      setze(karte, treffer(alle, /colon|caecum|rectum/), { art: 3, staerke: 0.07, frequenz: takt / 120 });
      return { karte };
    },
  },
  {
    id: 'puls', titel: 'Pulswelle und Blutfluss', ebenen: ['gefaesse', 'organe'], takt: 70,
    erklaerung: 'Mit jedem Auswurf dehnt sich die Aortenwand und gibt die gespeicherte Energie in der Diastole wieder ab (Windkesselfunktion). Die Druckwelle läuft mit etwa 5 bis 10 m/s deutlich schneller als das Blut selbst, das in der Aorta nur etwa 0,5 m/s erreicht. Die hellen Bänder zeigen die Flussrichtung.',
    grenze: 'Strömungsbänder und Wanddehnung sind getrennt dargestellt und in der Geschwindigkeit stark verlangsamt. Die Bänder folgen der Längsachse des jeweiligen Gefäßabschnitts, nicht einer berechneten Strömung.',
    baue(alle, takt) {
      const karte = new Map<string, Bewegt>();
      const arterien = alle.filter((s) => s.e === 'gefaesse' && !/vein|vena|sinus|-v$|saphena|cephalica|basilica|portae/.test(s.k));
      const venen = alle.filter((s) => s.e === 'gefaesse' && /vein|vena|sinus|-v$|saphena|cephalica|basilica|portae/.test(s.k));
      setze(karte, arterien, { art: 5, staerke: 1, frequenz: 0.5 });
      setze(karte, venen, { art: 5, staerke: 1, frequenz: 0.26 });
      setze(karte, treffer(alle, /wall of heart/), { art: 1, staerke: 0.045, frequenz: takt / 60 });
      return { karte };
    },
  },
];

export const bewegungsArt = (id: string) => BEWEGUNGEN.find((b) => b.id === id) ?? null;
