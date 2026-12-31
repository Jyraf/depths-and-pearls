import type { Effet } from '../audio/son';
import { SUCCES } from '../data/missions';
import { PERSONNAGES } from '../data/personnages';
import { SECRETS } from '../data/secrets';
import { zone } from '../data/zones';
import { ameliorer, etatMissions, prendrePerso, prendreTenue, prixNiveau } from '../logic/progression';
import { AMELIORATIONS, enregistrer, type Amelioration, type Sauvegarde } from '../logic/sauvegarde';
import { CLASSEMENT_ACTIF, lireTableau, type Periode } from '../net/classement';
import { BALANCE } from '../config/balance';
import { chiffres, el, prix, vignette } from './dom';

export type NomPanneau = 'boutique' | 'missions' | 'carnet' | 'classement' | 'options';
export const TITRES: Record<NomPanneau, string> = { boutique: 'Boutique', missions: 'Missions', carnet: 'Carnet', classement: 'Top 100', options: 'Options' };

export interface Outils {
  s: Sauvegarde;
  effet: (e: Effet) => void;
  surTenue: () => void;
  surReglages: () => void;
  /** Redessine le panneau ouvert en gardant la position et le focus. */
  redessiner: () => void;
}

const AMELIORATION: Record<Amelioration, { nom: string; image: string; effet: (n: number) => string }> = {
  aimant: { nom: 'Aimant', image: 'aimant0', effet: (n) => `Dure ${(BALANCE.bonus.aimant.duree + BALANCE.bonus.aimant.parNiveau * n).toLocaleString('fr-FR')} s` },
  turbo: { nom: 'Turbo', image: 'turbo0', effet: (n) => `Dure ${(BALANCE.bonus.turbo.duree + BALANCE.bonus.turbo.parNiveau * n).toLocaleString('fr-FR')} s` },
  encre: { nom: 'Sonar', image: 'encre2', effet: (n) => `Repousse de ${BALANCE.bonus.encre.jauge + BALANCE.bonus.encre.parNiveau * n} %` },
  frequence: { nom: 'Chance', image: 'bouclier0', effet: (n) => `Un bonus toutes les ${Math.round(BALANCE.bonus.intervalle * (1 - BALANCE.bonus.parNiveau * n))} s` },
};

let rayon: 'persos' | 'bonus' = 'persos';

function onglets<T extends string>(choix: readonly [T, string][], actuel: T, choisir: (v: T) => void): HTMLElement {
  return el('div', { classe: 'onglets', role: 'group' }, ...choix.map(([v, nom]) => el('button', { texte: nom, 'aria-pressed': String(v === actuel), 'data-cle': `onglet-${v}`, clic: () => choisir(v) })));
}

