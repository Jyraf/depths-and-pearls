import { BALANCE } from '../config/balance';
import type { ZoneId } from '../data/zones';
import { PARTITIONS, type Partition } from './partitions';

export type Effet = 'perle' | 'grossePerle' | 'choc' | 'bouclier' | 'frole' | 'brise' | 'bonus' | 'turbo' | 'finTurbo' | 'encre' | 'ruee' | 'frein' | 'couloir'
  | 'attrape' | 'croque' | 'zone' | 'decouverte' | 'clic' | 'achat' | 'refus' | 'compte' | 'record';
type Couche = 'calme' | 'rythme' | 'panique';
interface Reglages { musique: number; sons: number; muet: boolean }

const AVANCE = 0.16;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/**
 * Musique et bruitages entièrement synthétisés.
 * Trois couches jouées en même temps, toujours synchrones ; seule leur intensité suit la jauge.
 */
export class Son {
  private ctx: AudioContext | null = null;
  private maitre!: GainNode;
  private musique!: GainNode;
  private etouffoir!: BiquadFilterNode;
  private sons!: GainNode;
  private echo!: GainNode;
  private couches!: Record<Couche, GainNode>;
  private bruit!: AudioBuffer;
  private partition: Partition = PARTITIONS.recif;
  private suivante: Partition = PARTITIONS.recif;
  private pas = 0;
  private prochain = 0;
  private suspendu = false;
  private enJeu = false;
  private serie = 0;
  private dernierePerle = 0;

  constructor(private readonly reglages: Reglages) {}

  /** À appeler pendant un geste de l'utilisateur : les navigateurs l'exigent. */
  demarrer(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const c = new AudioContext({ latencyHint: 'interactive' });
    this.ctx = c;
    const gain = (vers: AudioNode, valeur = 1): GainNode => {
      const g = c.createGain();
      g.gain.value = valeur;
      g.connect(vers);
      return g;
    };
    const limiteur = c.createDynamicsCompressor();
    limiteur.threshold.value = -14;
    limiteur.ratio.value = 6;
    limiteur.connect(c.destination);
    this.maitre = gain(limiteur, 0);
    this.sons = gain(this.maitre);
    this.etouffoir = c.createBiquadFilter();
    this.etouffoir.frequency.value = 900;
    this.etouffoir.connect(this.maitre);
    this.musique = gain(this.etouffoir);
    this.couches = { calme: gain(this.musique, 0.9), rythme: gain(this.musique, 0), panique: gain(this.musique, 0) };
    // Écho de caverne partagé par les arpèges et les mélodies.
    const delai = c.createDelay(1);
    delai.delayTime.value = 0.36;
    const retour = gain(delai, 0.42);
    delai.connect(retour);
    delai.connect(gain(this.musique, 0.5));
    this.echo = gain(delai);
    this.bruit = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.prochain = c.currentTime + 0.1;
    this.regler();
    this.ambiance(this.enJeu);
    window.setInterval(() => this.planifier(), 40);
  }

  /** Relit les volumes. */
  regler(): void {
    if (!this.ctx) return;
    const { musique, sons, muet } = this.reglages;
    this.glisser(this.maitre.gain, muet ? 0 : 0.85, 0.1);
    this.glisser(this.musique.gain, musique ** 1.6 * 1.3, 0.1);
    this.glisser(this.sons.gain, sons ** 1.6, 0.1);
  }

  /** Plein son en plongée, étouffé dans les menus et en pause. */
  ambiance(enJeu: boolean): void {
    this.enJeu = enJeu;
    if (this.ctx) this.glisser(this.etouffoir.frequency, enJeu ? 16000 : 900, 0.5);
  }

  /** Coupe tout quand l'onglet est caché. */
  veiller(visible: boolean): void {
    if (this.ctx) void (visible ? this.ctx.resume() : this.ctx.suspend());
  }

  zone(id: ZoneId): void {
    this.suivante = PARTITIONS[id];
  }

  /** `suspendu` : devant le Titanic, il ne reste que les nappes et quelques cloches. */
  intensite(jauge: number, turbo: boolean, suspendu: boolean): void {
    if (!this.ctx) return;
    this.suspendu = suspendu;
    const { seuilVisible, seuilPanique } = BALANCE.jauge;
    const rythme = suspendu ? 0 : jauge < seuilVisible || turbo ? 0.9 : 0;
    const panique = suspendu ? 0 : jauge < seuilPanique ? 0.85 : 0;
    this.glisser(this.couches.rythme.gain, rythme, 0.45);
    this.glisser(this.couches.panique.gain, panique, 0.45);
    this.glisser(this.couches.calme.gain, panique ? 0.6 : 0.9, 0.6);
  }

  private glisser(p: AudioParam, valeur: number, duree: number): void {
    p.setTargetAtTime(valeur, this.ctx!.currentTime, duree);
  }

  /* ---------------------------------------------------------------- Musique */

