// Outils partagés par toutes les planches : ranger des images nommées, les animer, peindre des plans de fond.
import { mkdirSync, writeFileSync } from 'node:fs'
import { Scene, TAU, bruit, blocs, cl, fl, hash, hx, lerp, mod, mul, planche, png, reduire, rogner } from './moteur.mjs'
import { roche } from './vivant.mjs'

export const [W, H] = [270, 480], ASSETS = new URL('../../src/assets/', import.meta.url)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const trame = (x, y) => (BAYER[(x & 3) + 4 * (y & 3)] + 0.5) / 16 - 0.5
/** Image peinte directement : f(x, y) -> [r, v, b, a] ou null. */
export function peinture(l, h, f) { const d = new Uint8Array(l * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const c = f(x, y); if (c) d.set([c[0], c[1], c[2], c[3] ?? 255].map((v) => cl(Math.round(v), 0, 255)), (y * l + x) * 4) } return { l, h, d, ax: l / 2, ay: h / 2 } }
export const motif = (rangs, pal) => peinture(rangs[0].length, rangs.length, (x, y) => { const c = pal[rangs[y][x]]; return c && [...hx(c), 255] })

/** Un dossier d'images : une planche de sprites, son index et des plans de fond. */
export class Dossier {
  constructor(nom) { this.nom = nom; this.url = new URL(`${nom}/`, ASSETS); this.images = {}; mkdirSync(this.url, { recursive: true }) }
  /** Dessine dans un cadre l x h centré sur l'ancrage (ou sur le point rendu par `dessin`). */
  image(nom, l, h, dessin, o = {}) { const s = new Scene(l, h), a = dessin(s, l / 2, h / 2) ?? [l / 2, h / 2], im = rogner(s.rendu({ alerte: true, ...o }), a[0], a[1]); if (im.coupe) console.warn('coupée :', this.nom, nom); this.images[nom] = im }
  anime(nom, n, l, h, dessin, o) { for (let i = 0; i < n; i++) this.image(nom + i, l, h, (s, x, y) => dessin(s, x, y, (i / n) * TAU, i), o) }
  ecrire(nom, im) { writeFileSync(new URL(nom, this.url), png(reduire(im))) }
  finir(extra = {}, L = 2048) { const { image, cases } = planche(this.images, L); this.ecrire('sprites.png', image); writeFileSync(new URL('sprites.json', this.url), JSON.stringify({ cases, ...extra })); console.log(this.nom, Object.keys(this.images).length, 'images,', image.l, 'x', image.h) }
  /** Planche agrandie pour contrôler à l'œil. */
  vue(fichier, noms, k = 3, l = 330, fond = [36, 60, 130]) { const c = Object.fromEntries(noms.map((n) => [n, this.images[n]])), { image: p } = planche(c, l), d = new Uint8Array(p.l * k * p.h * k * 4); for (let y = 0; y < p.h * k; y++) for (let x = 0; x < p.l * k; x++) { const q = (fl(y / k) * p.l + fl(x / k)) * 4, a = p.d[q + 3] / 255; d.set([0, 1, 2].map((i) => p.d[q + i] * a + fond[i] * (1 - a)).concat(255), (y * p.l * k + x) * 4) } writeFileSync(fichier, png({ l: p.l * k, h: p.h * k, d })) }
}

/** Dégradé tramé de l'eau, du haut vers le bas. */
export const eau = (teintes) => { const m = teintes.map(hx); return peinture(W, H, (x, y) => m[fl(cl((y / H) * (m.length - 0.6) + trame(x, y) * 0.55 + 0.1, 0, m.length - 1))]) }

/** Paroi lointaine découpée en blocs ; les bords sont les mêmes dans toutes les zones, pour des fondus invisibles. */
export function lointain(sd, base, ampli, teintes, points, veine = null, P = 512) {
  return peinture(W, P, (x, y) => { const L = base + bruit(3, y, 1, 46, sd, P) * ampli + bruit(5, y, 1, 9, sd, P) * 9 + bruit(7, y, 1, 3, sd, P) * 3, R = W - base - bruit(3, y, 1, 40, sd + 4, P) * ampli - bruit(5, y, 1, 8, sd + 2, P) * 9 - bruit(7, y, 1, 3, sd + 6, P) * 3; if (x > L && x < R) return null
    const e = x < L ? L - x : x - R, [hh, cr] = blocs(x, y, 19, sd + 60, P), [h2] = blocs(x + 1, mod(y + 1, P), 19, sd + 60, P); let k = 0.95 + fl(cl((hh + 5) / 10) * 4) * 0.05; if (cr < 0.05) { if (veine && hash(fl(y / 40), sd) > 0.4) return hx(veine); k *= 0.86 } if (h2 - hh > 0.6) k *= 1.1; if (e < 1.5) k = 1.18
    const pt = hash(x, y, sd); if (pt > 0.9955 && e > 3) return hx(points[fl(pt * 9999) % points.length])
    return mul(lerp(hx(teintes[0]), hx(teintes[1]), cl(e / 60 + trame(x, y) * 0.25)), k).map((v) => Math.round(v / 6) * 6) })
}
export const plansLointains = (d, t1, t2, points, veine) => { d.ecrire('loin.png', lointain(11, 58, 40, t1, points)); d.ecrire('milieu.png', lointain(23, 30, 36, t2, points, veine)) }

