// Matières et êtres vivants du récif.
import { Scene, TAU, bruit, blocs, cl, fl, hash, hx, lerp, mod, mul, neon, numero, poly, sm } from './moteur.mjs'

export const uni = (c) => { const b = hx(c); return () => b }
const NET = { net: true }

/* ------------------------------------------------------------- Roche */
/** Réglages de la peinture de roche ; chaque zone a les siens. `veine` : couleur des fissures lumineuses. */
export const STYLE_RECIF = { mousse: ['#1f8a80', '#34c084', '#d0ff58'], plaques: ['#2ac8e8', '#ff4aa8'], tache: '#a85c9c', creux: '#7a3ccc', points: ['#4affea', '#ff6ad8', '#b8ff5a', '#9a8aff'], veine: null, bloc: 25 }
/** Peinture de roche : grain, fissures, mousse sur les replats, plaques. `prof` = distance au bord du haut. */
function matiere(hex, seed, per, prof, algue = 1, st = STYLE_RECIF) {
  const base = hx(hex)
  return (x, y, n) => {
    const Y0 = per ? mod(y, per) : y, [, f, id] = blocs(x, Y0, st.bloc, seed, per), [, f2, id2] = blocs(x, Y0, 10, seed + 40, per), X = fl(x), Y = fl(Y0), h = hash(X, Y, seed)
    let c = lerp(base, hx(st.tache), bruit(x, Y0, 20, 9, seed + 9, per) > 0.58 ? 0.42 : 0.06), k = 0.86 + hash(id, seed) * 0.26 + (hash(id2, seed) - 0.5) * 0.16
    if (h > 0.92) k *= 0.8; else if (h < 0.07) k *= 1.18
    if (hash(fl(x / 3), fl(Y0 / 2), seed) > 0.86) k *= 0.9
    if (st.veine && f < 0.06) return neon(hx(f < 0.03 ? st.veine[1] : st.veine[0]), 0.95)
    if (f < 0.045) k *= 0.5; else if (f2 < 0.06) k *= 0.74
    c = mul(c, k)
    const top = prof(x, y), pl = bruit(x, Y0, 9, 8, seed + 30, per)
    if (top < 2 + sm(x / 4, seed + 7) * 9 * algue || (n[1] < -0.7 && bruit(x, Y0, 12, 12, seed + 31, per) > 0.6)) c = mul(hx(st.mousse[h > 0.84 ? 2 : h > 0.42 ? 1 : 0]), top < 2 ? 1.18 : 0.95)
    else if (pl > 0.72 && st.plaques) c = mul(hx(st.plaques[seed & 1]), 0.82 + hash(fl(x / 2), fl(Y0 / 2), 8) * 0.36)
    else if (pl < 0.25) c = lerp(c, hx(st.creux), 0.5)
    // Petits points de bioluminescence.
    if (h > 0.978 && top > 3) return neon(hx(st.points[fl(hash(X, Y, 9) * st.points.length)]), 0.95)
    return c
  }
}
/** Roche bombée vers nous, découpée par le contour m(x, y) < 0. */
export function roche(sc, m, z0, D, hex, seed, { per = 0, rugueux = 1, algue = 1, style = STYLE_RECIF } = {}) {
  const y1 = (y) => (per ? mod(y, per) : y), mm = (x, y) => m(x, y) + ((bruit(x, y1(y), 7, 7, seed + 20, per) - 0.5) * 5 + (bruit(x, y1(y), 3, 3, seed + 21, per) - 0.5) * 2.4) * rugueux
  const f = (x, y) => { const e = mm(x, y); if (e > 0) return null; const Y = y1(y), a = blocs(x, Y, style.bloc, seed, per), b = blocs(x, Y, 10, seed + 40, per); return z0 - D * Math.exp(e / 9) + (a[0] + b[0] * 0.38 - 3.4 * Math.exp(-a[1] * 13) - 1.1 * Math.exp(-b[1] * 12)) * cl(-e / 5) }
  sc.relief(f, matiere(hex, seed, per, (x, y) => { for (let k = 0; k < 14; k++) if (mm(x, y - k) > 0) return k; return 14 }, algue, style))
}

