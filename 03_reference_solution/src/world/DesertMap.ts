import desertConfig from '../data/desertConfig.json';
import { createMulberry32 } from '../sim/rng';
import type { BiomeId, DesertWorldData, NpcEntity, ShardEntity, Vec2, WellEntity } from '../sim/types';

function chooseBiome(x: number, y: number, w: number, h: number): BiomeId {
  const halfW = w / 2;
  const halfH = h / 2;
  // Smooth organic boundary wave so quadrants feel like natural desert regions
  const waveX = Math.sin(y * 0.18) * 3;
  const waveY = Math.cos(x * 0.18) * 3;
  const west = x < halfW + waveX;
  const north = y < halfH + waveY;
  if (west && north) return 'oasis';
  if (!west && north) return 'canyon';
  if (west && !north) return 'saltflat';
  return 'observatory';
}

export function bfsWalkable(solid: Uint8Array, w: number, h: number, start: Vec2): Set<number> {
  const visited = new Set<number>();
  const sx = Math.floor(start.x);
  const sy = Math.floor(start.y);
  const sIdx = sy * w + sx;
  if (solid[sIdx] === 1) return visited;
  const q: number[] = [sIdx];
  visited.add(sIdx);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  while (q.length > 0) {
    const cur = q.shift()!;
    const cx = cur % w;
    const cy = Math.floor(cur / w);
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      const nIdx = ny * w + nx;
      if (solid[nIdx] === 0 && !visited.has(nIdx)) {
        visited.add(nIdx);
        q.push(nIdx);
      }
    }
  }
  return visited;
}

export function generateDesertWorld(seed: number): DesertWorldData {
  const width = desertConfig.world.width;
  const height = desertConfig.world.height;
  const rng = createMulberry32(seed);

  const biomes: BiomeId[] = new Array<BiomeId>(width * height);
  const solid = new Uint8Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      biomes[idx] = chooseBiome(x, y, width, height);
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        solid[idx] = 1; // Outer cliff perimeter
      }
    }
  }

  // Deterministic rock/pillar formations per biome (keeping wide navigable desert roads)
  for (let y = 3; y < height - 3; y += 1) {
    for (let x = 3; x < width - 3; x += 1) {
      const idx = y * width + x;
      const b = biomes[idx];
      const roll = rng.next();
      if (b === 'canyon' && roll < 0.085) {
        solid[idx] = 1;
      } else if (b === 'observatory' && roll < 0.055) {
        solid[idx] = 1;
      } else if (b === 'oasis' && roll < 0.025) {
        solid[idx] = 1;
      } else if (b === 'saltflat' && roll < 0.015) {
        solid[idx] = 1;
      }
    }
  }

  const clearDisk = (cx: number, cy: number, radius: number) => {
    for (let y = Math.max(1, Math.floor(cy - radius)); y <= Math.min(height - 2, Math.ceil(cy + radius)); y += 1) {
      for (let x = Math.max(1, Math.floor(cx - radius)); x <= Math.min(width - 2, Math.ceil(cx + radius)); x += 1) {
        if (Math.hypot(x - cx, y - cy) <= radius) {
          solid[y * width + x] = 0;
        }
      }
    }
  };

  // Clear cross-desert main caravan trails so all 4 biomes stay smoothly linked
  for (let x = 6; x < width - 6; x += 1) {
    clearDisk(x, 14, 1.6);
    clearDisk(x, 45, 1.6);
  }
  for (let y = 6; y < height - 6; y += 1) {
    clearDisk(15, y, 1.6);
    clearDisk(45, y, 1.6);
  }

  const spawn: Vec2 = { x: desertConfig.spawn.x, y: desertConfig.spawn.y };
  const gate = { ...desertConfig.gate };
  clearDisk(spawn.x, spawn.y, 4);
  clearDisk(gate.x, gate.y, 4);

  const wells: WellEntity[] = desertConfig.wells.map((w) => {
    clearDisk(w.x, w.y, 3);
    return { ...w };
  });

  const npcs: NpcEntity[] = desertConfig.npcs.map((n) => {
    clearDisk(n.x, n.y, 2.5);
    return {
      ...n,
      biome: n.biome as BiomeId,
      talked: false
    };
  });

  // Deterministic seed-jittered shard positions within +/- 2 tiles of anchor
  const shards: ShardEntity[] = desertConfig.shards.map((s) => {
    const jx = rng.nextInt(-2, 2);
    const jy = rng.nextInt(-2, 2);
    const sx = Math.max(4, Math.min(width - 5, s.baseX + jx));
    const sy = Math.max(4, Math.min(height - 5, s.baseY + jy));
    clearDisk(sx, sy, 2.5);
    return {
      id: s.id,
      name: s.name,
      biome: s.biome as BiomeId,
      x: sx,
      y: sy,
      discovered: false,
      collected: false
    };
  });

  const reachable = bfsWalkable(solid, width, height, spawn);
  const mustReach: Vec2[] = [gate, ...wells, ...npcs, ...shards];
  const connectivityOk = mustReach.every((pt) => reachable.has(Math.floor(pt.y) * width + Math.floor(pt.x)));

  return {
    seed,
    width,
    height,
    biomes,
    solid,
    spawn,
    gate,
    wells,
    npcs,
    shards,
    connectivityOk
  };
}