  private planifier(): void {
    const c = this.ctx!;
    if (c.state !== 'running') return;
    // Après une longue pause de l'onglet, on repart du présent.
    if (this.prochain < c.currentTime - 0.2) this.prochain = c.currentTime + 0.05;
    while (this.prochain < c.currentTime + AVANCE) {
      this.jouerPas(this.prochain);
      this.prochain += 60 / this.partition.bpm / 4;
      this.pas = (this.pas + 1) % 128;
    }
  }

  private jouerPas(t: number): void {
    const s = this.pas % 16;
    // On ne change de zone qu'au début d'une mesure.
    if (s === 0) this.partition = this.suivante;
    const p = this.partition;
    const double = 60 / p.bpm / 4;
    const mesure = Math.floor(this.pas / 16);
    const accord = p.accords[mesure % p.accords.length]!;
    const { calme, rythme, panique } = this.couches;

    if (s === 0) for (const n of accord.slice(0, 3)) for (const ecart of [-6, 6]) this.note(calme, t, hz(p.racine + 12 + n), double * 17, 0.032, 'sawtooth', { attaque: 0.5, chute: 0.8, filtre: p.clarte * (this.suspendu ? 0.45 : 0.6), detune: ecart });
    if (this.suspendu) {
      if (s === 0 || (s === 10 && mesure % 2)) this.note(this.echo, t, hz(p.racine + 36 + accord[(mesure + s) % 4]!), 2.4, 0.09, 'sine', { attaque: 0.01, chute: 2.2 });
      return;
    }
    const degre = p.arpege[s]!;
    if (degre >= 0) {
      const f = hz(p.racine + 24 + accord[degre]!);
      const v = s % 4 === 0 ? 0.052 : 0.036;
      const ouverture = p.clarte * (1.2 + 0.8 * Math.sin(this.pas / 20));
      this.note(calme, t, f, double * 1.3, p.timbre === 'triangle' ? v * 1.7 : v, p.timbre, { filtre: ouverture });
      if (s % 2 === 0) this.note(this.echo, t, f, double, 0.02, p.timbre, { filtre: ouverture });
    }
    const audible = (g: GainNode): boolean => g.gain.value > 0.01;
    if (audible(rythme)) {
      const octave = s % 4 === 2 ? 12 : 0;
      if (s % 2 === 0) this.note(rythme, t, hz(p.racine - 12 + accord[0]! + octave), double * 1.8, 0.2, 'sawtooth', { filtre: 420, chute: 0.06 });
      if (p.caisse.includes(s)) this.frappe(rythme, t, 150, 44, 0.24, 0.62);
      if (p.claire.includes(s)) this.souffle(rythme, t, 0.17, 0.26, 1900, 'bandpass');
      if (s % 2 === 0) this.souffle(rythme, t, s % 4 === 2 ? 0.09 : 0.035, 0.07, 8000, 'highpass');
    }
    if (audible(panique)) {
      const m = s % 2 === 0 ? p.melodie[(this.pas % 32) / 2] : null;
      if (typeof m === 'number') {
        const f = hz(p.racine + 24 + m);
        this.note(panique, t, f, double * 3, 0.075, 'sawtooth', { filtre: 3200, detune: 8 });
        this.note(this.echo, t, f, double * 2, 0.035, 'square', { filtre: 2400 });
      }
      this.note(panique, t, hz(p.racine + accord[s % 4 === 3 ? 2 : 0]!), double * 0.8, 0.06, 'square', { filtre: 900 });
      this.souffle(panique, t, 0.03, 0.04, 9500, 'highpass');
      // Le cœur, deux coups par temps fort.
      if (s % 8 === 0) this.frappe(panique, t, 72, 40, 0.2, 0.7);
      if (s % 8 === 2) this.frappe(panique, t, 62, 36, 0.24, 0.5);
    }
  }

  /* -------------------------------------------------------------- Bruitages */