/* ------------------------------------------------------------- Coraux et compagnie */
const degrade = (a, b, tip) => (q, n, t) => { const k = hash(fl(q[0]), fl(q[1]), 3), c = t > 0.88 ? hx(tip) : lerp(hx(a), hx(b), cl(t + (k - 0.5) * 0.25)); return neon(mul(c, k > 0.8 ? 1.15 : k < 0.2 ? 0.82 : 1), t > 0.88 ? 0.95 : cl(t - 0.25) * 0.6) }
export const TEINTES = { rose: degrade('#8c1468', '#ff4a9c', '#ffd0ec'), ocre: degrade('#5c7a10', '#b8f03c', '#f4ffc0'), bleu: degrade('#2438c0', '#3ea0ff', '#c8f4ff'), vert: degrade('#0c7078', '#24ecc0', '#d8fff0') }
function branche(g, id, p, len, r, a, l, n0, mat, s) {
  for (let i = 0; i < 3; i++) { a += (hash(s, i, l) - 0.5) * 0.5; const e = [p[0] + Math.sin(a) * len / 3, p[1] - Math.cos(a) * len / 3, p[2] + (hash(s, i, 9) - 0.4) * 2.4], t0 = (n0 - l + i / 3) / (n0 + 1), t1 = 1 / (n0 + 1) / 3
    g.tube(p, e, r * (1 - i * 0.09), r * (0.91 - i * 0.09), (q, n, t) => mat(q, n, t0 + t1 * t), { id }); p = e
    if (l && i) branche(g, id, p, len * (0.5 + hash(s, i, 4) * 0.3), r * 0.72, a + (hash(s, i, 5) > 0.5 ? 1 : -1) * (0.45 + hash(s, i, 6) * 0.45), l - 1, n0, mat, s * 3 + i) }
  if (l) branche(g, id, p, len * 0.7, r * 0.72, a, l - 1, n0, mat, s * 3 + 7)
}
/** Acropore branchu ; `a` est son inclinaison (0 = vers le haut). */
export function acropore(sc, x, y, z, len, r, a, mat, s) { const g = sc.groupe(x, y, z), id = numero(); for (const d of [-0.55, 0, 0.5]) branche(g, id, [d * 5, 0, 0], len * (1 - Math.abs(d) * 0.3), r, a + d, 2, 2, mat, s + d * 10 + 6) }
export function cerveau(sc, x, y, z, r, hex, s, plat = 0.74) { const b = hx(hex), e = r > 20 ? 1.8 : 1.35; sc.groupe(x, y, z).volume((X, Y, Z) => ((Math.hypot(X / r, Y / (r * plat), Z / (r * 0.8)) - 1) * r * plat + (bruit(X, Y, 5 * e, 5 * e, s) - 0.5) * 2.4 * e) * 0.8, [0, 0, 0], r + 2, (q) => { const a = q[0] * 0.8 + q[1] * 0.6 + Math.sin(q[1] * 0.45) * 1.6, w = q[1] * 0.8 - q[0] * 0.6 + Math.sin(q[0] * 0.5) * 1.6, m = mod((bruit(a, w, 3.4 * e, 3.4 * e, s) + bruit(w, a, 5 * e, 5 * e, s + 40)) * 2.6, 1), u = hash(fl(q[0]), fl(q[1]), s); return m < 0.26 ? neon(lerp(b, [255, 255, 255], 0.42), 0.75) : mul(b, (m > 0.6 ? 0.98 : 0.74) * (u > 0.9 ? 0.9 : 1)) }, { rond: true }) }
export function eponges(sc, x, y, z, hex, s, e = 1) { const g = sc.groupe(x, y, z, { plongee: 0.2 }), b = hx(hex)
  for (const [X, Z, h0, r0, a] of [[0, 0, 32, 5, 0.06], [-9, 3, 22, 4.4, -0.16], [9, 4, 25, 4.6, 0.2], [3, 9, 13, 3.8, 0.02], [-4, 9, 9, 3.2, -0.1]]) { const id = numero(), h = h0 * e, r = r0 * (0.5 + e / 2), X0 = X * (0.4 + e * 0.6), R = (t) => r * (0.78 + 0.3 * t)
    g.volume((x1, y1, z1) => { const t = cl(-y1 / h), rr = R(t) + r * 0.08 * Math.sin(y1 * 0.9 + s), d = Math.hypot(x1 - X0 - a * h * t, z1 - Z); return Math.max(d - rr, y1 - 2, -h - y1, y1 < -h + 7 ? rr - 1.5 - d : -1e9) * 0.8 }, [X0 + a * h / 2, -h / 2, Z], h / 2 + r + 5, (q) => { const t = cl(-q[1] / h), dx = q[0] - X0 - a * h * t, dz = q[2] - Z; if (Math.hypot(dx, dz) < R(t) - 1.1 && q[1] < -h + 7.5) return neon(lerp(b, [255, 255, 255], 0.35), 0.85); const k = hash(fl(q[0]), fl(q[1]), id); if (q[1] < -h + 1.3) return neon(lerp(b, [255, 255, 255], 0.55), 0.9); return mul(b, (mod(Math.atan2(dz, dx) * 2.6 + sm(q[1] / 6, id) * 2, 1) < 0.28 ? 0.76 : 1) * (k > 0.86 ? 0.82 : k < 0.1 ? 1.2 : 1) * (0.78 + t * 0.32) * (q[1] < -h + 1.3 ? 1.25 : 1)) }, { id, rond: true }) } }
