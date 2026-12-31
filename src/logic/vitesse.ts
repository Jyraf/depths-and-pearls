import { BALANCE } from '../config/balance';

const { base, gain, tau } = BALANCE.vitesse;

/** Vitesse de descente (m/s) après t secondes. */
export function vitesse(t: number): number {
  return base + gain * (1 - Math.exp(-t / tau));
}

/** Profondeur (m) atteinte après t secondes : intégrale exacte de la vitesse. */
export function profondeur(t: number): number {
  return (base + gain) * t - gain * tau * (1 - Math.exp(-t / tau));
}

/** Temps nécessaire pour atteindre une profondeur (sert au mode debug). */
export function tempsPour(metres: number): number {
  if (metres <= 0) return 0;
  let bas = 0;
  let haut = metres / base;
  for (let i = 0; i < 60; i++) {
    const milieu = (bas + haut) / 2;
    if (profondeur(milieu) < metres) bas = milieu;
    else haut = milieu;
  }
  return (bas + haut) / 2;
}