  effet(nom: Effet): void {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const s = this.sons;
    const suite = (notes: number[], ecart: number, duree: number, v: number, type: OscillatorType = 'triangle'): void => notes.forEach((n, i) => this.note(s, t + i * ecart, hz(n), duree, v, type));
    switch (nom) {
      case 'perle': {
        // Une file de perles monte la gamme.
        this.serie = t - this.dernierePerle < 0.5 ? Math.min(this.serie + 1, 14) : 0;
        this.dernierePerle = t;
        const n = 79 + [0, 2, 4, 7, 9][this.serie % 5]! + 12 * Math.floor(this.serie / 5) - 7;
        this.note(s, t, hz(n), 0.12, 0.11, 'sine');
        this.note(s, t, hz(n + 12), 0.06, 0.04, 'triangle');
        break;
      }
      case 'grossePerle': suite([79, 84, 88, 91], 0.045, 0.2, 0.13); break;
      case 'choc':
        this.frappe(s, t, 190, 38, 0.38, 0.85);
        this.souffle(s, t, 0.4, 0.3, 700, 'lowpass');
        break;
      case 'bouclier':
        this.balayage(s, t, 900, 180, 0.3, 0.25, 'sine');
        this.souffle(s, t, 0.2, 0.2, 3000, 'highpass');
        break;
      case 'frole':
        this.souffle(s, t, 0.22, 0.18, 2600, 'bandpass');
        suite([86, 93], 0.05, 0.12, 0.08);
        break;
      case 'brise':
        this.souffle(s, t, 0.42, 0.24, 1200, 'lowpass');
        this.frappe(s, t, 260, 60, 0.2, 0.5);
        suite([72, 79], 0.03, 0.1, 0.06, 'square');
        break;
      case 'bonus': suite([72, 76, 79, 84], 0.06, 0.22, 0.13); break;
      case 'turbo':
        this.balayage(s, t, 110, 880, 0.7, 0.2, 'sawtooth');
        this.souffle(s, t, 0.25, 0.8, 1800, 'bandpass');
        break;
      case 'finTurbo': this.balayage(s, t, 660, 160, 0.4, 0.12, 'sawtooth'); break;
      case 'encre':
        for (let i = 0; i < 3; i++) this.balayage(s, t + i * 0.16, 1250 - i * 180, 1150 - i * 180, 0.4, 0.16 - i * 0.04, 'sine');
        break;
      case 'ruee': this.souffle(s, t, 0.26, 0.24, 1100, 'bandpass'); break;
      case 'frein':
        this.souffle(s, t, 0.16, 0.3, 500, 'bandpass');
        this.balayage(s, t, 300, 190, 0.18, 0.08, 'sine');
        break;
      case 'couloir': this.souffle(s, t, 0.09, 0.12, 1700, 'bandpass'); break;
      case 'attrape':
        this.balayage(s, t, 420, 50, 0.8, 0.3, 'sawtooth');
        this.frappe(s, t + 0.32, 120, 30, 0.5, 0.95);
        break;
      case 'croque':
        this.souffle(s, t, 0.5, 0.16, 900, 'lowpass');
        this.souffle(s, t + 0.13, 0.4, 0.14, 700, 'lowpass');
        break;
      case 'zone': suite([57, 64, 69, 76], 0.11, 0.9, 0.12); break;
      case 'decouverte': suite([76, 83, 88, 95], 0.09, 0.4, 0.1, 'sine'); break;
      case 'clic': this.note(s, t, hz(84), 0.05, 0.08, 'triangle'); break;
      case 'achat': suite([72, 79, 84, 91], 0.07, 0.25, 0.13); break;
      case 'refus': suite([55, 51], 0.1, 0.14, 0.1, 'square'); break;
      case 'compte': this.note(s, t, hz(69), 0.12, 0.14, 'square', { filtre: 1500 }); break;
      case 'record': suite([72, 76, 79, 84, 88, 91], 0.09, 0.4, 0.13); break;
    }
  }

  /* ------------------------------------------------------------- Synthèse */

  private note(vers: AudioNode, t: number, f: number, duree: number, volume: number, type: OscillatorType, o: { attaque?: number; chute?: number; filtre?: number; detune?: number } = {}): void {
    const c = this.ctx!;
    const { attaque = 0.006, chute = duree * 0.6 } = o;
    const source = c.createOscillator();
    source.type = type;
    source.frequency.value = f;
    source.detune.value = o.detune ?? 0;
    const g = c.createGain();
    const fin = t + duree + chute;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + attaque);
    g.gain.setValueAtTime(volume, Math.max(t + attaque, t + duree - chute));
    g.gain.exponentialRampToValueAtTime(0.0001, fin);
    if (o.filtre) {
      const filtre = c.createBiquadFilter();
      filtre.frequency.value = o.filtre;
      filtre.Q.value = 1.5;
      source.connect(filtre).connect(g);
    } else source.connect(g);
    g.connect(vers);
    source.start(t);
    source.stop(fin);
  }

  private balayage(vers: AudioNode, t: number, de: number, a: number, duree: number, volume: number, type: OscillatorType): void {
    const c = this.ctx!;
    const source = c.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(de, t);
    source.frequency.exponentialRampToValueAtTime(a, t + duree);
    const g = c.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    source.connect(g).connect(vers);
    source.start(t);
    source.stop(t + duree);
  }

  private frappe(vers: AudioNode, t: number, de: number, a: number, duree: number, volume: number): void {
    this.balayage(vers, t, de, a, duree, volume, 'sine');
  }

  private souffle(vers: AudioNode, t: number, volume: number, duree: number, f: number, type: BiquadFilterType): void {
    const c = this.ctx!;
    const source = c.createBufferSource();
    source.buffer = this.bruit;
    const filtre = c.createBiquadFilter();
    filtre.type = type;
    filtre.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    source.connect(filtre).connect(g).connect(vers);
    source.start(t, Math.random() * 0.5, duree + 0.05);
  }
}
