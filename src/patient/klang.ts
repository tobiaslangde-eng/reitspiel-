/**
 * Erzeugt Auskultationsgeräusche im Browser (Web Audio API).
 * Die Klänge sind synthetisch: kein Mitschnitt echter Patienten, sondern aus
 * Rauschen und Oszillatoren nachgebildete Muster. Sie geben Rhythmus, Dauer und
 * Klangfarbe wieder, ersetzen aber nicht das Üben am Menschen oder am Simulator.
 */
export type LungenArt = 'normal' | 'giemen' | 'rasseln' | 'abgeschwaecht' | 'fehlend' | 'stridor' | 'brodeln';
export type HerzArt = 'normal' | 'systolikum' | 'leise' | 'ton3';

/** Leitet aus dem Befundtext eines Falls ab, wie es klingt */
export function lungenArt(text: string): LungenArt {
  const t = (text || '').toLowerCase();
  if (/kein atemger[äa]e?usch|fehlend|aufgehoben|keine atemger[äa]e?usche/.test(t)) return 'fehlend';
  if (/stridor/.test(t)) return 'stridor';
  if (/brodel|grobblasig/.test(t)) return 'brodeln';
  if (/giemen|pfeifen|brummen|spastik|verlängertes exspirium/.test(t)) return 'giemen';
  if (/rasselger[äa]e?usch|feinblasig|knistern|feuchte rg/.test(t)) return 'rasseln';
  if (/abgeschwächt|leise|seitendifferen/.test(t)) return 'abgeschwaecht';
  return 'normal';
}
export function herzArt(text: string, hf: number): HerzArt {
  const t = (text || '').toLowerCase();
  if (/systolikum|geräusch über|strömungsgeräusch/.test(t)) return 'systolikum';
  if (/leise|gedämpft|kaum hörbar/.test(t)) return 'leise';
  if (/3\. herzton|galopp/.test(t) || hf > 130) return 'ton3';
  return 'normal';
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (ctx) return ctx;
  const C = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  try { ctx = new C(); } catch { return null; }
  return ctx;
}

/** Ein Rauschpuffer, einmal erzeugt und wiederverwendet */
let rauschPuffer: AudioBuffer | null = null;
function rauschen(c: AudioContext) {
  if (!rauschPuffer || rauschPuffer.sampleRate !== c.sampleRate) {
    rauschPuffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = rauschPuffer.getChannelData(0);
    let letzte = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; letzte = 0.75 * letzte + 0.25 * w; d[i] = letzte * 1.6; }  // leicht rosa gefärbt
  }
  return rauschPuffer;
}

export class Stethoskop {
  private aus: GainNode | null = null;
  private timer = 0;
  private start = 0;
  private geplant = 0;
  private laeuft: { art: 'herz' | 'lunge'; p: Record<string, number | string | boolean | undefined> } | null = null;
  /** true, wenn der Browser Web Audio bereitstellt */
  static moeglich() { return !!((window as unknown as { AudioContext?: unknown }).AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext); }

  private knoten() {
    const c = audio(); if (!c) return null;
    if (c.state === 'suspended') void c.resume();
    if (!this.aus) { this.aus = c.createGain(); this.aus.gain.value = 0.9; this.aus.connect(c.destination); }
    return c;
  }
  lautstaerke(v: number) { if (this.aus) this.aus.gain.value = v; }

  herz(hf: number, art: HerzArt = 'normal') { this.spiele('herz', { hf: Math.max(hf, 20), art }); }
  lunge(af: number, art: LungenArt = 'normal') { this.spiele('lunge', { af: Math.max(af, 4), art }); }

