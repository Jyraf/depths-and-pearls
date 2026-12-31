import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { zone as zoneDe, type ZoneId } from '../data/zones';
import { creerAlea } from '../logic/alea';
import { COMMUN, ZOOM, grille, plancheZone, planZone, type Magasin, type Plan } from './images';

const { ecran: { largeur: L, hauteur: H }, pxParMetre: PX, imaginaires: I } = BALANCE;
type Image = Phaser.GameObjects.Image;

/** Plans de fond, du plus lointain au plus proche. La paroi suit les obstacles : les corniches y sont accrochées. */
const PLANS: readonly { plan: Plan; vitesse: number; z: number }[] = [
  { plan: 'loin', vitesse: 0.14, z: -18 },
  { plan: 'milieu', vitesse: 0.34, z: -14 },
  { plan: 'parois', vitesse: 1, z: -10 },
  // Bioluminescence des parois, au-dessus de l'ombre.
  { plan: 'lueurs', vitesse: 1, z: -7 },
];
const FONDU = 2.4;
/** La croûte commence avant la frontière et finit après : à l'instant du passage, elle couvre tout l'écran. */
const CROUTE = { avant: 640, hauteur: 2200 };
const modulo = (v: number, n: number): number => ((v % n) + n) % n;

/** Le décor complet d'une zone. Deux zones se superposent le temps d'un fondu. */
class Fond {
  alpha = 0;
  private readonly images: { image: Image; z: number; alpha: number }[] = [];
  private readonly plans: { paire: [Image, Image]; vitesse: number; hauteur: number; lueur: boolean }[];
  private readonly plantes: { image: Image; y: number; variante: number; phase: number }[];
  private readonly bancs: { poissons: { image: Image; dx: number; dy: number; phase: number }[]; nom: string; sens: 1 | -1; vitesse: number; y: number; decalage: number }[] = [];
  private readonly flottants: { image: Image; halo: Image; x: number; phase: number }[] = [];
  private readonly geant: Image;

  constructor(scene: Phaser.Scene, readonly id: ZoneId) {
    const alea = creerAlea(5);
    const planche = plancheZone(id);
    const { plancton } = zoneDe(id);
    const poser = (cle: string, nom: string | undefined, z: number, alpha = 1): Image => {
      const image = scene.add.image(0, 0, cle, nom).setScale(ZOOM).setDepth(z);
      this.images.push({ image, z, alpha });
      return image;
    };
    const sprite = (nom: string, z: number, alpha = 1): Image => poser(planZone(id), nom, z, alpha);
    poser(planZone(id, 'fond'), undefined, -20).setOrigin(0);
    this.plans = PLANS.map(({ plan, vitesse, z }) => {
      const paire: [Image, Image] = [poser(planZone(id, plan), undefined, z).setOrigin(0), poser(planZone(id, plan), undefined, z).setOrigin(0)];
      return { paire, vitesse, hauteur: paire[0].height * ZOOM, lueur: plan === 'lueurs' };
    });
    this.plantes = planche.plantes.map(([x, y, variante], i) => {
      const image = sprite(`plante${variante}_0`, -9).setTint(0xc8d0ff);
      image.x = x * ZOOM;
      return { image, y: y * ZOOM, variante, phase: i * 1.7 };
    });
    this.geant = sprite('geant0', -17, 0.45);
    for (let i = 0; i < 3; i++) {
      const image = sprite('flottant0', -15, 0.75);
      const halo = poser(COMMUN, 'halo', -15, 0.5).setScale(ZOOM * 2).setTint(plancton[i % plancton.length]!).setBlendMode(Phaser.BlendModes.ADD);
      this.flottants.push({ image, halo, x: 130 + i * 140, phase: i * 2.1 });
    }
    for (let b = 0; b < 3; b++) {
      const nom = b % 2 ? 'bancB' : 'bancA';
      const poissons = Array.from({ length: 8 }, () => ({
        image: sprite(`${nom}0`, b === 2 ? -16 : -12, b === 2 ? 0.4 : 0.8),
        dx: (alea() - 0.5) * 170, dy: (alea() - 0.5) * 90, phase: alea() * 6,
      }));
      this.bancs.push({ poissons, nom, sens: b % 2 ? -1 : 1, vitesse: 34 + b * 13, y: b * 410 + 150, decalage: b * 310 });
    }
  }

  /** Passe sous le décor qui arrive. */
  reculer(): void {
    for (const e of this.images) e.image.setDepth(e.z - 40);
  }

  detruire(): void {
    for (const e of this.images) e.image.destroy();
  }

