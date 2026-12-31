import { BALANCE } from '../config/balance';
import type { Alea } from './alea';

/** Hitbox des obstacles, volontairement plus petites que les dessins. Chaque zone les habille à sa façon. */
export type Forme = { type: 'cercle'; r: number } | { type: 'rect'; l: number; h: number };

export const FORMES = {
  boule: { type: 'cercle', r: 31 },
  grosse: { type: 'cercle', r: 52 },
  rocher: { type: 'cercle', r: 40 },
  poisson: { type: 'cercle', r: 24 },
  /** Obstacle long et fin : algue, stalactite, mât, colonne... */
  algue: { type: 'rect', l: 20, h: 176 },
  corniche: { type: 'rect', l: 168, h: 38 },
  grande: { type: 'rect', l: 268, h: 42 },
  /** Barrière fissurée : se casse avec une ruée. */
  fissure: { type: 'rect', l: 172, h: 40 },
} as const satisfies Record<string, Forme>;

export type Genre = keyof typeof FORMES;

/** Petits obstacles par-dessus lesquels on peut sauter. */
export const SAUTABLES: ReadonlySet<Genre> = new Set<Genre>(['boule', 'rocher', 'poisson']);

export interface Obstacle {
  genre: Genre;
  x: number;
  /** Accroché à la paroi droite. */
  retourne?: boolean;
  /** Va-et-vient horizontal autour de x. */
  mouvement?: { amplitude: number; periode: number; phase: number };
  /** Poisson d'un convoi qui traverse l'écran : sens de nage et place dans la file (0 = dernier). */
  convoi?: { sens: 1 | -1; rang: number };
}

const LARGEUR = BALANCE.ecran.largeur;
const X = BALANCE.couloirs;

/**
 * Suite de rangées de 3 couloirs, de haut en bas :
 * `.` libre, `r` rocher ou petit obstacle, `g` gros obstacle, `a` obstacle long, `c` corniche (au bord),
 * `CC` grande corniche, `ff` poisson qui va et vient sur deux couloirs, `b` barrière à casser d'une ruée,
 * `>>>` ou `<<<` convoi de poissons qui barre les trois couloirs : sauter par-dessus.
 */
export interface Parcours {
  id: string;
  difficulte: 1 | 2 | 3 | 4;
  rangees: string[];
}

export function miroir(rangee: string): string {
  return [...rangee].reverse().map((c) => (c === '>' ? '<' : c === '<' ? '>' : c)).join('');
}

/** Couloirs par lesquels une rangée peut se franchir (en cassant ou en sautant s'il le faut). */
export function couloirsOuverts(rangee: string): number[] {
  if (rangee[0] === '>' || rangee[0] === '<') return [0, 1, 2];
  return [0, 1, 2].filter((i) => rangee[i] === '.' || rangee[i] === 'b');
}

/** Obstacles d'une rangée. */
export function obstaclesRangee(rangee: string, alea: Alea): Obstacle[] {
  const sens = rangee[0] === '>' ? 1 : rangee[0] === '<' ? -1 : 0;
  if (sens) return Array.from({ length: BALANCE.convoi.poissons }, (_, rang) => ({ genre: 'poisson', x: -LARGEUR, convoi: { sens, rang } }));
  const obstacles: Obstacle[] = [];
  const bord = (genre: 'corniche' | 'grande', droite: boolean): void => {
    const demi = FORMES[genre].l / 2;
    obstacles.push(droite ? { genre, x: LARGEUR - demi, retourne: true } : { genre, x: demi });
  };
  for (let i = 0; i < 3; i++) {
    const x = X[i]!;
    switch (rangee[i]) {
      case 'r': obstacles.push({ genre: alea() < 0.5 ? 'boule' : 'rocher', x }); break;
      case 'g': obstacles.push({ genre: 'grosse', x }); break;
      case 'a': obstacles.push({ genre: 'algue', x }); break;
      case 'b': obstacles.push({ genre: 'fissure', x: (LARGEUR * (i + 0.5)) / 3 }); break;
      case 'c': bord('corniche', i === 2); break;
      case 'C': bord('grande', i > 0); i++; break;
      case 'f': obstacles.push({ genre: 'poisson', x: (x + X[i + 1]!) / 2, mouvement: { amplitude: 82, periode: 1.7, phase: alea() * 6 } }); i++; break;
    }
  }
  return obstacles;
}

/**
 * Écart entre un obstacle et un rectangle centré en (px, py). Négatif ou nul : contact.
 */
export function ecart(forme: Forme, ox: number, oy: number, px: number, py: number, demiL: number, demiH: number): number {
  const rond = forme.type === 'cercle';
  const dx = Math.abs(px - ox) - demiL - (rond ? 0 : forme.l / 2);
  const dy = Math.abs(py - oy) - demiH - (rond ? 0 : forme.h / 2);
  const exterieur = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const distance = exterieur > 0 ? exterieur : Math.max(dx, dy);
  return rond ? distance - forme.r : distance;
}

export function demiHauteur(forme: Forme): number {
  return forme.type === 'cercle' ? forme.r : forme.h / 2;
}

export const PX = BALANCE.pxParMetre;
