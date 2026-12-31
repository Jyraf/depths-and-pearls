// Générateur d'images hors ligne : volumes simples -> matières peintes pixel par pixel -> pixel art.
// Repère : x à droite, y vers le bas, z vers l'observateur. Une unité = un pixel d'image (2 pixels logiques du jeu).
import { deflateSync } from 'node:zlib'

export const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k]
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
/** Couleur qui brille d'elle-même : `e` de 0 à 1 échappe à l'ombre et alimente les halos. */
export const neon = (c, e) => { const o = [c[0], c[1], c[2]]; o.e = e; return o }
const vif = (c, s) => { const g = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return c.map((v) => g + (v - g) * s) }
export const fl = Math.floor, TAU = Math.PI * 2
export const mod = (a, m) => ((a % m) + m) % m
export const hash = (x, y = 0, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - fl(s) }
export const nor = (v) => { const l = Math.hypot(...v) || 1; return v.map((a) => a / l) }
/** Bruit doux à une dimension. */
export const sm = (x, s) => { const i = fl(x), t = x - i; return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * t * t * (3 - 2 * t) }
/** Bruit doux de pas (sx, sy) ; se raccorde en y tous les `per` pixels si `per` est donné. */
export function bruit(x, y, sx, sy, s, per = 0) {
  const n = per ? Math.round(per / sy) : 0, v = per ? (y * n) / per : y / sy, j = fl(v), t = v - j, k = t * t * (3 - 2 * t), r = (a) => sm(x / sx, s + (per ? mod(a, n) : a) * 7)
  return r(j) * (1 - k) + r(j + 1) * k
}
/** Roche cassée en blocs à facettes : [hauteur, écart à la fissure, numéro du bloc]. */
export function blocs(x, y, s, seed, per = 0) {
  const n = per ? Math.round(per / (s * 0.72)) : 0
  const u = x / s + (bruit(x, y, 13, 13, seed, per) - 0.5) * 0.5, v = (per ? (y * n) / per : y / (s * 0.72)) + (bruit(x, y, 11, 11, seed + 3, per) - 0.5) * 0.5, X = fl(u), Y = fl(v)
  let a = 9, b = 9, c = [0, 0], w = [0, 0]
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const J = per ? mod(Y + j, n) : Y + j, du = X + i + hash(X + i, J, seed) - u, dv = Y + j + hash(X + i, J, seed + 1) - v, d = Math.hypot(du, dv); if (d < a) { b = a; a = d; c = [X + i, J]; w = [du, dv] } else if (d < b) b = d }
  const t = (k) => hash(c[0], c[1], seed + k) - 0.5
  return [t(4) * 5 - w[0] * t(5) * 13 - w[1] * (t(6) * 11 + 3), b - a, c[0] * 7 + c[1] * 131]
}
/** Distance signée à un polygone. */
export function poly(P) {
  return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = cl((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s } return s * d }
}

const INK = hx('#24142a'), SOLEIL = nor([-0.5, -0.75, 0.62]), ALERTE = [255, 96, 40]
let suivant = 1
export const numero = () => suivant++

export class Scene {
  constructor(W, H, { boucle = false } = {}) { Object.assign(this, { W, H, boucle, parts: [] }) }
  /** Repère local posé en (x, y, z) : vrille autour de x, puis lacet, puis roulis. */
  groupe(x, y, z, o = {}) { return new Groupe(this, x, y, z, o) }
  /** Surface en relief : f(x, y) -> altitude, ou null hors de la forme. */
  relief(f, mat, o = {}) { this.parts.push({ relief: f, mat, id: numero(), ...o }) }

