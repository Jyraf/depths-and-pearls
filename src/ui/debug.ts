export interface Debug {
  readonly depart: number;
  readonly invincible: boolean;
  readonly hitbox: boolean;
  ips(valeur: number): void;
}

/** Panneau de réglage affiché avec ?debug=1. Ces parties ne comptent pas dans les records. */
export function creerDebug(): Debug | null {
  if (new URLSearchParams(location.search).get('debug') !== '1') return null;
  const panneau = document.createElement('div');
  panneau.id = 'debug';
  panneau.innerHTML = `
    <span><b>Debug</b> <output>0</output> ips</span>
    <label>Départ (m) <input type="number" min="0" max="50000" step="100" value="0"></label>
    <label><input type="checkbox" name="invincible"> Invincible</label>
    <label><input type="checkbox" name="hitbox" checked> Hitbox</label>`;
  document.body.append(panneau);
  const champ = <T extends HTMLElement>(s: string): T => panneau.querySelector<T>(s)!;
  const depart = champ<HTMLInputElement>('input[type=number]');
  const invincible = champ<HTMLInputElement>('[name=invincible]');
  const hitbox = champ<HTMLInputElement>('[name=hitbox]');
  const sortie = champ<HTMLOutputElement>('output');
  return {
    get depart() { return Math.min(50000, Math.max(0, depart.valueAsNumber || 0)); },
    get invincible() { return invincible.checked; },
    get hitbox() { return hitbox.checked; },
    ips(v) {
      const texte = v.toFixed(0);
      if (sortie.value !== texte) sortie.value = texte;
    },
  };
}
