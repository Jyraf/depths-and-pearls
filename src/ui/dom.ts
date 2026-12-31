import { PLANCHES } from '../render/images';

const nombre = new Intl.NumberFormat('fr-FR');
/** Espace insécable ordinaire : l'espace fine du français disparaît en pixel art. */
export const chiffres = (n: number): string => nombre.format(Math.floor(n)).replace(/\s/g, '\u00a0');

export function trouver<T extends HTMLElement = HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Élément manquant : #${id}`);
  return e as T;
}

type Attributs = { classe?: string; texte?: string; clic?: () => void; inactif?: boolean } & Record<`aria-${string}` | `data-${string}` | 'role' | 'title' | 'id', string>;

/** Crée un élément ; les textes passent toujours par textContent, jamais par du HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(balise: K, attributs: Partial<Attributs> = {}, ...enfants: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(balise);
  const { classe, texte, clic, inactif, ...reste } = attributs;
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  if (clic) e.addEventListener('click', clic);
  if (e instanceof HTMLButtonElement) {
    e.type = 'button';
    e.disabled = inactif === true;
  }
  for (const [cle, valeur] of Object.entries(reste)) if (typeof valeur === 'string') e.setAttribute(cle, valeur);
  for (const n of enfants) if (n !== null) e.append(n);
  return e;
}

const planches = new Map<string, HTMLImageElement>();
/** Dessine une image du jeu dans la page, au même grain. `silhouette` : ombre d'une curiosité pas encore vue. */
export function vignette(planche: keyof typeof PLANCHES, nom: string, cote: number, silhouette = false): HTMLCanvasElement {
  const { url, cases } = PLANCHES[planche];
  const [x, y, l, h] = cases[nom]!;
  // Les très grandes images sont réduites d'un facteur entier.
  const k = Math.max(1, Math.ceil(Math.max(l, h) / cote));
  const toile = el('canvas', { classe: 'vignette', 'aria-hidden': 'true' });
  toile.width = Math.ceil(l / k);
  toile.height = Math.ceil(h / k);
  toile.style.width = `calc(${toile.width} * var(--px))`;
  const dessiner = (): void => {
    const c = toile.getContext('2d')!;
    c.imageSmoothingEnabled = k > 1;
    c.drawImage(image, x, y, l, h, 0, 0, toile.width, toile.height);
    if (!silhouette) return;
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#0c1440';
    c.fillRect(0, 0, toile.width, toile.height);
  };
  let image = planches.get(planche)!;
  if (!image) {
    image = new Image();
    image.src = url;
    planches.set(planche, image);
  }
  if (image.complete && image.naturalWidth > 0) dessiner();
  else image.addEventListener('load', dessiner, { once: true });
  return toile;
}

export const prix = (n: number): HTMLElement => el('span', { classe: 'prix' }, vignette('commun', 'perle0', 30), chiffres(n));
