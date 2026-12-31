// Les cinq personnages, dans leurs trois tenues. Repère du corps : tête vers +x, dos vers -y.
import { Dossier, TAU, cl, fl, hash, hx, mod, mul } from './atelier.mjs'
import { grain } from './formes.mjs'
import { Scene, neon, numero, rogner } from './moteur.mjs'
import { uni } from './vivant.mjs'
const NET = { net: true }

/** Corps orienté par `cap` : près de la verticale, il se présente de dos. */
const corps = (sc, x, y, cap) => { const v = cl((Math.abs(cap) * 180 / Math.PI - 58) / 32); return sc.groupe(x, y, 40, { lacet: 0.14 * (1 - v), roulis: cap, vrille: v * Math.PI / 2 }) }
const tissu = (hex) => (q) => { const k = hash(fl(q[0] / 3), fl((q[1] + q[2]) / 2), 4), f = hash(fl(q[0]), fl(q[1] + q[2])); return mul(hx(hex), (k > 0.8 ? 0.86 : k < 0.12 ? 1.12 : 1) * (f > 0.92 ? 0.9 : 1)) }
/** Jambe battante terminée par une palme ou une botte. */
function jambe(g, h, p, { m, r = 4, luit, palme, bout, longue = 19, l = 11, ample = 0.34, large = 3.2 }) {
  const a = Math.sin(p) * ample, b = a - 0.12 + Math.sin(p - 0.9) * ample, c = b + Math.sin(p - 1.8) * 0.5, zz = h[2], k = [h[0] - l * Math.cos(a), h[1] + l * Math.sin(a), zz], f = [k[0] - l * Math.cos(b), k[1] + l * Math.sin(b), zz]
  g.tube(h, k, r, r * 0.78, m).tube(k, f, r * 0.75, r * 0.55, (q, n, t) => (t > 0.8 ? neon(hx(luit), 1) : m(q)))
  const [cs, sn] = [Math.cos(c), Math.sin(c)], loc = (X, Y) => { const u = -(X - f[0]) * cs + (Y - f[1]) * sn, w = (X - f[0]) * sn + (Y - f[1]) * cs; return [u, w - u * u * 0.012 * Math.sin(p - 2.4)] }
  g.volume((X, Y, Z) => { const [u, w] = loc(X, Y); return Math.max(Math.abs(w) - 1.3 + u * 0.03, Math.abs(Z - zz) - 2 - cl(u / 16) * large, -1.5 - u, u - longue) * 0.85 }, [f[0] - longue * 0.5 * cs, f[1] + longue * 0.5 * sn, zz], longue * 0.7 + 2, (q) => { const [u] = loc(q[0], q[1]); return u > longue - 3 ? neon(hx(bout), 0.9) : mul(hx(palme), fl(q[2]) % 3 === 0 || u < 2 ? 0.62 : 1) })
}
const deux = (f) => { for (const s of [1, -1]) f(s) }

