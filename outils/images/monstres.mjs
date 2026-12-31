// Les prédateurs. Tous plongent tête en bas ; chaque fonction renvoie l'ancrage : le bout de la gueule.
import { cl, fl, hash, hx, mod, mul, neon, numero, poly } from './moteur.mjs'
import { grain } from './formes.mjs'
import { uni } from './vivant.mjs'
const NET = { net: true }, DOWN = { roulis: Math.PI / 2 }

/** Long corps ondulant : murène, léviathan, mosasaure selon les réglages. */
export function serpent(sc, x, y, ph, gueule, { hex, ventre, tache, luit, r = 13, museau = 8, crete = 0, cornes = false, nageoires = false, ecailles = false, dents = 7, dos = 0 }) {
  const g = sc.groupe(x, y, 34, { ...DOWN, vrille: dos * Math.PI / 2, rond: true }), id = numero(), k = r / 13, fin = 12 * k + museau, B = hx(hex)
  const peau = (Y0 = 0) => (q, n) => { const Y = q[1] - Y0, h = hash(fl(q[0] / 4), fl((Y + q[2] * 0.6) / 4), 5); if (Y > r * 0.45) return grain(ventre, 6)(q); if (ecailles && mod(q[0] + (fl((Y + q[2]) / 4) & 1) * 3, 6) < 1) return mul(B, 0.6); if (h > 0.8) return neon(hx(luit), 0.55); return h < 0.3 ? grain(tache, 4)(q) : grain(hex, 5)(q) }
  const pt = (i) => { const a = Math.min(i * 1.5, 17) * (dos ? 0 : 1), b = Math.min(i * 1.5, 17) * (dos ? 1 : 0), s = Math.sin(i * 0.42 - ph); return [-22 * k - i * 6.2, -a * s, b * s] }, n = 22
  for (let i = 0; i < n; i++) { const p = pt(i), q = pt(i + 1), e = nageoires ? 1 + 0.5 * Math.sin(Math.min(1, i / 11) * Math.PI) - Math.max(0, i - 10) * 0.07 : 1 + 0.12 * Math.sin(Math.min(1, i / 9) * 3) - i * 0.012, R = r * Math.max(0.25, e); g.tube(p, q, R, R * 0.985, (w, m, t) => (i % 3 === 1 && Math.abs(t - 0.5) < 0.13 && w[1] - p[1] < r * 0.4 ? neon(hx(luit), 0.9) : peau(p[1])(w, m)), { id })
    if (crete && i % (crete > 10 ? 1 : 2) === 0) g.tube([p[0], p[1] - R * 0.9, p[2]], [p[0] - 6, p[1] - R - crete * (1 - i / n * 0.5), p[2]], 2.6, 0.5, (w, m, t) => (t > 0.55 ? neon(hx(luit), 0.9) : hx(tache))) }
  if (nageoires) for (const [i, l] of [[3, 34], [13, 24]]) for (const s of [-1, 1]) { const p = pt(i), bat = Math.sin(ph + i) * 5, f = poly([[-8, 0], [6, 2], [-6, l], [-15, l + 3]]); g.volume((X, Y, Z) => Math.max(f(X - p[0], s * Z), Math.abs(Y - p[1] - 8 - bat * (s * Z) / l) - 1.8) * 0.8, [p[0] - 5, p[1] + 8, s * l / 2], l * 0.8, grain(tache, 8)); g.volume((X, Y, Z) => Math.max(f(X - p[0], (Y - p[1]) * 1 - r * 0.6), Math.abs(Z - 9 - bat * 0.4) - 1.8) * 0.8, [p[0] - 5, p[1] + l * 0.6 + r * 0.4, 9], l * 0.8, grain(tache, 8)) }
  // Tête : crâne, mâchoire du haut, mâchoire du bas articulée.
  const an = gueule * 0.62, bas = (u, v) => [-12 * k + u * Math.cos(an) - v * Math.sin(an), 5 * k + u * Math.sin(an) + v * Math.cos(an)], bout = bas(fin + 8 * k, 1)
  g.boule([-12 * k, -1, 0], [20 * k, 14.5 * k, 14 * k], peau()).tube([-8 * k, -5 * k, 0], [fin, -3.5 * k, 0], 11 * k, 5.6 * k, peau())
  g.tube([-14 * k, ...[5 * k], 0], [...bout, 0], 8.5 * k, 4 * k, (q) => grain(ventre, 9)(q)).boule([-2 * k, 2 * k + gueule * 4, 0], [10 * k, (4 + gueule * 5) * k, 8 * k], uni('#b01858'))
  for (let i = 0; i < dents; i++) { const t = i / (dents - 1), X = 1 * k + t * (fin - 1), z = (8.4 - t * 4.5) * k; g.tube([X, 0.8 * k, z], [X + 0.6, (6.4 - (i & 1) * 2) * k, z], 1.5 * k, 0.2, uni('#fffbe8'), NET); if (gueule > 0.25) { const [u, v] = bas(12 * k + t * (fin - 4), -2.4 * k), [a, b] = bas(12 * k + t * (fin - 4) + 0.5, -7 * k); g.tube([u, v, z - 1], [a, b, z - 1], 1.4 * k, 0.2, uni('#fffbe8'), NET) } }
  for (const s of [-1, 1]) g.boule([-6 * k, -8 * k, s * 10.6 * k], [4.4 * k, 4 * k, 2.6 * k], uni('#1c1430')).boule([-5.4 * k, -7.8 * k, s * 12.2 * k], [2.9 * k, 2.9 * k, 1.8 * k], (q) => (Math.abs(q[0]) < 0.8 ? hx('#1c0414') : neon(hx('#ffe04a'), 0.9)), NET)
  if (cornes) for (const s of [-1, 1]) g.tube([-20 * k, -9 * k, s * 7], [-40 * k, -20 * k, s * 13], 3, 1.8, grain('#ffe8b0', 3)).tube([-40 * k, -20 * k, s * 13], [-52 * k, -18 * k, s * 16], 1.8, 0.4, () => neon(hx(luit), 0.9))
  return g.ecran([fin + 2, 3 * k + gueule * 6 * k, 0])
}

