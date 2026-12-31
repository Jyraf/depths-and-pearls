import type Phaser from 'phaser';
import croute from '../assets/commun/croute.png';
import casesCommun from '../assets/commun/sprites.json';
import commun from '../assets/commun/sprites.png';
import rayons from '../assets/commun/rayons.png';
import vignette from '../assets/commun/vignette.png';
import casesSecrets from '../assets/secrets/sprites.json';
import secrets from '../assets/secrets/sprites.png';
import type { ZoneId } from '../data/zones';

/** Pixels logiques par pixel d'image : l'écran de 540 x 960 est peint en 270 x 480. */
export const ZOOM = 2;
export const COMMUN = 'commun';
export const SECRETS_IMG = 'secrets';

/** Une image dans sa planche : x, y, largeur, hauteur, puis point d'ancrage. */
export type Case = [x: number, y: number, l: number, h: number, ax: number, ay: number];
export interface Visuel { v: [nom: string, etapes: number][]; ips: number }
export interface PlancheZone {
  cases: Record<string, Case>;
  /** Racines des grandes plantes : x, y (pixels d'image de la paroi) et variante. */
  plantes: [number, number, number][];
  predateur: { droit: number; etapes: number; dos?: boolean; cote?: boolean };
  obstacles: Record<'boule' | 'grosse' | 'rocher' | 'poisson' | 'algue', Visuel>;
}

export const PLANCHES = {
  commun: { url: commun, cases: casesCommun.cases as unknown as Record<string, Case> },
  secrets: { url: secrets, cases: casesSecrets.cases as unknown as Record<string, Case> },
};

const urls = import.meta.glob<string>(['../assets/zones/*/*.png', '../assets/persos/*/*.png'], { query: '?url', import: 'default', eager: true });
const index = import.meta.glob<PlancheZone>(['../assets/zones/*/sprites.json', '../assets/persos/*/sprites.json'], { import: 'default', eager: true });
const PLANS = ['fond', 'loin', 'milieu', 'parois', 'lueurs', 'sprites'] as const;
export type Plan = (typeof PLANS)[number];

export const planZone = (id: ZoneId, plan: Plan = 'sprites'): string => `${id}-${plan}`;
export const plancheZone = (id: ZoneId): PlancheZone => index[`../assets/zones/${id}/sprites.json`]!;
const clePerso = (id: string, tenue: number): string => `perso-${id}-${tenue}`;

/** Cale une position sur la grille de pixels, pour des images toujours nettes. */
export const grille = (v: number): number => Math.round(v / ZOOM) * ZOOM;

function decouper(scene: Phaser.Scene, cle: string, cases: Record<string, Case>): void {
  const texture = scene.textures.get(cle);
  for (const [nom, [x, y, l, h, ax, ay]] of Object.entries(cases)) {
    const image = texture.add(nom, 0, x, y, l, h);
    if (!image) continue;
    image.customPivot = true;
    image.pivotX = ax / l;
    image.pivotY = ay / h;
  }
}

/** Charge les images à la demande : le récif au démarrage, chaque zone un peu avant d'y arriver. */
export class Magasin {
  private readonly prets = new Set<string>();
  private readonly attentes = new Map<string, Promise<boolean>>();
  private readonly recentes: ZoneId[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** Images indispensables, demandées pendant le chargement de la scène. */
  precharger(): void {
    for (const [cle, url] of Object.entries({ [COMMUN]: commun, [SECRETS_IMG]: secrets, rayons, vignette, croute })) this.scene.load.image(cle, url);
    for (const plan of PLANS) this.scene.load.image(planZone('recif', plan), urls[`../assets/zones/recif/${plan}.png`]!);
  }

  preparer(): void {
    decouper(this.scene, COMMUN, PLANCHES.commun.cases);
    decouper(this.scene, SECRETS_IMG, PLANCHES.secrets.cases);
    decouper(this.scene, planZone('recif'), plancheZone('recif').cases);
    this.prets.add('recif');
  }

  pret(id: ZoneId): boolean {
    return this.prets.has(id);
  }

  /** Planche à utiliser pour une zone ; celle du récif tant que la bonne n'est pas arrivée. */
  zoneAffichable(id: ZoneId): ZoneId {
    return this.prets.has(id) ? id : 'recif';
  }

  zone(id: ZoneId): Promise<boolean> {
    if (id !== 'recif') {
      const i = this.recentes.indexOf(id);
      if (i >= 0) this.recentes.splice(i, 1);
      this.recentes.push(id);
    }
    return this.demander(id, PLANS.map((p) => [planZone(id, p), urls[`../assets/zones/${id}/${p}.png`]!]), planZone(id), plancheZone(id).cases);
  }

  /** Libère les zones quittées depuis longtemps ; `gardees` sont encore à l'écran. */
  liberer(gardees: ReadonlySet<ZoneId>): void {
    while (this.recentes.length > 3) {
      const id = this.recentes.find((z) => !gardees.has(z) && this.prets.has(z));
      if (!id) return;
      this.recentes.splice(this.recentes.indexOf(id), 1);
      this.prets.delete(id);
      this.attentes.delete(id);
      for (const p of PLANS) this.scene.textures.remove(planZone(id, p));
    }
  }

  /** Charge un personnage et renvoie la clé de sa planche. */
  async perso(id: string, tenue: number): Promise<string | null> {
    const cle = clePerso(id, tenue);
    const dossier = `../assets/persos/${id}-${tenue}`;
    return (await this.demander(cle, [[cle, urls[`${dossier}/sprites.png`]!]], cle, index[`${dossier}/sprites.json`]!.cases)) ? cle : null;
  }

  private demander(nom: string, fichiers: [string, string][], sprites: string, cases: Record<string, Case>): Promise<boolean> {
    if (this.prets.has(nom)) return Promise.resolve(true);
    const connue = this.attentes.get(nom);
    if (connue) return connue;
    const attente = Promise.all(fichiers.map(([cle, url]) => this.image(cle, url))).then(
      () => {
        decouper(this.scene, sprites, cases);
        this.prets.add(nom);
        return true;
      },
      () => {
        // Réseau coupé : on garde les images déjà là, et on réessaiera un peu plus tard.
        window.setTimeout(() => this.attentes.delete(nom), 8000);
        return false;
      },
    );
    this.attentes.set(nom, attente);
    return attente;
  }

  private async image(cle: string, url: string): Promise<void> {
    if (this.scene.textures.exists(cle)) return;
    const image = new Image();
    image.src = url;
    // Décodée hors du fil principal : pas d'à-coup pendant la plongée.
    await image.decode();
    if (!this.scene.textures.exists(cle)) this.scene.textures.addImage(cle, image);
  }
}
