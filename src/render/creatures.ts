import Phaser from 'phaser';
import type { ZoneId } from '../data/zones';
import { COMMUN, ZOOM, grille, planZone, plancheZone } from './images';

const TOUR = 2 * Math.PI;
const etape = (phase: number, n: number): number => Math.floor((phase / TOUR) * n) % n;

/** Prédateur de la zone, ancré au bout de la gueule. Il plonge droit, tête en bas. */
export class Predateur extends Phaser.GameObjects.Image {
  zoneId: ZoneId = 'recif';
  private nage = 0;
  /** De -2 (penché à gauche) à 2 (penché à droite) ; 0 : vu de dos ; ±1 : droit, gueule visible. */
  private pose = 0;
  private cote: 1 | -1 = 1;
  private penche = false;
  private attente = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0, planZone('recif'), 'dos_0');
    this.setScale(ZOOM);
    scene.add.existing(this);
  }

  changer(id: ZoneId): void {
    this.zoneId = id;
    this.pose = this.cote;
  }

  /** `danger` va de 0 à 1 ; `attaque` fait claquer la gueule à la capture (0 à 1, sinon négatif). */
  animer(dt: number, danger: number, cibleX: number, attaque: number): void {
    const { dos, cote } = plancheZone(this.zoneId).predateur;
    this.nage = (this.nage + dt * (4 + danger * 5)) % (TOUR * 60);
    const ecart = cibleX - this.x;
    this.setPosition(grille(this.x), grille(this.y));
    // Deux seuils, pour ne pas hésiter entre les poses.
    this.penche = !!cote && attaque < 0 && Math.abs(ecart) > (this.penche ? 70 : 130);
    if (Math.abs(ecart) > 30) this.cote = ecart > 0 ? 1 : -1;
    const voulue = this.cote * (this.penche ? 2 : !dos || danger > 0.2 || attaque >= 0 ? 1 : 0);
    this.attente -= dt;
    if (this.pose !== voulue && this.attente <= 0) {
      this.pose += Math.sign(voulue - this.pose);
      if (this.pose === 0 && !dos) this.pose = Math.sign(voulue);
      this.attente = 0.09;
    }
    this.scaleX = (this.pose < 0 ? -1 : 1) * ZOOM;
    // La gueule respire, et claque de plus en plus souvent en approchant.
    const souffle = Math.sin(this.nage * 0.45);
    const gueule = attaque >= 0 ? (attaque < 0.38 ? 2 : 0) : souffle > 0.55 - danger * 0.9 ? 2 : souffle > -0.5 - danger * 0.4 ? 1 : 0;
    const nom = this.pose === 0 ? 'dos' : `${Math.abs(this.pose) === 1 ? 'droit' : 'cote'}${gueule}`;
    this.setTexture(planZone(this.zoneId), `${nom}_${etape(this.nage, 8)}`);
  }
}

/** Cran d'image (tous les 10 degrés) et sens pour une orientation : 0 = tête à droite, π/2 = tête en bas. */
function cran(cap: number): { n: number; sens: 1 | -1 } {
  const droite = Math.cos(cap) >= 0;
  const angle = Phaser.Math.Angle.Wrap(droite ? cap : Math.PI - cap);
  return { n: Phaser.Math.Clamp(9 + Math.round(Phaser.Math.RadToDeg(angle) / 10), 11, 18), sens: droite ? 1 : -1 };
}

const VERTEBRES = 10;
/** Cou de la girafe : une chaîne qui suit le corps avec du retard et ondule. */
class Cou {
  private readonly contours: Phaser.GameObjects.Image[];
  private readonly anneaux: Phaser.GameObjects.Image[];
  private readonly tete: Phaser.GameObjects.Image;
  private readonly points = Array.from({ length: VERTEBRES }, () => ({ x: 0, y: 0 }));

  constructor(scene: Phaser.Scene, cle: string, z: number) {
    const image = (nom: string, dz: number): Phaser.GameObjects.Image => scene.add.image(0, 0, cle, nom).setScale(ZOOM).setDepth(z + dz);
    this.contours = this.points.map(() => image('couT', -0.2));
    this.anneaux = this.points.map((_, i) => image(i % 4 === 3 ? 'cou2' : i % 2 ? 'cou1' : 'cou0', -0.1));
    this.tete = image('tete18', 0.1);
  }

  get pieces(): Phaser.GameObjects.Image[] {
    return [...this.contours, ...this.anneaux, this.tete];
  }

