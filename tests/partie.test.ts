import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { SECRETS } from '../src/data/secrets';
import { ZONES } from '../src/data/zones';
import { creerAlea } from '../src/logic/alea';
import { FORMES, PX, couloirsOuverts, demiHauteur, miroir } from '../src/logic/obstacles';
import { Partie, type Evenement, type ObstacleActif, type OptionsPartie } from '../src/logic/partie';
import { vitesse } from '../src/logic/vitesse';
import { plausible } from '../worker/src/regles';

const { couloirs: X } = BALANCE;
const DEMI = BALANCE.joueur.demiLargeur;
const partie = (graine: number, o: Partial<OptionsPartie> = {}) => new Partie({ alea: creerAlea(graine), ...o });

const demiL = (o: ObstacleActif): number => {
  const f = FORMES[o.def.genre];
  return (f.type === 'cercle' ? f.r : f.l / 2) + (o.def.mouvement?.amplitude ?? 0);
};
const bouche = (o: ObstacleActif, c: number): boolean => Math.abs((o.def.mouvement ? o.def.x : o.x) - X[c]!) < demiL(o) + DEMI + 6;

/** Joueur simulé : ne regarde que la prochaine rangée, à une distance de réaction humaine. */
function piloter(p: Partie, duree: number, vu: (e: Evenement) => void = () => {}): Partie {
  while (!p.terminee && p.duree < duree) {
    const y = p.defilement + p.joueur.y;
    const devant = p.obstacles.filter((o) => !o.passe && o.yMonde + demiHauteur(FORMES[o.def.genre]) + DEMI > y);
    const prochaine = Math.min(...devant.map((o) => o.rangee));
    const rangee = devant.filter((o) => o.rangee === prochaine);
    const o = rangee[0];
    if (o && p.turbo === 0) {
      const delai = (o.yMonde - demiHauteur(FORMES[o.def.genre]) - y - DEMI) / (vitesse(p.t) * PX);
      if (delai < 0.75) {
        const barrieres = rangee.filter((r) => r.def.genre === 'fissure');
        const libre = (c: number): boolean => !rangee.some((r) => bouche(r, c));
        const cassable = (c: number): boolean => barrieres.some((b) => Math.abs(b.def.x - X[c]!) < 60) && !rangee.some((r) => r.def.genre !== 'fissure' && bouche(r, c));
        let but: number;
        if (o.def.convoi) {
          but = p.couloir;
          if (delai < 0.12 && p.saut === 0) p.geste('saut');
        } else {
          const ouverts = [0, 1, 2].filter((c) => libre(c) || cassable(c));
          but = ouverts.sort((a, b) => Math.abs(a - p.couloir) - Math.abs(b - p.couloir))[0]!;
          if (cassable(but) && !libre(but) && delai < 0.2 && p.ruee === 0) p.geste('ruee');
        }
        if (p.couloir !== but && Math.abs(p.joueur.x - X[p.couloir]!) < 1) p.geste(but > p.couloir ? 'droite' : 'gauche');
      }
    }
    p.avancer(1 / 60).forEach(vu);
  }
  return p;
}

describe('données', () => {
  it.each(ZONES.map((z) => [z.nom, z] as const))('%s : chaque rangée est lisible et a une issue', (_n, z) => {
    expect(new Set(z.parcours.map((p) => p.id)).size).toBe(z.parcours.length);
    for (const r of z.parcours.flatMap((p) => p.rangees)) {
      expect(r).toMatch(/^([.rgabcCf]{3}|>>>|<<<)$/);
      expect(couloirsOuverts(r).length, r).toBeGreaterThan(0);
      expect(miroir(miroir(r))).toBe(r);
    }
  });
  it('le Carnet a au moins 15 entrées, et le Titanic est à 3 821 m à chaque plongée', () => {
    expect(SECRETS.length).toBeGreaterThanOrEqual(15);
    for (let g = 0; g < 50; g++) expect(partie(g).rencontres.find((r) => r.id === 'titanic')?.metres).toBe(3821);
  });
});

