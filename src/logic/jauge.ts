import { BALANCE } from '../config/balance';

const B = BALANCE.jauge;

/** Distance du prédateur : 100 = loin, 0 = attrapé. */
export class Jauge {
  valeur: number = B.max;
  private depuisChoc = 0;

  avancer(dt: number): void {
    if (this.attrape) return;
    const avant = this.depuisChoc;
    this.depuisChoc += dt;
    // Seule la part du pas de temps située après le délai régénère.
    const actif = this.depuisChoc - Math.max(avant, B.delaiRegen);
    if (actif > 0) this.ajouter(actif * B.regen);
  }

  choc(multiplicateur = 1): void {
    this.depuisChoc = 0;
    this.ajouter(B.choc * multiplicateur);
  }

  /** Freiner laisse le prédateur se rapprocher, sans jamais suffire à se faire attraper. */
  freiner(dt: number): void {
    const { cout, plancher } = BALANCE.frein;
    if (this.valeur > plancher) this.valeur = Math.max(plancher, this.valeur - cout * dt);
  }

  ajouter(delta: number): void {
    this.valeur = Math.min(B.max, Math.max(0, this.valeur + delta));
  }

  get attrape(): boolean {
    return this.valeur <= 0;
  }
}