/** Bord des parois proches, commun à toutes les zones. */
export const HAUT_PAROI = 2048
export const bordParoi = (y, s) => 11 + bruit(3, mod(y, HAUT_PAROI), 1, 64, s, HAUT_PAROI) * 17 + bruit(5, mod(y, HAUT_PAROI), 1, 23, s + 1, HAUT_PAROI) * 9
/**
 * Parois proches : 2048 pixels sans répétition. `garnir(s, x, y, a, h, g, cote)` pose un élément de décor incliné de `a`.
 * Renvoie les racines des grandes plantes animées : [x, y, variante].
 */
export function parois(d, { teintes, style, brume, garnir, pas = 30, lumiere = 0.9 }) {
  const P = HAUT_PAROI, s = new Scene(W, P, { boucle: true }), plantes = []
  roche(s, (x, y) => x - bordParoi(y, 3), -4, 30, teintes[0], 3, { per: P, style }); roche(s, (x, y) => W - bordParoi(y, 17) - x, -4, 30, teintes[1], 12, { per: P, style })
  let r = 0; const h = () => hash(++r, 77)
  for (const cote of [1, -1]) for (let y = 14 + h() * 20; y < P - 12; y += pas + h() * pas * 1.15) { const b = bordParoi(y, cote > 0 ? 3 : 17); garnir(s, cote > 0 ? b - 6 : W - b + 6, y, cote * (0.5 + h() * 0.5), h, fl(h() * 900), cote) }
  for (let i = 0; i < 12; i++) { const c = i & 1, y = (i + 0.5) * P / 12; plantes.push([Math.round(c ? W - bordParoi(y, 17) + 4 : bordParoi(y, 3) - 4), Math.round(y), i % 3 ? 0 : 1]) }
  const im = s.rendu({ brume: { c: hx(brume[0]), f: brume[1] }, lumiere }); d.ecrire('lueurs.png', im.lueur()); d.ecrire('parois.png', im); return plantes
}

/** Corniche de longueur l et d'épaisseur e, accrochée à gauche, puis sa version droite (suffixe D). `garnir(s, X, y, k)` la décore. */
export function corniche(d, nom, l, e, seed, teinte, style, garnir) {
  for (const droite of [false, true]) { const s = new Scene(l + 26, 110), F = s.W, X = (x) => (droite ? F - x : x), y0 = 60 - e / 2 - 1.5, g = seed * 13
    roche(s, (x0, y) => { const x = X(x0), u = l - x, haut = y0 + bruitDoux(x / 17, g) * 4 - 1.5, bas = 60 + e / 2 - 3 + 9 * Math.sqrt(cl(u / l)) * (e / 20) + bruitDoux(x / 9, g + 11) * 6; return Math.max(haut - y, y - bas, -u + 3 * Math.abs((y - 60) / e)) }, 26, 24, teinte, seed * 2 + (droite ? 1 : 0), { style })
    garnir(s, X, y0 + 3, droite ? -1 : 1); d.images[nom + (droite ? 'D' : '')] = rogner(s.rendu({ alerte: true }), droite ? F : 0, 60) }
}
const bruitDoux = (x, s) => { const i = fl(x), t = x - i; return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * t * t * (3 - 2 * t) }
export const caillou = (s, x, y, r, seed, hex, style, o) => roche(s, (X, Y) => { const a = Math.atan2(Y - y, X - x); return Math.hypot(X - x, (Y - y) * 1.04) - r * (0.93 + 0.1 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 5 + seed * 2)) }, 16, 22, hex, seed, { rugueux: 0.6, style, ...o })

/** Barrière à casser d'une ruée : dalle claire et unie, fissures et chevrons lumineux. La teinte ne doit ressembler à aucun autre obstacle. */
export function fissures(d, teinte, fente = '#fff6a0') {
  for (const [k, nom] of ['fissure0', 'fissure1'].entries()) { const s = new Scene(104, 60)
    roche(s, (x, y) => Math.max(Math.abs(x - 52) - 44, Math.abs(y - 30) - 11 + 2.4 * Math.sin(x / 7 + k * 2)), 20, 18, '#a0a0a0', 31 + k, { rugueux: 0.5, algue: 0 })
    const im = s.rendu({ alerte: true }), { d: p } = im, T = hx(teinte), trait = mul(T, 0.3), point = (x, y, c) => { const i = (Math.round(y) * 104 + Math.round(x)) * 4; if (p[i + 3] === 255) p.set([...c.map((v) => cl(Math.round(v), 0, 255)), 255], i) }
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] === 255 && !(p[i] === 255 && p[i + 1] === 96)) { const l = cl((p[i] * 0.4 + p[i + 1] * 0.4 + p[i + 2] * 0.2) / 150, 0.12, 1.25); p.set(mul(T, l).map((v) => cl(Math.round(v / 8) * 8, 0, 255)), i) }
    for (const [x0, dir] of [[14, 1], [32, -1], [72, 1], [90, -1]]) { let x = x0; for (let y = 16; y < 45; y++) { x += (hash(x0, y, k) - 0.5) * 2.6 + dir * 0.18; point(x + 1, y, trait); point(x, y, hx(fente)); if (hash(y, x0, k + 5) > 0.8) for (let j = 1; j < 6; j++) point(x + dir * j, y + j * 0.6, hx(fente)) } }
    for (const y0 of [22, 30]) for (let e = -7; e <= 7; e++) for (let j = -1; j < 4; j++) point(52 + e, y0 + 7 - Math.abs(e) + j, j < 0 || j > 2 ? trait : [255, 251, 208])
    d.images[nom] = rogner(im, 52, 30) }
}
/** Deux bancs de petits poissons (4 étapes) aux couleurs de la zone. */
export { TAU, cl, fl, hash, hx, lerp, mod, mul }
