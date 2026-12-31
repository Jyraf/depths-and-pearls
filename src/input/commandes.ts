import type { Geste } from '../logic/partie';

const TOUCHES: Record<string, Geste> = {
  ArrowLeft: 'gauche', KeyA: 'gauche', ArrowRight: 'droite', KeyD: 'droite',
  ArrowDown: 'ruee', KeyS: 'ruee', Space: 'ruee', ArrowUp: 'saut', KeyW: 'saut',
};
/** Course du doigt (px logiques, l'écran en fait 540 de large) qui déclenche un geste. */
export const COURSE = 20;

/** Geste dessiné par un déplacement du doigt, ou null s'il est trop court. */
export function lireGeste(dx: number, dy: number): Geste | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < COURSE) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'droite' : 'gauche';
  return dy > 0 ? 'ruee' : 'saut';
}

/** Clavier (touches physiques, donc AZERTY et QWERTY) et glissements tactiles. */
export class Commandes {
  /** Point de départ de chaque doigt posé ; retiré dès que son geste est parti : il faut le relever pour en refaire un. */
  private readonly doigts = new Map<number, { x: number; y: number }>();

  constructor(private readonly zone: HTMLElement, private readonly geste: (g: Geste) => void, signal: AbortSignal) {
    const o = { signal };
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code.startsWith('Arrow') && !zone.querySelector('.ecran:not([hidden])')) e.preventDefault();
      const geste = TOUCHES[e.code];
      if (geste && !e.repeat) this.geste(geste);
    }, o);
    window.addEventListener('blur', () => this.relacher(), o);
    window.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('button, label, input, .ecran')) return;
      this.doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }, o);
    window.addEventListener('pointermove', (e) => this.suivre(e), o);
    window.addEventListener('pointerup', (e) => {
      // Un coup très bref peut n'avoir bougé qu'au moment de se lever.
      this.suivre(e);
      this.doigts.delete(e.pointerId);
    }, o);
    window.addEventListener('pointercancel', (e) => this.doigts.delete(e.pointerId), o);
  }

  /** Le geste part dès que le doigt a assez bougé, sans attendre qu'il se lève. */
  private suivre(e: PointerEvent): void {
    const depart = this.doigts.get(e.pointerId);
    if (!depart) return;
    const echelle = 540 / this.zone.clientWidth;
    const geste = lireGeste((e.clientX - depart.x) * echelle, (e.clientY - depart.y) * echelle);
    if (!geste) return;
    this.doigts.delete(e.pointerId);
    this.geste(geste);
  }

  relacher(): void {
    this.doigts.clear();
  }
}
