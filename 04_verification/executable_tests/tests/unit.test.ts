import { describe, expect, it } from 'vitest';
import desertConfig from '../../../03_reference_solution/src/data/desertConfig.json';
import { computeRadarSignal, DesertExploreSim } from '../../../03_reference_solution/src/sim/DesertExploreSim';
import { generateDesertWorld } from '../../../03_reference_solution/src/world/DesertMap';

describe('Amber Dune Expedition Core Unit Verification (REQ-02..REQ-18)', () => {
  it('REQ-02/REQ-04: 60x60 4-biome map is deterministic and 100% BFS reachable across seeds', () => {
    for (const seed of [42, 7, 101, 2026]) {
      const a = generateDesertWorld(seed);
      const b = generateDesertWorld(seed);
      expect(a.width).toBe(60);
      expect(a.height).toBe(60);
      expect(a.connectivityOk).toBe(true);
      expect(new Set(a.biomes)).toEqual(new Set(['oasis', 'canyon', 'observatory', 'saltflat']));
      expect(a.shards.length).toBe(5);
      expect(a.npcs.length).toBe(4);
      expect(a.wells.length).toBe(3);
      expect(a.shards.map((s) => [s.id, s.x, s.y])).toEqual(b.shards.map((s) => [s.id, s.x, s.y]));
      expect(Array.from(a.solid)).toEqual(Array.from(b.solid));
    }
  });

  it('REQ-03: biome terrain movement speed coefficients match spec exactly', () => {
    const sim = new DesertExploreSim(42);
    sim.startGame();
    const dt = desertConfig.world.fixedDt;
    const base = desertConfig.world.baseSpeedTilesPerSec;

    const testPoints: Array<{ biome: keyof typeof desertConfig.biomes; x: number; y: number }> = [
      { biome: 'oasis', x: 12.5, y: 12.5 },
      { biome: 'canyon', x: 42.5, y: 14.5 },
      { biome: 'observatory', x: 44.5, y: 45.5 },
      { biome: 'saltflat', x: 15.5, y: 45.5 }
    ];

    for (const pt of testPoints) {
      sim.playerX = pt.x;
      sim.playerY = pt.y;
      sim.hydration = 100;
      expect(sim.getBiomeAt(sim.playerX, sim.playerY)).toBe(pt.biome);
      const beforeX = sim.playerX;
      sim.step(1, 0, dt);
      const moved = sim.playerX - beforeX;
      const expected = base * desertConfig.biomes[pt.biome].speedFactor * dt;
      expect(Math.abs(moved - expected)).toBeLessThan(1e-4);
    }
  });

  it('REQ-09: pulse radar distance attenuation formula precision < 1e-4', () => {
    expect(Math.abs(computeRadarSignal(0, 12) - 1.0)).toBeLessThan(1e-4);
    expect(Math.abs(computeRadarSignal(12, 12) - 0.5)).toBeLessThan(1e-4);
    expect(Math.abs(computeRadarSignal(24, 12) - 0.2)).toBeLessThan(1e-4);

    const sim = new DesertExploreSim(42);
    sim.startGame();
    const reading = sim.triggerRadar()!;
    expect(reading).not.toBeNull();
    const expectedSig = 1 / (1 + (reading.distanceTiles / 12) ** 2);
    expect(Math.abs(reading.signalStrength - expectedSig)).toBeLessThan(1e-4);
  });

  it('REQ-06/REQ-07/REQ-08: hydration drain, oasis well refill cap=100, and dehydration rescue', () => {
    const sim = new DesertExploreSim(42);
    sim.startGame();

    // Move in saltflat -> hydration drains faster (1.35x)
    sim.playerX = 15.5;
    sim.playerY = 45.5;
    const h0 = sim.hydration;
    for (let i = 0; i < 60; i += 1) {
      sim.step(1, 0, desertConfig.world.fixedDt);
    }
    expect(sim.hydration).toBeLessThan(h0 - 4.0);

    // Refill at camp well capped at 100
    sim.playerX = sim.world.wells[0].x + 0.5;
    sim.playerY = sim.world.wells[0].y + 0.5;
    const resWell = sim.interact();
    expect(resWell).toBe(`well:${sim.world.wells[0].id}`);
    expect(sim.hydration).toBe(100);

    // Dehydration rescue returns to camp with hydration=75 and rescues+1
    sim.playerX = 15.5;
    sim.playerY = 45.5;
    sim.hydration = 0.01;
    sim.step(1, 0, desertConfig.world.fixedDt);
    expect(sim.rescues).toBe(1);
    expect(sim.hydration).toBe(75);
    expect(Math.floor(sim.playerX)).toBe(sim.world.spawn.x);
    expect(Math.floor(sim.playerY)).toBe(sim.world.spawn.y);
  });

  it('REQ-10/REQ-11/REQ-14/REQ-15: NPC clue, 5-shard dedup, gate unlock, victory, and clean restart', () => {
    const sim = new DesertExploreSim(42);
    sim.startGame();

    // Talk to NPC 0
    const npc0 = sim.world.npcs[0];
    sim.playerX = npc0.x + 0.5;
    sim.playerY = npc0.y + 0.5;
    expect(sim.interact()).toBe(`npc:${npc0.id}`);
    expect(sim.activeDialogue?.speaker).toBe(npc0.name);

    // Gate stays locked before 5 shards
    sim.playerX = sim.world.gate.x + 0.5;
    sim.playerY = sim.world.gate.y + 0.5;
    expect(sim.isGateUnlocked()).toBe(false);
    expect(sim.interact()).toBe('gate_locked');

    // Collect all 5 shards; verify dedup
    for (const s of sim.world.shards) {
      sim.playerX = s.x + 0.5;
      sim.playerY = s.y + 0.5;
      expect(sim.interact()).toBe(`dig:${s.id}`);
      // Repeat interact on same spot does NOT double count
      expect(sim.interact()).not.toBe(`dig:${s.id}`);
    }
    expect(sim.getShardsCollected()).toBe(5);
    expect(sim.isGateUnlocked()).toBe(true);

    // Interact with unlocked gate -> victory
    sim.playerX = sim.world.gate.x + 0.5;
    sim.playerY = sim.world.gate.y + 0.5;
    expect(sim.interact()).toBe('gate_victory');
    expect(sim.mode).toBe('victory');

    // Clean restart resets all counters
    sim.resetRun('playing');
    expect(sim.mode).toBe('playing');
    expect(sim.getShardsCollected()).toBe(0);
    expect(sim.hydration).toBe(100);
    expect(sim.rescues).toBe(0);
    expect(sim.elapsedSec).toBe(0);
  });
});