export function gorgone(sc, x, y, z, r, a, hex, s) { const g = sc.groupe(x, y, z), b = hx(hex), id = numero(); const pousse = (p, an, l, e, n) => { if (!n || e < 0.45) return; let q = p; for (let i = 0; i < 2; i++) { an += (hash(s, n, i + p[0]) - 0.5) * 0.35; const u = [q[0] + Math.sin(an) * l, q[1] - Math.cos(an) * l, Math.sin(q[0] / 7) * 1.5]; g.tube(q, u, e, e * 0.88, (w) => neon(mul(b, hash(fl(w[0]), fl(w[1]), 2) > 0.7 ? 1.25 : 0.92), n < 3 ? 0.6 : 0.3), { id }); q = u; pousse(q, an + (i ? 0.42 : -0.46), l * 0.86, e * 0.74, n - 1) } }; for (const d of [-0.5, 0, 0.5]) pousse([0, 0, 0], a + d, r / 6.2, 2, 5) }
/** Anémone dont les tentacules ondulent avec `ph`. */
export function anemone(sc, x, y, z, s, { ph = 0, a0 = 0, e = 1 } = {}) { const g = sc.groupe(x, y, z, { roulis: a0 }); g.boule([0, 0, -2], [9 * e, 5 * e, 6 * e], (q) => mul(hx('#a02a9c'), fl(q[0]) & 1 ? 0.85 : 1.05))
  for (let i = 0; i < 30; i++) { const a = (i / 29 - 0.5) * 2.7, l = (9 + hash(i, s) * 5) * e, z1 = (hash(i, s, 2) - 0.4) * 9 * e, c = Math.sin(i * 1.7) * 1.6 + Math.sin(ph + i * 0.5) * 2, m = [Math.sin(a) * l * 0.55 + a * 3 * e + c * 0.3, -Math.cos(a) * l * 0.6 - 2, z1]; g.tube([a * 4.5 * e, 0, z1 * 0.6], m, 1.3, 1.2, uni('#ff8ad0')).tube(m, [m[0] + Math.sin(a) * l * 0.4 + c, m[1] - l * 0.42, z1 + 1], 1.2, 1.3, (q, n, t) => (t > 0.66 ? neon(hx('#c8fff8'), 0.95) : neon(hx('#ff9ae0'), 0.35))) } }
