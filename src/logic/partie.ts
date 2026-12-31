import { BALANCE } from '../config/balance';
import { SECRETS } from '../data/secrets';
import { ZONES, type Zone } from '../data/zones';
import type { Alea } from './alea';
import { Jauge } from './jauge';
import { FORMES, PX, SAUTABLES, couloirsOuverts, demiHauteur, ecart, miroir, obstaclesRangee, type Obstacle, type Parcours } from './obstacles';
import { profondeur, tempsPour, vitesse } from './vitesse';

const { joueur: J, ecran: E, jauge: BJ, couloirs: X, parcours: P, perles: BP, bonus: BB, continuer: BC, titanic: T, convoi: V } = BALANCE;
const PAS_MAX = 1 / 60;

export type Geste = 'gauche' | 'droite' | 'ruee' | 'saut';
export type Bonus = 'bouclier' | 'aimant' | 'turbo' | 'encre';

export interface ObstacleActif {
  def: Obstacle;
  zone: Zone;
  /** Numéro de la rangée. */
  rangee: number;
  /** Position verticale absolue (px depuis la surface). */
  yMonde: number;
  x: number;
  distanceMin: number;
  passe: boolean;
  touche: boolean;
  /** Heure d'arrivée figée d'un convoi. */
  arrivee?: number;
}
export interface Perle { x: number; yMonde: number; valeur: number }
export interface BonusActif { type: Bonus; x: number; yMonde: number }
export interface Rencontre { id: string; metres: number; vue: boolean }

export type Evenement =
  | { type: 'choc' | 'frole' | 'brise' | 'bouclier'; x: number; y: number }
  | { type: 'perle'; x: number; y: number; valeur: number }
  | { type: 'bonus'; bonus: Bonus }
  | { type: 'zone'; zone: Zone }
  | { type: 'saut' }
  | { type: 'rencontre'; id: string }
  | { type: 'finTurbo' }
  | { type: 'attrape' };

export interface OptionsPartie {
  alea: Alea;
  departMetres?: number;
  invincible?: boolean;
  perso?: { choc: number; agilite: number; allonge: number; aimant: number };
  niveaux?: { aimant: number; turbo: number; encre: number; frequence: number };
  /** Remplace les parcours des zones (tests). */
  parcours?: readonly Parcours[];
}

/** Ce qui compte pour les missions et les succès. */
export type Compteur = 'metres' | 'perles' | 'froles' | 'barrieres' | 'convois' | 'bonus' | 'turbos' | 'sansChoc' | 'zones' | 'rencontres' | 'continues' | 'parties';

/** Une partie complète, sans aucun affichage : la scène Phaser ne fait que la dessiner. */
export class Partie {
  t: number;
  defilement: number;
  /** Durée réellement jouée. */
  duree = 0;
  readonly jauge = new Jauge();
  readonly joueur = { x: X[1] as number, y: J.y as number, vx: 0, vy: 0 };
  couloir = 1;
  ruee = 0;
  /** Temps restant en l'air. */
  saut = 0;
  obstacles: ObstacleActif[] = [];
  perlesPosees: Perle[] = [];
  bonusPoses: BonusActif[] = [];
  rencontres: Rencontre[] = [];
  bouclier = false;
  aimant = 0;
  turbo = 0;
  invincibilite = 0;
  chocs = 0;
  terminee = false;
  invincible: boolean;
  readonly compteurs: Record<Compteur, number> = {
    metres: 0, perles: 0, froles: 0, barrieres: 0, convois: 0, bonus: 0, turbos: 0, sansChoc: 0, zones: 1, rencontres: 0, continues: 0, parties: 1,
  };

  private readonly alea: Alea;
  private readonly perso: NonNullable<OptionsPartie['perso']>;
  private readonly niveaux: NonNullable<OptionsPartie['niveaux']>;
  private readonly parcoursImposes: readonly Parcours[] | undefined;
  /** Zones traversées, dans l'ordre, avec leur profondeur d'entrée. */
  private readonly trajet: { zone: Zone; debut: number }[];
  private zoneCourante: Zone;
  private prochainY: number;
  private prochainBonus: number = BB.premier;
  private repos = 0;
  private sautDemande = 0;
  /** Dernière rangée survolée : on ne la heurte plus en retombant. */
  private survolee = -1;
  private recents: string[] = [];
  private rangee = 0;
  private derniereRangee = -1;
  private voie = 1;
  private bas: number;
  private dernierChoc: number;

