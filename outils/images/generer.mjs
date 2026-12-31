// npm run images : redessine toutes les images du jeu dans src/assets.
// Une partie seulement : node outils/images/generer.mjs recif grottes ; planches de contrôle : --vue=<dossier>
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2), vue = args.find((a) => a.startsWith('--vue='))?.slice(6), noms = args.filter((a) => !a.startsWith('--'))
const charger = async () => { const { ZONES, APERCU } = await import('./zones.mjs'), commun = await import('./commun.mjs').catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return { PLANCHES: {} } }), persos = await import('./personnages.mjs').catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return { PLANCHES: {} } }); return { APERCU, T: { ...ZONES, ...commun.PLANCHES, ...persos.PLANCHES } } }
if (noms.length === 1) { const { T, APERCU } = await charger(), d = T[noms[0]](); if (vue && d?.images) d.vue(`${vue}/${noms[0]}.png`, d.apercu ?? APERCU(d), 2, 640) }
else {
  // Une planche par processus, sans occuper toute la machine.
  const file = noms.length ? noms : Object.keys((await charger()).T); let echec = false
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, availableParallelism() >> 1)) }, async () => { for (let n; (n = file.shift()); ) await new Promise((fin) => spawn(process.execPath, [fileURLToPath(import.meta.url), n, ...(vue ? [`--vue=${vue}`] : [])], { stdio: 'inherit' }).on('close', (c) => { echec ||= c !== 0; fin() })) }))
  if (echec) process.exit(1)
}