/** Varech ondulant : racine en (x, y), il monte de h. */
export function varech(sc, x, y, z, h, s, { ph = 0, feuille = 19, ample = 9 } = {}) { const g = sc.groupe(x, y, z), n = Math.round(h / 4.4), id = numero(), X = (t) => Math.sin(t * 4.4 + s - ph) * ample * (0.25 + t * 0.75) + Math.sin(t * 9 + s * 2) * 1.5
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; g.tube([X(a), -a * h, 0], [X(b), -b * h, 0], 1.3, 1.2, uni('#2c8a50'), { id })
    if (i % 2) continue
    const d = i % 4 ? 1 : -1, L = (feuille + hash(i, s) * feuille * 0.4) * (1 - a * 0.25), x0 = X(a) + d * 2.5, y0 = -a * h, up = 0.55 + hash(i, s, 2) * 0.5 + Math.sin(ph - a * 5) * 0.22, cy = (t, u) => y0 - Math.sin(t * 2.2) * L * 0.42 * up + Math.sin(u * 0.5 + i - ph) * 0.6
    g.boule([x0, y0, 1.5], [2.2, 1.8, 1.8], () => neon(hx('#f4ff70'), 0.9)).volume((px, py, pz) => { const u = (px - x0) * d, t = cl(u / L); return Math.max(Math.abs(py - cy(t, u)) - 3.2 * Math.sin(Math.PI * Math.sqrt(t)) - 0.3, -u, u - L, Math.abs(pz - 2 - 1.5 * Math.sin(u * 0.55 + i)) - 0.8) * 0.65 }, [x0 + d * L / 2, y0 - 4, 2], L * 0.8 + 4, (q) => { const u = (q[0] - x0) * d, t = cl(u / L), v = Math.abs(q[1] - cy(t, u)), k = hash(fl(u), fl(v * 2), i); return v < 0.7 ? neon(hx('#a8ff6a'), 0.6) : mul(lerp(hx('#14885c'), hx('#5ce070'), t * 0.9), ( mod(u + v, 5) < 1 ? 0.8 : 1) * (k > 0.88 ? 0.84 : 1)) }) } }
/** Oursin aux longs piquants mobiles. */
export function oursin(sc, x, y, z, r, ph) { const g = sc.groupe(x, y, z); g.boule([0, 0, 0], [r, r, r], (q) => mul(hx('#5a1c9c'), hash(fl(q[0] / 1.5), fl(q[1] / 1.5)) > 0.6 ? 1.5 : 0.9))
  for (let i = 0; i < 90; i++) { const v = 1 - (2 * (i + 0.5)) / 90, a = i * 2.39996 + Math.sin(ph + i) * 0.09, w = Math.sqrt(1 - v * v), n = [Math.cos(a) * w, v + Math.cos(ph + i * 2) * 0.05, Math.sin(a) * w]; if (n[2] < -0.5) continue; const l = r + 8 + hash(i, 4) * 3; g.tube(n.map((c) => c * r * 0.9), n.map((c) => c * l), 1.05, 0.35, (q, m, t) => neon(lerp(hx('#6a24c0'), hx(i % 4 ? '#c060ff' : '#7af4ff'), t), t > 0.6 ? 0.9 : 0.2)) } }

