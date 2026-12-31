import { BALANCE } from '../config/balance';
import { SUCCES } from '../data/missions';
import { personnage, type PersoId } from '../data/personnages';
import type { Compteur } from './partie';
import { COMPTEURS, missionDe, type Amelioration, type Sauvegarde } from './sauvegarde';

/** Prix du prochain niveau, ou `null` si l'amélioration est au maximum. */
export function prixNiveau(s: Sauvegarde, a: Amelioration): number | null {
  return BALANCE.boutique.niveaux[s.niveaux[a]] ?? null;
}

function payer(s: Sauvegarde, prix: number): boolean {
  if (s.perles < prix) return false;
  s.perles -= prix;
  return true;
}

export function ameliorer(s: Sauvegarde, a: Amelioration): boolean {
  const prix = prixNiveau(s, a);
  if (prix === null || !payer(s, prix)) return false;
  s.niveaux[a]++;
  return true;
}

/** Choisit un personnage, en l'achetant s'il le faut. */
export function prendrePerso(s: Sauvegarde, id: PersoId): boolean {
  if (!s.persos.includes(id)) {
    if (!payer(s, personnage(id).prix)) return false;
    s.persos.push(id);
  }
  s.perso = id;
  return true;
}

/** Enfile une tenue, en l'achetant s'il le faut. Le personnage doit déjà être possédé. */
export function prendreTenue(s: Sauvegarde, id: PersoId, i: number): boolean {
  const tenue = personnage(id).tenues[i];
  if (!tenue || !s.persos.includes(id)) return false;
  const t = s.tenues[id];
  if (!t.achetees.includes(i)) {
    if (!payer(s, tenue.prix)) return false;
    t.achetees.push(i);
  }
  t.portee = i;
  return true;
}

/** Prix du n-ième « continuer » d'une même partie. */
export function prixContinuer(deja: number): number {
  return BALANCE.continuer.prix * 2 ** deja;
}

export interface Gains {
  missions: { texte: string; gain: number }[];
  succes: { nom: string; texte: string; gain: number }[];
}

/** Meilleur en une plongée pour ces compteurs ; les autres s'additionnent. */
const MAXIMA: readonly Compteur[] = ['sansChoc', 'zones'];

/** Verse les perles, fait avancer missions et succès, et remplace les missions finies. */
export function terminer(s: Sauvegarde, c: Record<Compteur, number>): Gains {
  const gains: Gains = { missions: [], succes: [] };
  s.missions.actives = s.missions.actives.map((a) => {
    const m = missionDe(a.rang);
    const progres = Math.floor(m.cumul ? a.progres + c[m.mesure] : Math.max(a.progres, c[m.mesure]));
    if (progres < m.but) return { rang: a.rang, progres };
    gains.missions.push({ texte: m.texte, gain: m.gain });
    s.perles += m.gain;
    return { rang: s.missions.rang++, progres: 0 };
  });
  for (const k of COMPTEURS) s.totaux[k] = MAXIMA.includes(k) ? Math.max(s.totaux[k], Math.floor(c[k])) : s.totaux[k] + Math.floor(c[k]);
  for (const x of SUCCES) {
    if (s.succes.includes(x.id) || (x.cumul ? s.totaux[x.mesure] : c[x.mesure]) < x.but) continue;
    s.succes.push(x.id);
    s.perles += x.gain;
    gains.succes.push({ nom: x.nom, texte: x.texte, gain: x.gain });
  }
  return gains;
}

/** Missions en cours, avec leur avancement en tenant compte de la plongée actuelle. */
export function etatMissions(s: Sauvegarde, c?: Record<Compteur, number>): { rang: number; texte: string; progres: number; but: number; gain: number }[] {
  return s.missions.actives.map((a) => {
    const m = missionDe(a.rang);
    const ici = c?.[m.mesure] ?? 0;
    return { rang: a.rang, texte: m.texte, but: m.but, gain: m.gain, progres: Math.min(m.but, Math.floor(m.cumul ? a.progres + ici : Math.max(a.progres, ici))) };
  });
}
