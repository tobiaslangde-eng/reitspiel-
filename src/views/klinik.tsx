import type { SeitenProps } from '../main';
import { usePr } from '../lib/store';
import { Bild, Icon, Kopf } from '../lib/ui';
export function Klinik({ ix }: SeitenProps) {
  const p = usePr(), faelle = Object.keys(p.faelle).length, sims = new Set(p.sims).size;
  void ix;
  return <><Kopf titel="Klinik" text="Hier wird aus Wissen Handeln: An Simulationen siehst du, wie Werte zusammenhängen. Im Patientensimulator triffst du Entscheidungen und siehst ihre Folgen." />
    <div class="bereiche"><a class="b-lernen" href="#sim"><span class="bb"><Bild n="herz" alt="" /><Bild n="lunge" alt="" /><Bild n="niere" alt="" /></span><h2>Simulationen</h2><p>Zwölf Modelle: Herzzeitvolumen, Blutdruck, Sauerstoffbindung, Atmung, Blutzucker, Glukagon, Elektrolyte, Nervenleitung, Erregungsleitung, EKG, Schock und Säure-Basen-Haushalt. {sims > 0 && `${sims} von 12 ausprobiert.`}</p></a>
      <a class="b-ekg" href="#ekg"><svg viewBox="0 0 240 46" aria-hidden="true"><path d="M0 30h18l3-6 3 6h10l4 2 3-16 4 24 4-10h4l3-5 4 5h40l3-6 3 6h10l4 2 3-16 4 24 4-10h4l3-5 4 5h40l3-6 3 6h10l4 2 3-16 4 24 4-10h4l3-5 4 5h20" /></svg><h2>EKG-Trainer</h2><p>Zwanzig Rhythmen und Befunde als vollständiges 12-Kanal-EKG, aus einem Vektormodell des Herzens berechnet. Messen, systematisch befunden, erkennen üben.</p></a>
      <a class="b-pat" href="#patient"><span class="mon"><b class="g">98</b><b class="r">88/52</b><b class="bl">89 %</b></span><h2>Patientensimulator</h2><p>Vierzehn Einsätze von Herzinfarkt bis Reanimation. ABCDE, SAMPLER, Messwerte, Maßnahmen und ein ausführlicher Debrief. {faelle > 0 && `${faelle} von 14 bearbeitet.`}</p></a></div>
    <section class="drei"><a href="#histologie"><Icon n="lupe" /><h2>Histologie</h2><p>18 Gewebe unter dem virtuellen Mikroskop</p></a><a href="#pharmalabor"><Icon n="medikament" /><h2>Pharmakologie</h2><p>18 Wirkstoffe, Spiegelverlauf und Dosis-Wirkungs-Kurve</p></a><a href="#labor"><Icon n="sim" /><h2>Laborwerte</h2><p>55 Werte mit Referenzbereichen und acht Fällen zum Befunden</p></a><a href="#ekg-stemi-vw"><Icon n="puls" /><h2>Infarkt im EKG</h2><p>ST-Hebung und spiegelbildliche Senkung</p></a><a href="#sim-schock"><Icon n="sim" /><h2>Schock begreifen</h2><p>Warum der Blutdruck erst spät fällt</p></a><a href="#patient-reanimation"><Icon n="patient" /><h2>Reanimation üben</h2><p>Kollaps beim Sport, Kammerflimmern</p></a></section></>;
}