  constructor(o: OptionsPartie) {
    this.alea = o.alea;
    this.invincible = o.invincible ?? false;
    this.perso = o.perso ?? { choc: 1, agilite: 1, allonge: 0, aimant: 0 };
    this.niveaux = o.niveaux ?? { aimant: 0, turbo: 0, encre: 0, frequence: 0 };
    this.parcoursImposes = o.parcours;
    this.trajet = ZONES.filter((z) => z.debut !== null).map((zone) => ({ zone, debut: zone.debut! }));
    const depart = Math.max(0, o.departMetres ?? 0);
    this.t = tempsPour(depart);
    this.defilement = depart * PX;
    this.dernierChoc = depart;
    this.zoneCourante = this.zoneEn(depart);
    this.prochainY = this.defilement + P.premier;
    this.bas = this.prochainY - 400;
    for (const s of SECRETS) {
      if (typeof s.ou === 'string' || this.alea() > s.chance) continue;
      const { min, max } = s.ou;
      // Quelques essais pour ne pas tomber sur une autre curiosité.
      for (let i = 0; i < 6; i++) {
        const metres = min + this.alea() * (max - min);
        if (s.id !== 'titanic' && (Math.abs(metres - T.metres) < 300 || this.proche(metres))) continue;
        if (metres > depart + 40) this.rencontres.push({ id: s.id, metres, vue: false });
        break;
      }
    }
  }

  get metres(): number {
    return this.defilement / PX;
  }

  get zone(): Zone {
    return this.zoneCourante;
  }

  /** Zone à une profondeur donnée ; prolonge au besoin le trajet sous la croûte, sans répéter deux mondes de suite. */
  zoneEn(metres: number): Zone {
    const I = BALANCE.imaginaires;
    for (;;) {
      const derniere = this.trajet[this.trajet.length - 1]!;
      const fin = derniere.zone.debut === null ? derniere.debut + I.duree : I.debut;
      if (metres < fin) break;
      const choix = ZONES.filter((z) => z.debut === null && z !== derniere.zone);
      const zone = choix[Math.floor(this.alea() * choix.length)]!;
      this.trajet.push({ zone, debut: fin });
      for (const s of SECRETS) if (s.ou === zone.id && this.alea() < s.chance) this.rencontres.push({ id: s.id, metres: fin + 500 + this.alea() * (I.duree - 900), vue: false });
    }
    let zone = this.trajet[0]!.zone;
    for (const e of this.trajet) if (metres >= e.debut) zone = e.zone;
    return zone;
  }

  geste(g: Geste): void {
    if (g === 'gauche') this.couloir = Math.max(0, this.couloir - 1);
    else if (g === 'droite') this.couloir = Math.min(2, this.couloir + 1);
    else if (g === 'ruee') {
      this.ruee = BALANCE.ruee.duree;
      this.saut = this.sautDemande = 0;
    } else if (this.turbo === 0) this.sautDemande = BALANCE.saut.memoire;
  }

  avancer(dt: number): Evenement[] {
    const evenements: Evenement[] = [];
    const pas = Math.max(1, Math.ceil(dt / PAS_MAX - 1e-6));
    for (let i = 0; i < pas && !this.terminee; i++) this.pas(dt / pas, evenements);
    return evenements;
  }

  /** Reprend après une capture : jauge à 60, brève invincibilité, voie dégagée. */
  reprendre(): void {
    this.terminee = false;
    this.jauge.valeur = BC.jauge;
    this.invincibilite = BC.invincibilite;
    this.turbo = this.saut = this.sautDemande = this.ruee = 0;
    this.compteurs.continues++;
    this.degager(BC.degagement);
  }

  /** Part de la vitesse normale à laquelle on descend. */
  get allure(): number {
    const calme = this.metres > T.debut && this.metres < T.fin ? T.allure : 1;
    return this.turbo > 0 ? BB.turbo.facteur * calme : calme;
  }