  actualiser(defilement: number, t: number): void {
    const f = Math.round(this.alpha * 20) / 20;
    for (const e of this.images) e.image.alpha = e.alpha * f;
    for (const { paire, vitesse, hauteur, lueur } of this.plans) {
      paire[0].y = -grille(modulo(defilement * vitesse, hauteur));
      paire[1].y = paire[0].y + hauteur;
      paire[1].visible = paire[1].y < H;
      paire[0].visible = paire[0].y + hauteur > 0;
      if (lueur) for (const l of paire) l.alpha = f * (0.8 + 0.2 * Math.sin(t * 1.6));
    }
    const tour = this.plans[2]!.hauteur;
    for (const v of this.plantes) {
      v.image.y = grille(modulo(v.y - defilement + 60, tour) - 60);
      v.image.visible = v.image.y < H + 270;
      if (v.image.visible) v.image.setFrame(`plante${v.variante}_${Math.floor(t * 5 + v.phase) % 8}`);
    }
    for (const b of this.bancs) {
      const x = modulo(t * b.vitesse + b.decalage, L + 420) - 210;
      const y = modulo(b.y - defilement * 0.22, H + 420) - 210;
      for (const p of b.poissons) {
        p.image.setPosition(grille((b.sens > 0 ? x : L - x) + p.dx + Math.sin(t * 1.3 + p.phase) * 7), grille(y + p.dy + Math.sin(t * 1.7 + p.phase) * 6));
        p.image.setFrame(`${b.nom}${Math.floor(t * 9 + p.phase * 3) % 4}`).scaleX = b.sens * ZOOM;
      }
    }
    for (const m of this.flottants) {
      const phase = t * 2.1 + m.phase;
      m.image.setPosition(grille(m.x + Math.sin(t * 0.4 + m.phase) * 34), grille(modulo(m.phase * 260 - defilement * 0.2 - t * 9 - Math.sin(phase) * 5, H + 260) - 130));
      m.image.setFrame(`flottant${Math.floor((phase / (2 * Math.PI)) * 8) % 8}`);
      m.halo.setPosition(m.image.x, m.image.y).setAlpha(f * (0.4 + 0.2 * Math.sin(phase)));
    }
    this.geant.setPosition(grille(L / 2 + Math.sin(t * 0.11) * 170), grille(modulo(620 - defilement * 0.16 - t * 22, H + 300) - 150));
    this.geant.setFrame(`geant${Math.floor(t * 4) % 8}`);
  }
}

/** Décor vivant : parallaxe, plantes, bancs, particules, lumière, et passage d'une zone à l'autre. */
export class Decor {
  private actuel: Fond;
  private ancien: Fond | null = null;
  private voulue: ZoneId = 'recif';
  private readonly rayons: Image[];
  private readonly ombre: Phaser.GameObjects.Rectangle;
  private readonly croute: Image;
  private readonly plancton: { image: Image; x: number; vitesse: number; phase: number }[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly magasin: Magasin) {
    const alea = creerAlea(9);
    this.actuel = new Fond(scene, 'recif');
    this.actuel.alpha = 1;
    this.rayons = [1, -1].map((s) => scene.add.image(s > 0 ? 0 : L, 0, 'rayons').setOrigin(0).setScale(s * ZOOM, ZOOM).setDepth(-19));
    this.ombre = scene.add.rectangle(0, 0, L, H, 0x0c0638).setOrigin(0).setDepth(-8).setAlpha(0);
    this.croute = scene.add.image(0, 0, 'croute').setOrigin(0).setScale(ZOOM).setDepth(-5).setVisible(false);
    for (let i = 0; i < 30; i++) {
      this.plancton.push({ image: scene.add.image(0, 0, COMMUN, 'grain').setScale(ZOOM).setDepth(-6), x: alea() * L, vitesse: 0.25 + alea() * 0.6, phase: alea() * 6 });
    }
    this.teinter();
  }

  /** Zones dont les images sont encore affichées. */
  get visibles(): Set<ZoneId> {
    return new Set([this.actuel.id, this.voulue, ...(this.ancien ? [this.ancien.id] : [])]);
  }

  /** Demande une autre zone ; `net` : sans fondu (nouvelle partie, ou passage caché par la croûte). */
  changer(id: ZoneId, net = false): void {
    this.voulue = id;
    if (net && this.magasin.pret(id)) this.basculer(0);
  }

  private basculer(duree: number): void {
    if (this.actuel.id !== this.voulue) {
      this.ancien?.detruire();
      this.ancien = this.actuel;
      this.ancien.reculer();
      this.actuel = new Fond(this.scene, this.voulue);
      this.teinter();
    }
    if (duree === 0) {
      this.actuel.alpha = 1;
      this.ancien?.detruire();
      this.ancien = null;
    }
  }

  private teinter(): void {
    const { plancton } = zoneDe(this.actuel.id);
    this.plancton.forEach((g, i) => g.image.setTint(plancton[i % plancton.length]!));
  }

  actualiser(defilement: number, t: number, metres: number, dt: number): void {
    if (this.voulue !== this.actuel.id && !this.ancien && this.magasin.pret(this.voulue)) this.basculer(FONDU);
    if (this.actuel.alpha < 1) {
      this.actuel.alpha = Math.min(1, this.actuel.alpha + dt / FONDU);
      if (this.actuel.alpha === 1) {
        this.ancien?.detruire();
        this.ancien = null;
      }
    }
    this.ancien?.actualiser(defilement, t);
    this.actuel.actualiser(defilement, t);
    const surface = Math.max(0, 1 - metres / 500);
    this.rayons.forEach((r, i) => r.setAlpha(surface * (0.55 + 0.35 * Math.sin(t * (0.5 + i * 0.23) + i * 2)) * (i ? 0.6 : 1)));
    const { ombre, debut } = zoneDe(this.actuel.id);
    const enfonce = debut === null ? 1 : Phaser.Math.Clamp((metres - debut) / 900, 0, 1);
    this.ombre.alpha += (ombre * enfonce - this.ombre.alpha) * Math.min(1, dt);
    for (const g of this.plancton) {
      g.image.setPosition(grille(g.x + Math.sin(t + g.phase) * 6), grille(H + 10 - modulo(defilement * g.vitesse + g.phase * 160, H + 20)));
      g.image.setAlpha(0.5 + 0.35 * Math.sin(t * 2 + g.phase));
    }
    // Sous 10 900 m, chaque frontière entre deux mondes est une couche de croûte.
    const frontiere = I.debut + I.duree * Math.max(0, Math.round((metres - I.debut) / I.duree));
    const y = (frontiere - metres) * PX - CROUTE.avant;
    this.croute.setVisible(y < H && y > -CROUTE.hauteur).setY(grille(y));
  }
}
