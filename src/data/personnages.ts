export type PersoId = 'plongeur' | 'scaphandrier' | 'sirene' | 'robot' | 'girafe';

export interface Personnage {
  id: PersoId;
  nom: string;
  description: string;
  prix: number;
  /** Multiplicateur de la perte de jauge à chaque choc. */
  choc: number;
  /** Multiplicateur de la vitesse de changement de couloir. */
  agilite: number;
  /** Rayon de ramassage ajouté, en pixels logiques. */
  allonge: number;
  /** Rayon d'aimant permanent. */
  aimant: number;
  tenues: { nom: string; prix: number }[];
}

export const PERSONNAGES: readonly Personnage[] = [
  { id: 'plongeur', nom: 'Plongeur', description: 'Équilibré. Il connaît le métier.', prix: 0, choc: 1, agilite: 1, allonge: 0, aimant: 0,
    tenues: [{ nom: 'Classique', prix: 0 }, { nom: 'Vert acide', prix: 600 }, { nom: 'Orange fluo', prix: 1200 }] },
  { id: 'scaphandrier', nom: 'Scaphandrier', description: 'Chocs amortis, mais il change de couloir plus lentement.', prix: 1500, choc: 0.7, agilite: 0.62, allonge: 0, aimant: 0,
    tenues: [{ nom: 'Laiton', prix: 0 }, { nom: 'Cobalt', prix: 900 }, { nom: 'Magenta', prix: 1600 }] },
  { id: 'sirene', nom: 'Sirène', description: 'La plus agile, mais chaque choc fait plus mal.', prix: 3000, choc: 1.3, agilite: 1.5, allonge: 0, aimant: 0,
    tenues: [{ nom: 'Lagon', prix: 0 }, { nom: 'Corail', prix: 1200 }, { nom: 'Aurore', prix: 2000 }] },
  { id: 'robot', nom: 'Robot', description: 'Un petit aimant intégré, toujours allumé.', prix: 5000, choc: 1, agilite: 1, allonge: 0, aimant: 120,
    tenues: [{ nom: 'Chrome', prix: 0 }, { nom: 'Plasma', prix: 1500 }, { nom: 'Toxique', prix: 2500 }] },
  { id: 'girafe', nom: 'Girafe de plongée', description: 'Son très long cou attrape les perles de loin. Aucune explication scientifique.', prix: 12000, choc: 1, agilite: 1, allonge: 46, aimant: 0,
    tenues: [{ nom: 'Savane', prix: 0 }, { nom: 'Néon rose', prix: 2500 }, { nom: 'Minuit', prix: 4000 }] },
];

export const personnage = (id: string): Personnage => PERSONNAGES.find((p) => p.id === id) ?? PERSONNAGES[0]!;