/* ------------------------------------------------------------- Animaux */
export function poissonGlobe(sc, x, y, z, r, ph) {
  const g = sc.groupe(x, y, z, { lacet: 0.35, roulis: Math.sin(ph) * 0.05 }), k = Math.sin(ph), piq = r * 0.36
  g.boule([0, 0, 0], [r * 1.12, r, r], (q) => { const t = q[1] + sm(q[0] / 3, 4) * 3 - 3, h = hash(fl(q[0] / 2), fl(q[1] / 2), 3), f = hash(fl(q[0]), fl(q[1]), 5); return t > 0 ? mul(hx('#fff0d0'), h > 0.8 ? 0.86 : 1) : h > 0.72 ? hx('#8c2c9c') : mul(hx('#ffb01c'), f < 0.2 ? 1.15 : f > 0.85 ? 0.85 : 1) })
  for (let i = 0; i < 64; i++) { const v = 1 - (2 * (i + 0.5)) / 64, a = i * 2.39996, w = Math.sqrt(1 - v * v), n = [Math.cos(a) * w, v, Math.sin(a) * w]; if (n[0] < -0.75 || n[2] < -0.6) continue; g.tube(n.map((c) => c * r * 0.98), [n[0] * (r + piq) + 1.2, n[1] * (r + piq), n[2] * (r + piq)], 1, 0.35, (q, n, t) => neon(hx('#fff8c0'), t * 0.8)) }
  for (const s of [-1, 1]) { g.boule([-r * 0.72, -r * 0.34, s * r * 0.62], [r * 0.26, r * 0.26, r * 0.26], uni('#f0e8d0')).boule([-r * 0.86, -r * 0.34, s * r * 0.75], [r * 0.16, r * 0.18, r * 0.16], (q) => hx(q[0] + q[1] < -r * 0.13 ? '#f8ffff' : '#140e1c'), NET)
    g.volume((X, Y, Z) => Math.max(Math.abs(Z - s * r * 0.96 - (X - 2) * s * (0.35 + 0.25 * k)) - 0.9, Math.hypot((X - 6) / 6, Y / (4.4 + k)) * 5 - 5) * 0.7, [6, 0, s * r], 10, (q) => hx(fl(q[1]) % 3 ? '#ffd040' : '#ff5a9c')) }
  g.boule([-r * 1.1, r * 0.16, 0], [2, 2.2, 3.6], uni('#c88468')).volume((X, Y, Z) => Math.max(Math.abs(Z - k * (X - r) * 0.5) - 0.9, Math.abs(Y) - 2 - (X - r) * 0.6, r * 0.8 - X, X - r - 8) * 0.7, [r + 3, 0, 0], 11, (q) => hx(fl(q[1]) % 3 ? '#ffd040' : '#ff5a9c'))
}