const DESSINS = {
  plongeur(sc, x, y, cap, ph, t) {
    const g = corps(sc, x, y, cap), m = tissu(t.combi), N = uni('#2a2030')
    g.tube([-4, 0, 0], [13, -1, 0], 5.2, 6.6, (q) => (Math.abs(q[0] + 3) < 1.4 ? hx('#3a2430') : Math.abs(q[0] - 6) < 1.3 ? neon(hx(t.luit), 1) : m(q)))
    deux((s) => jambe(g, [-6, 0.6, s * 3.2], ph + (s > 0 ? 0 : Math.PI), { m, luit: t.luit, palme: t.palme, bout: t.bout }))
    deux((s) => g.tube([11, 0, s * 6], [3, 4, s * 9], 2.5, 2, m).tube([3, 4, s * 9], [-4, 3, s * 7], 2, 1.7, uni('#dc9c74')))
    g.tube([-2, -9, 0], [14, -9.6, 0], 4, 4, (q) => (Math.abs(q[0] - 2) < 1.2 || Math.abs(q[0] - 10) < 1.2 ? mul(hx(t.palme), 0.3) : mul(hx(t.palme), hash(fl(q[0]), fl(q[1] + q[2])) > 0.9 ? 0.85 : 1))).tube([18, -9.7, 0], [19.6, -9.7, 0], 2, 1.6, uni('#b8c0c8'))
    g.boule([22, -2.4, 0], [6.8, 6.4, 6], (q) => (q[0] > 1.5 && q[1] > 0 ? hx('#dc9c74') : mul(hx(t.combi), 0.66)))
    g.boule([26.2, -3, 0], [3.6, 4, 6], uni('#ff4870')).boule([27.6, -3.2, 0], [3, 3, 5.6], (q) => (q[0] + q[1] < 0 ? hx('#e0f8f8') : hx('#5ceaff')), NET)
    g.tube([29, 2.6, 0], [26, 3, 5], 1.6, 1.4, N).tube([26, 3, 5], [19, -3, 7.4], 0.9, 0.9, N).tube([19, -3, 7.4], [17, -9, 3], 0.9, 0.9, N)
  },
  scaphandrier(sc, x, y, cap, ph, t) {
    const g = corps(sc, x, y, cap), m = tissu(t.toile), L = (q) => { const c = hx(t.metal); return hash(fl(q[0] / 2), fl((q[1] + q[2]) / 2), 6) > 0.8 ? mul(c, 0.8) : c }
    g.tube([-6, 0, 0], [12, -0.5, 0], 8.4, 9, (q) => (Math.abs(q[0] + 4) < 1.6 ? hx('#5c3424') : m(q))).tube([12, 0, 0], [15, 0, 0], 10, 8.4, L)
    deux((s) => { const p = ph + (s > 0 ? 0 : Math.PI), a = Math.sin(p) * 0.24, k = [-10 - 10 * Math.cos(a), 1 + 10 * Math.sin(a), s * 5], b = a - 0.1 + Math.sin(p - 0.9) * 0.24, f = [k[0] - 9 * Math.cos(b), k[1] + 9 * Math.sin(b), s * 5.4]; g.tube([-8, 1, s * 4.6], k, 5.4, 4.8, m).tube(k, f, 4.6, 4, m).tube(f, [f[0] - 5, f[1] + 0.6, f[2]], 5.4, 5.8, L).boule([f[0] - 7, f[1] + 1.6, f[2]], [2.2, 6.4, 5.6], uni('#4c4460')) })
    deux((s) => { const b = Math.sin(ph + s) * 1.5; g.tube([9, 1, s * 9], [1, 4 + b, s * 13], 4.4, 3.8, m).tube([1, 4 + b, s * 13], [-6, 5 + b, s * 12], 3.6, 3, m).boule([-9, 5 + b, s * 12], [3.6, 3, 3], L) })
    g.boite(-3, 9, -13, -8, -6, 6, (q) => (Math.abs(q[2]) < 1 ? neon(hx(t.luit), 0.9) : mul(L(q), 0.8)))
    g.boule([23.5, -1, 0], [10.4, 10.4, 10.4], (q) => (Math.abs(q[0] + 5) < 0.9 ? mul(hx(t.metal), 0.55) : L(q)))
    const hublot = (c, r) => g.boule(c, r.map((v) => v * 1.35), (q) => mul(L(q), 0.75)).boule(c.map((v, i) => v * 1 + (i === 0 ? 0.8 : Math.sign(v) * 1.4)), r, (q) => (q[0] + q[1] < -1 ? [255, 255, 255] : neon(hx(t.luit), 0.9)), NET)
    hublot([32, -1, 0], [2.6, 4.4, 4.4]); deux((s) => hublot([24, -1, s * 9], [3.6, 3.6, 1.8])); g.boule([22, -11, 0], [3, 2, 3], (q) => mul(L(q), 0.8)).boule([22, -12, 0], [2, 1.6, 2], () => neon(hx(t.luit), 0.9), NET)
    let p = [18, -10, 0]; for (let i = 1; i < 9; i++) { const e = [18 - i * 6.4, -13 - Math.sin(i * 0.8 - ph) * 2.4, Math.sin(i * 0.6 + ph) * 3]; g.tube(p, e, 1.5, 1.4, (q, n, u) => (u > 0.5 ? hx('#ff9a5a') : hx('#b84c3c'))); p = e }
  },
  sirene(sc, x, y, cap, ph, t) {
    const g = corps(sc, x, y, cap), id = numero(), peau = uni('#e8a884'), ec = (q) => { const e = mod(q[0] + (fl(q[2] / 3) & 1) * 2, 4) < 1; return e ? neon(hx(t.luit), 0.7) : hash(fl(q[0] / 4), fl(q[2] / 3), 3) > 0.7 ? mul(hx(t.queue), 1.2) : hx(t.queue) }
    g.tube([-4, 0, 0], [12, -0.5, 0], 5, 5.6, ec).tube([12, -0.5, 0], [16, -1, 0], 4, 2.6, peau)
    let p = [-4, 0, 0]; for (let i = 0; i < 9; i++) { const u = (i + 1) / 9, e = [-4 - (i + 1) * 4, Math.sin(ph - u * 3) * u * 7, 0], r = (k) => 5.4 * (1 - k * 0.72); g.tube(p, e, r(i / 9), r(u), ec, { id }); p = e }
    const bat = Math.cos(ph - 3) * 5; deux((s) => g.volume((X, Y, Z) => { const u = p[0] - X, z = s * Z; return Math.max(Math.abs(Y - p[1] - bat * u / 14) - 1.3, z - 2 - u * 0.9, -z - 0.3 + u * 0.14, u - 15 + z * 0.3, -1 - u) * 0.72 }, [p[0] - 8, p[1] + bat * 0.5, s * 6], 15, (q) => (p[0] - q[0] > 10 - Math.abs(q[2]) * 0.3 ? neon(hx(t.luit), 0.9) : fl(Math.abs(q[2])) % 3 ? hx(t.queue) : mul(hx(t.queue), 0.7))))
    deux((s) => { const b = Math.sin(ph + s) * 2; g.tube([11, 0, s * 5.4], [16, 4 + b, s * 10], 2, 1.8, peau).tube([16, 4 + b, s * 10], [25, 5 + b, s * 9], 1.8, 1.4, peau).boule([26.5, 5 + b, s * 9], [2, 1.7, 1.7], peau) })
    g.boule([21, -0.5, 0], [6.4, 6.2, 6], peau).boule([20, -2.4, 0], [6.8, 6.2, 6.7], tissu(t.cheveux)).boule([24.5, 0.6, 3.2], [1.4, 1.6, 1.2], uni('#241430'), NET)
    for (let i = 0; i < 7; i++) { const z = (i - 3) * 2.5; let q = [18, -4.4, z]; const M = tissu(t.cheveux); for (let j = 1; j < 7; j++) { const e = [18 - j * 5.2, -7 - Math.sin(j * 0.8 - ph + i * 0.7) * 2.6, z * (1 + j * 0.14) + Math.sin(j * 0.7 - ph + i) * 1.4]; g.tube(q, e, 3 - j * 0.32, 2.7 - j * 0.32, (w) => (i % 3 === 1 && j > 3 ? neon(hx(t.meche), 0.7) : M(w))); q = e } }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.boule([20 + Math.cos(a) * 2.2, -8.6, 3 + Math.sin(a) * 2.2], [1.7, 1.3, 1.7], () => neon(hx(t.luit), 0.95)) }
  },
  robot(sc, x, y, cap, ph, t) {
    const g = corps(sc, x, y, cap), M = (q) => { const c = hx(t.metal), j = mod(q[0] + 40, 8) < 0.9; return mul(c, j ? 0.6 : hash(fl(q[0] / 3), fl((q[1] + q[2]) / 3), 2) > 0.8 ? 0.9 : 1) }, S = uni('#3c4464')
    g.boite(-8, 12, -7, 7, -8.4, 8.4, (q) => (Math.abs(q[2]) < 2.6 && Math.abs(q[0] - 2) < 5 ? (fl(q[0]) % 3 ? neon(hx(t.luit), 0.95) : hx('#241c3c')) : Math.abs(Math.abs(q[2]) - 6.2) < 0.7 && Math.abs(Math.abs(q[0] - 2) - 7) < 0.8 ? hx('#241c3c') : M(q)))
    deux((s) => { g.tube([-9, 0, s * 6], [-19, 0, s * 6.4], 4.2, 3.4, M).tube([-19, 0, s * 6.4], [-21, 0, s * 6.4], 4.4, 4.4, S); const a = ph * 2 + s; for (const k of [0, Math.PI]) g.tube([-22.5, 0, s * 6.4], [-22.5, Math.cos(a + k) * 5, s * 6.4 + Math.sin(a + k) * 5], 1.5, 1.9, () => neon(hx(t.luit), 0.8)); g.boule([-25 - (1 + Math.sin(ph * 2 + s)) * 1.5, 0, s * 6.4], [3.4, 2, 2], () => neon([255, 255, 255], 0.9)) })
    deux((s) => { const b = Math.sin(ph + s) * 2; g.boule([8, 0, s * 10], [3.6, 3.6, 3.6], S).tube([8, 0, s * 11], [0, 4 + b, s * 14], 2, 2, S).tube([0, 4 + b, s * 14], [9, 6 + b, s * 14], 2.6, 2.6, M); for (const k of [-1, 1]) g.tube([10, 6 + b, s * 14 + k * 1.6], [15, 6 + b, s * 14 + k * 2.4], 1.3, 0.9, uni('#ff4a5c')) })
    g.tube([13, 0, 0], [15, 0, 0], 3.6, 3.6, S).tube([16, 0, 0], [25, 0, 0], 7.6, 7.6, M).boule([25, 0, 0], [6, 7.6, 7.6], (q) => (q[0] > 1.4 ? (Math.abs(q[2]) < 5.4 && Math.abs(q[2]) > 1.4 ? neon(hx(t.oeil), 1) : hx('#1c1434')) : M(q)))
    g.tube([18, -7, 0], [18, -13, 0], 0.9, 0.9, S).boule([18, -14, 0], [2.3, 2.3, 2.3], () => neon(hx(t.oeil), 0.6 + 0.4 * Math.sin(ph)), NET); g.boite(18, 22, -8.6, -7, -4, 4, () => neon(hx(t.luit), 0.8))
  },
  girafe(sc, x, y, cap, ph, t) {
    const g = corps(sc, x, y, cap), m = pelage(t); g.boule([0, 0, 0], [14, 8.4, 8.8], m).tube([8, -1, 0], [15, -2, 0], 6.8, 5.2, m)
    for (const [i, X] of [7, -8].entries()) deux((s) => jambe(g, [X, 3, s * 6.4], ph + i * 1.6 + (s > 0 ? 0 : Math.PI), { m, r: 3, luit: t.luit, palme: t.palme, bout: t.bout, longue: 15, l: 9, ample: 0.42, large: 3 }))
    let p = [-13, -3, 0]; for (let i = 1; i < 5; i++) { const e = [-13 - i * 4, -5 - Math.sin(ph - i) * 1.4, Math.sin(ph - i * 0.8) * 2.4]; g.tube(p, e, 1.4, 1.2, tissu(t.robe)); p = e } g.boule([p[0] - 1, p[1], p[2]], [3, 2, 2], uni(t.tache))
    g.tube([-6, -9, 0], [7, -9.6, 0], 3.6, 3.6, (q) => (Math.abs(q[0]) < 1.1 || Math.abs(q[0] - 6) < 1 ? hx('#2a2030') : hx(t.palme)))
  },
}
const pelage = (t) => (q) => { const u = q[0] / 5.4, v = Math.atan2(q[2], -q[1]) * 1.5; let a = 9, b = 9, c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = fl(u) + i, Y = fl(v) + j, d = Math.hypot(X + 0.5 + (hash(X, Y, 1) - 0.5) * 0.6 - u, Y + 0.5 + (hash(X, Y, 2) - 0.5) * 0.6 - v); if (d < a) { b = a; a = d; c = hash(X, Y, 3) } else if (d < b) b = d } return q[1] > 5 ? mul(hx(t.robe), 1.1) : b - a < 0.2 ? tissu(t.robe)(q) : c > 0.62 && a < 0.4 ? neon(hx(t.luit), 0.85) : hx(t.tache) }
/** Tête de girafe : masque, ossicones et un tuba beaucoup trop long. (0, 0) est l'attache du cou. */
function tete(sc, x, y, cap, t) {
  const g = corps(sc, x, y, cap), m = tissu(t.robe); g.boule([2, 0, 0], [6.4, 5.6, 5.4], m).tube([5, 1, 0], [15, 2.4, 0], 4.8, 3.8, m).boule([16, 2.6, 0], [3.6, 4, 4.2], tissu(t.museau))
  deux((s) => { g.tube([-1, -4, s * 2.6], [-4, -10, s * 3.6], 1.4, 1.3, m).boule([-4.4, -11, s * 3.8], [2, 2, 2], () => neon(hx(t.luit), 0.9)); g.tube([-3, -2, s * 5], [-7, -3, s * 11], 2.2, 0.8, m).boule([17.6, 0.8, s * 2.2], [1, 1, 1], uni('#5c2c2c'), NET) })
  g.boule([6, -2.6, 0], [4.8, 4.2, 6.8], uni('#ff4870')).boule([7, -3.6, 0], [4, 3.8, 6.2], (q) => (Math.abs(Math.abs(q[2]) - 3.4) < 1.5 && Math.abs(q[0]) < 1.7 ? hx('#1c1030') : q[0] < -1 ? hx('#e0f8f8') : hx('#5ceaff')), NET)
  g.tube([15, 4, 3], [15, 3, 7.4], 1.3, 1.3, uni(t.palme)).tube([15, 3, 7.4], [-34, -6, 9], 1.6, 1.6, (q) => (mod(q[0] + 60, 9) < 2 ? neon(hx(t.bout), 0.9) : hx(t.palme))).tube([-34, -6, 9], [-38, -7, 9], 2.2, 2.2, () => neon(hx(t.luit), 1))
}