  private pas(dt: number, evenements: Evenement[]): void {
    this.defilement += (profondeur(this.t + dt) - profondeur(this.t)) * PX * this.allure;
    this.t += dt;
    this.duree += dt;
    this.invincibilite = Math.max(0, this.invincibilite - dt);
    this.aimant = Math.max(0, this.aimant - dt);
    if (this.turbo > 0) {
      this.turbo = Math.max(0, this.turbo - dt);
      if (this.turbo === 0) {
        this.degager(BB.turbo.repit * vitesse(this.t) * PX);
        evenements.push({ type: 'finTurbo' });
      }
    }
    this.jauge.avancer(dt);
    this.deplacer(dt, evenements);
    this.generer(dt);
    this.ramasser(dt, evenements);
    this.collisions(evenements);

    const c = this.compteurs;
    c.metres = this.metres;
    c.sansChoc = Math.max(c.sansChoc, this.metres - this.dernierChoc);
    const zone = this.zoneEn(this.metres);
    if (zone !== this.zoneCourante) {
      this.zoneCourante = zone;
      c.zones++;
      evenements.push({ type: 'zone', zone });
    }
    for (const r of this.rencontres) {
      if (r.vue || this.metres < r.metres) continue;
      r.vue = true;
      c.rencontres++;
      evenements.push({ type: 'rencontre', id: r.id });
    }
  }

  private deplacer(dt: number, evenements: Evenement[]): void {
    const { ruee: R, saut: S } = BALANCE;
    const p = this.joueur;
    this.ruee = Math.max(0, this.ruee - dt);
    this.repos = Math.max(0, this.repos - dt);
    if (this.saut > 0) {
      this.saut = Math.max(0, this.saut - dt);
      if (this.saut === 0) this.repos = S.repos;
    }
    if (this.sautDemande > 0 && this.saut === 0 && this.repos === 0) {
      this.saut = S.duree;
      this.sautDemande = this.ruee = 0;
      evenements.push({ type: 'saut' });
    }
    this.sautDemande = Math.max(0, this.sautDemande - dt);
    const reste = X[this.couloir]! - p.x;
    const pas = Math.min(Math.abs(reste), J.lateral * this.perso.agilite * dt) * Math.sign(reste);
    p.x += pas;
    p.vx = pas / dt;
    const cible = J.y + (this.ruee > 0 ? R.avancee : 0);
    const avant = p.y;
    p.y += (cible - p.y) * (1 - Math.exp(-(this.ruee > 0 ? R.taux : S.retour) * dt));
    p.vy = (p.y - avant) / dt;
  }

  private generer(dt: number): void {
    this.prochainBonus -= dt;
    while (this.prochainY < this.defilement + P.horizon) {
      const metres = this.prochainY / PX;
      const zone = this.zoneEn(metres);
      const v = vitesse(this.t + 3) * PX;
      const niveau = P.paliers.filter((p) => metres >= p).length;
      const permis = (this.parcoursImposes ?? zone.parcours).filter((p) => p.difficulte <= niveau);
      const nouveaux = permis.filter((p) => !this.recents.includes(p.id));
      const parcours = this.tirer(nouveaux.length > 0 ? nouveaux : permis, niveau);
      this.recents = [...this.recents, parcours.id].slice(-3);
      const avancee = Math.min(1, metres / P.intervalle.profondeurFin);
      const espace = (P.intervalle.debut + (P.intervalle.fin - P.intervalle.debut) * avancee) * v;
      const inverse = this.alea() < 0.5;
      const filon = this.alea() < BP.chance;
      for (const ligne of parcours.rangees) this.poserRangee(inverse ? miroir(ligne) : ligne, zone, espace, filon);
      this.prochainY += P.pause * v;
      if (this.zoneEn(this.prochainY / PX) !== zone) this.prochainY += P.pauseZone * v;
    }
  }

