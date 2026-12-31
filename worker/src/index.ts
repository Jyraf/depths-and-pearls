import { joueurValable, lireScore, semaine } from './regles';

interface Env {
  CLASSEMENT: D1Database;
  ORIGINE: string;
  LIMITE_ENVOI?: RateLimit;
  LIMITE_LECTURE?: RateLimit;
}
interface Ligne { joueur: string; pseudo: string; metres: number }

const TOUJOURS = 'toujours';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const TAILLE_MAX = 1000;

/** Garde le meilleur score de la période ; le pseudo suit toujours le dernier choix. */
const ENREGISTRER = `INSERT INTO scores (joueur, periode, pseudo, metres, duree, perles, continues, cree) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
ON CONFLICT (joueur, periode) DO UPDATE SET pseudo = excluded.pseudo,
  duree = iif(excluded.metres > metres, excluded.duree, duree), perles = iif(excluded.metres > metres, excluded.perles, perles),
  continues = iif(excluded.metres > metres, excluded.continues, continues), cree = iif(excluded.metres > metres, excluded.cree, cree),
  metres = max(metres, excluded.metres)
WHERE excluded.metres > metres OR excluded.pseudo <> pseudo`;
const RANG = `SELECT m.metres AS metres, 1 + (SELECT count(*) FROM scores s WHERE s.periode = m.periode AND s.metres > m.metres) AS rang
FROM scores m WHERE m.joueur = ?1 AND m.periode = ?2`;
const TOP = 'SELECT joueur, pseudo, metres FROM scores WHERE periode = ?1 ORDER BY metres DESC, cree LIMIT 100';

async function corps(requete: Request): Promise<unknown> {
  if (Number(requete.headers.get('content-length') ?? 0) > TAILLE_MAX) return null;
  const texte = await requete.text();
  if (texte.length > TAILLE_MAX) return null;
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

async function repondre(requete: Request, env: Env): Promise<[statut: number, donnees: unknown]> {
  const chemin = new URL(requete.url).pathname;
  const envoi = chemin === '/scores';
  if (!envoi && chemin !== '/top') return [404, { erreur: 'inconnu' }];
  if (requete.method !== 'POST') return [405, { erreur: 'methode' }];
  const limite = envoi ? env.LIMITE_ENVOI : env.LIMITE_LECTURE;
  if (limite && !(await limite.limit({ key: requete.headers.get('cf-connecting-ip') ?? 'inconnue' })).success) return [429, { erreur: 'limite' }];

  const brut = await corps(requete);
  const db = env.CLASSEMENT;
  const maintenant = Date.now();
  const lundi = semaine(maintenant);

  if (envoi) {
    const s = lireScore(brut);
    if (typeof s === 'string') return [400, { erreur: s }];
    const poser = db.prepare(ENREGISTRER);
    const rang = db.prepare(RANG);
    const r = await db.batch<{ rang: number }>([
      ...[lundi, TOUJOURS].map((p) => poser.bind(s.joueur, p, s.pseudo, s.metres, s.duree, s.perles, s.continues, maintenant)),
      ...[lundi, TOUJOURS].map((p) => rang.bind(s.joueur, p)),
    ]);
    return [200, { rangs: { semaine: r[2]!.results[0]!.rang, toujours: r[3]!.results[0]!.rang } }];
  }

  const { periode, joueur } = (brut ?? {}) as Record<string, unknown>;
  if (periode !== 'semaine' && periode !== TOUJOURS) return [400, { erreur: 'periode' }];
  const cle = periode === 'semaine' ? lundi : TOUJOURS;
  const id = joueurValable(joueur) ? joueur : '';
  const [top, moi] = await db.batch([db.prepare(TOP).bind(cle), db.prepare(RANG).bind(id, cle)]);
  let rang = 0;
  let precedent = -1;
  // Les identifiants des autres joueurs ne sortent jamais d'ici.
  const lignes = (top!.results as Ligne[]).map((l, i) => {
    if (l.metres !== precedent) rang = i + 1;
    precedent = l.metres;
    return { rang, pseudo: l.pseudo, metres: l.metres, moi: l.joueur === id };
  });
  return [200, { lignes, moi: moi!.results[0] ?? null }];
}

export default {
  async fetch(requete, env): Promise<Response> {
    const origine = requete.headers.get('origin') ?? '';
    if (origine !== env.ORIGINE && !LOCAL.test(origine)) return new Response('Origine refusée', { status: 403 });
    const entetes = { 'access-control-allow-origin': origine, vary: 'Origin', 'cache-control': 'no-store' };
    if (requete.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...entetes, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    }
    try {
      const [status, donnees] = await repondre(requete, env);
      return Response.json(donnees, { status, headers: entetes });
    } catch (e) {
      console.error(e);
      return Response.json({ erreur: 'service' }, { status: 503, headers: entetes });
    }
  },

  async scheduled(_evenement, env): Promise<void> {
    const limite = semaine(Date.now() - 8 * 7 * 86_400_000);
    await env.CLASSEMENT.prepare('DELETE FROM scores WHERE periode < ?1').bind(limite).run();
  },
} satisfies ExportedHandler<Env>;
