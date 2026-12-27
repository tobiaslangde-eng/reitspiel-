import type { SeitenProps } from '../main';
import { usePr } from '../lib/store';
import { Bild, Icon, Kopf } from '../lib/ui';
export function Klinik({ ix }: SeitenProps) {
  const p = usePr(), faelle = Object.keys(p.faelle).length, sims = new Set(p.sims).size;
  void ix;
  return <><Kopf titel="Klinik" text="Hier wird aus Wissen Handeln: An Simulationen siehst du, wie Werte zusammenhängen. Im Patientensimulator triffst du Entscheidungen und siehst ihre Folgen." />
    <div class="bereiche"><a class="b-lernen" href="#sim"><span class="bb"><Bild n="herz" alt="" /><Bild n="lunge" alt="" /><Bild n="niere" alt="" /></span><h2>Simulationen</h2><p>Zwölf Modelle: Herzzeitvolumen, Blutdruck, Sauerstoffbindung, Atmung, Blutzucker, Glukagon, Elektrolyte, Nervenleitung, Erregungsleitung, EKG, Schock und Säure-Basen-Haushalt. {sims > 0 && `${sims} von 12 ausprobiert.`}</p></a>
      <a class="b-pat" href="#patient"><span class="mon"><b class="g">98</b><b class="r">88/52</b><b class="bl">89 %</b></span><h2>Patientensimulator</h2><p>Vierzehn Einsätze von Herzinfarkt bis Reanimation. ABCDE, SAMPLER, Messwerte, Maßnahmen und ein ausführlicher Debrief. {faelle > 0 && `${faelle} von 14 bearbeitet.`}</p></a></div>
    <section class="drei"><a href="#sim-ekg"><Icon n="puls" /><h2>EKG verstehen</h2><p>Von der normalen Kurve bis zu Kammerflimmern</p></a><a href="#sim-schock"><Icon n="sim" /><h2>Schock begreifen</h2><p>Warum der Blutdruck erst spät fällt</p></a><a href="#patient-reanimation"><Icon n="patient" /><h2>Reanimation üben</h2><p>Kollaps beim Sport, Kammerflimmern</p></a></section></>;
}
