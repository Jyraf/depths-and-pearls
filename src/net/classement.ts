import type { Sauvegarde, ScoreEnAttente } from '../logic/sauvegarde';
import { enregistrer } from '../logic/sauvegarde';

/** Adresse du Worker ; vide tant que le classement n'est pas en ligne. */
const ADRESSE = (import.meta.env.VITE_URL_CLASSEMENT ?? '').replace(/\/$/, '');
export const CLASSEMENT_ACTIF = ADRESSE !== '';

export type Periode = 'semaine' | 'toujours';
export interface Ligne { rang: number; pseudo: string; metres: number; moi: boolean }
export interface Tableau { lignes: Ligne[]; moi: { rang: number; metres: number } | null }
export interface Rangs { semaine: number; toujours: number }
export type Envoi = { etat: 'ok'; rangs: Rangs } | { etat: 'attente' } | { etat: 'refus'; message: string };

async function appeler(chemin: string, corps?: unknown): Promise<{ statut: number; donnees: unknown }> {
  const reponse = await fetch(ADRESSE + chemin, {
    signal: AbortSignal.timeout(8000),
    ...(corps ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) } : {}),
  });
  return { statut: reponse.status, donnees: await reponse.json() };
}

/** Garde le meilleur score pas encore envoyé. */
export function mettreEnAttente(s: Sauvegarde, score: ScoreEnAttente): void {
  const { attente } = s.classement;
  if (!attente || score.metres > attente.metres) s.classement.attente = score;
  enregistrer(s);
}

/** Envoie le score en attente. Service injoignable : il reste en attente pour la prochaine fois. */
export async function envoyer(s: Sauvegarde): Promise<Envoi> {
  const c = s.classement;
  if (!CLASSEMENT_ACTIF || !c.attente || !c.pseudo) return { etat: 'attente' };
  c.joueur ||= crypto.randomUUID();
  const score = c.attente;
  try {
    const { statut, donnees } = await appeler('/scores', { joueur: c.joueur, pseudo: c.pseudo, ...score });
    const d = donnees as { rangs?: Rangs; erreur?: string };
    if (statut === 200 && d.rangs) {
      if (c.attente === score) c.attente = null;
      enregistrer(s);
      return { etat: 'ok', rangs: d.rangs };
    }
    if (statut === 429 || statut >= 500) return { etat: 'attente' };
    // Pseudo refusé : on en redemande un et on garde le score ; score refusé : inutile d'insister.
    if (d.erreur === 'pseudo') c.pseudo = '';
    else c.attente = null;
    enregistrer(s);
    return { etat: 'refus', message: d.erreur === 'pseudo' ? 'Ce pseudo n\'est pas accepté. Choisis-en un autre.' : 'Ce score n\'a pas pu être validé.' };
  } catch {
    enregistrer(s);
    return { etat: 'attente' };
  }
}

export async function lireTableau(periode: Periode, joueur: string): Promise<Tableau> {
  // L'identifiant passe dans le corps : il ne doit pas traîner dans une adresse.
  const { statut, donnees } = await appeler('/top', { periode, ...(joueur ? { joueur } : {}) });
  if (statut !== 200) throw new Error(`Classement : ${statut}`);
  return donnees as Tableau;
}
