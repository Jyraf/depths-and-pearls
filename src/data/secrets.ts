import type { ZoneId } from './zones';

/** Curiosités croisées au fond, consignées dans le Carnet de plongée. */
export interface Secret {
  id: string;
  nom: string;
  /** Tranche de profondeur (m) où elle peut apparaître, ou monde imaginaire qui l'abrite. */
  ou: { min: number; max: number } | ZoneId;
  /** Chance d'apparaître à chaque plongée. */
  chance: number;
  phrase: string;
  indice: string;
  /** Vitesse de défilement par rapport aux obstacles : plus petit = plus lointain. */
  plan: number;
  /** Position horizontale, au centre de l'eau libre. */
  x: number;
  images: number;
  ips: number;
}

const s = (id: string, nom: string, ou: Secret['ou'], chance: number, phrase: string, indice: string, plan = 0.5, x = 270, images = 1, ips = 0): Secret =>
  ({ id, nom, ou, chance, phrase, indice, plan, x, images, ips });

export const SECRETS: readonly Secret[] = [
  s('canard', 'Canard en plastique', { min: 60, max: 560 }, 0.55, 'Il a coulé avec dignité. Il attend toujours la baignoire.', 'Jaune, muet, et très loin de sa baignoire.', 0.55, 300),
  s('nessie', 'Nessie, perdue', { min: 220, max: 580 }, 0.3, 'Elle cherche l\'Écosse. Personne n\'ose lui dire.', 'Une touriste écossaise au long cou.', 0.35, 270, 8, 6),
  s('panneau', 'Panneau « Surface »', { min: 620, max: 1300 }, 0.5, 'Merci, on avait compris.', 'Pour ceux qui auraient oublié où est le haut.', 0.6, 250),
  s('chaussette', 'La chaussette perdue', { min: 700, max: 1900 }, 0.5, 'Enfin retrouvée. L\'autre est toujours portée disparue.', 'Il en manque toujours une après la lessive.', 0.6, 290, 8, 7),
  s('machine', 'Machine à laver en marche', { min: 1000, max: 1980 }, 0.45, 'Programme : essorage à mille cinq cents mètres. Voilà donc où finissent les chaussettes.', 'Elle tourne encore. Mais branchée sur quoi ?', 0.6, 260, 4, 10),
  s('nain', 'Nain de jardin', { min: 650, max: 1950 }, 0.4, 'Il garde un jardin que lui seul peut voir.', 'Barbe blanche, bonnet pointu, aucun jardin.', 0.6, 280),
  s('sousmarin', 'Mini sous-marin', { min: 2050, max: 3500 }, 0.45, 'Le pilote a klaxonné. Sous l\'eau. Deux fois.', 'Rond, bruyant, et persuadé d\'avoir la priorité.', 0.5, 270, 8, 10),
  s('hollandais', 'Le Hollandais volant', { min: 2100, max: 3500 }, 0.3, 'Maudit pour l\'éternité, mais toujours pas de place de parking.', 'Un vaisseau fantôme aux voiles déchirées.', 0.3, 270, 4, 3),
  s('titanic', 'Le Titanic', { min: 3821, max: 3821 }, 1, 'Trois mille huit cent vingt et un mètres. On baisse le son, on regarde, on se tait.', 'À 3 821 mètres exactement, à chaque plongée.', 0.62, 270, 2, 1),
  s('distributeur', 'Distributeur de boissons', { min: 4000, max: 4950 }, 0.5, 'Eau plate uniquement. Rendu de monnaie : non.', 'Une petite soif à quatre mille mètres ?', 0.6, 270, 2, 2),
  s('cite', 'L\'Atlantide, au loin', { min: 4150, max: 4900 }, 0.4, 'Aperçue entre deux courants. Les dieux ont laissé la lumière allumée.', 'Des dômes d\'or, très loin derrière les épaves.', 0.18, 270, 2, 1),
  s('piano', 'Piano à queue et son crabe', { min: 5100, max: 7000 }, 0.45, 'Il ne connaît qu\'un morceau. Il le joue de côté.', 'De la musique au fond ? Jouée avec des pinces.', 0.55, 270, 4, 5),
  s('poulpe', 'Poulpe de bureau', { min: 5300, max: 8500 }, 0.45, 'Huit bras, trois réunions en même temps, zéro promotion.', 'Il a huit bras et déjà quatre heures de retard.', 0.55, 270, 4, 5),
  s('cthulhu', 'Cthulhu endormi', { min: 8000, max: 10500 }, 0.35, 'Il dort. On va tous parler moins fort.', 'Une silhouette immense qui ronfle. Ne pas réveiller.', 0.2, 270, 4, 1),
  s('cabine', 'Cabine téléphonique', { min: 7000, max: 10700 }, 0.45, 'Ça a sonné. C\'était pour un sondage.', 'Rouge, vitrée, et la ligne marche encore.', 0.58, 275, 2, 3),
  s('moai', 'Statue au tuba', 'atlantide', 0.6, 'Mille ans d\'apnée. Elle a fini par craquer pour le tuba.', 'Une tête de pierre bien équipée, chez les Atlantes.', 0.55, 265),
  s('ovni', 'Soucoupe mal garée', 'alien', 0.6, 'Amende pour stationnement gênant, en trois exemplaires galactiques.', 'Quelqu\'un d\'autre est aussi venu en vacances.', 0.5, 270, 4, 6),
  s('dino', 'Dinosaure à la bouée', 'prehistoire', 0.6, 'L\'extinction ? Il était à la plage, ce jour-là.', 'Un très vieux vacancier, avec une bouée canard.', 0.55, 270, 4, 4),
];
