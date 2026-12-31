import { profondeur } from '../../src/logic/vitesse';
import { pseudoValable } from '../../src/net/pseudo';

export interface Score { joueur: string; pseudo: string; metres: number; duree: number; perles: number; continues: number }

const JOUEUR = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const joueurValable = (v: unknown): v is string => typeof v === 'string' && JOUEUR.test(v);
const entier = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** Les turbos, au mieux améliorés, occupent moins de la moitié du temps à 2,5 fois la vitesse. */
const TURBO = 1.8;
export function plausible(s: Pick<Score, 'metres' | 'duree' | 'perles' | 'continues'>): boolean {
  return entier(s.metres, 1, 500_000) && entier(s.duree, 1, 20_000) && entier(s.continues, 0, 40) && entier(s.perles, 0, 1_000_000)
    && s.metres <= profondeur(s.duree + 1) * TURBO + 60 && s.perles <= s.metres * 1.5 + 150;
}

/** Score vérifié, ou le nom de ce qui cloche. */
export function lireScore(brut: unknown): Score | 'pseudo' | 'score' {
  if (typeof brut !== 'object' || brut === null) return 'score';
  const { joueur, pseudo, metres, duree, perles, continues } = brut as Record<string, unknown>;
  const s = { metres, duree, perles, continues } as Score;
  if (!joueurValable(joueur) || !plausible(s)) return 'score';
  if (typeof pseudo !== 'string' || !pseudoValable(pseudo)) return 'pseudo';
  return { ...s, joueur, pseudo };
}

/** Date du lundi de la semaine en cours, à l'heure de Paris. */
export function semaine(ms: number): string {
  const [a, m, j] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(ms).split('-').map(Number);
  const jour = new Date(Date.UTC(a!, m! - 1, j!));
  jour.setUTCDate(jour.getUTCDate() - ((jour.getUTCDay() + 6) % 7));
  return jour.toISOString().slice(0, 10);
}
