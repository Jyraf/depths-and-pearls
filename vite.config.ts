import { defineConfig } from 'vite';

// Sur GitHub Actions, le jeu est servi sous /nom-du-repo/ ; en local, à la racine.
const depot = process.env['GITHUB_REPOSITORY']?.split('/')[1];

export default defineConfig({
  base: depot ? `/${depot}/` : '/',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
