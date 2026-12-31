import Phaser from 'phaser';
import type { Son } from '../audio/son';
import { BALANCE } from '../config/balance';
import { personnage } from '../data/personnages';
import { SECRETS } from '../data/secrets';
import type { ZoneId } from '../data/zones';
import { Commandes } from '../input/commandes';
import { FORMES } from '../logic/obstacles';
import { Partie, type Bonus, type Evenement, type Geste, type ObstacleActif } from '../logic/partie';
import { prixContinuer, terminer } from '../logic/progression';
import { enregistrer, type Sauvegarde } from '../logic/sauvegarde';
import { CLASSEMENT_ACTIF, mettreEnAttente } from '../net/classement';
import { Nageur, Predateur } from '../render/creatures';
import { Decor } from '../render/decor';
import { COMMUN, Magasin, SECRETS_IMG, ZOOM, grille, planZone, plancheZone } from '../render/images';
import type { Debug } from '../ui/debug';
import type { Interface } from '../ui/interface';
import { dessinerTexte } from '../ui/texte';

const { ecran: E, joueur: J, jauge: BJ, couloirs: X, pxParMetre: PX, titanic: T } = BALANCE;
const DUREE_CAPTURE = 0.85;
const CACHE = -90;

type Etat = 'titre' | 'jeu' | 'pause' | 'capture' | 'offre' | 'fin';
type Image = Phaser.GameObjects.Image;

export interface Contexte {
  zone: HTMLElement;
  ui: Interface;
  son: Son;
  sauvegarde: Sauvegarde;
  debug: Debug | null;
}

/** Images recyclées, une par élément présent à l'écran. */
class Troupe<T> {
  private readonly actives = new Map<T, Image>();
  private readonly libres: Image[] = [];

  constructor(private readonly creer: () => Image) {}

  montrer(elements: Iterable<T>, placer: (e: T, image: Image) => void): void {
    const presents = new Set(elements);
    for (const [e, image] of this.actives) {
      if (presents.has(e)) continue;
      this.libres.push(image.setVisible(false));
      this.actives.delete(e);
    }
    for (const e of presents) {
      let image = this.actives.get(e);
      if (!image) this.actives.set(e, (image = (this.libres.pop() ?? this.creer()).setVisible(true)));
      placer(e, image);
    }
  }
}

export class SceneJeu extends Phaser.Scene {
  private etat: Etat = 'titre';
  private partie!: Partie;
  private commandes!: Commandes;
  private magasin!: Magasin;
  private horloge = 0;
  private defilementDecor = 0;
  private reprise = 1;
  private capture = 0;
  private compte = 0;
  private intro = 0;
  private prevoir = 0;
  /** Perles de la plongée déjà versées dans la réserve. */
  private versees = 0;
  private trouvailles: string[] = [];
  private consigneVue: { geste: 'ruee' | 'frein'; y: number } | null = null;
  private trace = 0;

  private decor!: Decor;
  private vignette!: Image;
  private nageur!: Nageur;
  private predateur!: Predateur;
  private releve = 0;
  private museau = CACHE;
  /** Orientation du nageur en radians : 0 = tête à droite, π/2 = tête en bas. */
  private cap = Math.PI / 2;
  private cote: 1 | -1 = 1;
  private filets: Image[] = [];
  private bulles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private eclats!: Phaser.GameObjects.Particles.ParticleEmitter;
  private boites!: Phaser.GameObjects.Graphics;
  private obstacles!: Troupe<ObstacleActif>;
  private perles!: Troupe<object>;
  private bonus!: Troupe<object>;
  private curiosites!: Troupe<object>;

  constructor(private readonly ctx: Contexte) {
    super('jeu');
  }

  preload(): void {
    this.magasin = new Magasin(this);
    this.magasin.precharger();
  }