  rendu({ alerte = false, brume = null, lumiere = 1, eclat = 1.25 } = {}) {
    const { W, H, boucle } = this, N = W * H, depth = new Float32Array(N).fill(-1e6), ids = new Int32Array(N), own = new Array(N), col = new Array(N), nrm = new Array(N)
    const A = (x, y) => { if (boucle) y = mod(y, H); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x }
    const poser = (i, p, z, n, c) => { depth[i] = z; ids[i] = p.id; own[i] = p; nrm[i] = n; col[i] = c }
    for (const p of this.parts) {
      if (p.relief) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x + 0.5, Y = y + 0.5, z = p.relief(X, Y), i = y * W + x; if (z === null || z <= depth[i]) continue; const a = p.relief(X + 0.5, Y) ?? z - 2, b = p.relief(X - 0.5, Y) ?? z - 2, c = p.relief(X, Y + 0.5) ?? z - 2, d = p.relief(X, Y - 0.5) ?? z - 2, n = nor([b - a, d - c, 1]); poser(i, p, z, n, p.mat(X, Y, n)) } continue }
      const g = p.g
      for (let y = boucle ? fl(p.c[1] - p.r - 1) : Math.max(0, fl(p.c[1] - p.r - 1)); y <= (boucle ? 1e9 : H - 1) && y <= p.c[1] + p.r + 1; y++) for (let x = Math.max(0, fl(p.c[0] - p.r - 1)); x <= Math.min(W - 1, p.c[0] + p.r + 1); x++) {
        const i = A(x, y), h = p.r * p.r - (x + 0.5 - p.c[0]) ** 2 - (y + 0.5 - p.c[1]) ** 2; if (h < 0) continue
        let z = p.c[2] + Math.sqrt(h) + 0.5, hit = false; const zb = Math.max(p.c[2] - Math.sqrt(h) - 0.5, depth[i])
        for (let s = 0; s < 90 && z > zb; s++) { const d = p.d(...g.loc(x + 0.5, y + 0.5, z)); if (d < 0.08) { hit = true; break } z -= Math.max(0.12, d) }
        if (!hit) continue
        const q = g.loc(x + 0.5, y + 0.5, z), e = 0.2, n = nor([p.d(q[0] + e, q[1], q[2]) - p.d(q[0] - e, q[1], q[2]), p.d(q[0], q[1] + e, q[2]) - p.d(q[0], q[1] - e, q[2]), p.d(q[0], q[1], q[2] + e) - p.d(q[0], q[1], q[2] - e)])
        poser(i, p, z, g.dir(n), p.mat(q, n))
      }
    }
    const out = new Uint8Array(N * 4), VOIS = [[0, -1], [-1, 0], [0, 1], [1, 0]]
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, p = own[i], z = depth[i], nb = VOIS.map(([a, b]) => A(x + a, y + b))
      if (!p) { if (nb.some((j) => j >= 0 && own[j])) out.set([...INK, 255], i * 4); continue }
      let c = col[i]; const brut = c, e = c.e ?? 0
      if (!p.net) {
        const n = nrm[i], f = n[0] * SOLEIL[0] + n[1] * SOLEIL[1] + n[2] * SOLEIL[2]; let ombre = f <= 0.04
        if (!ombre) for (let t = 1.5; t < 40; t += 1.1) { const j = A(Math.round(x + SOLEIL[0] * t), Math.round(y + SOLEIL[1] * t)); if (j < 0) break; const dz = depth[j] - (z + SOLEIL[2] * t); if (dz > 0.8 && dz < 26 && ids[j] !== (p.rond ? ids[i] : -1)) { ombre = true; break } }
        if (ombre) { let k = 0; for (const [a, b] of [[-4, -5], [0, -7], [4, -5], [-6, 0], [6, 0]]) { const j = A(x + a, y + b); if (j >= 0 && depth[j] > z + 4) k++ } k = k > 1 ? 0.5 : 0.62; c = [c[0] * k * 0.94, c[1] * k * 0.98, c[2] * k * 1.24] }
        else { const k = p.rond ? (f > 0.8 ? 1.2 : f > 0.5 ? 1.05 : f > 0.25 ? 0.9 : 0.76) : f > 0.62 ? 1.14 : f > 0.4 ? 1 : 0.86; c = [c[0] * k, c[1] * k, c[2] * k * 0.97] }
        c = mul(c, lumiere)
      }
      const plus = (j, k) => j >= 0 && ids[j] && ids[j] !== ids[i] && depth[j] - z > k, moins = (j) => j >= 0 && ids[j] !== ids[i] && z - depth[j] > 0.5
      if (nb.some((j) => plus(j, 3.2))) c = mul(c, p.net ? 0.7 : 0.36)
      else if (!p.net) c = mul(c, moins(nb[0]) || moins(nb[1]) ? 1.24 : moins(nb[2]) || moins(nb[3]) ? 0.7 : plus(nb[0], 0.3) ? 0.76 : 1)
      c = vif(c, eclat)
      if (brume) c = lerp(c, brume.c, brume.f)
      if (e) c = lerp(c, mul(brut, 1.08), e)
      out.set([...c.map((v) => cl(Math.round(v / 8) * 8, 0, 255)), 255], i * 4)
    }
    // Liseré d'alerte, un pixel au-delà du trait sombre.
    if (alerte) { const plein = (x, y) => { const j = A(x, y); return j >= 0 && out[j * 4 + 3] === 255 && out[j * 4] !== ALERTE[0] }, bord = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!out[(y * W + x) * 4 + 3] && VOIS.some(([a, b]) => plein(x + a, y + b))) bord.push(y * W + x); for (const i of bord) out.set([...ALERTE, 255], i * 4)
      // Halo de néon autour du liseré.
      const pris = new Set(bord); let front = bord; for (const a of [110, 56]) { const suite = []; for (const i of front) for (const [dx, dy] of VOIS) { const j = A((i % W) + dx, fl(i / W) + dy); if (j >= 0 && !pris.has(j) && !out[j * 4 + 3]) { pris.add(j); suite.push(j); out.set([255, 72, 40, a], j * 4) } } front = suite } }
    return { l: W, h: H, d: out, lueur: () => this.lueur(col, own, A) }
  }
  /** Couche de lumière à ajouter par-dessus : pixels brillants et leur halo, par paliers tramés. */
  lueur(col, own, A, R = 11) {
    const { W, H } = this, k = new Float32Array(W * H), t = new Float32Array(W * H * 3), p = new Float32Array(W * H), d = new Uint8Array(W * H * 4)
    for (let i = 0; i < W * H; i++) { const e = own[i] && col[i].e; if (!e) continue; const x = i % W, y = fl(i / W); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const j = A(x + a, y + b); if (j < 0) continue; const f = e * (a || b ? 0.5 * Math.max(0, 1 - Math.hypot(a, b) / R) ** 2 : 0.55); if (f <= 0) continue; k[j] = Math.max(k[j], f); p[j] += f; for (let c = 0; c < 3; c++) t[j * 3 + c] += col[i][c] * f } }
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    for (let i = 0; i < W * H; i++) { const a = Math.floor(k[i] * 14 + (B[(i % W & 3) + 4 * (fl(i / W) & 3)] + 0.5) / 16) / 14; if (a > 0) d.set([0, 1, 2].map((c) => cl(Math.round(t[i * 3 + c] / p[i] / 24) * 24, 0, 255)).concat(Math.round(a * 255)), i * 4) }
    return { l: W, h: H, d }
  }
}

