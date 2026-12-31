import type { Geste } from '../logic/partie';

const TOUCHES: Record<string, Geste> = {
  ArrowLeft: 'gauche', KeyA: 'gauche', ArrowRight: 'droite', KeyD: 'droite',
  ArrowDown: 'ruee', KeyS: 'ruee', Space: 'ruee', ArrowUp: 'frein', KeyW: 'frein',
};
/** Course du doigt (px logiques) pour un geste, puis pour en enchaîner un autre sans lever le doigt. */
const COURSE = { premiere: 26, suivante: 80 };

/** Clavier (touches physiques, donc AZERTY et QWERTY) et glissements tactiles. */
export class Commandes {
  private readonly enfoncees = new Set<string>();
  private doigt: number | null = null;
  private dernier = { x: 0, y: 0 };
  private course = { x: 0, y: 0 };
  private dernierGeste: Geste | null = null;

  constructor(private readonly zone: HTMLElement, private readonly geste: (g: Geste) => void, signal: AbortSignal) {
    const o = { signal };
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code.startsWith('Arrow') && !zone.querySelector('.ecran:not([hidden])')) e.preventDefault();
      this.enfoncees.add(e.code);
      const geste = TOUCHES[e.code];
      if (geste && !e.repeat) this.geste(geste);
    }, o);
    window.addEventListener('keyup', (e) => this.enfoncees.delete(e.code), o);
    window.addEventListener('blur', () => this.relacher(), o);
    window.addEventListener('pointerdown', (e) => {
      if (this.doigt !== null || (e.target instanceof Element && e.target.closest('button, label, input, .ecran'))) return;
      this.doigt = e.pointerId;
      this.dernier = { x: e.clientX, y: e.clientY };
      this.course = { x: 0, y: 0 };
      this.dernierGeste = null;
    }, o);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.doigt) return;
      const echelle = 540 / this.zone.clientWidth;
      this.reconnaitre((e.clientX - this.dernier.x) * echelle, (e.clientY - this.dernier.y) * echelle);
      this.dernier = { x: e.clientX, y: e.clientY };
    }, o);
    const fin = (e: PointerEvent): void => {
      if (e.pointerId !== this.doigt) return;
      this.doigt = null;
      this.dernierGeste = null;
    };
    window.addEventListener('pointerup', fin, o);
    window.addEventListener('pointercancel', fin, o);
  }

  /** Le geste part dès que le doigt a assez bougé, sans attendre qu'il se lève. */
  private reconnaitre(dx: number, dy: number): void {
    this.course.x += dx;
    this.course.y += dy;
    const { x, y } = this.course;
    const geste: Geste = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'droite' : 'gauche') : y > 0 ? 'ruee' : 'frein';
    const seuil = geste === this.dernierGeste ? COURSE.suivante : COURSE.premiere;
    if (Math.max(Math.abs(x), Math.abs(y)) < seuil) return;
    this.course = { x: 0, y: 0 };
    // Un frein tenu le reste tant que le doigt ne part pas ailleurs.
    if (geste !== 'frein' || this.dernierGeste !== 'frein') this.geste(geste);
    this.dernierGeste = geste;
  }

  get freinTenu(): boolean {
    return this.enfoncees.has('ArrowUp') || this.enfoncees.has('KeyW') || (this.doigt !== null && this.dernierGeste === 'frein');
  }

  relacher(): void {
    this.enfoncees.clear();
    this.doigt = null;
    this.dernierGeste = null;
  }
}