  create(): void {
    const { ui, zone, son } = this.ctx;
    this.cameras.main.setOrigin(0, 0).setZoom(1 / ZOOM);
    this.magasin.preparer();
    this.decor = new Decor(this, this.magasin);
    this.creerActeurs();
    this.partie = this.nouvellePartie();
    void this.habiller();

    const arret = new AbortController();
    this.commandes = new Commandes(zone, (g) => this.geste(g), arret.signal);
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' || (e.code === 'KeyP' && !(e.target instanceof HTMLInputElement))) {
        if (!ui.fermerPanneau()) this.basculerPause();
      }
      // Un bouton qui a le focus gère lui-même Entrée et Espace.
      if ((e.code === 'Enter' || e.code === 'Space') && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement) && !ui.panneauOuvert) {
        if (this.etat === 'pause') this.basculerPause();
        else if (this.etat === 'titre' || this.etat === 'fin') this.commencer();
      }
    }, { signal: arret.signal });
    const perteFocus = (): void => {
      if (this.etat === 'jeu') this.basculerPause();
    };
    window.addEventListener('blur', perteFocus, { signal: arret.signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) perteFocus();
      son.veiller(!document.hidden);
    }, { signal: arret.signal });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => arret.abort());

    ui.surJouer = () => this.commencer();
    ui.surPause = () => this.basculerPause();
    ui.surContinuer = (oui) => (oui ? this.continuer() : this.finir());
    ui.surAbandon = () => {
      if (this.etat === 'pause') this.finir();
    };
    ui.surTenue = () => void this.habiller();
    ui.surAccueil = () => {
      this.etat = 'titre';
      this.decor.changer('recif', true);
      ui.montrerTitre();
    };
    ui.montrerTitre();
  }

  override update(_temps: number, delta: number): void {
    // Au-delà de 100 ms (onglet figé), on ralentit plutôt que de sauter dans un obstacle.
    const dt = Math.min(delta, 100) / 1000;
    if (this.etat === 'pause') return;
    if (this.etat === 'offre') {
      const avant = Math.ceil(this.compte);
      this.compte -= dt;
      if (Math.ceil(this.compte) !== avant && this.compte > 0) this.ctx.son.effet('compte');
      this.ctx.ui.compter(Math.max(0, this.compte));
      if (this.compte <= 0) this.finir();
      return;
    }
    this.horloge += dt;

    if (this.etat === 'jeu') {
      this.reprise = Math.min(1, this.reprise + dt / 0.8);
      this.intro = Math.max(0, this.intro - dt);
      const p = this.partie;
      if (this.ctx.debug) p.invincible = this.ctx.debug.invincible;
      p.freinTenu = this.commandes.freinTenu;
      const avant = p.defilement;
      const evenements = p.avancer(dt * this.reprise);
      this.defilementDecor += p.defilement - avant;
      for (const e of evenements) this.reagir(e);
      this.ctx.ui.actualiser(p);
      this.ctx.ui.montrerConsigne(this.consigne());
      this.ctx.son.intensite(p.jauge.valeur, p.turbo > 0, p.metres > T.debut - 25 && p.metres < T.fin);
      this.anticiper(dt);
    } else if (this.etat === 'capture') {
      this.capture += dt;
      if (this.capture >= DUREE_CAPTURE) this.apresCapture();
    } else {
      this.defilementDecor += 70 * dt;
    }
    this.dessiner(dt);
    this.ctx.debug?.ips(this.game.loop.actualFps);
  }

  /* ----------------------------------------------------------- Déroulement */

  private nouvellePartie(): Partie {
    const { debug, sauvegarde: s } = this.ctx;
    return new Partie({
      alea: Math.random, departMetres: debug?.depart ?? 0, invincible: debug?.invincible ?? false,
      perso: personnage(s.perso), niveaux: s.niveaux,
    });
  }

  private async habiller(): Promise<void> {
    const { perso, tenues } = this.ctx.sauvegarde;
    const cle = (await this.magasin.perso(perso, tenues[perso].portee)) ?? (await this.magasin.perso('plongeur', 0));
    const s = this.ctx.sauvegarde;
    // Un autre choix a pu être fait pendant le chargement.
    if (cle && s.perso === perso && s.tenues[perso].portee === tenues[perso].portee) this.nageur.habiller(cle, cle.includes('girafe'));
  }

  private commencer(): void {
    if (this.etat !== 'titre' && this.etat !== 'fin') return;
    const { ui, son } = this.ctx;
    son.demarrer();
    this.partie = this.nouvellePartie();
    this.etat = 'jeu';
    this.reprise = 1;
    this.capture = this.versees = this.prevoir = 0;
    this.trouvailles = [];
    this.intro = 1.6;
    this.museau = CACHE;
    this.releve = 0;
    this.cap = Math.PI / 2;
    this.defilementDecor = this.partie.defilement;
    const { id } = this.partie.zone;
    this.decor.changer(id, true);
    this.predateur.changer(this.magasin.zoneAffichable(id));
    void this.habiller();
    this.nageur.replacer();
    this.commandes.relacher();
    this.bulles.start();
    son.zone(id);
    son.ambiance(true);
    ui.montrerJeu();
  }

  private basculerPause(): void {
    const { ui, son } = this.ctx;
    if (this.etat === 'jeu') {
      this.etat = 'pause';
      this.commandes.relacher();
      this.bulles.pause();
      this.eclats.pause();
      son.ambiance(false);
      ui.montrerPause(this.partie.compteurs);
    } else if (this.etat === 'pause') {
      this.etat = 'jeu';
      // Redémarrage progressif, le temps de reprendre ses repères.
      this.reprise = 0.15;
      this.bulles.resume();
      this.eclats.resume();
      son.demarrer();
      son.ambiance(true);
      ui.montrerJeu();
    }
  }

  /** Verse les perles ramassées depuis le dernier passage. */
  private verser(): void {
    if (this.ctx.debug) return;
    this.ctx.sauvegarde.perles += this.partie.compteurs.perles - this.versees;
    this.versees = this.partie.compteurs.perles;
    enregistrer(this.ctx.sauvegarde);
  }

  /** Croqué : si la réserve le permet, une seconde chance contre des perles. */
  private apresCapture(): void {
    this.verser();
    const prix = prixContinuer(this.partie.compteurs.continues);
    const { sauvegarde: s, ui, son, debug } = this.ctx;
    if (s.perles < prix && !debug) return this.finir();
    this.etat = 'offre';
    this.compte = BALANCE.continuer.delai;
    son.ambiance(false);
    ui.montrerOffre(prix, s.perles);
  }

  private continuer(): void {
    if (this.etat !== 'offre') return;
    const { sauvegarde: s, ui, son, debug } = this.ctx;
    const prix = prixContinuer(this.partie.compteurs.continues);
    if (!debug) {
      if (s.perles < prix) return;
      s.perles -= prix;
      enregistrer(s);
    }
    this.partie.reprendre();
    this.etat = 'jeu';
    this.reprise = 0.15;
    this.commandes.relacher();
    this.bulles.start();
    this.nageur.replacer();
    this.onde(this.partie.joueur.x, this.partie.joueur.y);
    son.demarrer();
    son.effet('encre');
    son.ambiance(true);
    ui.montrerJeu();
  }

  private finir(): void {
    const { sauvegarde: s, ui, son, debug } = this.ctx;
    this.verser();
    this.etat = 'fin';
    this.bulles.stop();
    const c = this.partie.compteurs;
    const metres = Math.floor(this.partie.metres);
    const nouveau = metres > s.record && !debug;
    let gains = { missions: [], succes: [] } as ReturnType<typeof terminer>;
    if (!debug) {
      if (nouveau) s.record = metres;
      gains = terminer(s, c);
      enregistrer(s);
      if (CLASSEMENT_ACTIF && metres > 0) mettreEnAttente(s, { metres, duree: Math.max(1, Math.floor(this.partie.duree)), perles: c.perles, continues: c.continues });
    }
    son.ambiance(false);
    son.intensite(BJ.max, false, false);
    if (nouveau) son.effet('record');
    ui.montrerFin({ metres, nouveau, predateur: this.partie.terminee ? this.partie.zone.predateur : null, perles: c.perles, gains, trouvailles: this.trouvailles });
  }

  /** Charge la zone suivante avant d'y arriver, et libère les anciennes. */
  private anticiper(dt: number): void {
    this.prevoir -= dt;
    if (this.prevoir > 0) return;
    this.prevoir = 1;
    const p = this.partie;
    const ici = p.zone.id;
    const suite = p.zoneEn(p.metres + 900).id;
    const gardees: Set<ZoneId> = this.decor.visibles;
    for (const id of [ici, suite, this.predateur.zoneId]) gardees.add(id);
    for (const o of p.obstacles) gardees.add(o.zone.id);
    this.magasin.liberer(gardees);
    void this.magasin.zone(ici).then(() => this.magasin.zone(suite));
  }

  /** Rappelle les gestes spéciaux aux deux premières rangées qui les demandent. */
  private consigne(): string | null {
    const p = this.partie;
    const { appris } = this.ctx.sauvegarde;
    if (p.turbo > 0) return null;
    for (const o of p.obstacles) {
      const y = o.yMonde - p.defilement;
      if (o.passe || y < p.joueur.y || y > E.hauteur - 60) continue;
      const geste = o.def.genre === 'fissure' ? 'ruee' : o.def.convoi ? 'frein' : null;
      if (!geste) continue;
      if (this.consigneVue?.y !== o.yMonde) {
        if (appris[geste] >= 2) return null;
        appris[geste]++;
        this.consigneVue = { geste, y: o.yMonde };
      }
      return geste === 'ruee' ? 'Bas : ruée !' : 'Haut : frein !';
    }
    return null;
  }

  private geste(g: Geste): void {
    if (this.etat !== 'jeu') return;
    const p = this.partie;
    const avant = p.couloir;
    p.geste(g);
    if (g === 'ruee') this.ctx.son.effet('ruee');
    else if (g === 'frein') {
      if (p.frein > 0) this.ctx.son.effet('frein');
    } else if (p.couloir !== avant) this.ctx.son.effet('couloir');
  }

  /* -------------------------------------------------------------- Réactions */

  private reagir(e: Evenement): void {
    const { ui, son, sauvegarde: s } = this.ctx;
    const doux = s.options.effetsReduits;
    switch (e.type) {
      case 'choc':
        son.effet('choc');
        this.eclats.explode(doux ? 6 : 18, e.x, e.y);
        if (!doux) {
          this.cameras.main.shake(220, 0.012);
          this.cameras.main.flash(110, 255, 110, 80);
          if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
        }
        ui.secouerJauge();
        break;
      case 'bouclier':
        son.effet('bouclier');
        this.onde(e.x, e.y);
        break;
      case 'frole':
        son.effet('frole');
        this.eclats.explode(5, e.x, e.y);
        this.flotter('Frôlé !', e.x + (e.x > 270 ? -80 : 80), e.y - 10);
        break;
      case 'brise':
        son.effet('brise');
        this.eclats.explode(doux ? 12 : 34, e.x, e.y);
        if (!doux) this.cameras.main.shake(90, 0.006);
        break;
      case 'perle':
        son.effet(e.valeur > 1 ? 'grossePerle' : 'perle');
        this.eclats.explode(e.valeur > 1 ? 9 : 2, e.x, e.y);
        if (e.valeur > 1) this.flotter(`+${e.valeur}`, e.x, e.y - 20, true);
        break;
      case 'bonus':
        this.recevoir(e.bonus);
        break;
      case 'finTurbo':
        son.effet('finTurbo');
        break;
      case 'zone':
        son.zone(e.zone.id);
        son.effet('zone');
        this.decor.changer(e.zone.id, e.zone.debut === null);
        this.releve = 1.4;
        ui.annoncer(e.zone.nom, `Gare ${`à ${e.zone.predateur}`.replace('à le ', 'au ')} !`);
        break;
      case 'rencontre': {
        if (s.carnet.includes(e.id) || this.ctx.debug) break;
        const secret = SECRETS.find((x) => x.id === e.id)!;
        s.carnet.push(e.id);
        this.trouvailles.push(e.id);
        enregistrer(s);
        son.effet('decouverte');
        ui.signaler(`Carnet : ${secret.nom}`);
        break;
      }
      case 'attrape':
        son.effet('attrape');
        this.etat = 'capture';
        this.capture = 0;
        ui.montrerConsigne(null);
        this.bulles.stop();
    }
  }

  private recevoir(bonus: Bonus): void {
    const { son } = this.ctx;
    const { x, y } = this.partie.joueur;
    son.effet(bonus === 'turbo' || bonus === 'encre' ? bonus : 'bonus');
    this.flotter({ bouclier: 'Bouclier', aimant: 'Aimant', turbo: 'Turbo !', encre: 'Sonar !' }[bonus], x, y - 60);
    if (bonus === 'encre') this.onde(x, y);
  }

  private onde(x: number, y: number): void {
    const o = this.add.image(x, y, COMMUN, 'onde').setDepth(32).setScale(0.6);
    this.tweens.add({ targets: o, scale: 9, alpha: { from: 0.9, to: 0 }, duration: 700, ease: 'Cubic.easeOut', onComplete: () => o.destroy() });
  }

  private flotter(texte: string, x: number, y: number, or = false): void {
    const cle = `texte-${texte}`;
    if (!this.textures.exists(cle)) this.textures.addCanvas(cle, dessinerTexte(texte, or ? 15 : 13, or ? ['#fffbd0', '#ffc830'] : ['#ffffff', '#7ff4ff']));
    const t = this.add.image(Phaser.Math.Clamp(x, 90, 450), y, cle).setScale(ZOOM).setDepth(40);
    this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 750, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  /* ----------------------------------------------------------------- Dessin */

  private creerActeurs(): void {
    const sprite = (cle: string, z: number) => () => this.add.image(0, 0, cle).setScale(ZOOM).setDepth(z);
    this.obstacles = new Troupe(sprite(planZone('recif'), 10));
    this.perles = new Troupe(sprite(COMMUN, 12));
    this.bonus = new Troupe(sprite(COMMUN, 13));
    this.curiosites = new Troupe(() => this.add.image(0, 0, SECRETS_IMG).setScale(ZOOM).setDepth(-11).setTint(0xd0dcf4));
    this.bulles = this.add.particles(0, 0, COMMUN, {
      frame: ['bulle0', 'bulle0', 'bulle1'], lifespan: { min: 500, max: 1100 }, frequency: 75, quantity: 1,
      speedY: { min: -330, max: -200 }, speedX: { min: -28, max: 28 },
      scale: ZOOM, alpha: { start: 0.95, end: 0.2 }, emitting: false,
    }).setDepth(9);
    this.eclats = this.add.particles(0, 0, COMMUN, {
      frame: ['eclat', 'grain', 'grain'], lifespan: { min: 250, max: 600 }, speed: { min: 90, max: 360 },
      scale: ZOOM, alpha: { start: 1, end: 0.3 }, tint: [0xffffff, 0xffc46b, 0x7dfff0], emitting: false,
    }).setDepth(30);
    this.nageur = new Nageur(this, 20);
    this.predateur = new Predateur(this).setPosition(270, -400).setDepth(15).setVisible(false);
    // Courant qui dessine la limite des couloirs et donne la vitesse.
    this.filets = Array.from({ length: 28 }, (_, i) => this.add.image((X[i % 2]! + X[(i % 2) + 1]!) / 2, 0, COMMUN, 'grain').setScale(ZOOM, ZOOM * 5).setDepth(-4).setTint(0x9afff4));
    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0).setScale(ZOOM).setDepth(50).setAlpha(0);
    this.boites = this.add.graphics().setDepth(60);
  }

  private dessiner(dt: number): void {
    const p = this.partie;
    const enPlongee = this.etat === 'jeu' || this.etat === 'capture';
    this.decor.actualiser(this.defilementDecor, this.horloge, this.etat === 'titre' ? 0 : p.metres, dt);
    const turbo = p.turbo > 0;
    this.filets.forEach((f, i) => {
      f.setVisible(enPlongee).setAlpha(turbo ? 0.95 : 0.55).setScale(ZOOM, ZOOM * (turbo ? 14 : 5));
      f.y = grille(Phaser.Math.Wrap(Math.floor(i / 2) * 72 - this.defilementDecor, -24, 984));
    });
    this.dessinerParcours(enPlongee);
    this.dessinerNageur(dt, enPlongee);
    this.dessinerPredateur(dt, enPlongee);
    this.dessinerBoites(enPlongee);
  }

  private dessinerParcours(enPlongee: boolean): void {
    const p = this.partie;
    const haut = p.defilement - 220;
    const bas = p.defilement + E.hauteur + 220;
    const visible = (o: { yMonde: number }): boolean => o.yMonde > haut && o.yMonde < bas;
    this.obstacles.montrer(enPlongee ? p.obstacles.filter(visible) : [], (o, image) => this.placerObstacle(o, image));
    this.perles.montrer(enPlongee ? p.perlesPosees.filter(visible) : [], (q, image) => {
      const { x, yMonde, valeur } = q as (typeof p.perlesPosees)[number];
      image.setFrame(`${valeur > 1 ? 'grossePerle' : 'perle'}${Math.floor(this.horloge * 9 + yMonde / 52) % 6}`).setPosition(grille(x), grille(yMonde - p.defilement));
    });
    this.bonus.montrer(enPlongee ? p.bonusPoses.filter(visible) : [], (b, image) => {
      const { type, x, yMonde } = b as (typeof p.bonusPoses)[number];
      image.setFrame(`${type}${Math.floor(this.horloge * 8) % 8}`).setPosition(grille(x), grille(yMonde - p.defilement));
    });
    // Une curiosité est au centre de l'écran quand on atteint sa profondeur, et défile moins vite que les obstacles.
    const ecart = (r: { id: string; metres: number }): number => (r.metres - p.metres) * PX * SECRETS.find((s) => s.id === r.id)!.plan;
    this.curiosites.montrer(this.etat === 'titre' ? [] : p.rencontres.filter((r) => Math.abs(ecart(r)) < 1000), (r, image) => {
      const rencontre = r as (typeof p.rencontres)[number];
      const s = SECRETS.find((x) => x.id === rencontre.id)!;
      image.setFrame(`${s.id}${Math.floor(this.horloge * s.ips) % s.images}`).setPosition(grille(s.x), grille(E.hauteur / 2 + ecart(rencontre)));
    });
  }

  private placerObstacle(o: ObstacleActif, image: Image): void {
    const p = this.partie;
    const zone = this.magasin.zoneAffichable(o.zone.id);
    const { genre, retourne, mouvement, convoi } = o.def;
    const tirage = Math.floor(o.yMonde / 7) + Math.floor(o.def.x / 100);
    let nom: string;
    image.x = grille(o.x);
    image.scaleX = ZOOM;
    if (genre === 'corniche' || genre === 'grande') {
      nom = `${genre}${tirage % 2}${retourne ? 'D' : ''}`;
      image.x = retourne ? E.largeur : 0;
    } else if (genre === 'fissure') nom = `fissure${tirage % 2}`;
    else {
      const { v, ips } = plancheZone(zone).obstacles[genre];
      const [base, etapes] = v[tirage % v.length]!;
      nom = etapes ? `${base}${Math.floor(this.horloge * ips + tirage) % etapes}` : base;
      // Les poissons regardent où ils nagent.
      const sens = convoi ? convoi.sens : mouvement ? Math.cos((2 * Math.PI * p.t) / mouvement.periode + mouvement.phase) : 0;
      if (sens > 0) image.scaleX = -ZOOM;
    }
    image.y = grille(o.yMonde - p.defilement);
    image.setTexture(planZone(zone), nom);
  }

  private dessinerNageur(dt: number, enPlongee: boolean): void {
    const p = this.partie;
    const n = this.nageur;
    n.montrer(enPlongee);
    if (!enPlongee) return;
    n.x = p.joueur.x;
    n.y = p.joueur.y;
    // Tête en bas ; il se penche en changeant de couloir et se met en travers pour freiner.
    const { vx } = p.joueur;
    if (vx !== 0) this.cote = vx > 0 ? 1 : -1;
    const penche = p.frein > 0 ? this.cote * 1.25 : Math.sign(vx) * 0.85;
    this.cap += (Math.PI / 2 - penche - this.cap) * (1 - Math.exp(-(vx !== 0 ? 24 : 13) * dt));
    this.trace -= dt;
    if ((p.ruee > 0 || p.turbo > 0) && this.trace <= 0 && this.etat === 'jeu') {
      this.trace = 0.045;
      n.laisserTrace(p.turbo > 0 ? 0xffe04a : 0x4af0ff);
    }
    const alpha = p.invincibilite > 0 && this.etat === 'jeu' ? 0.55 + 0.4 * Math.sin(this.horloge * 28) : 1;
    const avale = this.etat === 'capture' ? Phaser.Math.Clamp((this.capture - 0.3) * 4, 0, 1) : 0;
    n.animer(dt, p.turbo > 0 || p.ruee > 0 ? 1 : p.frein > 0 ? 0 : 0.4, this.cap, alpha, p.bouclier || p.turbo > 0, avale);
    this.bulles.setPosition(p.joueur.x + Math.cos(this.cap) * 56, p.joueur.y + Math.sin(this.cap) * 56);
  }

  private dessinerPredateur(dt: number, enPlongee: boolean): void {
    const p = this.partie;
    const doux = this.ctx.sauvegarde.options.effetsReduits;
    const capture = this.etat === 'capture';
    // Au départ il surgit brièvement puis se laisse distancer.
    const jauge = this.intro > 0.5 ? Math.min(45, p.jauge.valeur) : p.jauge.valeur;
    const danger = Phaser.Math.Clamp(1 - jauge / BJ.seuilVisible, 0, 1);
    let cible = jauge < BJ.seuilVisible ? Math.min(205 + danger * 75, p.joueur.y - 84) : CACHE;
    let taux = 4;
    // Changement de zone : l'ancien chasseur abandonne, le nouveau prend le relais.
    const zone = this.magasin.zoneAffichable(p.zone.id);
    if (this.predateur.zoneId !== zone && !capture) {
      this.releve -= dt;
      cible = CACHE;
      if (this.museau < -60 || this.releve <= 0) this.predateur.changer(zone);
    }
    if (capture) {
      cible = p.joueur.y + 14;
      taux = 9;
    }
    this.museau += (cible - this.museau) * (1 - Math.exp(-taux * dt));
    const poursuite = 1 - Math.exp(-(capture ? 14 : 3) * dt);
    this.predateur.x += (p.joueur.x - this.predateur.x) * poursuite;
    this.predateur.y = this.museau + Math.sin(this.horloge * 3) * 6;
    this.predateur.setVisible(enPlongee && this.museau > -30);
    this.predateur.animer(dt, danger, p.joueur.x, capture ? this.capture / DUREE_CAPTURE : -1);
    const reel = enPlongee ? Phaser.Math.Clamp(1 - p.jauge.valeur / BJ.seuilVisible, 0, 1) : 0;
    // Double battement, comme un cœur.
    const k = (this.horloge * (p.jauge.valeur < BJ.seuilPanique ? 1.9 : 1.1)) % 1;
    const coeur = Math.exp(-((k - 0.1) ** 2) / 0.004) + 0.7 * Math.exp(-((k - 0.32) ** 2) / 0.004);
    this.vignette.setAlpha(reel === 0 ? 0 : reel * 0.5 + (doux ? 0 : coeur * reel * 0.45));
  }

  private dessinerBoites(enPlongee: boolean): void {
    this.boites.clear();
    if (!this.ctx.debug?.hitbox || !enPlongee) return;
    const p = this.partie;
    this.boites.lineStyle(2, 0x00ff66);
    this.boites.strokeRect(p.joueur.x - J.demiLargeur, p.joueur.y - J.demiHauteur, J.demiLargeur * 2, J.demiHauteur * 2);
    this.boites.lineStyle(2, 0xffff00);
    for (const o of p.obstacles) {
      const f = FORMES[o.def.genre];
      const y = o.yMonde - p.defilement;
      if (f.type === 'cercle') this.boites.strokeCircle(o.x, y, f.r);
      else this.boites.strokeRect(o.x - f.l / 2, y - f.h / 2, f.l, f.h);
    }
  }
}
