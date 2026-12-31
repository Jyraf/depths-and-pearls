import type { Compteur } from '../logic/partie';

export interface Mission {
  id: string;
  texte: string;
  mesure: Compteur;
  but: number;
  gain: number;
  /** Vrai : le total s'additionne d'une plongée à l'autre. */
  cumul: boolean;
}

const une = (id: string, texte: string, mesure: Compteur, but: number, gain: number): Mission => ({ id, texte, mesure, but, gain, cumul: false });
const total = (id: string, texte: string, mesure: Compteur, but: number, gain: number): Mission => ({ id, texte, mesure, but, gain, cumul: true });

/** Missions proposées trois par trois, dans cet ordre ; une fois finies, elles reviennent plus corsées. */
export const MISSIONS: readonly Mission[] = [
  une('m1', 'Descends à 300 m', 'metres', 300, 80),
  total('m2', 'Ramasse 150 perles', 'perles', 150, 80),
  total('m3', 'Casse 5 barrières', 'barrieres', 5, 100),
  une('m4', 'Frôle 3 obstacles en une plongée', 'froles', 3, 120),
  total('m5', 'Laisse passer 3 convois', 'convois', 3, 120),
  une('m6', 'Atteins les grottes de cristal', 'zones', 2, 150),
  total('m7', 'Attrape 6 bonus', 'bonus', 6, 150),
  une('m8', 'Fais 500 m sans un choc', 'sansChoc', 500, 200),
  total('m9', 'Découvre 2 curiosités', 'rencontres', 2, 200),
  une('m10', 'Ramasse 250 perles en une plongée', 'perles', 250, 250),
  total('m11', 'Casse 25 barrières', 'barrieres', 25, 250),
  une('m12', 'Descends à 2 000 m', 'metres', 2000, 300),
  total('m13', 'Frôle 30 obstacles', 'froles', 30, 300),
  total('m14', 'Utilise 5 turbos', 'turbos', 5, 250),
  une('m15', 'Laisse passer 4 convois en une plongée', 'convois', 4, 300),
  une('m16', 'Va saluer le Titanic, à 3 821 m', 'metres', 3821, 500),
  total('m17', 'Ramasse 2 000 perles', 'perles', 2000, 400),
  une('m18', 'Fais 1 500 m sans un choc', 'sansChoc', 1500, 450),
  total('m19', 'Termine 10 plongées', 'parties', 10, 250),
  une('m20', 'Descends à 5 000 m', 'metres', 5000, 700),
  une('m21', 'Casse 20 barrières en une plongée', 'barrieres', 20, 500),
];

/** Succès permanents, comptés sur toutes les plongées. */
export const SUCCES: readonly (Mission & { nom: string })[] = [
  { nom: 'Premier plouf', ...total('s1', 'Termine une plongée', 'parties', 1, 50) },
  { nom: 'Habitué', ...total('s2', 'Termine 50 plongées', 'parties', 50, 800) },
  { nom: 'Collier', ...total('s3', 'Ramasse 5 000 perles', 'perles', 5000, 500) },
  { nom: 'Trésor royal', ...total('s4', 'Ramasse 50 000 perles', 'perles', 50000, 3000) },
  { nom: 'À un cheveu', ...total('s5', 'Frôle 200 obstacles', 'froles', 200, 600) },
  { nom: 'Tête la première', ...total('s6', 'Casse 300 barrières', 'barrieres', 300, 800) },
  { nom: 'Priorité à droite', ...total('s7', 'Laisse passer 100 convois', 'convois', 100, 800) },
  { nom: 'Minute de silence', ...une('s8', 'Atteins le Titanic, à 3 821 m', 'metres', 3821, 500) },
  { nom: 'Sous la croûte', ...une('s9', 'Descends sous 10 900 m', 'metres', 10900, 2000) },
  { nom: 'Voyageur des mondes', ...une('s10', 'Traverse 7 zones en une plongée', 'zones', 7, 5000) },
  { nom: 'Intouchable', ...une('s11', 'Fais 4 000 m sans un choc', 'sansChoc', 4000, 1500) },
  { nom: 'Explorateur', ...total('s12', 'Croise 60 curiosités', 'rencontres', 60, 1000) },
];
