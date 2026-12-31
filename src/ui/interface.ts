import type { Effet } from '../audio/son';
import { BALANCE } from '../config/balance';
import { SECRETS } from '../data/secrets';
import type { Compteur, Partie } from '../logic/partie';
import type { Gains } from '../logic/progression';
import { enregistrer, type Sauvegarde } from '../logic/sauvegarde';
import { CLASSEMENT_ACTIF, envoyer } from '../net/classement';
import { PSEUDO, pseudoValable } from '../net/pseudo';
import { chiffres, el, prix, trouver, vignette } from './dom';
import { PANNEAUX, TITRES, cartesMissions, type NomPanneau } from './panneaux';
import { ecrire } from './texte';

export interface Bilan {
  metres: number;
  nouveau: boolean;
  predateur: string | null;
  perles: number;
  gains: Gains;
  trouvailles: string[];
}

const EFFETS = ['bouclier', 'aimant', 'turbo'] as const;

/** Écrans et compteurs en HTML, posés par-dessus le jeu : nets, accessibles au clavier et au lecteur d'écran. */
export class Interface {
  surJouer: () => void = () => {};
  surPause: () => void = () => {};
  surContinuer: (oui: boolean) => void = () => {};
  surAbandon: () => void = () => {};
  surAccueil: () => void = () => {};
  surTenue: () => void = () => {};
  private readonly ecrans = ['titre', 'pause', 'offre', 'fin'].map((id) => trouver(`ecran-${id}`));
  private readonly panneau = trouver('panneau');
  private readonly hud = trouver('hud');
  private readonly profondeur = trouver('profondeur');
  private readonly jauge = trouver('jauge');
  private readonly barre = trouver('jauge-barre');
  private readonly consigne = trouver('consigne');
  private readonly compteurPerles = trouver('perles');
  private readonly jauges: Record<(typeof EFFETS)[number], { boite: HTMLElement; barre: HTMLElement; max: number }>;
  private metres = -1;
  private niveau = -1;
  private perles = -1;
  private ouvert: NomPanneau | null = null;
  private retour: HTMLElement | null = null;
  private minuteries: Record<string, number> = {};

