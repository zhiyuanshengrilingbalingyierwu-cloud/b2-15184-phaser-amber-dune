import Phaser from 'phaser';
import { ExpeditionScene } from './scenes/ExpeditionScene';

function readSeedFromUrl(): number {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 42;
}

const seed = readSeedFromUrl();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.CANVAS, // Safe headless/no-GPU rendering with identical visuals
  parent: 'game-container',
  width: 960,
  height: 640,
  backgroundColor: '#1b150e',
  pixelArt: true,
  scene: [new ExpeditionScene(seed)]
};

new Phaser.Game(config);
