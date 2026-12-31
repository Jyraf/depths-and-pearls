import Phaser from 'phaser';
import './style.css';
import { Son } from './audio/son';
import { BALANCE } from './config/balance';
import { charger } from './logic/sauvegarde';
import { envoyer } from './net/classement';
import { ZOOM } from './render/images';
import { SceneJeu } from './scenes/SceneJeu';
import { creerDebug } from './ui/debug';
import { Interface } from './ui/interface';

const { largeur, hauteur } = BALANCE.ecran;
const zone = document.getElementById('zone')!;
const sauvegarde = charger();
if (sauvegarde.totaux.parties === 0 && matchMedia('(prefers-reduced-motion: reduce)').matches) sauvegarde.options.effetsReduits = true;
const debug = creerDebug();
const son = new Son(sauvegarde.options);
const ui = new Interface(sauvegarde, (e) => son.effet(e), () => son.regler());
// Les navigateurs n'autorisent le son qu'après un premier geste.
for (const geste of ['pointerup', 'keydown'] as const) window.addEventListener(geste, () => son.demarrer());
// Un score resté en attente repart au lancement suivant.
void envoyer(sauvegarde);

const jeu = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'toile',
  width: largeur / ZOOM,
  height: hauteur / ZOOM,
  pixelArt: true,
  backgroundColor: '#1c588e',
  scale: { mode: Phaser.Scale.FIT },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  audio: { noAudio: true },
  banner: false,
  scene: new SceneJeu({ zone, ui, son, sauvegarde, debug }),
});
if (debug) Object.assign(window, { jeu });
