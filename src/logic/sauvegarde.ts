import { MISSIONS, SUCCES } from '../data/missions';
import { PERSONNAGES, type PersoId } from '../data/personnages';
import { SECRETS } from '../data/secrets';
import { BALANCE } from '../config/balance';
import type { Compteur } from './partie';

export type Amelioration = 'aimant' | 'turbo' | 'encre' | 'frequence';
export const AMELIORATIONS: readonly Amelioration[] = ['aimant', 'turbo', 'encre', 'frequence'];
export const COMPTEURS: readonly Compteur[] = ['metres', 'perles', 'froles', 'barrieres', 'convois', 'bonus', 'turbos', 'sansChoc', 'zones', 'rencontres', 'continues', 'parties'];

export interface ScoreEnAttente { metres: number; duree: number; perles: number; continues: number }

export interface Sauvegarde {
  version: 2;
  record: number;
  perles: number;
  niveaux: Record<Amelioration, number>;
  perso: PersoId;
  persos: PersoId[];
  /** Tenues achetées (la 0 est offerte) et tenue portée, par personnage. */
  tenues: Record<PersoId, { achetees: number[]; portee: number }>;
  /** Trois missions en cours ; `rang` compte toutes les missions déjà distribuées. */
  missions: { rang: number; actives: { rang: number; progres: number }[] };
  succes: string[];
  totaux: Record<Compteur, number>;
  carnet: string[];
  /** Gestes déjà expliqués. */
  appris: { ruee: number; frein: number };
  options: { effetsReduits: boolean; musique: number; sons: number; muet: boolean };
  classement: { joueur: string; pseudo: string; attente: ScoreEnAttente | null };
}

const CLE = 'depths-and-pearls:sauvegarde';

export function sauvegardeVierge(): Sauvegarde {
  return {
    version: 2, record: 0, perles: 0,
    niveaux: { aimant: 0, turbo: 0, encre: 0, frequence: 0 },
    perso: 'plongeur', persos: ['plongeur'],
    tenues: Object.fromEntries(PERSONNAGES.map((p) => [p.id, { achetees: [0], portee: 0 }])) as unknown as Sauvegarde['tenues'],
    missions: { rang: 3, actives: [0, 1, 2].map((rang) => ({ rang, progres: 0 })) },
    succes: [],
    totaux: Object.fromEntries(COMPTEURS.map((c) => [c, 0])) as Record<Compteur, number>,
    carnet: [], appris: { ruee: 0, frein: 0 },
    options: { effetsReduits: false, musique: 0.7, sons: 0.8, muet: false },
    classement: { joueur: '', pseudo: '', attente: null },
  };
}

/** Relit une sauvegarde sans jamais échouer : tout champ absent ou invalide reprend sa valeur par défaut. */
export function lireSauvegarde(texte: string | null): Sauvegarde {
  const s = sauvegardeVierge();
  if (!texte) return s;
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return s;
  }
  if (!estObjet(brut)) return s;
  const options = objet(brut['options']);
  s.options.effetsReduits = options['effetsReduits'] === true;
  if (brut['version'] !== 2) {
    // Version 1 : seul le record des 3 couloirs se compare au jeu actuel.
    s.record = entier(brut['recordCouloirs']);
    return s;
  }
  s.record = entier(brut['record']);
  s.perles = entier(brut['perles']);
  s.options.muet = options['muet'] === true;
  s.options.musique = part(options['musique'], s.options.musique);
  s.options.sons = part(options['sons'], s.options.sons);
  const niveaux = objet(brut['niveaux']);
  for (const a of AMELIORATIONS) s.niveaux[a] = Math.min(BALANCE.boutique.niveaux.length, entier(niveaux[a]));
  const possedes = liste(brut['persos']);
  s.persos = PERSONNAGES.map((p) => p.id).filter((id) => id === 'plongeur' || possedes.includes(id));
  s.perso = s.persos.find((id) => id === brut['perso']) ?? 'plongeur';
  const tenues = objet(brut['tenues']);
  for (const p of PERSONNAGES) {
    const t = objet(tenues[p.id]);
    const achetees = liste(t['achetees']);
    s.tenues[p.id].achetees = p.tenues.map((_, i) => i).filter((i) => i === 0 || achetees.includes(i));
    s.tenues[p.id].portee = s.tenues[p.id].achetees.find((i) => i === t['portee']) ?? 0;
  }
  const missions = objet(brut['missions']);
  const actives = liste(missions['actives']).map(objet).map((m) => ({ rang: entier(m['rang']), progres: entier(m['progres']) }));
  if (actives.length === 3 && new Set(actives.map((a) => a.rang)).size === 3) {
    s.missions = { actives, rang: Math.max(entier(missions['rang']), ...actives.map((a) => a.rang + 1)) };
  }
  s.succes = SUCCES.map((x) => x.id).filter((id) => liste(brut['succes']).includes(id));
  s.carnet = SECRETS.map((x) => x.id).filter((id) => liste(brut['carnet']).includes(id));
  const totaux = objet(brut['totaux']);
  for (const c of COMPTEURS) s.totaux[c] = entier(totaux[c]);
  const appris = objet(brut['appris']);
  s.appris = { ruee: entier(appris['ruee']), frein: entier(appris['frein']) };
  const cl = objet(brut['classement']);
  if (typeof cl['joueur'] === 'string' && /^[0-9a-f-]{36}$/.test(cl['joueur'])) s.classement.joueur = cl['joueur'];
  if (typeof cl['pseudo'] === 'string') s.classement.pseudo = cl['pseudo'].slice(0, 16);
  const a = objet(cl['attente']);
  if (entier(a['metres']) > 0 && entier(a['duree']) > 0) {
    s.classement.attente = { metres: entier(a['metres']), duree: entier(a['duree']), perles: entier(a['perles']), continues: entier(a['continues']) };
  }
  return s;
}

export function charger(): Sauvegarde {
  try {
    return lireSauvegarde(localStorage.getItem(CLE));
  } catch {
    return sauvegardeVierge();
  }
}

export function enregistrer(s: Sauvegarde): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(s));
  } catch {
    // Stockage plein ou interdit (navigation privée) : on joue sans sauvegarder.
  }
}

/** Mission d'un rang donné ; après un tour complet, les objectifs et les gains grandissent. */
export function missionDe(rang: number): (typeof MISSIONS)[number] {
  const m = MISSIONS[rang % MISSIONS.length]!;
  const tour = Math.floor(rang / MISSIONS.length);
  if (tour === 0) return m;
  // Les missions uniques (atteindre un lieu) ne grandissent pas : elles restent faisables.
  const but = m.cumul ? m.but * (1 + tour) : m.but;
  return { ...m, but, gain: Math.round(m.gain * (1 + 0.5 * tour)), texte: m.cumul ? m.texte.replace(/\d[\d ]*\d|\d/, but.toLocaleString('fr-FR').replace(/\s/g, ' ')) : m.texte };
}

function estObjet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
const objet = (v: unknown): Record<string, unknown> => (estObjet(v) ? v : {});
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const entier = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const part = (v: unknown, defaut: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : defaut);