describe('partie', () => {
  it.each([1, 2, 3, 4, 5, 6])('un bon joueur passe partout, même sous la croûte (graine %i)', (g) => {
    const p = piloter(partie(g), 480);
    expect(p.chocs, `choc avant ${p.metres.toFixed(0)} m (${p.zone.id})`).toBe(0);
    expect(p.metres).toBeGreaterThan(18000);
    if (g === 1) console.log(`pilote : ${p.metres.toFixed(0)} m`, JSON.stringify(p.compteurs));
  });
  it('le classement accepte toute plongée honnête, même avec des turbos au maximum', () => {
    for (const g of [21, 22, 23]) for (const duree of [5, 40, 240]) {
      const p = piloter(partie(g, { niveaux: { aimant: 5, turbo: 5, encre: 5, frequence: 5 } }), duree);
      expect(plausible({ metres: Math.floor(p.metres), duree: Math.floor(p.duree), perles: p.compteurs.perles, continues: 0 }), `${p.metres} m en ${p.duree} s, ${p.compteurs.perles} perles`).toBe(true);
    }
  });
  it('même le scaphandrier, plus lent, trouve toujours un passage', () => {
    for (const g of [11, 12, 13]) expect(piloter(partie(g, { perso: { choc: 0.7, agilite: 0.62, allonge: 0, aimant: 0 } }), 300).chocs).toBe(0);
  });
  it('sans rien faire, on perd vite', () => {
    for (let g = 1; g < 7; g++) {
      const p = partie(g);
      while (!p.terminee && p.t < 300) p.avancer(1 / 60);
      expect(p.duree).toBeLessThan(75);
    }
  });
  it('les mondes imaginaires ne se répètent jamais deux fois de suite', () => {
    for (let g = 0; g < 20; g++) {
      const p = partie(g);
      let avant = '';
      for (let m = 10900; m < 40000; m += 2500) {
        const { id, debut } = p.zoneEn(m + 1);
        expect(debut).toBeNull();
        expect(id).not.toBe(avant);
        avant = id;
      }
    }
  });
  it('traverse les zones dans l\'ordre et passe au ralenti devant le Titanic', () => {
    const zones: string[] = [];
    const p = partie(2, { invincible: true });
    let calme = Infinity;
    while (p.metres < 11000) {
      for (const e of p.avancer(1 / 60)) if (e.type === 'zone') zones.push(e.zone.id);
      if (p.metres > 3800 && p.metres < 3850 && p.turbo === 0) {
        calme = Math.min(calme, p.allure);
        expect(p.obstacles.filter((o) => o.yMonde > 3778 * PX && o.yMonde < 3945 * PX)).toHaveLength(0);
      }
    }
    expect(zones.slice(0, 3)).toEqual(['grottes', 'epaves', 'abysses']);
    expect(calme).toBeLessThan(0.7);
  });
  it('sans ruée, une barrière complète est un choc ; avec, elle casse', () => {
    for (const ruee of [false, true]) {
      const p = partie(1, { parcours: [{ id: 'x', difficulte: 1, rangees: ['bbb'] }] });
      const vus: string[] = [];
      while (vus.length === 0 && p.t < 20) {
        const o = p.obstacles[0];
        if (ruee && o && o.yMonde - p.defilement - p.joueur.y < 120 && p.ruee === 0) p.geste('ruee');
        vus.push(...p.avancer(1 / 60).map((e) => e.type).filter((t) => t !== 'perle'));
      }
      expect(vus[0]).toBe(ruee ? 'brise' : 'choc');
    }
  });
  it.each([0, 1, 2])('un convoi ne se passe pas sans sauter (couloir %i)', (couloir) => {
    const p = partie(3, { parcours: [{ id: 'x', difficulte: 1, rangees: ['>>>'] }] });
    p.couloir = couloir;
    while (p.chocs === 0 && p.defilement < 1600) p.avancer(1 / 60);
    expect(p.chocs).toBe(1);
  });
  it.each([['rrr', 'petits obstacles', 0], ['>>>', 'convoi', 0], ['ggg', 'gros obstacles', 1], ['bbb', 'barrière', 1]] as const)('un salto devant %s (%s) : %i choc', (rangee, _nom, chocs) => {
    // Au plus lent comme au plus rapide.
    for (const departMetres of [0, 9000]) {
      const p = partie(3, { departMetres, parcours: [{ id: 'x', difficulte: 1, rangees: [rangee] }] });
      const debut = p.obstacles[0]?.rangee ?? 1;
      while (p.t < 400 && !p.obstacles.some((o) => o.rangee > debut && o.passe) && p.chocs === 0) {
        const o = p.obstacles.find((q) => !q.passe);
        if (o && o.yMonde - p.defilement - p.joueur.y < 100 && p.saut === 0) p.geste('saut');
        p.avancer(1 / 60);
      }
      expect(p.chocs).toBe(chocs);
    }
  });
  it('un salto demandé en l\'air attend le retour, une seule fois', () => {
    const p = partie(1, { parcours: [{ id: 'x', difficulte: 1, rangees: ['...'] }] });
    let sauts = 0;
    const avancer = (s: number): void => { for (let i = 0; i < s * 60; i++) sauts += p.avancer(1 / 60).filter((e) => e.type === 'saut').length; };
    p.geste('saut');
    avancer(0.3);
    p.geste('saut');
    avancer(1.5);
    expect(sauts).toBe(1);
    p.geste('saut');
    avancer(0.65);
    p.geste('saut');
    avancer(2);
    expect(sauts).toBe(3);
  });
  it('les perles suivent un chemin sans danger et rapportent', () => {
    const p = piloter(partie(4), 120);
    expect(p.compteurs.perles).toBeGreaterThan(60);
    const q = partie(5);
    for (let i = 0; i < 3000; i++) {
      q.invincible = true;
      q.avancer(1 / 60);
      for (const perle of q.perlesPosees) for (const o of q.obstacles) {
        if (o.def.mouvement || o.def.convoi || perle.valeur > 1) continue;
        const f = FORMES[o.def.genre];
        const dx = Math.abs(perle.x - o.x) - (f.type === 'cercle' ? f.r : f.l / 2);
        expect(dx > 0 || Math.abs(perle.yMonde - o.yMonde) > demiHauteur(f)).toBe(true);
      }
    }
  });
  it('bouclier, encre, aimant et turbo font leur effet', () => {
    const p = partie(1, { parcours: [{ id: 'x', difficulte: 1, rangees: ['bbb'] }] });
    p.activer('bouclier');
    while (p.bouclier) p.avancer(1 / 60);
    expect(p.chocs).toBe(0);
    p.jauge.valeur = 20;
    p.activer('encre');
    expect(p.jauge.valeur).toBe(60);
    p.activer('turbo');
    const m = p.metres;
    let brises = 0;
    while (p.turbo > 0) brises += p.avancer(1 / 60).filter((e) => e.type === 'brise').length;
    expect(p.chocs).toBe(0);
    expect(brises).toBeGreaterThan(0);
    expect(p.metres - m).toBeGreaterThan(150);
    expect(p.obstacles.some((o) => o.yMonde > p.defilement + p.joueur.y && o.yMonde < p.defilement + p.joueur.y + 350)).toBe(false);
  });
  it('continuer remet la jauge à 60 et dégage la voie', () => {
    const p = partie(1);
    while (!p.terminee) p.avancer(1 / 60);
    p.reprendre();
    expect(p.jauge.valeur).toBe(60);
    expect(p.terminee).toBe(false);
    for (let i = 0; i < 90; i++) p.avancer(1 / 60);
    expect(p.jauge.valeur).toBe(60);
  });
  it('donne la même descente à 30 et à 144 images par seconde', () => {
    const jouer = (ips: number) => {
      const p = partie(1);
      for (let i = 0; i < ips * 2; i++) p.avancer(1 / ips);
      return p.metres;
    };
    expect(jouer(30)).toBeCloseTo(jouer(144), 3);
  });
});
