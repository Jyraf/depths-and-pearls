const POLICE = '900 %px "Segoe UI", system-ui, sans-serif';
const glyphes = new Map<string, HTMLCanvasElement>();

/** Un caractère réduit à des pixels francs : lettre claire, ombre portée et contour sombre. */
function glyphe(car: string, taille: number, haut: string, bas: string): HTMLCanvasElement {
  const cle = car + taille + haut + bas;
  const connu = glyphes.get(cle);
  if (connu) return connu;
  const toile = document.createElement('canvas');
  const c = toile.getContext('2d', { willReadFrequently: true })!;
  const police = POLICE.replace('%', String(taille));
  c.font = police;
  const l = Math.max(2, Math.ceil(c.measureText(car).width));
  toile.width = l + 3;
  toile.height = Math.ceil(taille * 1.3) + 3;
  c.font = police;
  c.textBaseline = 'middle';
  c.fillText(car, 1, toile.height / 2);
  const lu = c.getImageData(0, 0, toile.width, toile.height);
  const plein = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < toile.width && y < toile.height && lu.data[(y * toile.width + x) * 4 + 3]! > 120;
  c.clearRect(0, 0, toile.width, toile.height);
  for (let y = 0; y < toile.height; y++) for (let x = 0; x < toile.width; x++) {
    if (plein(x, y)) c.fillStyle = y < toile.height * 0.5 ? haut : bas;
    else if (plein(x - 1, y) || plein(x + 1, y) || plein(x, y - 1) || plein(x, y + 1) || plein(x, y - 2)) c.fillStyle = '#0a0a33';
    else continue;
    c.fillRect(x, y, 1, 1);
  }
  glyphes.set(cle, toile);
  return toile;
}

/** Un mot en pixels, dans la toile donnée ou dans une neuve. */
export function dessinerTexte(texte: string, taille: number, couleurs: [string, string] = ['#ffffff', '#7fdcff'], toile = document.createElement('canvas')): HTMLCanvasElement {
  const lettres = [...texte].map((car) => glyphe(car, Math.round(taille * 1.25), ...couleurs));
  toile.width = Math.max(1, lettres.reduce((n, g) => n + g.width - 2, 2));
  toile.height = lettres[0]?.height ?? 1;
  const c = toile.getContext('2d')!;
  let x = 0;
  for (const g of lettres) {
    c.drawImage(g, x, 0);
    x += g.width - 2;
  }
  return toile;
}

/** Écrit un texte ; il est dessiné en pixels, et reste lisible par les lecteurs d'écran. */
export function ecrire(element: HTMLElement, texte: string, taille: number, couleurs: [string, string] = ['#ffffff', '#7fdcff']): void {
  let boite = element.querySelector<HTMLElement>('.pixels');
  if (!boite) {
    element.textContent = '';
    const accessible = document.createElement('span');
    accessible.className = 'invisible';
    boite = document.createElement('span');
    boite.className = 'pixels';
    boite.setAttribute('aria-hidden', 'true');
    element.append(accessible, boite);
  }
  element.querySelector('.invisible')!.textContent = texte;
  const mots = texte.split(' ');
  while (boite.childElementCount > mots.length) boite.lastElementChild!.remove();
  while (boite.childElementCount < mots.length) boite.append(document.createElement('canvas'));
  mots.forEach((mot, i) => {
    const toile = boite.children[i] as HTMLCanvasElement;
    if (toile.dataset['mot'] === mot) return;
    toile.dataset['mot'] = mot;
    dessinerTexte(mot, taille, couleurs, toile);
    // 270 pixels d'image pour toute la largeur : même grain que le jeu.
    toile.style.width = `${(toile.width / 270) * 100}cqw`;
  });
}