  private spiele(art: 'herz' | 'lunge', p: Record<string, number | string | boolean | undefined>) {
    const c = this.knoten(); if (!c) return;
    this.stop();
    this.laeuft = { art, p };
    this.start = c.currentTime + 0.08;
    this.geplant = this.start;
    this.planen();
    this.timer = setInterval(() => this.planen(), 300) as unknown as number;
  }
  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = 0; }
    this.laeuft = null;
    const c = audio();
    if (c && this.aus) { try { this.aus.gain.setTargetAtTime(0, c.currentTime, 0.02); } catch { /* egal */ } setTimeout(() => { if (this.aus) { this.aus.disconnect(); this.aus = null; } }, 120); }
  }
  get aktiv() { return !!this.laeuft; }

  private planen() {
    const c = audio(), l = this.laeuft; if (!c || !l || !this.aus) return;
    const bis = c.currentTime + 0.9;
    while (this.geplant < bis) {
      if (l.art === 'herz') { const hf = l.p.hf as number; this.herzZyklus(c, this.geplant, 60 / hf, l.p.art as HerzArt); this.geplant += 60 / hf; }
      else { const af = l.p.af as number; this.atemZyklus(c, this.geplant, 60 / af, l.p.art as LungenArt); this.geplant += 60 / af; }
    }
  }

  /** Ein Herzzyklus: erster Herzton (Schluss der Segelklappen), zweiter Herzton (Schluss der Taschenklappen) */
  private herzZyklus(c: AudioContext, t: number, rr: number, art: HerzArt) {
    const systole = Math.min(rr * 0.42, 0.32);
    const laut = art === 'leise' ? 0.35 : 1;
    this.ton(c, t, 0.12, 95, 42, 0.55 * laut);                       // S1, tief und etwas länger
    this.ton(c, t + systole, 0.085, 125, 58, 0.42 * laut);           // S2, kürzer und heller
    if (art === 'ton3' && rr > 0.4) this.ton(c, t + systole + rr * 0.22, 0.07, 55, 38, 0.2 * laut);
    if (art === 'systolikum') this.rauschBand(c, t + 0.07, systole - 0.09, 260, 2.4, 0.16, 'raute');
  }

  /** Ein Atemzyklus: Einatmung lauter und länger hörbar als Ausatmung */
  private atemZyklus(c: AudioContext, t: number, dauer: number, art: LungenArt) {
    if (art === 'fehlend') { this.rauschBand(c, t, dauer * 0.4, 320, 1.6, 0.012, 'an'); return; }
    const ein = dauer * 0.4, aus = dauer * 0.45;
    const v = art === 'abgeschwaecht' ? 0.3 : 1;
    this.rauschBand(c, t, ein, 380, 1.4, 0.075 * v, 'an');                       // Inspiration: vesikulär
    this.rauschBand(c, t + ein + dauer * 0.05, aus, 300, 1.4, 0.035 * v, 'ab');  // Exspiration: leiser
    if (art === 'giemen') this.pfeifen(c, t + ein + dauer * 0.05, aus * 1.15);
    if (art === 'rasseln') for (let i = 0; i < 7; i++) this.knistern(c, t + ein * (0.45 + 0.075 * i), 0.055);
    if (art === 'brodeln') for (let i = 0; i < 12; i++) this.knistern(c, t + dauer * (0.1 + 0.07 * i), 0.1);
    if (art === 'stridor') this.pfeifen(c, t, ein, 260, 0.1);
  }

  private ton(c: AudioContext, t: number, dauer: number, von: number, bis: number, v: number) {
    if (!this.aus) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(von, t); o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g).connect(this.aus); o.start(t); o.stop(t + dauer + 0.02);
    this.rauschBand(c, t, dauer * 0.5, 110, 1.1, v * 0.5, 'ab');    // Anteil an dumpfem Geräusch
  }
  private rauschBand(c: AudioContext, t: number, dauer: number, mitte: number, q: number, v: number, form: 'an' | 'ab' | 'raute') {
    if (!this.aus || dauer <= 0) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = rauschen(c); s.loop = true; s.playbackRate.value = 1;
    f.type = 'bandpass'; f.frequency.value = mitte; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    if (form === 'an') { g.gain.linearRampToValueAtTime(v, t + dauer * 0.65); g.gain.linearRampToValueAtTime(0.0001, t + dauer); }
    else if (form === 'ab') { g.gain.linearRampToValueAtTime(v, t + dauer * 0.25); g.gain.linearRampToValueAtTime(0.0001, t + dauer); }
    else { g.gain.linearRampToValueAtTime(v, t + dauer * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dauer); }
    s.connect(f).connect(g).connect(this.aus); s.start(t, Math.random() * 2); s.stop(t + dauer + 0.02);
  }
  /** Pfeifendes Geräusch: enge Atemwege, in der Ausatmung am deutlichsten */
  private pfeifen(c: AudioContext, t: number, dauer: number, grund = 430, v = 0.055) {
    if (!this.aus || dauer <= 0) return;
    const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(grund, t); o.frequency.linearRampToValueAtTime(grund * 0.78, t + dauer);
    lfo.frequency.value = 5.5; lg.gain.value = grund * 0.06; lfo.connect(lg).connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = grund * 1.2; f.Q.value = 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dauer * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dauer);
    o.connect(f).connect(g).connect(this.aus); o.start(t); o.stop(t + dauer + 0.02); lfo.start(t); lfo.stop(t + dauer + 0.02);
  }
  /** Knisternde Rasselgeräusche: sich öffnende Alveolen oder Flüssigkeit in den Atemwegen */
  private knistern(c: AudioContext, t: number, v: number) {
    if (!this.aus) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), d = 0.013;
    s.buffer = rauschen(c); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 500; f.Q.value = 2.5;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f).connect(g).connect(this.aus); s.start(t, Math.random() * 2); s.stop(t + d + 0.01);
  }
}