const courbe = (P) => (x) => { let i = 1; while (i < P.length - 1 && x > P[i][0]) i++; const [a, b] = [P[i - 1], P[i]], t = cl((x - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t) * 0.4 + t * 0.6) }
const HAUT = courbe([[-78, 2], [-60, 5], [-34, 14], [-4, 22], [24, 22], [48, 16], [64, 8], [72, 2]]), BAS = courbe([[-78, 2], [-60, 4], [-34, 11], [-4, 17], [24, 18], [46, 14], [60, 8], [70, 3]]), LARGE = courbe([[-78, 1.5], [-55, 4], [-20, 13], [15, 17], [45, 14], [66, 6], [72, 2]])
/** Grand requin blanc. `ph` = nage, `gueule` de 0 (fermée) à 1, `tour` de 0 (profil) à 1 (vu de dos) ; `droit` : corps vertical, tête en bas. Renvoie l'ancrage : le bout de la gueule. */
export function requin(sc, x, y, ph, gueule, tour = 0, droit = tour > 0) {
  const onde = (X) => (X < 14 ? ((14 - X) / 92) ** 2 * (3 + 13 * Math.sin(ph + X * 0.03)) : 0) * (1 - tour) ** 2, cote = (X) => (X < 30 ? ((30 - X) / 108) ** 2 * 17 * Math.sin(ph + X * 0.035) * tour : 0)
  const g0 = sc.groupe(x, y, 34, { lacet: 0.24 * (1 - tour), roulis: droit ? Math.PI / 2 : 1.12, vrille: tour * Math.PI / 2, rond: true })
  const g = { boule: (...a) => (g0.boule(...a), g), tube: (...a) => (g0.tube(...a), g), ecran: (p) => g0.ecran(p), volume: (d, c, r, mat, o) => (g0.volume((X, Y, Z) => d(X, Y, Z - cote(X)) * 0.9, c, r + 17 * tour, (q, n) => mat([q[0], q[1], q[2] - cote(q[0])], n), o), g) }
  const an = -(1 - gueule) * 0.6, tourne = ([a, b]) => { const u = a - 34, v = b - 9; return [34 + u * Math.cos(an) - v * Math.sin(an), 9 + u * Math.sin(an) + v * Math.cos(an)] }
  const bouche = poly([[38, 6], [58, -1], [80, 0], tourne([80, 26]), tourne([60, 25]), tourne([48, 17])]), machoire = poly([[30, 6], [44, 15], [58, 24], [63, 25], [60, 30], [46, 28], [28, 18]].map((p, i) => (i && i < 6 ? tourne(p) : p)))
  const corps = (X, Y0, Z) => { const Y = Y0 - onde(X), u = cl(X, -78, 71), h = Y < 0 ? HAUT(u) : BAS(u), w = LARGE(u); return Math.max((Math.hypot(Y / h, Z / w) - 1) * Math.min(h, w) * 0.8, Math.abs(X + 3) - 74.5) }
  const peau = (q) => { const [X, Y0, Z] = q, Y = Y0 - onde(X), t = Y + 1.5 * Math.sin(X * 0.2) + hash(fl(X / 3), fl(Z / 3)) * 2.4 - (X > 40 ? -3 : 3), k = hash(fl(X / 3), fl((t > 0 ? Y : Y + Z * 0.7) / 2), 5), f = hash(fl(X), fl(Y + Z)); let c = t > 0 ? hx('#dcecf8') : hx('#3a6cc0')
    if (t <= 0) c = mul(c, (Y < -12 ? 0.82 : 1) * (k > 0.82 ? 0.86 : k < 0.12 ? 1.13 : 1) * (f > 0.93 ? 0.9 : 1)); else if (k > 0.85) c = mul(c, 0.9)
    for (let i = 0; i < 5; i++) if (Math.abs(X - 22 + i * 4.6 - Y * 0.18) < 0.9 && Y > -7 && Y < 9) c = neon(hx('#4af0ff'), 0.85)
    for (const [a, b, l] of [[50, -9, 9], [47, -7, 8], [0, -11, 12], [-3, -8, 9]]) { const u = (X - a) * 0.8 + (Y - b) * 0.6, v = -(X - a) * 0.6 + (Y - b) * 0.8; if (Z > 0 && Math.abs(v) < 0.7 && Math.abs(u) < l / 2) c = neon(hx('#8cf4ff'), 0.6) }
    // Ligne latérale lumineuse.
    if (Math.abs(t + 5) < 1 && X < 14 && X > -66 && mod(fl(X), 7) < 3) c = neon(hx('#4af0ff'), 0.9)
    return c }
  const lisse = (hex) => (q) => { const k = hash(fl(q[0] / 3), fl((q[1] + q[2]) / 2), 6), nerf = mod(q[0] * 0.5 + q[1], 6) < 0.8; return mul(hx(hex), (k > 0.8 ? 0.86 : k < 0.12 ? 1.12 : 1) * (nerf ? 0.92 : 1)) }
  const nageoire = (P, c, r, e) => { const f = poly(P); g.volume((X, Y, Z) => Math.max(f(X, Y - onde(X)), Math.abs(Z) - e) * 0.85, [c[0], c[1] + onde(c[0]), 0], r + 3, lisse('#3460b4')) }
  nageoire([[18, -20], [2, -32], [-12, -44], [-14, -40], [-12, -28], [-16, -17]], [0, -30], 30, 1.6)
  nageoire([[-66, 2], [-78, -10], [-92, -30], [-100, -38], [-97, -26], [-88, -6], [-84, 4], [-88, 14], [-94, 26], [-86, 22], [-72, 9]], [-84, 0], 46, 1.4)
  nageoire([[-36, -13], [-44, -21], [-47, -20], [-46, -10]], [-42, -14], 14, 1)
  g.volume((X, Y, Z) => Math.max(corps(X, Y, Z), Z > -3 ? -bouche(X, Y) : -1e9), [-3, 0, 0], 86, (q) => (bouche(q[0], q[1]) < 0.6 && q[2] > -4 ? hx(q[2] < 0 ? '#7c0c50' : hash(fl(q[0] / 2), fl(q[1] / 2)) > 0.7 ? '#ff3c80' : '#c81c64') : peau(q)))
  g.volume((X, Y, Z) => Math.max(machoire(X, Y), Math.abs(Z) - 11 + cl((X - 34) / 30) * 5) * 0.9, [46, 16, 0], 30, (q, n) => (n[1] < -0.5 ? hx('#ff3c80') : peau([q[0], 9, 0])))
  const aile = poly([[20, 0], [8, 14], [-8, 28], [-20, 36], [-20, 30], [-8, 8], [-2, -2]]), bat = 0.62 + Math.sin(ph) * 0.13
  for (const s of tour > 0.3 ? [-1, 1] : [1]) g.volume((X, Y, Z) => Math.max(aile(X, s * Z - 12), Math.abs(Y - 11 - (s * Z - 12) * bat * (1 - tour * 0.6)) - 1.8) * 0.8, [2, 20, s * 28], 36, (q) => mul(lisse(Math.abs(q[2]) > 40 ? '#2a3c98' : '#3a6cc0')(q), 1))
  for (const s of [-1, 1]) g.boule([46, -6, s * 13.2], [3.4, 3.2, 2.4], uni('#33424f')).boule([46.8, -5.8, s * 15], [2.1, 2.5, 1.6], (q) => hx(Math.hypot(q[0], q[1]) < 0.9 ? '#1c0414' : '#ffe04a'), NET)
  const dent = (a, b, z) => g.tube([...a, z], [...b, z], 1.9, 0.2, uni('#f8f4e4'), NET)
  for (let i = 0; i < 7; i++) { const t = i / 6, X = 43 + t * 24, Y = 4.2 - Math.sin(t * 2) * 4.6; dent([X, Y], [X + 0.6, Y + 6 - Math.abs(t - 0.5) * 2], 12.5 - t * 7); if (gueule > 0.25) { const u = 43.5 + t * 16, v = 14 + t * 9.6; dent(tourne([u, v]), tourne([u + 0.6, v - 5]), 10.5 - t * 4) } }
  return g.ecran([64, 13 * gueule + 2, 0])
}

