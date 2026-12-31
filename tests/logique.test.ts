import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { PERSONNAGES } from '../src/data/personnages';
import { Jauge } from '../src/logic/jauge';
import { ameliorer, etatMissions, prendrePerso, prendreTenue, prixContinuer, terminer } from '../src/logic/progression';
import { lireSauvegarde, missionDe, sauvegardeVierge } from '../src/logic/sauvegarde';
import { profondeur, tempsPour, vitesse } from '../src/logic/vitesse';

const vide = () => ({ ...sauvegardeVierge().totaux });

describe('vitesse', () => {
  it('part de 22 m/s et tend vers 48 m/s', () => {
    expect(vitesse(0)).toBe(22);
    expect(vitesse(3000)).toBeCloseTo(48);
  });
  it('tempsPour est la réciproque de profondeur', () => {
    for (const m of [0, 600, 3821, 10900]) expect(profondeur(tempsPour(m))).toBeCloseTo(m, 5);
  });
});

describe('jauge', () => {
  it('deux chocs passent, le troisième attrape', () => {
    const j = new Jauge();
    j.choc();
    expect(j.valeur).toBeLessThan(BALANCE.jauge.seuilVisible);
    j.choc();
    expect(j.valeur).toBeLessThan(BALANCE.jauge.seuilPanique);
    expect(j.attrape).toBe(false);
    j.choc();
    expect(j.attrape).toBe(true);
  });
  it('remonte de 2 par seconde après 3 s sans choc, quel que soit le pas de temps', () => {
    for (const ips of [10, 60, 144]) {
      const j = new Jauge();
      j.choc();
      for (let i = 0; i < ips * 5; i++) j.avancer(1 / ips);
      expect(j.valeur).toBeCloseTo(69, 5);
    }
  });
});

describe('sauvegarde', () => {
  it('résiste aux données corrompues', () => {
    for (const t of [null, '', '{', 'null', '[]', '42', '{"record":"x"}', '{"version":2,"record":-5,"perles":"NaN","persos":7,"tenues":[],"missions":{"actives":[1]},"niveaux":null}', '{"version":2,"record":1e999}']) {
      expect(lireSauvegarde(t)).toEqual(sauvegardeVierge());
    }
  });
  it('relit exactement ce qui a été écrit', () => {
    const s = sauvegardeVierge();
    s.perles = 99999;
    prendrePerso(s, 'girafe');
    prendreTenue(s, 'girafe', 2);
    ameliorer(s, 'turbo');
    terminer(s, { ...vide(), metres: 4000.7, perles: 300, parties: 1, zones: 3 });
    s.carnet = ['canard', 'titanic'];
    s.classement = { joueur: '0b0e7a52-1111-4222-8333-444455556666', pseudo: 'Némo', attente: { metres: 4000, duree: 120, perles: 300, continues: 1 } };
    expect(lireSauvegarde(JSON.stringify(s))).toEqual(s);
  });
  it('reprend le record des 3 couloirs de l\'ancienne version', () => {
    const s = lireSauvegarde('{"version":1,"record":900,"recordCouloirs":700,"options":{"effetsReduits":true}}');
    expect(s.record).toBe(700);
    expect(s.options.effetsReduits).toBe(true);
  });
  it('ne donne pas un personnage non acheté', () => {
    expect(lireSauvegarde('{"version":2,"perso":"girafe","persos":[]}').perso).toBe('plongeur');
  });
});

describe('progression', () => {
  it('on ne peut pas acheter à crédit', () => {
    const s = sauvegardeVierge();
    expect(ameliorer(s, 'aimant') || prendrePerso(s, 'robot') || prendreTenue(s, 'plongeur', 1)).toBe(false);
    expect(s).toEqual(sauvegardeVierge());
  });
  it('cinq niveaux par amélioration, pas un de plus', () => {
    const s = sauvegardeVierge();
    s.perles = 1e6;
    for (let i = 0; i < 5; i++) expect(ameliorer(s, 'encre')).toBe(true);
    expect(ameliorer(s, 'encre')).toBe(false);
    expect(s.perles).toBe(1e6 - BALANCE.boutique.niveaux.reduce((a, b) => a + b, 0));
  });
  it('la girafe est la plus chère', () => {
    expect([...PERSONNAGES].sort((a, b) => b.prix - a.prix)[0]!.id).toBe('girafe');
  });
  it('le prix pour continuer double', () => {
    expect([0, 1, 2, 3].map(prixContinuer)).toEqual([100, 200, 400, 800]);
  });
  it('les missions finies paient et laissent la place à la suivante', () => {
    const s = sauvegardeVierge();
    const g = terminer(s, { ...vide(), metres: 320, perles: 100, parties: 1 });
    expect(g.missions.map((m) => m.gain)).toEqual([80]);
    expect(g.succes.map((x) => x.nom)).toEqual(['Premier plouf']);
    expect(s.perles).toBe(130);
    expect(s.missions.actives.map((a) => a.rang)).toEqual([3, 1, 2]);
    expect(etatMissions(s, { ...vide(), perles: 20 })[1]!.progres).toBe(120);
    terminer(s, { ...vide(), perles: 60, parties: 1 });
    expect(new Set(s.missions.actives.map((a) => a.rang)).size).toBe(3);
  });
  it('après un tour complet, les missions grandissent', () => {
    expect(missionDe(22)).toMatchObject({ but: 300, texte: 'Ramasse 300 perles', gain: 120 });
  });
});
