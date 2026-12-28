import { useMemo } from 'preact/hooks';
import type { SeitenProps } from '../main';
import { karriere } from '../lib/karriere';
import { usePr } from '../lib/store';
import { Icon, Kopf } from '../lib/ui';

/**
 * Karriereweg: sieben Stufen mit nachprüfbaren Anforderungen. Jede Zahl stammt
 * aus dem gespeicherten Lernstand dieses Profils; es wird nichts geschätzt.
 */
export function KarriereSeite({ ix }: SeitenProps) {
  const p = usePr();
  const { stufen, erreicht } = useMemo(() => karriere(p, ix), [p, ix]);
  const aktuell = stufen[Math.min(erreicht, stufen.length - 1)];
  return <>
    <Kopf nr="Persönlicher Teil" titel="Karriereweg" text="Sieben Stufen, die sich allein aus dem erreichen lassen, was tatsächlich gelernt und geprüft wurde." />
    <div class="karrierekopf">
      <div>
        <p class="klein">Erreichte Stufe</p>
        <p class="grosszahl">{erreicht} von {stufen.length}<small>{erreicht > 0 ? stufen[erreicht - 1].stufe.titel : 'Noch keine Stufe abgeschlossen'}</small></p>
      </div>
      <div class="naechste">
        <p class="klein">Als Nächstes: {aktuell.stufe.titel} · {aktuell.stufe.rolle}</p>
        <div class="balken"><i style={{ width: `${Math.round(aktuell.anteil * 100)}%` }} /></div>
        <p class="klein">{Math.round(aktuell.anteil * 100)} % der Anforderungen erfüllt</p>
      </div>
    </div>
    <ol class="stufenliste">
      {stufen.map((s, i) => {
        const offen = i >= erreicht;
        return <li class={`stufe${s.erfuellt ? ' fertig' : ''}${i === erreicht ? ' aktiv' : ''}`}>
          <div class="skopf">
            <span class="snr">{s.erfuellt ? <Icon n="haken" s={18} /> : i + 1}</span>
            <div>
              <h2>{s.stufe.titel} <small>{s.stufe.rolle}</small></h2>
              <p>{s.stufe.text}</p>
            </div>
            <span class="sprozent">{Math.round(s.anteil * 100)} %</span>
          </div>
          <ul class="anforderungen">
            {s.teile.map((t) => <li class={t.ist >= t.soll ? 'ok' : ''}>
              <span class="ahaken">{t.ist >= t.soll ? <Icon n="haken" s={15} /> : <i />}</span>
              <span>{t.text}</span>
              <span class="azahl">{t.ist} / {t.soll}</span>
            </li>)}
          </ul>
          {offen && i === erreicht && <p class="klein">Diese Stufe ist als Nächstes an der Reihe.</p>}
        </li>;
      })}
    </ol>
    <p class="hinweisblock"><Icon n="info" s={18} /> <span>Diese Stufen gelten nur innerhalb dieser Anwendung. Sie sind weder eine Berufsqualifikation noch ein Nachweis gegenüber Dritten; die Bezeichnungen beschreiben lediglich den Umfang des Stoffs, der hier bearbeitet wurde.</span></p>
  </>;
}