/** Kraken : manteau, yeux, bec, huit bras. `yeux` = 1 donne l'œil des profondeurs. */
export function kraken(sc, x, y, ph, gueule, { hex, tache, luit, yeux = 2 }) {
  const g = sc.groupe(x, y, 40), bat = Math.sin(ph) * 2, peau = (q) => { const h = hash(fl(q[0] / 4), fl(q[1] / 4), 7); return h > 0.86 ? neon(hx(luit), 0.6) : h < 0.25 ? grain(tache, 4)(q) : grain(hex, 5)(q) }
  g.boule([0, -84, -8], [36 + bat, 52 - bat, 30], peau).boule([0, -32, 0], [32, 25, 26], peau)
  for (const s of [-1, 1]) g.volume((X, Y, Z) => Math.max(poly([[22, -120], [52, -108], [44, -82], [26, -70]])(s * X, Y), Math.abs(Z + 8) - 2) * 0.8, [s * 38, -95, -8], 32, grain(tache, 6))
  if (yeux === 2) for (const s of [-1, 1]) g.boule([s * 15, -34, 21], [9.5, 8, 5], uni('#28102c')).boule([s * 15, -34, 24], [7.4, 6, 4], (q) => (Math.abs(q[1]) < 1.3 && Math.abs(q[0]) < 5 ? hx('#1c0414') : neon(hx('#ffe04a'), 0.95)), NET).tube([s * 6, -40, 25], [s * 24, -44, 20], 2.6, 2, grain(tache, 3))
  else g.boule([0, -38, 15], [22, 20, 15], uni('#f4ffe8')).boule([0, -35, 21], [15, 14.5, 12], (q) => { const d = Math.hypot(q[0], q[1]); return (Math.abs(q[0]) < 3 && d < 10) || d < 4 ? hx('#140418') : mod(Math.atan2(q[1], q[0]) * 5, 1) < 0.3 ? neon(hx('#ffffff'), 0.6) : neon(hx(luit), 0.95) }, NET)
  g.boule([0, -4, 8], [11, 9, 9], uni('#7c0c50')); for (const s of [-1, 1]) g.tube([s * (4 + gueule * 5), -9, 14], [s * (1 + gueule * 3), 4, 15], 5.4, 0.6, grain('#fff0c8', 4), NET)
  for (let i = 0; i < 8; i++) { const s = i & 1 ? 1 : -1, r = fl(i / 2), id = numero(), z0 = r < 2 ? -10 : 8; let a = s * (0.35 + r * 0.36 + gueule * 0.18), p = [s * (9 + r * 6), -14 - r * 3, z0], R = 8.2 - r * 0.5; const n = 15; for (let j = 0; j < n; j++) { a += s * (r % 2 ? -0.12 : 0.09) * (j > 5 ? 1.9 : 0.25) + Math.sin(ph + j * 0.55 + i * 1.3) * 0.11; const q = [p[0] + Math.sin(a) * 6.4, p[1] + Math.cos(a) * 6.4, z0], k = 1 - j / n * 0.82, k2 = 1 - (j + 1) / n * 0.82; g.tube(p, q, R * k, R * k2, peau, { id }); if (j % 2) g.boule([p[0] - s * R * k * 0.45, p[1], z0 + R * k * 0.72], [R * k * 0.36, R * k * 0.36, 1.5], () => neon(hx(luit), 0.85)); p = q } }
  return g.ecran([0, 4, 15])
}

