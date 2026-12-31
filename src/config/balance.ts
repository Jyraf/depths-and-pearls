/** Toutes les valeurs d'équilibrage du jeu. Distances en pixels logiques, durées en secondes. */
export const BALANCE = {
  ecran: { largeur: 540, hauteur: 960 },
  pxParMetre: 14,

  /** v(t) = base + gain * (1 - exp(-t / tau)), en m/s */
  vitesse: { base: 22, gain: 26, tau: 90 },

  couloirs: [105, 270, 435],
  joueur: {
    y: 325,
    /** Hitbox carrée centrée sur le buste : la même quelle que soit l'orientation du personnage. */
    demiLargeur: 17,
    demiHauteur: 17,
    /** Vitesse latérale (px/s) d'un changement de couloir, multipliée par l'agilité du personnage. */
    lateral: 1700,
  },
  ruee: { duree: 0.5, avancee: 125, taux: 18 },
  /** Salto par-dessus les petits obstacles. `repos` : temps au sol avant le suivant ; `memoire` : un geste fait trop tôt part dès que possible. */
  saut: { duree: 0.7, repos: 0.12, memoire: 0.22, retour: 9 },

  jauge: {
    max: 100,
    choc: -35,
    invincibilite: 1.5,
    delaiRegen: 3,
    regen: 2,
    frole: 3,
    /** Sous ce seuil, le prédateur est visible. */
    seuilVisible: 70,
    /** Sous ce seuil, c'est la panique. */
    seuilPanique: 35,
  },
  /** Changer de couloir à moins de cette distance d'un obstacle compte comme un frôlement. */
  distanceFrole: 60,

  parcours: {
    /** Profondeur (m) à partir de laquelle chaque niveau de difficulté 1, 2, 3, 4 est autorisé. */
    paliers: [0, 90, 350, 900],
    premier: 1150,
    /** Distance préparée d'avance : les convois doivent encore être hors de l'écran. */
    horizon: 2100,
    /** Temps libre entre deux rangées, en secondes : au départ, puis au plus dur. */
    intervalle: { debut: 0.95, fin: 0.58, profondeurFin: 3000 },
    /** Respiration ajoutée entre deux parcours, puis à l'entrée d'une zone. */
    pause: 0.25,
    pauseZone: 1.6,
  },
  /** `verrou` : au-delà, le convoi attend le joueur ; en deçà, il file à son rythme. */
  convoi: { poissons: 7, espacement: 92, vitesse: 300, verrou: 1.2 },

  perles: {
    chance: 0.72,
    espacement: 52,
    rayon: 44,
    grosse: 5,
    /** Chance d'une grosse perle juste au-dessus d'un obstacle : à saisir puis filer. */
    risque: 0.16,
    vitesseAimant: 1100,
  },

  bonus: {
    /** Secondes entre deux bonus ; chaque niveau de fréquence retire `parNiveau`. */
    intervalle: 24,
    parNiveau: 0.09,
    premier: 14,
    aimant: { duree: 8, parNiveau: 1.6, rayon: 250 },
    turbo: { duree: 3, parNiveau: 0.45, facteur: 2.5, /** Secondes sans obstacle ensuite. */ repit: 1.3 },
    encre: { jauge: 40, parNiveau: 8 },
  },

  continuer: { prix: 100, delai: 5, jauge: 60, invincibilite: 3, degagement: 1100 },

  /** Passage au ralenti devant le Titanic, sans obstacle. */
  titanic: { metres: 3821, debut: 3778, fin: 3945, allure: 0.62 },
  /** Sous la croûte, un monde imaginaire différent tous les 2 500 m. */
  imaginaires: { debut: 10900, duree: 2500 },
  /** Écart minimal entre deux curiosités, en mètres. */
  ecartRencontres: 150,

  boutique: {
    niveaux: [300, 700, 1500, 3000, 6000],
  },
} as const;
