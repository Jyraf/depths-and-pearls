/** Règles du pseudo, partagées avec le Worker du classement. */
export const PSEUDO = { min: 3, max: 16 } as const;

/** Mots interdits où qu'ils soient dans le pseudo. */
const PARTOUT = ['connard', 'connass', 'encul', 'salop', 'putain', 'niquer', 'batard', 'pedophil', 'bougnoul', 'negre', 'nigger', 'nigga', 'youpin', 'bamboula', 'tarlouz', 'tafiole',
  'gouine', 'hitler', 'nazi', 'fuck', 'bitch', 'cunt', 'faggot', 'whore', 'asshole', 'motherf', 'pornhub', 'branleu', 'couille', 'suceus', 'violeur', 'trouduc', 'fdp', 'ntm'];
/** Mots interdits seuls : ils se cachent dans des mots innocents. */
const SEULS = ['con', 'conne', 'cons', 'pute', 'putes', 'bite', 'bites', 'chatte', 'cul', 'pd', 'pede', 'pedes', 'merde', 'nique', 'viol', 'rape', 'sex', 'sexe', 'porn', 'porno', 'slut', 'dick', 'cock', 'shit', 'penis', 'vagin', 'zizi', 'tg', 'ss', 'kkk', 'negro'];
const CHIFFRES: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', $: 's', '@': 'a' };

/** Sans accents, sans chiffres déguisés, sans lettres répétées. */
const simplifier = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[0134578$@]/g, (c) => CHIFFRES[c]!);
const degonfler = (t: string): string => t.replace(/(.)\1+/g, '$1');

export function pseudoValable(pseudo: string): boolean {
  if (pseudo.length < PSEUDO.min || pseudo.length > PSEUDO.max) return false;
  if (!/^[\p{Script=Latin}0-9](?:[\p{Script=Latin}0-9 _.'-]*[\p{Script=Latin}0-9])?$/u.test(pseudo)) return false;
  const mots = simplifier(pseudo).split(/[^a-z0-9]+/);
  const colle = mots.join('');
  if (PARTOUT.some((m) => colle.includes(m) || degonfler(colle).includes(degonfler(m)))) return false;
  return !SEULS.some((m) => colle === m || mots.includes(m) || mots.some((x) => degonfler(x) === m));
}
