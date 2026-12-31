import { describe, expect, it } from 'vitest';
import { pseudoValable } from '../src/net/pseudo';
import { lireScore, plausible, semaine } from '../worker/src/regles';

const bon = { joueur: '0b0e7a52-1111-4222-8333-444455556666', pseudo: 'Némo 42', metres: 4000, duree: 125, perles: 300, continues: 1 };

describe('classement', () => {
  it('accepte les pseudos ordinaires et refuse les insultes', () => {
    for (const p of ['Némo', 'Jean-Luc', 'Constance', 'Conan', 'Dupont 75', 'Cassandre', 'Sushi_Master', 'Montenegro', 'Pascal', 'Discuter', 'Concombre']) expect(pseudoValable(p), p).toBe(true);
    for (const p of ['ab', 'x'.repeat(17), '<script>', ' Bob', 'connard', 'C0nn4rd', 'c.o.n.n.a.r.d', 'gros con', 'PUTE', 'enculé', 'fuuuck', 'n1gger', '😀😀😀']) expect(pseudoValable(p), p).toBe(false);
  });

  it('valide un score crédible et rejette les autres', () => {
    expect(lireScore(bon)).toEqual(bon);
    expect(lireScore({ ...bon, autre: 1 })).toEqual(bon);
    for (const c of [{ metres: 99999 }, { metres: 10.5 }, { metres: -1 }, { duree: 0 }, { duree: '125' }, { perles: 1e6 }, { continues: 999 }, { joueur: 'moi' }]) expect(lireScore({ ...bon, ...c }), JSON.stringify(c)).toBe('score');
    expect(lireScore({ ...bon, pseudo: 'connard' })).toBe('pseudo');
    for (const c of [null, 4, 'a', []]) expect(lireScore(c)).toBe('score');
  });

  it('laisse sa chance à une plongée très courte', () => {
    expect(plausible({ metres: 45, duree: 2, perles: 4, continues: 0 })).toBe(true);
  });

  it('change de semaine le lundi à minuit, heure de Paris', () => {
    expect(semaine(Date.UTC(2026, 11, 27, 22, 59))).toBe('2026-12-21');
    expect(semaine(Date.UTC(2026, 11, 27, 23, 0))).toBe('2026-12-28');
    expect(semaine(Date.UTC(2026, 6, 5, 21, 59))).toBe('2026-06-29');
    expect(semaine(Date.UTC(2026, 6, 5, 22, 0))).toBe('2026-07-06');
  });
});
