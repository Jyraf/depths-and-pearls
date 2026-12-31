import type { Parcours } from '../logic/obstacles';

export type ZoneId = 'recif' | 'grottes' | 'epaves' | 'abysses' | 'atlantide' | 'alien' | 'prehistoire';

/** Une zone est décrite par ses données ; ses images sont dans assets/zones/<id>. */
export interface Zone {
  id: ZoneId;
  nom: string;
  /** Profondeur d'entrée ; `null` pour un monde imaginaire, tiré au sort sous la croûte. */
  debut: number | null;
  /** « Croqué par... » sur l'écran de fin. */
  predateur: string;
  /** Teintes des particules en suspension. */
  plancton: number[];
  /** Assombrissement du décor avec la profondeur, de 0 à 1. */
  ombre: number;
  parcours: Parcours[];
}

const p = (id: string, difficulte: 1 | 2 | 3 | 4, ...rangees: string[]): Parcours => ({ id, difficulte, rangees });

/** Parcours sortant dans toutes les zones ; chacune y ajoute les siens. Tous peuvent sortir en miroir. */
const COMMUNS: Parcours[] = [
  p('balade', 1, '.r.', 'r..', '..r'),
  p('bords', 1, 'c..', '..c', 'c.r'),
  p('longs', 1, 'a.a', '.r.'),
  p('glisse', 1, 'CC.', 'r..', '.CC'),
  p('premiere-barriere', 2, '...', 'bbb', 'r.r'),
  p('porte-fissuree', 2, 'rbr', '..r', 'bbb'),
  p('premier-convoi', 2, '...', '>>>', '...'),
  p('casse-et-file', 3, 'bbb', 'CC.', 'bbb', '.CC'),
  p('escalier', 3, '.rr', 'r.r', 'rr.', 'r.r', '.rr'),
  p('tambour', 4, 'bbb', 'r.r', 'bbb', '.gr', 'bbb'),
];

export const ZONES: readonly Zone[] = [
  {
    id: 'recif', nom: 'Récif corallien', debut: 0, predateur: 'le grand requin', ombre: 0.16,
    plancton: [0x7afff0, 0xff8ae8, 0xc8ff7a, 0xb0a8ff],
    parcours: [...COMMUNS,
      p('poisson-fou', 2, 'ff.', '.rr', 'r.r'),
      p('slalom', 2, 'CC.', '.rr', 'rr.', '.CC'),
      p('convoi-barriere', 3, 'g.g', '>>>', '...', 'bbb'),
      p('kelp-serre', 3, 'a.a', 'aa.', 'rbr', '.aa')],
  },
  {
    id: 'grottes', nom: 'Grottes de cristal', debut: 600, predateur: 'la murène géante', ombre: 0.12,
    plancton: [0xc89aff, 0xff8af0, 0x8af0ff, 0xffffff],
    parcours: [...COMMUNS,
      p('goulet', 2, 'c.c', 'c.c', 'r.r', 'c.c'),
      p('stalactites', 2, 'a.a', '.a.', 'a.a'),
      p('geode', 3, 'g.g', 'cbc', '.gr', 'c.c'),
      p('meduses', 3, 'ff.', '.ff', 'ff.', 'bbb'),
      p('faille', 3, 'aa.', 'a.a', '.aa', 'a.a'),
      p('etau', 4, 'cbc', 'CC.', 'cbc', '.CC', 'c.c')],
  },
  {
    id: 'epaves', nom: 'Cité engloutie', debut: 2000, predateur: 'le kraken', ombre: 0.2,
    plancton: [0xffd88a, 0x8affd8, 0x8ab4ff, 0xffa0c8],
    parcours: [...COMMUNS,
      p('champ-de-mines', 2, 'r.r', '.r.', 'rr.', '.r.'),
      p('mats', 3, 'a.a', 'aba', '.a.', 'a.a'),
      p('pont-casse', 3, 'CC.', 'CCb', '.CC', 'bCC'),
      p('patrouille', 3, '>>>', '.rr', '<<<', '...'),
      p('abordage', 4, 'bbb', '>>>', 'CC.', 'rbr', '.CC'),
      p('colonnade', 4, 'aba', 'a.a', '.ga', 'aba', 'bbb')],
  },
  {
    id: 'abysses', nom: 'Abysses volcaniques', debut: 5000, predateur: 'la baudroie géante', ombre: 0.12,
    plancton: [0xffa040, 0xff5a3c, 0xffe07a, 0xff8ad0],
    parcours: [...COMMUNS,
      p('fumeurs', 3, 'a.a', '.aa', 'aa.', 'a.a'),
      p('coulee', 3, 'CC.', 'bbb', '.CC', 'bbb'),
      p('chasseurs', 4, '>>>', 'r.g', '<<<', '...', 'bbb'),
      p('enclume', 4, 'g.g', 'bbb', '.gg', 'bbb', 'gg.'),
      p('machoires', 4, 'CC.', '.CC', 'CC.', 'rbr', '.CC'),
      p('panique', 4, 'ff.', 'brr', 'rrb', '.ff', 'bbb')],
  },
  {
    id: 'atlantide', nom: 'Atlantide vivante', debut: null, predateur: 'le léviathan d\'or', ombre: 0,
    plancton: [0xffe48a, 0x8afff0, 0xffffff, 0xffb0e0],
    parcours: [...COMMUNS,
      p('temple', 3, 'a.a', 'aba', 'a.a', 'bbb'),
      p('procession', 3, '>>>', 'c.c', '<<<', 'c.c'),
      p('portique', 4, 'CCb', 'a.a', 'bCC', 'a.a', 'bbb'),
      p('agora', 4, 'g.g', 'rbr', '.gg', 'aba')],
  },
  {
    id: 'alien', nom: 'Océan d\'ailleurs', debut: null, predateur: 'l\'œil des profondeurs', ombre: 0,
    plancton: [0x9aff5a, 0xff5af0, 0x5affe8, 0xe8ff8a],
    parcours: [...COMMUNS,
      p('nuee', 3, 'ff.', '.ff', 'bbb', 'ff.'),
      p('couvee', 3, 'r.r', '.rr', 'rbr', 'rr.'),
      p('trafic', 4, '>>>', '...', '<<<', '...', '>>>'),
      p('mutation', 4, 'gbg', '.ff', 'bbb', 'ff.', 'g.g')],
  },
  {
    id: 'prehistoire', nom: 'Monde perdu', debut: null, predateur: 'le mosasaure', ombre: 0.06,
    plancton: [0xffd070, 0xa0ff90, 0xffa080, 0xfff0c0],
    parcours: [...COMMUNS,
      p('fossiles', 3, 'g.g', '.g.', 'g.g', 'bbb'),
      p('ossements', 3, 'aa.', 'CC.', 'b.a', '.CC'),
      p('migration', 4, '>>>', 'bbb', '<<<', '...'),
      p('cage', 4, 'aba', '.aa', 'aba', 'aa.', 'aba')],
  },
];

export const zone = (id: ZoneId): Zone => ZONES.find((z) => z.id === id)!;