  constructor(private readonly s: Sauvegarde, private readonly effet: (e: Effet) => void, private readonly surReglages: () => void) {
    ecrire(trouver('nom-jeu'), import.meta.env.VITE_TITRE, 34);
    ecrire(trouver('titre-pause'), 'Pause', 26);
    ecrire(trouver('titre-offre'), 'Continuer ?', 24, ['#fffbd0', '#ffd040']);
    trouver('perles-icone').append(vignette('commun', 'perle0', 30));
    this.jauges = Object.fromEntries(EFFETS.map((e) => {
      const barre = el('i');
      const boite = el('div', { classe: 'effet' }, vignette('commun', `${e}0`, 24), el('div', { classe: 'rail' }, barre));
      boite.hidden = true;
      trouver('effets').append(boite);
      return [e, { boite, barre, max: 1 }];
    })) as unknown as typeof this.jauges;

    const clic = (id: string, action: () => void): void => trouver(id).addEventListener('click', action);
    clic('bouton-jouer', () => this.surJouer());
    clic('bouton-rejouer', () => this.surJouer());
    clic('bouton-pause', () => this.surPause());
    clic('bouton-reprendre', () => this.surPause());
    clic('bouton-abandonner', () => this.surAbandon());
    clic('bouton-accueil', () => this.surAccueil());
    clic('bouton-continuer', () => this.surContinuer(true));
    clic('bouton-refuser', () => this.surContinuer(false));
    clic('panneau-retour', () => this.fermerPanneau());
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-panneau]')) b.addEventListener('click', () => this.ouvrir(b.dataset['panneau'] as NomPanneau, b));
    // Tous les boutons répondent au toucher ; ceux de la boutique ont leurs propres sons.
    document.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('.ecran button') && !e.target.closest('#panneau-corps')) this.effet('clic');
    });
    trouver('pseudo-formulaire').addEventListener('submit', (e) => {
      e.preventDefault();
      void this.validerPseudo();
    });
  }

  /* -------------------------------------------------------------- Panneaux */

  get panneauOuvert(): boolean {
    return this.ouvert !== null;
  }

  private ouvrir(nom: NomPanneau, retour: HTMLElement): void {
    this.ouvert = nom;
    this.retour = retour;
    ecrire(trouver('panneau-titre'), TITRES[nom], 19);
    this.panneau.hidden = false;
    this.remplir();
    trouver('panneau-corps').scrollTop = 0;
    trouver('panneau-retour').focus({ preventScroll: true });
  }

  private remplir(): void {
    if (!this.ouvert) return;
    const corps = trouver('panneau-corps');
    const cle = document.activeElement instanceof HTMLElement ? document.activeElement.dataset['cle'] : undefined;
    const position = corps.scrollTop;
    trouver('panneau-perles').replaceChildren(prix(this.s.perles));
    corps.replaceChildren(...PANNEAUX[this.ouvert]({
      s: this.s, effet: this.effet, surTenue: () => this.surTenue(), surReglages: this.surReglages, redessiner: () => this.remplir(),
    }));
    corps.scrollTop = position;
    if (cle) (corps.querySelector<HTMLButtonElement>(`[data-cle="${cle}"]:enabled`) ?? trouver('panneau-retour')).focus({ preventScroll: true });
  }

  /** Renvoie faux si aucun panneau n'était ouvert. */
  fermerPanneau(): boolean {
    if (!this.ouvert) return false;
    this.ouvert = null;
    this.panneau.hidden = true;
    this.montrerReserve();
    this.retour?.focus({ preventScroll: true });
    return true;
  }

  private montrerReserve(): void {
    const { record, perles, perso, tenues } = this.s;
    trouver('record-titre').textContent = record > 0 ? `Record : ${chiffres(record)} m` : 'Première plongée ?';
    trouver('reserve-titre').replaceChildren(prix(perles));
    trouver('reserve-fin').replaceChildren(prix(perles));
    trouver('portrait').replaceChildren(vignette('commun', `${perso}-${tenues[perso].portee}`, 120));
  }

  /* ---------------------------------------------------------------- Écrans */

  montrerTitre(): void {
    this.montrerReserve();
    this.afficher('titre', 'bouton-jouer');
  }

  montrerJeu(): void {
    this.afficher(null);
  }

  montrerPause(compteurs: Record<Compteur, number>): void {
    trouver('pause-missions').replaceChildren(...cartesMissions(this.s, compteurs));
    this.afficher('pause', 'bouton-reprendre');
  }

  montrerOffre(cout: number, reserve: number): void {
    trouver('offre-prix').replaceChildren(prix(cout));
    trouver('offre-reserve').textContent = `Tu as ${chiffres(reserve)} perles`;
    this.afficher('offre', 'bouton-continuer');
  }

  compter(reste: number): void {
    ecrire(trouver('offre-compte'), String(Math.ceil(reste)), 44);
    trouver('offre-barre').style.transform = `scaleX(${reste / BALANCE.continuer.delai})`;
  }

  montrerFin(b: Bilan): void {
    ecrire(trouver('titre-fin'), b.predateur ? 'Croqué !' : 'Remontée', 26, ['#ffd0ec', '#ee4fae']);
    trouver('fin-cause').textContent = b.predateur ? `par ${b.predateur}` : 'Plongée abandonnée';
    ecrire(trouver('fin-metres'), `${chiffres(b.metres)}\u00a0m`, 38);
    trouver('fin-record').textContent = b.nouveau ? 'Nouveau record !' : `Record : ${chiffres(this.s.record)} m`;
    trouver('fin-record').classList.toggle('nouveau', b.nouveau);
    trouver('fin-gains').replaceChildren(
      el('li', {}, 'Perles ramassées', prix(b.perles)),
      ...b.gains.missions.map((m) => el('li', { classe: 'or' }, `Mission : ${m.texte}`, prix(m.gain))),
      ...b.gains.succes.map((x) => el('li', { classe: 'or' }, `Succès : ${x.nom}`, prix(x.gain))),
      ...b.trouvailles.map((id) => el('li', { classe: 'cyan' }, `Carnet : ${SECRETS.find((x) => x.id === id)!.nom}`)),
    );
    this.montrerReserve();
    this.afficher('fin', 'bouton-rejouer');
    void this.envoyerScore();
  }

  /** Envoi du score, ou demande du pseudo la première fois. Ne bloque jamais « Rejouer ». */
  private async envoyerScore(): Promise<void> {
    const rang = trouver('fin-rang');
    const formulaire = trouver('pseudo-formulaire');
    formulaire.hidden = true;
    rang.textContent = '';
    if (!CLASSEMENT_ACTIF || !this.s.classement.attente) return;
    if (!this.s.classement.pseudo) {
      rang.textContent = 'Choisis un pseudo pour entrer au classement';
      formulaire.hidden = false;
      return;
    }
    rang.textContent = 'Envoi du score...';
    const r = await envoyer(this.s);
    if (r.etat === 'ok') rang.textContent = `En ligne : ${rangEcrit(r.rangs.semaine)} cette semaine, ${rangEcrit(r.rangs.toujours)} au total`;
    else if (r.etat === 'attente') rang.textContent = 'Classement injoignable : ton score partira plus tard';
    else {
      rang.textContent = r.message;
      formulaire.hidden = this.s.classement.pseudo !== '';
    }
  }

  private async validerPseudo(): Promise<void> {
    const champ = trouver<HTMLInputElement>('pseudo');
    const pseudo = champ.value.trim().replace(/\s+/g, ' ');
    if (!pseudoValable(pseudo)) {
      this.effet('refus');
      trouver('fin-rang').textContent = `${PSEUDO.min} à ${PSEUDO.max} lettres ou chiffres, sans gros mot`;
      return;
    }
    this.s.classement.pseudo = pseudo;
    enregistrer(this.s);
    this.effet('achat');
    await this.envoyerScore();
  }

  /* ------------------------------------------------------------- En plongée */

  /** Nom de la zone, en grand, à l'entrée. */
  annoncer(titre: string, sousTitre: string): void {
    const boite = trouver('annonce');
    ecrire(trouver('annonce-titre'), titre, 21);
    trouver('annonce-texte').textContent = sousTitre;
    this.montrerUnTemps(boite, 3000);
  }

  signaler(texte: string): void {
    const boite = trouver('signal');
    boite.textContent = texte;
    this.montrerUnTemps(boite, 2600);
  }

  private montrerUnTemps(boite: HTMLElement, duree: number): void {
    window.clearTimeout(this.minuteries[boite.id]);
    boite.hidden = false;
    // Relance l'animation d'entrée.
    boite.style.animation = 'none';
    void boite.offsetWidth;
    boite.style.animation = '';
    this.minuteries[boite.id] = window.setTimeout(() => (boite.hidden = true), duree);
  }

  /** Rappel d'un geste, affiché en grand les premières fois qu'il sert. */
  montrerConsigne(texte: string | null): void {
    const cache = texte === null;
    if (!cache && (this.consigne.hidden || this.consigne.dataset['texte'] !== texte)) {
      this.consigne.dataset['texte'] = texte;
      ecrire(this.consigne, texte, 20, ['#fffbd0', '#ffd040']);
    }
    if (this.consigne.hidden !== cache) this.consigne.hidden = cache;
  }

  actualiser(p: Partie): void {
    const m = Math.floor(p.metres);
    if (m !== this.metres) {
      this.metres = m;
      ecrire(this.profondeur, `${chiffres(m)}\u00a0m`, 22);
    }
    if (p.compteurs.perles !== this.perles) {
      this.perles = p.compteurs.perles;
      ecrire(this.compteurPerles, chiffres(this.perles), 11, ['#fffbd0', '#ffd040']);
    }
    const n = Math.round(p.jauge.valeur);
    if (n !== this.niveau) {
      this.niveau = n;
      this.barre.style.transform = `scaleX(${n / 100})`;
      this.jauge.setAttribute('aria-valuenow', String(n));
      const { seuilPanique, seuilVisible } = BALANCE.jauge;
      this.jauge.dataset['etat'] = n < seuilPanique ? 'panique' : n < seuilVisible ? 'alerte' : 'calme';
    }
    for (const e of EFFETS) {
      const reste = e === 'bouclier' ? Number(p.bouclier) : p[e];
      const j = this.jauges[e];
      if (j.boite.hidden !== reste <= 0) {
        j.boite.hidden = reste <= 0;
        j.max = reste;
      }
      if (reste > j.max) j.max = reste;
      if (reste > 0) j.barre.style.transform = `scaleX(${reste / j.max})`;
    }
  }

  secouerJauge(): void {
    this.jauge.classList.remove('secousse');
    void this.jauge.offsetWidth;
    this.jauge.classList.add('secousse');
  }

  private afficher(id: string | null, focus?: string): void {
    for (const e of this.ecrans) e.hidden = e.id !== `ecran-${id}`;
    this.panneau.hidden = true;
    this.ouvert = null;
    this.hud.hidden = id === 'titre' || id === 'fin';
    trouver('bouton-pause').hidden = id !== null;
    if (id === 'titre' || id === 'fin') for (const b of ['annonce', 'signal', 'consigne']) trouver(b).hidden = true;
    if (focus) trouver(focus).focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}

const rangEcrit = (n: number): string => (n === 1 ? '1er' : `${chiffres(n)}e`);