export class Groupe {
  constructor(scene, x, y, z, { lacet = 0, roulis = 0, plongee = 0, vrille = 0, ...o } = {}) {
    const [a, b, c, d, e, f, u, v] = [Math.cos(lacet), Math.sin(lacet), Math.cos(plongee), Math.sin(plongee), Math.cos(roulis), Math.sin(roulis), Math.cos(vrille), -Math.sin(vrille)]
    const ax = (w) => { let [X, Y, Z] = w; [Y, Z] = [Y * u - Z * v, Y * v + Z * u]; [X, Z] = [X * a + Z * b, -X * b + Z * a]; [Y, Z] = [Y * c + Z * d, -Y * d + Z * c]; return [X * e - Y * f, X * f + Y * e, Z] }
    Object.assign(this, { scene, o: [x, y, z], A: [ax([1, 0, 0]), ax([0, 1, 0]), ax([0, 0, 1])], opt: o })
  }
  loc(x, y, z) { const [a, b, c] = this.o, [X, Y, Z] = [x - a, y - b, z - c]; return this.A.map((v) => v[0] * X + v[1] * Y + v[2] * Z) }
  dir(n) { const A = this.A; return [0, 1, 2].map((i) => A[0][i] * n[0] + A[1][i] * n[1] + A[2][i] * n[2]) }
  ecran(p) { return this.dir(p).map((v, i) => v + this.o[i]) }
  volume(d, c, r, mat, o = {}) { this.scene.parts.push({ g: this, d, c: this.ecran(c), r, mat, id: numero(), ...this.opt, ...o }); return this }
  boite(x0, x1, y0, y1, z0, z1, mat, o) { const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]; return this.volume((x, y, z) => { const a = Math.abs(x - c[0]) - h[0], b = Math.abs(y - c[1]) - h[1], e = Math.abs(z - c[2]) - h[2]; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(e, 0)) + Math.min(Math.max(a, b, e), 0) }, c, Math.hypot(...h), mat, o) }
  /** Tube conique ; la matière reçoit en plus la position de 0 à 1 le long du tube. */
  tube(a, b, ra, rb, mat, o) { const v = b.map((k, i) => k - a[i]), l2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1e-6, t = (x, y, z) => cl(((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / l2); return this.volume((x, y, z) => { const k = t(x, y, z); return (Math.hypot(x - a[0] - v[0] * k, y - a[1] - v[1] * k, z - a[2] - v[2] * k) - ra - (rb - ra) * k) * 0.95 }, a.map((u, i) => (u + b[i]) / 2), Math.sqrt(l2) / 2 + Math.max(ra, rb), (q, n) => mat(q, n, t(...q)), { rond: true, ...o }) }
  boule(c, r, mat, o) { const m = Math.min(...r); return this.volume((x, y, z) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * m, c, Math.max(...r), (q, n) => mat(q.map((v, i) => v - c[i]), n), { rond: true, ...o }) }
}

/* ------------------------------------------------------------- Fichiers */
const CRC = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
/** PNG à palette quand l'image tient en 256 couleurs, sinon RGBA. */
export function png({ l, h, d }) {
  const bloc = (t, b) => { const x = Buffer.concat([Buffer.from(t), b]); let c = ~0 >>> 0; for (const o of x) c = CRC[(c ^ o) & 255] ^ (c >>> 8); const e = Buffer.alloc(4), f = Buffer.alloc(4); e.writeUInt32BE(b.length); f.writeUInt32BE(~c >>> 0); return Buffer.concat([e, x, f]) }
  const v = new Uint32Array(d.buffer, d.byteOffset, l * h), pal = new Map(); for (const c of v) if (!pal.has(c)) { pal.set(c, pal.size); if (pal.size > 256) break }
  const indexe = pal.size <= 256, o = indexe ? 1 : 4, brut = Buffer.alloc((l * o + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const p = y * (l * o + 1) + 1 + x * o; if (indexe) brut[p] = pal.get(v[y * l + x]); else brut.writeUInt32LE(v[y * l + x], p) }
  const t = Buffer.alloc(13); t.writeUInt32BE(l, 0); t.writeUInt32BE(h, 4); t.set([8, indexe ? 3 : 6, 0, 0, 0], 8)
  const extra = []; if (indexe) { const c = [...pal.keys()]; extra.push(bloc('PLTE', Buffer.from(c.flatMap((k) => [k & 255, (k >> 8) & 255, (k >> 16) & 255]))), bloc('tRNS', Buffer.from(c.map((k) => k >>> 24)))) }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', t), ...extra, bloc('IDAT', deflateSync(brut, { level: 9 })), bloc('IEND', Buffer.alloc(0))])
}
/** Réduit une image à n couleurs, choisies par coupe médiane. */
export function reduire(im, n = 255) {
  const v = new Uint32Array(im.d.buffer, im.d.byteOffset, im.l * im.h), nb = new Map(); for (const c of v) if (c >>> 24) nb.set(c, (nb.get(c) ?? 0) + 1)
  if (nb.size <= n) return im
  const ch = (c, k) => (c >>> (k * 8)) & 255; let boites = [[...nb.keys()]]
  const etendue = (b) => { let m = [0, 0]; for (let k = 0; k < 4; k++) { let a = 255, z = 0; for (const c of b) { const w = ch(c, k); if (w < a) a = w; if (w > z) z = w } if (z - a > m[0]) m = [z - a, k] } return m }
  while (boites.length < n) { let q = -1, s = 0; boites.forEach((b, i) => { b.e ??= etendue(b); b.p ??= b.reduce((t, c) => t + nb.get(c), 0); const w = b.e[0] * Math.cbrt(b.p); if (b.length > 1 && w > s) { s = w; q = i } }); if (q < 0) break; const b = boites[q], k = b.e[1]; b.sort((x, y) => ch(x, k) - ch(y, k)); const mi = (ch(b[0], k) + ch(b.at(-1), k)) / 2; let c = b.findIndex((x) => ch(x, k) > mi); c = cl(c, 1, b.length - 1); boites.splice(q, 1, b.slice(0, c), b.slice(c)) }
  const vers = new Map(); for (const b of boites) { const s = [0, 0, 0, 0]; let t = 0; for (const c of b) { const w = nb.get(c); t += w; for (let k = 0; k < 4; k++) s[k] += ch(c, k) * w } const r = s.map((x) => Math.round(x / t)); const c = ((r[3] << 24) | (r[2] << 16) | (r[1] << 8) | r[0]) >>> 0; for (const x of b) vers.set(x, c) }
  for (let i = 0; i < v.length; i++) if (v[i] >>> 24) v[i] = vers.get(v[i]); else v[i] = 0
  return im
}
/** Rogne les bords vides ; (ax, ay) est le point d'ancrage dans l'image. */
export function rogner(im, ax, ay) {
  let [x0, y0, x1, y1] = [im.l, im.h, -1, -1]; for (let y = 0; y < im.h; y++) for (let x = 0; x < im.l; x++) if (im.d[(y * im.l + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  if (x0 === 0 || y0 === 0 || x1 === im.l - 1 || y1 === im.h - 1) im.coupe = true
  const l = x1 - x0 + 1, h = y1 - y0 + 1, d = new Uint8Array(l * h * 4); for (let y = 0; y < h; y++) d.set(im.d.subarray(((y + y0) * im.l + x0) * 4, ((y + y0) * im.l + x0 + l) * 4), y * l * 4)
  return { l, h, d, ax: ax - x0, ay: ay - y0, coupe: im.coupe }
}
/** Range des images nommées dans une seule planche. */
export function planche(images, L) {
  const tri = Object.entries(images).sort((a, b) => b[1].h - a[1].h || b[1].l - a[1].l), cases = {}; let x = 1, y = 1, e = 0
  for (const [nom, im] of tri) { if (x + im.l + 1 > L) { x = 1; y += e + 1; e = 0 } cases[nom] = [x, y, im.l, im.h, im.ax, im.ay]; x += im.l + 1; e = Math.max(e, im.h) }
  const h = y + e + 1, d = new Uint8Array(L * h * 4); for (const [nom, im] of tri) { const [X, Y] = cases[nom]; for (let j = 0; j < im.h; j++) d.set(im.d.subarray(j * im.l * 4, (j + 1) * im.l * 4), ((Y + j) * L + X) * 4) }
  return { image: { l: L, h, d }, cases }
}