export function petitPoisson(sc, x, y, ph, dos, flanc, raie) { const g = sc.groupe(x, y, 10), k = Math.sin(ph); g.volume((X, Y, Z) => (Math.hypot(X / 6.5, Y / 2.9, (Z - k * 0.8 * cl(-X / 6)) / 1.8) - 1) * 1.7, [0, 0, 0], 7, (q) => (Math.abs(q[1] + 0.2) < 0.6 ? neon(hx(raie), 0.95) : hx(q[1] < 0 ? dos : flanc)), { rond: true }).volume((X, Y, Z) => Math.max(Math.abs(Z) - 0.7, Math.abs(Y) - 0.6 - (-X - 5) * 0.8, X + 5, -X - 9 + Math.abs(k) * 1.4) * 0.7, [-7, 0, 0], 5, uni(dos)).boule([4.2, -0.7, 1.2], [0.8, 0.8, 0.8], uni('#10101c'), NET) }
export function raie(sc, x, y, ph, dos = '#3450a8', tache = '#5cf0ff') { const k = Math.sin(ph), E = 46 * (1 - 0.16 * k * k), f = (X, Y) => { const u = Math.abs(X - x) / E, v = Y - y; if (u > 1) return null; const av = -20 + u * u * 24 - u * 4 + (u < 0.17 && u > 0.09 ? -7 : 0), ar = 13 - 27 * u + 14 * u * u + (u < 0.14 ? (0.14 - u) * 60 : 0); return v < av || v > ar ? null : 14 * (1 - u) ** 1.3 * Math.sin(Math.PI * cl((v - av) / (ar - av) * 0.9 + 0.08)) + u * u * 16 * k }
  sc.relief(f, (X, Y) => { const n = bruit(X, Y, 6, 5, 3), h = hash(fl(X), fl(Y)); return n > 0.68 ? neon(hx(tache), 0.8) : mul(hx(dos), h > 0.9 ? 0.85 : h < 0.1 ? 1.12 : 1) }); sc.groupe(x, y, 2).tube([0, 18, 0], [k * 3, 34, 0], 1.6, 1, uni(dos)).tube([k * 3, 34, 0], [k * 7, 52, 0], 1, 0.5, uni(dos)) }