  /** Pose une rangée, puis le fil de perles qui mène à l'un de ses couloirs ouverts. */
  private poserRangee(ligne: string, zone: Zone, espace: number, filon: boolean): void {
    const defs = obstaclesRangee(ligne, this.alea);
    const demi = Math.max(0, ...defs.map((d) => demiHauteur(FORMES[d.genre])));
    // Rien devant le Titanic.
    if (this.prochainY + 2 * demi > T.debut * PX && this.prochainY < T.fin * PX) {
      this.prochainY = T.fin * PX;
      this.bas = this.prochainY - 200;
    }
    const yMonde = this.prochainY + demi;
    this.rangee++;
    for (const def of defs) this.obstacles.push({ def, zone, rangee: this.rangee, yMonde, x: def.x, distanceMin: Infinity, passe: false, touche: false });

    const ouverts = couloirsOuverts(ligne).filter((c) => Math.abs(c - this.voie) < 2 || couloirsOuverts(ligne).length === 1);
    const voie = ouverts[Math.floor(this.alea() * ouverts.length)] ?? this.voie;
    const haut = this.bas + 50;
    const fin = this.prochainY - 50;
    const de = X[this.voie]!;
    const vers = X[voie]!;
    if (filon) {
      const n = Math.floor((fin - haut) / BP.espacement);
      for (let i = 0; i <= n; i++) {
        const k = n > 0 ? i / n : 1;
        const s = Math.min(1, Math.max(0, (k - 0.2) / 0.6));
        this.perlesPosees.push({ x: de + (vers - de) * s * s * (3 - 2 * s), yMonde: haut + i * BP.espacement, valeur: 1 });
      }
    }
    if (ligne[voie] === 'b') this.perlesPosees.push({ x: vers, yMonde: yMonde + demi + 62, valeur: BP.grosse });
    else {
      const bouche = [0, 1, 2].filter((c) => c !== voie && 'rga'.includes(ligne[c]!));
      if (bouche.length > 0 && this.alea() < BP.risque) this.perlesPosees.push({ x: X[bouche[0]!]!, yMonde: this.prochainY - 95, valeur: BP.grosse });
    }
    if (this.prochainBonus <= 0 && fin - haut > 90) {
      this.prochainBonus = BB.intervalle * (1 - BB.parNiveau * this.niveaux.frequence) * (0.8 + this.alea() * 0.4);
      const y = (haut + fin) / 2;
      this.perlesPosees = this.perlesPosees.filter((q) => Math.abs(q.yMonde - y) > 60);
      this.bonusPoses.push({ type: this.tirerBonus(), x: (de + vers) / 2, yMonde: y });
    }
    this.voie = voie;
    this.bas = yMonde + demi;
    this.prochainY = this.bas + espace;
  }

  private tirerBonus(): Bonus {
    const types: Bonus[] = ['bouclier', 'aimant', 'turbo', 'encre'];
    // L'encre sort plus souvent quand le prédateur est proche.
    const poids = [this.bouclier ? 0.2 : 1, 1, 1, this.jauge.valeur < 60 ? 2.2 : 0.4];
    let r = this.alea() * poids.reduce((a, b) => a + b, 0);
    return types.find((_, i) => (r -= poids[i]!) <= 0) ?? 'bouclier';
  }

  /** Les parcours proches du niveau courant sortent plus souvent que les faciles. */
  private tirer(candidats: readonly Parcours[], niveau: number): Parcours {
    const poids = candidats.map((m) => 1 / (1 + 1.2 * (niveau - m.difficulte)));
    let r = this.alea() * poids.reduce((a, b) => a + b, 0);
    return candidats.find((_, i) => (r -= poids[i]!) <= 0) ?? candidats[candidats.length - 1]!;
  }

  private proche(metres: number): boolean {
    return this.rencontres.some((r) => Math.abs(r.metres - metres) < BALANCE.ecartRencontres);
  }

  private degager(distance: number): void {
    const y = this.defilement + this.joueur.y;
    // Par rangées entières, pour ne pas laisser un convoi à moitié.
    this.obstacles = this.obstacles.filter((o) => o.yMonde < y - 120 || o.yMonde > y + distance);
  }

  private ramasser(dt: number, evenements: Evenement[]): void {
    const p = this.joueur;
    const y = this.defilement + p.y;
    const rayon = BP.rayon + this.perso.allonge;
    const aimant = Math.max(this.perso.aimant, this.aimant > 0 || this.turbo > 0 ? BB.aimant.rayon : 0);
    const restantes: Perle[] = [];
    for (const q of this.perlesPosees) {
      // Le long cou de la girafe attrape devant elle.
      const dx = p.x - q.x;
      const dy = y + this.perso.allonge * 1.6 - q.yMonde;
      const d = Math.hypot(dx, dy);
      if (d < rayon) {
        this.compteurs.perles += q.valeur;
        evenements.push({ type: 'perle', x: q.x, y: q.yMonde - this.defilement, valeur: q.valeur });
        continue;
      }
      if (d < aimant) {
        const pas = Math.min(d, (BP.vitesseAimant + this.turbo * 600) * dt);
        q.x += (dx / d) * pas;
        q.yMonde += (dy / d) * pas;
      }
      if (q.yMonde > this.defilement - 60) restantes.push(q);
    }
    this.perlesPosees = restantes;
    this.bonusPoses = this.bonusPoses.filter((b) => {
      if (Math.hypot(b.x - p.x, b.yMonde - y) > rayon + 14) return b.yMonde > this.defilement - 80;
      this.activer(b.type);
      evenements.push({ type: 'bonus', bonus: b.type });
      return false;
    });
  }