export const PANNEAUX: Record<NomPanneau, (o: Outils) => HTMLElement[]> = {
  boutique(o) {
    const { s } = o;
    const acheter = (reussi: boolean, bruit: Effet = 'achat'): void => {
      o.effet(reussi ? bruit : 'refus');
      if (reussi) enregistrer(s);
      o.redessiner();
    };
    const barre = onglets([['persos', 'Plongeurs'], ['bonus', 'Bonus']] as const, rayon, (v) => {
      rayon = v;
      o.effet('clic');
      o.redessiner();
    });
    if (rayon === 'bonus') {
      return [barre, ...AMELIORATIONS.map((a) => {
        const { nom, image, effet } = AMELIORATION[a];
        const niveau = s.niveaux[a];
        const cout = prixNiveau(s, a);
        return el('article', { classe: 'carte' }, vignette('commun', image, 50),
          el('div', { classe: 'corps' }, el('h3', { texte: nom }), el('p', { texte: effet(niveau) }),
            el('div', { classe: 'crans', role: 'img', 'aria-label': `Niveau ${niveau} sur ${BALANCE.boutique.niveaux.length}` }, ...BALANCE.boutique.niveaux.map((_, i) => el('i', i < niveau ? { classe: 'plein' } : {})))),
          cout === null ? el('span', { classe: 'fait', texte: 'Au max' })
            : el('button', { classe: 'bouton', 'data-cle': a, 'aria-label': `Améliorer ${nom} pour ${cout} perles`, inactif: s.perles < cout, clic: () => acheter(ameliorer(s, a)) }, prix(cout)));
      })];
    }
    return [barre, ...PERSONNAGES.map((p) => {
      const possede = s.persos.includes(p.id);
      const choisi = s.perso === p.id;
      const { achetees, portee } = s.tenues[p.id];
      const action = choisi ? el('span', { classe: 'fait', texte: 'Choisi' })
        : el('button', {
          classe: 'bouton', 'data-cle': p.id, inactif: !possede && s.perles < p.prix, 'aria-label': possede ? `Choisir ${p.nom}` : `Acheter ${p.nom} pour ${p.prix} perles`,
          clic: () => {
            const reussi = prendrePerso(s, p.id);
            acheter(reussi, possede ? 'clic' : 'achat');
            if (reussi) o.surTenue();
          },
        }, possede ? 'Choisir' : prix(p.prix));
      return el('article', { classe: `carte perso${choisi ? ' choisi' : ''}` }, vignette('commun', `${p.id}-${portee}`, 90),
        el('div', { classe: 'corps' }, el('div', { classe: 'entete' }, el('h3', { texte: p.nom }), action), el('p', { texte: p.description }),
          possede ? el('div', { classe: 'tenues' }, ...p.tenues.map((t, i) => {
            const aMoi = achetees.includes(i);
            return el('button', {
              classe: 'tenue', 'data-cle': `${p.id}-${i}`, 'aria-pressed': String(i === portee), title: t.nom, inactif: !aMoi && s.perles < t.prix,
              'aria-label': aMoi ? `Tenue ${t.nom}` : `Acheter la tenue ${t.nom} pour ${t.prix} perles`,
              clic: () => {
                const reussi = prendreTenue(s, p.id, i) && prendrePerso(s, p.id);
                acheter(reussi, aMoi ? 'clic' : 'achat');
                if (reussi) o.surTenue();
              },
            }, vignette('commun', `${p.id}-${i}`, 44), aMoi ? t.nom : prix(t.prix));
          })) : null));
    })];
  },

  missions({ s }) {
    return [
      el('h3', { classe: 'rubrique', texte: 'En cours' }), ...cartesMissions(s),
      el('h3', { classe: 'rubrique', texte: `Succès : ${s.succes.length} sur ${SUCCES.length}` }),
      ...SUCCES.map((x) => {
        const fait = s.succes.includes(x.id);
        return el('article', { classe: `carte succes${fait ? ' choisi' : ''}` },
          el('div', { classe: 'corps' }, el('h3', { texte: x.nom }), el('p', { texte: x.texte }), fait || !x.cumul ? null : avancee(Math.min(x.but, s.totaux[x.mesure]), x.but)),
          fait ? el('span', { classe: 'fait', texte: 'Fait' }) : prix(x.gain));
      }),
    ];
  },

  carnet({ s }) {
    const lieu = (x: (typeof SECRETS)[number]): string => (typeof x.ou === 'string' ? zone(x.ou).nom : x.ou.min === x.ou.max ? `${chiffres(x.ou.min)} m` : `${chiffres(x.ou.min)} à ${chiffres(x.ou.max)} m`);
    return [
      el('p', { classe: 'note', texte: `${s.carnet.length} curiosités trouvées sur ${SECRETS.length}` }),
      ...SECRETS.map((x) => {
        const vu = s.carnet.includes(x.id);
        return el('article', { classe: `carte secret${vu ? ' choisi' : ''}` }, vignette('secrets', `${x.id}0`, 72, !vu),
          el('div', { classe: 'corps' }, el('h3', { texte: vu ? x.nom : '???' }), vu ? el('p', { classe: 'lieu', texte: lieu(x) }) : null, el('p', { texte: vu ? x.phrase : x.indice })));
      }),
    ];
  },

  classement({ s, effet }) {
    if (!CLASSEMENT_ACTIF) return [el('p', { classe: 'note', texte: 'Le classement en ligne n\'est pas encore ouvert. Ton record est bien gardé sur cet appareil.' })];
    const liste = el('div', { classe: 'tableau', 'aria-live': 'polite' });
    const barre = el('div');
    const charger = async (periode: Periode): Promise<void> => {
      barre.replaceChildren(onglets([['semaine', 'Cette semaine'], ['toujours', 'De tous les temps']] as const, periode, (v) => {
        effet('clic');
        void charger(v);
      }));
      liste.dataset['periode'] = periode;
      liste.replaceChildren(el('p', { classe: 'note', texte: 'Plongée dans les archives...' }));
      let contenu: HTMLElement[];
      try {
        const t = await lireTableau(periode, s.classement.joueur);
        contenu = t.lignes.length === 0 ? [el('p', { classe: 'note', texte: 'Personne pour l\'instant. La place est à prendre !' })]
          : [el('ol', {}, ...t.lignes.map((l) => el('li', l.moi ? { classe: 'moi' } : {}, el('b', { texte: String(l.rang) }), el('span', { texte: l.pseudo }), el('em', { texte: `${chiffres(l.metres)} m` }))))];
        contenu.unshift(el('p', { classe: 'note', texte: t.moi ? `Ton rang : ${chiffres(t.moi.rang)}, avec ${chiffres(t.moi.metres)} m` : 'Termine une plongée pour entrer au classement.' }));
      } catch {
        contenu = [el('p', { classe: 'note', texte: 'Classement injoignable. Le jeu marche quand même : ton score partira plus tard.' })];
      }
      if (liste.dataset['periode'] === periode) liste.replaceChildren(...contenu);
    };
    void charger('semaine');
    return [barre, liste];
  },

  options(o) {
    const { options } = o.s;
    const changer = (): void => {
      enregistrer(o.s);
      o.surReglages();
    };
    const curseur = (nom: string, cle: 'musique' | 'sons'): HTMLElement => {
      const c = el('input', { 'aria-label': nom });
      c.type = 'range';
      c.min = '0';
      c.max = '100';
      c.step = '5';
      c.value = String(Math.round(options[cle] * 100));
      c.addEventListener('input', () => {
        options[cle] = Number(c.value) / 100;
        changer();
      });
      if (cle === 'sons') c.addEventListener('change', () => o.effet('perle'));
      return el('label', { classe: 'reglage' }, el('span', { texte: nom }), c);
    };
    const case_ = (nom: string, cle: 'muet' | 'effetsReduits'): HTMLElement => {
      const c = el('input');
      c.type = 'checkbox';
      c.checked = options[cle];
      c.addEventListener('change', () => {
        options[cle] = c.checked;
        changer();
      });
      return el('label', { classe: 'option' }, c, nom);
    };
    return [curseur('Musique', 'musique'), curseur('Bruitages', 'sons'), case_('Couper tout le son', 'muet'), case_('Réduire les secousses et les flashs', 'effetsReduits'),
      el('h3', { classe: 'rubrique', texte: 'Commandes' }),
      el('p', { classe: 'aide' }, el('span', { classe: 'clavier', texte: 'Gauche / droite : changer de couloir. Bas : ruée, casse les barrières fissurées. Haut : salto, saute les bancs et les petits obstacles. Échap : pause.' }), el('span', { classe: 'doigt', texte: 'Glisse à gauche ou à droite : couloir. Vers le bas : ruée, casse les barrières fissurées. Vers le haut : salto, saute les bancs et les petits obstacles. Un geste, un mouvement : relève le doigt entre deux.' }))];
  },
};

function avancee(progres: number, but: number): HTMLElement {
  const barre = el('i');
  barre.style.width = `${(progres / but) * 100}%`;
  return el('div', { classe: 'avancee' }, el('div', { classe: 'rail' }, barre), el('small', { texte: `${chiffres(progres)} / ${chiffres(but)}` }));
}

export function cartesMissions(s: Sauvegarde, c?: Parameters<typeof etatMissions>[1]): HTMLElement[] {
  return etatMissions(s, c).map((m) => el('article', { classe: 'carte mission' }, el('div', { classe: 'corps' }, el('p', { texte: m.texte }), avancee(m.progres, m.but)), prix(m.gain)));
}