  animer(dt: number, x: number, y: number, cap: number, phase: number, net: boolean, tour: number, taille0: number): void {
    const pas = 8.6 * taille0;
    let px = x + Math.cos(cap) * 26 * taille0;
    let py = y + Math.sin(cap) * 26 * taille0;
    let angle = cap;
    this.points.forEach((p, i) => {
      const onde = Math.sin(phase * 0.8 - i * 0.55) * 0.16;
      const vx = px + Math.cos(cap + onde) * pas;
      const vy = py + Math.sin(cap + onde) * pas;
      const suivi = net ? 1 : 1 - Math.exp(-(34 - i * 2.4) * dt);
      p.x += (vx - p.x) * suivi;
      p.y += (vy - p.y) * suivi;
      // Les vertèbres gardent leur écart.
      const d = Math.hypot(p.x - px, p.y - py) || 1;
      p.x = px + ((p.x - px) / d) * pas;
      p.y = py + ((p.y - py) / d) * pas;
      angle = Math.atan2(p.y - py, p.x - px);
      px = p.x;
      py = p.y;
      const taille = (i < 4 ? 1 : 0.9) * taille0;
      this.contours[i]!.setPosition(grille(p.x), grille(p.y)).setScale(ZOOM * taille);
      this.anneaux[i]!.setPosition(grille(p.x), grille(p.y)).setScale(ZOOM * taille);
    });
    const { n, sens } = cran(angle - tour);
    this.tete.setPosition(grille(px), grille(py)).setFrame(`tete${n}`).setRotation(tour).setScale(ZOOM * sens * taille0, ZOOM * taille0);
  }

  detruire(): void {
    for (const p of this.pieces) p.destroy();
  }
}

/** Le personnage choisi, dessiné tous les 10 degrés : à la verticale il est de dos, ce qui rend les demi-tours continus. */
export class Nageur {
  x = 270;
  y = 325;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly bulle: Phaser.GameObjects.Image;
  private corps: Phaser.GameObjects.Image | null = null;
  private ombre: Phaser.GameObjects.Image | null = null;
  private cou: Cou | null = null;
  private phase = 0;
  private net = true;

  constructor(private readonly scene: Phaser.Scene, private readonly z: number) {
    this.halo = scene.add.image(0, 0, COMMUN, 'halo').setScale(ZOOM * 2).setTint(0xbff4ff).setAlpha(0.22).setDepth(z - 0.5);
    this.bulle = scene.add.image(0, 0, COMMUN, 'protege0').setScale(ZOOM).setDepth(z + 0.5).setVisible(false);
  }

  habiller(cle: string, girafe: boolean): void {
    this.corps?.destroy();
    this.ombre?.destroy();
    this.cou?.detruire();
    this.corps = this.scene.add.image(0, 0, cle, 'c18_0').setScale(ZOOM).setDepth(this.z).setVisible(false);
    this.ombre = this.scene.add.image(0, 0, cle, 'c18_0').setDepth(this.z - 1.2).setTint(0x100830).setVisible(false);
    this.cou = girafe ? new Cou(this.scene, cle, this.z) : null;
    this.montrer(false);
  }

  /** Au départ d'une plongée, le cou se remet droit d'un coup. */
  replacer(): void {
    this.net = true;
  }

  montrer(visible: boolean): void {
    this.halo.setVisible(visible);
    this.corps?.setVisible(visible);
    for (const p of this.cou?.pieces ?? []) p.setVisible(visible);
    if (visible) return;
    this.bulle.setVisible(false);
    this.ombre?.setVisible(false);
  }

  /** Image rémanente laissée derrière lui pendant une ruée ou un turbo. */
  laisserTrace(teinte: number): void {
    if (!this.corps) return;
    const { texture, frame, scaleX } = this.corps;
    const trace = this.scene.add.image(this.corps.x, this.corps.y, texture.key, frame.name).setScale(scaleX, ZOOM).setDepth(this.z - 1).setTint(teinte).setAlpha(0.6);
    this.scene.tweens.add({ targets: trace, alpha: 0, y: trace.y - 70, duration: 240, onComplete: () => trace.destroy() });
  }

  /** `vol` : avancée du salto, de 0 à 1 (0 : pas de saut) ; `cote` : sens de rotation. */
  animer(dt: number, effort: number, cap: number, alpha: number, protege: boolean, avale: number, vol: number, cote: number): void {
    this.phase = (this.phase + dt * (5 + effort * 9)) % (TOUR * 60);
    const { n, sens } = cran(cap);
    const x = grille(this.x);
    const y = grille(this.y);
    this.halo.setPosition(x, y);
    this.bulle.setPosition(x, y).setVisible(protege && avale < 1).setFrame(`protege${Math.floor(this.phase) % 4}`);
    // Le salto rapproche le plongeur de nous : il grossit et son ombre se détache dessous.
    const hauteur = Math.sin(Math.PI * vol);
    const taille = (1 + 0.42 * hauteur) * (1 - avale);
    const tour = -cote * Math.PI * 2 * vol * vol * (3 - 2 * vol);
    const image = `c${n}_${etape(this.phase, 8)}`;
    this.corps?.setPosition(x, y).setFrame(image).setAlpha(alpha).setRotation(tour).setScale(ZOOM * sens * taille, ZOOM * taille);
    this.ombre?.setVisible(vol > 0).setPosition(grille(x + 16 * hauteur), grille(y + 46 * hauteur)).setFrame(image).setAlpha(0.4).setRotation(tour).setScale(ZOOM * sens * 0.9, ZOOM * 0.9);
    this.cou?.animer(dt, x, y, cap + tour, this.phase, this.net, tour, 1 + 0.42 * hauteur);
    for (const p of this.cou?.pieces ?? []) p.setAlpha(avale > 0 ? 1 - avale : alpha);
    this.net = false;
  }
}