  activer(type: Bonus): void {
    const n = this.niveaux;
    this.compteurs.bonus++;
    if (type === 'bouclier') this.bouclier = true;
    else if (type === 'aimant') this.aimant = BB.aimant.duree + BB.aimant.parNiveau * n.aimant;
    else if (type === 'turbo') {
      this.turbo = BB.turbo.duree + BB.turbo.parNiveau * n.turbo;
      this.saut = this.sautDemande = 0;
      this.compteurs.turbos++;
    } else this.jauge.ajouter(BB.encre.jauge + BB.encre.parNiveau * n.encre);
  }

  private placer(o: ObstacleActif): number {
    const { convoi, mouvement: m, x } = o.def;
    if (m) return x + m.amplitude * Math.sin((2 * Math.PI * this.t) / m.periode + m.phase);
    if (!convoi) return x;
    const reste = o.arrivee === undefined ? (o.yMonde - this.defilement - J.y) / (vitesse(this.t) * PX) : o.arrivee - this.t;
    if (o.arrivee === undefined && reste <= V.verrou) o.arrivee = this.t + reste;
    // Quand le joueur arrive, la file est centrée et barre les trois couloirs.
    const place = E.largeur / 2 + (convoi.rang - (V.poissons - 1) / 2) * V.espacement - reste * V.vitesse;
    return convoi.sens > 0 ? place : E.largeur - place;
  }

  private collisions(evenements: Evenement[]): void {
    const p = this.joueur;
    const yJoueur = this.defilement + p.y;
    const casses = new Set<ObstacleActif>();
    for (const o of this.obstacles) {
      o.x = this.placer(o);
      if (o.passe) continue;
      const forme = FORMES[o.def.genre];
      const d = ecart(forme, o.x, o.yMonde, p.x, yJoueur, J.demiLargeur, J.demiHauteur);
      o.distanceMin = Math.min(o.distanceMin, d);
      if (d <= 0) {
        const barriere = o.def.genre === 'fissure';
        if (this.turbo > 0 || (barriere && this.ruee > 0)) {
          casses.add(o);
          this.derniereRangee = o.rangee;
          if (barriere) this.compteurs.barrieres++;
          evenements.push({ type: 'brise', x: o.x, y: o.yMonde - this.defilement });
        } else if (SAUTABLES.has(o.def.genre) && (this.saut > 0 || this.survolee === o.rangee)) this.survolee = o.rangee;
        else if (!this.invincible && this.invincibilite === 0) {
          this.choc(o, evenements);
          if (this.terminee) return;
        } else o.touche = true;
      } else if (o.yMonde + demiHauteur(forme) < yJoueur - J.demiHauteur) {
        o.passe = true;
        if (o.touche) continue;
        if (o.def.convoi?.rang === 0 && this.derniereRangee !== o.rangee) this.compteurs.convois++;
        // Un seul frôlement par rangée, et seulement si on l'a évitée au dernier moment.
        if (o.distanceMin <= BALANCE.distanceFrole && o.rangee !== this.derniereRangee && this.turbo === 0) {
          this.derniereRangee = o.rangee;
          this.compteurs.froles++;
          this.jauge.ajouter(BJ.frole);
          evenements.push({ type: 'frole', x: p.x, y: p.y });
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => !casses.has(o) && o.yMonde > this.defilement - 200);
  }

  private choc(o: ObstacleActif, evenements: Evenement[]): void {
    const p = this.joueur;
    o.touche = true;
    this.derniereRangee = o.rangee;
    this.invincibilite = BJ.invincibilite;
    if (this.bouclier) {
      this.bouclier = false;
      evenements.push({ type: 'bouclier', x: p.x, y: p.y });
      return;
    }
    this.chocs++;
    this.dernierChoc = this.metres;
    this.jauge.choc(this.perso.choc);
    evenements.push({ type: 'choc', x: p.x, y: p.y + J.demiHauteur });
    if (this.jauge.attrape) {
      this.terminee = true;
      evenements.push({ type: 'attrape' });
    }
  }
}