/** Baudroie : gueule immense et lanterne au bout de sa tige. */
export function baudroie(sc, x, y, ph, gueule, { hex = '#5c2478', ventre = '#8c3c8c', luit = '#ff7a3c' } = {}) {
  const g = sc.groupe(x, y, 34, { ...DOWN, rond: true }), an = 0.22 + gueule * 0.5, bas = (u, v) => [-26 + u * Math.cos(an) - v * Math.sin(an), 10 + u * Math.sin(an) + v * Math.cos(an)]
  const peau = (q) => { const h = hash(fl(q[0] / 4), fl((q[1] + q[2] * 0.5) / 4), 5); return h > 0.88 ? neon(hx(luit), 0.75) : h < 0.25 ? mul(hx(hex), 0.62) : grain(q[1] > 14 ? ventre : hex, 5)(q) }
  g.boule([-50, 0, 0], [46, 40, 30], peau).tube([-88, 0, 0], [-112, Math.sin(ph) * 5, 0], 16, 8, peau)
  g.volume((X, Y, Z) => Math.max(Math.abs(Z - 2 * Math.sin(ph)) - 1.8, Math.abs(Y - Math.sin(ph) * 6) - 5 + (X + 112) * 0.8, X + 108, -X - 134) * 0.75, [-122, 0, 0], 28, (q) => (fl(q[1]) % 4 ? hx(hex) : neon(hx(luit), 0.7)))
  for (let i = 0; i < 6; i++) g.tube([-58 - i * 8, -36 + i * 2, 0], [-68 - i * 8, -50 + i * 3, 0], 2.6, 0.5, (q, n, t) => (t > 0.6 ? neon(hx(luit), 0.9) : hx(hex)))
  g.tube([-34, -14, 0], [8, -15, 0], 23, 11, peau).tube([...bas(-6, 2), 0], [...bas(38, 3), 0], 21, 10, peau).boule([-14, 2 + gueule * 5, 0], [22, 10 + gueule * 8, 19], uni('#a01850'))
  for (let i = 0; i < 8; i++) { const t = i / 7, z = 17 - t * 9, X = -16 + t * 30, L = 13 - (i % 3) * 3.4; g.tube([X, -5, z], [X + 1.5, -5 + L, z + 1], 2.1, 0.25, uni('#f4ffe0'), NET); const [u, v] = bas(8 + t * 34, -8), [a, b] = bas(9 + t * 34, -8 - L * 0.9); g.tube([u, v, z], [a, b, z + 1], 2.1, 0.25, uni('#f4ffe0'), NET) }
  g.boule([-26, -21, 22], [6.5, 6.5, 4], uni('#1c0c28')).boule([-25, -21, 24.5], [4.2, 4.2, 2.6], (q) => (Math.hypot(q[0], q[1]) < 1.4 ? hx('#1c0414') : neon(hx('#d8ff6a'), 0.95)), NET)
  g.volume((X, Y, Z) => Math.max(poly([[-52, 0], [-40, 4], [-52, 24], [-64, 22]])(X, Y), Math.abs(Z - 29 - Math.sin(ph) * 2) - 1.6) * 0.8, [-52, 12, 30], 18, (q) => (fl(q[1]) % 4 ? hx(ventre) : neon(hx(luit), 0.6)))
  const tige = [[-40, -38, 0], [-14, -56, 0], [16, -52, 0], [36, -38 + Math.sin(ph) * 3, 0]]; for (let i = 0; i < 3; i++) g.tube(tige[i], tige[i + 1], 2.2 - i * 0.4, 1.8 - i * 0.4, uni('#7c3c98'))
  g.boule([40, -34 + Math.sin(ph) * 3, 0], [6.4, 6.4, 6.4], (q) => neon(q[2] > 3 ? [255, 255, 255] : hx('#fff06a'), 1), NET)
  return g.ecran([18, 6, 0])
}
