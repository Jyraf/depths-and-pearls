import type { ZoneId } from '../data/zones';

/** Ce qui change d'une zone à l'autre. Notes en demi-tons au-dessus de la fondamentale. */
export interface Partition {
  bpm: number;
  /** Fondamentale (numéro MIDI). */
  racine: number;
  /** Un accord par mesure. */
  accords: number[][];
  /** Degrés de l'accord joués par l'arpège, un par double croche (-1 = silence). */
  arpege: number[];
  timbre: OscillatorType;
  /** Mélodie de la couche intense : un pas = une croche, sur deux mesures (null = tenue). */
  melodie: (number | null)[];
  /** Pas (0 à 15) où tombent la grosse caisse et la caisse claire. */
  caisse: number[];
  claire: number[];
  /** Ouverture du filtre des nappes, en hertz. */
  clarte: number;
}

const DROIT = { caisse: [0, 4, 8, 12], claire: [4, 12] };
const _ = null;

export const PARTITIONS: Record<ZoneId, Partition> = {
  recif: { bpm: 104, racine: 45, accords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 10]], arpege: [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2], timbre: 'sawtooth',
    melodie: [12, _, 15, 14, _, 10, 12, _, 7, _, 10, 12, _, _, 10, _], ...DROIT, clarte: 1500 },
  grottes: { bpm: 98, racine: 50, accords: [[0, 3, 7, 14], [5, 9, 12, 16], [-2, 2, 5, 12], [0, 3, 7, 10]], arpege: [0, -1, 2, -1, 3, -1, 1, 2, -1, 3, -1, 2, 1, -1, 3, -1], timbre: 'triangle',
    melodie: [14, _, _, 12, _, 9, _, 10, 7, _, _, 5, 7, _, _, _], ...DROIT, clarte: 2100 },
  epaves: { bpm: 94, racine: 40, accords: [[0, 3, 7, 12], [1, 5, 8, 12], [-4, 0, 3, 8], [-2, 1, 5, 10]], arpege: [0, 1, 2, 1, 3, 1, 2, 1, 0, 1, 2, 1, 3, 2, 1, 2], timbre: 'square',
    melodie: [12, _, _, 13, 12, _, 8, _, 7, _, _, 8, 5, _, 3, _], caisse: [0, 6, 8, 14], claire: [4, 12], clarte: 1100 },
  abysses: { bpm: 108, racine: 36, accords: [[0, 3, 7, 12], [0, 3, 8, 12], [-1, 2, 5, 11], [0, 3, 6, 12]], arpege: [0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 2, 0, 1, 0, 2, 1], timbre: 'sawtooth',
    melodie: [12, _, 11, _, 12, _, 15, _, 14, _, 11, _, 8, _, 7, _], caisse: [0, 3, 4, 8, 11, 12], claire: [4, 12], clarte: 850 },
  atlantide: { bpm: 110, racine: 47, accords: [[0, 4, 7, 11], [2, 6, 9, 14], [-3, 0, 4, 9], [-5, -1, 2, 7]], arpege: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 3, 1, 2, 3, 2], timbre: 'triangle',
    melodie: [16, _, 14, 11, _, _, 7, 9, 11, _, _, 14, 12, _, 11, _], ...DROIT, clarte: 2600 },
  alien: { bpm: 114, racine: 42, accords: [[0, 4, 8, 14], [2, 6, 10, 16], [-2, 2, 6, 12], [1, 5, 9, 13]], arpege: [0, 3, -1, 2, 1, -1, 3, 0, -1, 2, 3, -1, 1, 2, -1, 3], timbre: 'square',
    melodie: [12, 18, _, 14, _, 20, _, _, 16, _, 10, _, 14, _, 8, _], caisse: [0, 5, 8, 10, 13], claire: [4, 12], clarte: 1700 },
  prehistoire: { bpm: 100, racine: 43, accords: [[0, 3, 7, 10], [0, 5, 7, 12], [-2, 3, 5, 10], [-5, 0, 3, 7]], arpege: [0, -1, 1, 2, -1, 1, -1, 3, 0, -1, 2, 1, -1, 3, 2, -1], timbre: 'triangle',
    melodie: [12, _, 10, 12, _, 15, _, _, 12, _, 10, 7, _, 5, 7, _], caisse: [0, 3, 6, 8, 11, 14], claire: [4, 10, 12], clarte: 1300 },
};
