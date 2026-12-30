import Phaser from 'phaser';
import desertConfig from './data/desertConfig.json';

declare global {
  interface Window {
    __GAME_STATE__?: Record<string, unknown>;
  }
}

/**
 * Starter scaffold for Amber Dune Expedition (#15184).
 * TODO: Implement REQ-01..REQ-18:
 * - src/world/DesertMap.ts (60x60 4-biome deterministic map + BFS connectivity)
 * - src/sim/DesertExploreSim.ts (biome speed/drain, wells, dehydration rescue, radar F, dig/NPC/gate E)
 * - src/scenes/ExpeditionScene.ts (Phaser.CANVAS renderer, camera follow, HUD, minimap M)
 */
class StarterScene extends Phaser.Scene {
  constructor() {
    super({ key: 'StarterScene' });
  }
  create(): void {
    this.add.text(220, 270, 'Amber Dune Expedition — Phaser Starter', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#fbbf24'
    });
    this.add.text(
      200,
      320,
      `Loaded desertConfig v${desertConfig.version} (${desertConfig.world.width}x${desertConfig.world.height}) — core gameplay TODO`,
      { fontFamily: 'monospace', fontSize: '13px', color: '#c8b394' }
    );
    window.__GAME_STATE__ = {
      mode: 'starter_stub',
      seed: 42,
      hydration: 0,
      shardsCollected: 0,
      exploredPercent: 0
    };
  }
}

new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game-container',
  width: 960,
  height: 640,
  backgroundColor: '#1b150e',
  scene: [StarterScene]
});