/** Méduse translucide, peinte par épaisseur ; opacité par paliers. */
export function meduse(ph, L = 46, H = 84, pal = [[110, 190, 255], [255, 90, 220], [255, 130, 236], [140, 240, 255]]) {
  const d = new Uint8Array(L * H * 4), rvb = new Float32Array(L * H * 3), a = new Float32Array(L * H), cx = L / 2, p = Math.sin(ph), R = 17 - p * 2, hC = 15 + p * 2
  const mettre = (x, y, o, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= L || y >= H) return; const q = y * L + x, t = o * (1 - a[q]), n = a[q] + t; for (let k = 0; k < 3; k++) rvb[q * 3 + k] = (rvb[q * 3 + k] * a[q] + c[k] * t) / (n || 1); a[q] = n }
  for (let y = 0; y < 24; y++) for (let x = 0; x < L; x++) { const u = (x - cx) / R, v = (20 - y) / hC; if (y > 21 + 1.3 * Math.sin(u * 14)) continue; const q = Math.hypot(u, Math.max(0, v)); if (q > 1) continue; const b = q ** 5, org = Math.exp(-(((Math.abs(u) - 0.36) / 0.14) ** 2) - ((v - 0.42) / 0.2) ** 2) + Math.exp(-((u / 0.13) ** 2) - ((v - 0.5) / 0.22) ** 2), ecl = Math.exp(-(((u + 0.38) / 0.2) ** 2) - ((v - 0.68) / 0.13) ** 2); mettre(x, y, cl(0.25 + b * 0.5 + org * 0.55 + (0.5 + 0.5 * Math.cos(Math.atan2(u, v + 0.25) * 16)) * 0.12 + ecl * 0.6), lerp(lerp(pal[0], pal[1], cl(org + (1 - v) * 0.4)), [255, 255, 255], cl(ecl + b * 0.35))) }
  for (let i = 0; i < 5; i++) for (let t = 0; t < 1; t += 0.012) { const w = 3 * (1 - t) + 0.6, x = cx + (i - 2) * 3.8 + Math.sin(t * 9 + i * 2 - ph) * (1 + t * 3); for (let k = -w; k <= w; k++) mettre(x + k, 19 + t * 34, 0.2 * (1 - t) * (0.6 + 0.5 * Math.sin(t * 40 + k + i)), pal[2]) }
  for (let i = 0; i < 13; i++) { const l = 36 + hash(i, 3) * 24, f = hash(i, 5) * 6; for (let t = 0; t < 1; t += 0.008) mettre(cx + ((i - 6) / 6) * (R - 2) * (1 - t * 0.25) + Math.sin(t * 7 + f - ph) * t * 4.5, 20 + t * l, 0.4 * (1 - t * 0.85), pal[3]) }
  for (let q = 0; q < L * H; q++) if (a[q] > 0.03) d.set([0, 1, 2].map((k) => Math.round(rvb[q * 3 + k] / 16) * 16).map((v) => Math.min(255, v)).concat(Math.round(Math.round(cl(a[q]) * 8) / 8 * 255)), q * 4)
  return { l: L, h: H, d }
}
export { Scene, TAU }
