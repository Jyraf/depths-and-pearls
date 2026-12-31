# Depths & Pearls

Jeu web de plongée infinie en pixel art : trois couloirs, des obstacles à esquiver, un prédateur aux trousses.

## Lancer le jeu

- `npm install` puis `npm run dev` : jeu en local
- `npm test` : tests des règles, des parcours et du classement
- `npm run build` puis `npm run preview` : version de production
- `npm run images` : redessine toutes les images après une modification de `outils/images/`

Ajouter `?debug=1` à l'adresse pour choisir la profondeur de départ, être invincible et voir les zones de choc. Ces plongées ne comptent ni pour le record ni pour le classement, et ne rapportent rien.

## Repères

- `.env` : nom, description et adresse du classement
- `src/config/balance.ts` : toutes les valeurs d'équilibrage
- `src/data/` : zones et parcours, personnages, missions, curiosités du Carnet
- `src/logic/` : règles du jeu, sans Phaser, testées
- `src/scenes/`, `src/render/`, `src/ui/` : affichage ; `src/audio/` : musique et bruitages synthétisés
- `outils/images/` : dessine toutes les images par code
- `outils/apercu.html` : image de partage `public/apercu.png`, à capturer en 1200 × 630 pendant `npm run dev`
- `worker/` : classement en ligne (Cloudflare Worker et base D1)

## Mettre le jeu en ligne (GitHub Pages)

1. Créer sur GitHub un dépôt public et vide nommé `depths-and-pearls`.
2. Dans Settings → Pages → Source, choisir « GitHub Actions ».
3. Envoyer le projet sur la branche `main`. Chaque envoi lance les tests, le build, puis la publication.

L'adresse du jeu sera `https://<compte>.github.io/depths-and-pearls/`.

## Mettre le classement en ligne (Cloudflare)

Sans classement, le jeu fonctionne normalement. Toutes les commandes se lancent dans `worker/`.

1. Installer et se connecter :
   ```powershell
   npm install
   npx wrangler login
   ```
2. Créer la base, puis copier le `database_id` affiché dans `wrangler.jsonc` :
   ```powershell
   npx wrangler d1 create depths-and-pearls-classement
   ```
3. Vérifier `ORIGINE` dans `wrangler.jsonc` : `https://<compte>.github.io`, en minuscules.
4. Créer les tables, puis publier :
   ```powershell
   npx wrangler d1 migrations apply CLASSEMENT --remote
   npx wrangler deploy
   ```
5. Sur GitHub, dans Settings → Secrets and variables → Actions → Variables, créer `VITE_URL_CLASSEMENT` avec l'adresse affichée par `deploy`, puis relancer « Mise en ligne » dans l'onglet Actions.

Offre gratuite, relevée en décembre 2026 : 100 000 requêtes par jour, 5 millions de lignes lues et 100 000 écrites par jour dans D1. Au-delà, le classement s'arrête jusqu'à minuit UTC ; le jeu garde le score et le renvoie plus tard.

La documentation ne précise pas si la limite d'envois par joueur (`ratelimits`) est incluse dans l'offre gratuite. Si `deploy` la refuse, retirer ce bloc de `wrangler.jsonc` : le reste fonctionne sans.

En local : `npm run migrer:local`, `npm run dev`, puis `VITE_URL_CLASSEMENT=http://localhost:8787` dans un fichier `.env.local` à la racine. Windows refuse les chemins trop longs : si la base ne s'ouvre pas, placer le projet dans un dossier plus court.

Données gardées : pseudo, meilleur score, identifiant anonyme tiré au hasard. Rien d'autre.