const TENUES = {
  plongeur: [{ combi: '#1c58b8', luit: '#6cffff', palme: '#ff48bc', bout: '#ffc4f4' }, { combi: '#2c2c50', luit: '#b4ff3c', palme: '#7cf02c', bout: '#f0ffb0' }, { combi: '#6c2ca8', luit: '#ffd84a', palme: '#ff7a1c', bout: '#ffe8a0' }],
  scaphandrier: [{ toile: '#c89c64', metal: '#f0a038', luit: '#8cfff0' }, { toile: '#5c78c8', metal: '#3cb0f4', luit: '#fff06a' }, { toile: '#a87cd0', metal: '#f03cb0', luit: '#8cffd8' }],
  sirene: [{ queue: '#14b49c', luit: '#8cffe0', cheveux: '#e83c5c', meche: '#ffa06a' }, { queue: '#f0503c', luit: '#ffd86a', cheveux: '#3c2c8c', meche: '#8c8cff' }, { queue: '#8c4af0', luit: '#ff9af8', cheveux: '#3cd8c8', meche: '#e0ffb0' }],
  robot: [{ metal: '#b4c4d8', luit: '#4ae8ff', oeil: '#ff5a4a' }, { metal: '#8c4ae0', luit: '#ff6af0', oeil: '#7afff0' }, { metal: '#3c5454', luit: '#a8ff3c', oeil: '#ffe03c' }],
  girafe: [{ robe: '#ffd070', tache: '#b85c2c', luit: '#6cffe8', museau: '#fff0c8', palme: '#ff48bc', bout: '#ffc4f4' }, { robe: '#ff9ad8', tache: '#c81c94', luit: '#f8ff6a', museau: '#ffe0f4', palme: '#28c8f0', bout: '#c8fcff' }, { robe: '#5868d0', tache: '#2c1c74', luit: '#ff7af0', museau: '#a8b8ff', palme: '#ffb02c', bout: '#fff0a0' }],
}
export const CRANS = [11, 12, 13, 14, 15, 16, 17, 18]
export function portrait(sc, x, y, id, i) {
  const t = TENUES[id][i]; if (id !== 'girafe') return DESSINS[id](sc, x, y, 0.95, 1.2, t)
  DESSINS.girafe(sc, x - 14, y - 22, 0.95, 1.2, t); const g = sc.groupe(x - 14, y - 22, 40), id2 = numero(), P = [[8, 11], [16, 19], [26, 24], [35, 30], [38, 41]]; P.forEach((p, j) => { const q = P[j + 1]; if (q) g.tube([...p, 0], [...q, 0], 4.8 - j * 0.3, 4.5 - j * 0.3, (w) => (hash(fl(w[0] / 5), fl(w[1] / 5), 4) > 0.45 ? hx(t.tache) : tissu(t.robe)(w)), { id: id2 }) }); tete(sc, x + 24, y + 20, 1.2, t)
}
function perso(id, i) {
  const d = new Dossier(`persos/${id}-${i}`), t = TENUES[id][i]
  for (const c of CRANS) d.anime(`c${c}_`, 8, 150, 150, (s, x, y, ph) => { DESSINS[id](s, x, y, (c - 9) * Math.PI / 18, ph, t); return [x, y] }, { alerte: false })
  if (id === 'girafe') { for (const c of CRANS) d.image(`tete${c}`, 130, 130, (s, x, y) => { tete(s, x, y, (c - 9) * Math.PI / 18, t); return [x, y] }, { alerte: false })
    // Vertèbres du cou : un disque de contour et deux anneaux de pelage, enfilés par le jeu.
    for (let k = 0; k < 3; k++) { const s = new Scene(24, 24); s.groupe(12, 12, 20).boule([0, 0, 0], [5.4, 5.4, 5.4], (q) => (k && Math.hypot(q[0] - (k > 1 ? 2 : -2), q[1]) < 3.3 ? (k > 1 ? neon(hx(t.luit), 0.8) : hx(t.tache)) : tissu(t.robe)(q))); const im = s.rendu(); d.images[`cou${k}`] = rogner(im, 12, 12); for (let j = 0; j < im.d.length; j += 4) if (im.d[j + 3]) im.d.set([36, 20, 42, 255], j); d.images.couT = rogner(im, 12, 12) } }
  d.finir({}, 1024); d.apercu = [...(id === 'girafe' ? ['tete18', 'tete13', 'cou0', 'cou1', 'cou2'] : []), 'c18_0', 'c18_3', 'c15_1', 'c11_0']; return d
}
export const PLANCHES = Object.fromEntries(Object.keys(TENUES).flatMap((id) => [0, 1, 2].map((i) => [`${id}-${i}`, () => perso(id, i)])))
