// Le Titanic, cassé en deux entre la 3e et la 4e cheminée comme la vraie épave :
// la poupe abîmée en haut, la proue mieux conservée en bas, et des débris entre les deux.
import { TAU, cl, fl, hash, hx, mod } from './atelier.mjs'
import * as F from './formes.mjs'
import { neon } from './moteur.mjs'
import * as V from './vivant.mjs'

const uni = V.uni, L = 232, CASSURE = -40
const flanc = (X) => 21 * Math.min(1, ((L - X) / 62) ** 0.6 || 0) * Math.min(1, ((X + L) / 34) ** 0.5 || 0)
/** Bord déchiré : la tôle ne cède pas à la même longueur d'un pont à l'autre. */
const dent = (Y, s) => (hash(fl((Y + 40) / 4), s) - 0.5) * 13 + Math.sin(Y * 0.9 + s) * 2

export function titanic(d, i) {
  d.image(`titanic${i}`, 270, 640, (s, x, y) => {
    const noir = F.grain('#34406c', 3), blanc = F.grain('#e8ecfc', 5), rouille = F.grain('#a8603c', 3), acier = F.grain('#5c648c', 3)
    const lum = (X, k, vie) => (hash(X, k, 5) > vie ? hx('#1c1834') : neon(hx(hash(X, k) > 0.7 ? '#fff4b0' : '#ffc85a'), hash(X, k, i) > 0.1 ? 1 : 0.35))
    /** Repère de coque dont le point (cx, 0, 0) tombe en (px, py) à l'écran. */
    const pose = (cx, px, py, o) => { const e = s.groupe(0, 0, 0, o).ecran([cx, 0, 0]); return s.groupe(px - e[0], py - e[1], 80 - e[2], o) }
    /** Intérieur mis à nu : planchers clairs, cabines sombres, quelques lampes. */
    const ponts = (q, vie) => (mod(q[1] + 40, 6) < 1.6 ? hx('#d8a878') : mod(q[2] + 40, 8) < 1.3 ? hx('#8c5c50') : hash(fl(q[2] / 8), fl(q[1] / 6), 9) < vie * 0.4 ? neon(hx('#ffb44a'), 0.9) : hx('#2c1c34'))
    const cheminee = (g, a, b, j) => g.tube(a, b, 8.4, 8.4, (q, n, t) => (t > 0.76 ? hx('#241c3c') : hash(fl(q[0] / 3), fl(q[1] / 5), j) > 0.8 ? hx('#a05c2c') : hx('#f0a040')))

    const moitie = (g, k, vie) => {
      // k = 1 : proue (X au-delà de la cassure) ; k = -1 : poupe.
      const bout = (Y, g0) => CASSURE + k * (4 + g0) + dent(Y, k + 3), use = (X) => cl(1 - Math.abs(X - CASSURE) / 70)
      g.volume((X, Y, Z) => {
        const haut = -8 - Math.max(0, X - 130) ** 2 * 0.0012 - Math.max(0, -X - 170) ** 2 * 0.001, fond = 27 - Math.max(0, -X - 196) * 0.6 - Math.max(0, X - 214) * 0.7
        return Math.max(haut - Y, Y - fond, Math.abs(Z) - flanc(cl(X, -L + 0.1, L - 0.1)) * (1 - Math.max(0, Y - 8) * 0.016), Math.abs(X) - L, k * (bout(Y, 0) - X)) * 0.55
      }, [0, 10, 0], L + 6, (q, n) => {
        const [X, Y] = q
        if (-k * n[0] > 0.55 && Math.abs(X - CASSURE) < 26) return ponts(q, vie)
        if (hash(fl(X / 6), fl(Y / 5), 11) < use(X) * 0.75) return rouille(q)
        if (Y > 17) return hash(fl(X / 5), fl(Y / 3), 2) > 0.6 ? hx('#8c3434') : hx('#b0443c')
        if (Y > 15.4) return hx('#e8ecfc')
        if (Math.abs(Y + 5.4) < 0.8) return hx('#ffd86a')
        if (hash(fl(X / 9), fl(Y / 6), 7) > (k > 0 ? 0.84 : 0.66)) return hx('#a8603c')
        for (const r of [0, 1, 2]) if (Math.abs(Y - (r * 5 - 0.6)) < 1 && mod(X, 6) < 2.2 && Math.abs(X) < 208) return lum(fl(X / 6), r, vie)
        return noir(q)
      }, { rond: false })
      // Ponts supérieurs, en escalier jusqu'à la cassure.
      for (const [a, b, h0, h1, z, r] of [[-150, 124, -17, -8, 17, 1], [-118, 108, -25, -17, 15, 2], [-86, 96, -31, -25, 12, 3]]) {
        const c = CASSURE + k * (2 + r * 5), [x0, x1] = k > 0 ? [c, b] : [a, c]
        g.boite(x0, x1, h0, h1, -z, z, (q, n) => (-k * n[0] > 0.6 ? ponts(q, vie) : hash(fl(q[0] / 5), fl(q[1] / 3), 4) < use(q[0]) * 0.55 ? rouille(q) : Math.abs(q[1] - (h0 + h1) / 2 - 0.5) < 1.7 && mod(q[0], 7) < 4 ? lum(fl(q[0] / 7), r + 5, vie) : blanc(q)))
      }
      // Poutres tordues qui dépassent de la déchirure.
      for (let j = 0; j < 7; j++) { const Y = -20 + j * 7, Z = (hash(j, k + 2) - 0.5) * 24, X = bout(Y, 0), l = 9 + hash(j, 7) * 13, e = (hash(j, 8) - 0.5) * 16; g.tube([X + k * 6, Y, Z], [X - k * l * 0.6, Y + e * 0.3, Z], 1.3, 1.1, j % 2 ? rouille : acier).tube([X - k * l * 0.6, Y + e * 0.3, Z], [X - k * l, Y + e, Z + 3], 1.1, 0.7, j % 2 ? rouille : acier) }
      // Coraux posés le long du pont.
      for (let j = 0; j < 26; j++) { const X = -200 + j * 16 + hash(j, 3) * 8; if (k * (X - CASSURE) < 16) continue; V.acropore(s, ...g.ecran([X, -7, flanc(X) - 2]).map((v, m) => (m === 2 ? v + 2 : v)), 5 + hash(j, 4) * 5, 1.5, 1.2 + hash(j) - 0.5, V.TEINTES[['bleu', 'rose', 'vert', 'ocre'][j % 4]], j) }
    }

    // La poupe : retournée par la chute, presque éteinte, hélices à l'air.
    const p = pose(-136, x + 4, y - 158, { roulis: 1.92, lacet: -0.42, plongee: 0.12 })
    moitie(p, -1, 0.3)
    cheminee(p, [-74, -28, 0], [-92, -56, 4], 0)
    p.tube([-136, -10, 0], [-141, -46, 0], 2.2, 1.6, F.grain('#c88c4c', 4)).tube([-141, -46, 0], [-122, -58, 6], 1.5, 1, F.grain('#c88c4c', 4))
    p.boite(-236, -224, 2, 26, -1.6, 1.6, rouille)
    for (const Z of [-11, 11]) { p.tube([-206, 21, Z], [-219, 21, Z], 2.4, 2, acier); for (let j = 0; j < 3; j++) { const a = j * TAU / 3 + 0.5; p.tube([-219, 21, Z], [-220, 21 + Math.cos(a) * 9, Z + Math.sin(a) * 9], 1.8, 3, uni('#e0a83c')) } }

    // La proue : droite, encore éclairée.
    const a = pose(96, x + 2, y + 128, { roulis: 1.16, lacet: 0.4, plongee: 0.12 })
    moitie(a, 1, 0.92)
    for (const [j, X] of [26, 70].entries()) { cheminee(a, [X, -30, 0], [X - 6, -63, 0], j + 1); for (const e of [-1, 1]) a.tube([X, -60, 0], [X + e * 22, -31, 9], 0.6, 0.6, uni('#8c94c0')) }
    a.tube([150, -10, 0], [142, -82, 0], 2.2, 1.2, F.grain('#c88c4c', 4)).tube([142, -80, 0], [82, -40, 6], 0.5, 0.5, uni('#7c84b0')).boule([146, -50, 0], [3.4, 4, 3.4], (() => { const c = neon(hx('#fff0a0'), 1); return () => c })())
    for (let j = 0; j < 4; j++) a.boule([-6 + j * 24, -27, 18], [8, 3.4, 3], blanc)

    // Entre les deux : la 3e cheminée arrachée, des tôles et des hublots à la dérive.
    const v = s.groupe(x + 46, y - 22, 80, { roulis: 0.5, lacet: 0.5 }); cheminee(v, [0, 17, 0], [0, -17, 0], 3)
    for (let j = 0; j < 18; j++) {
      const g = s.groupe(x - 74 + hash(j, 21) * 140, y - 52 + hash(j, 22) * 62, 60, { roulis: hash(j, 23) * 3, lacet: hash(j, 24) * 1.2 }), t = 2.5 + hash(j, 25) * 5
      if (j % 4 === 3) g.boule([0, 0, 0], [3, 3, 1.4], uni('#ffd86a')).boule([0, 0, 1], [1.8, 1.8, 1], uni('#7cd4f0'))
      else g.boite(-t, t, -t * 0.5, t * 0.5, -0.8, 0.8, [rouille, noir, blanc][j % 3])
    }
  }, { alerte: false, brume: { c: [36, 90, 150], f: 0.14 } })
}
