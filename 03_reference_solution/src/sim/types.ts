export type GameMode = 'title' | 'playing' | 'paused' | 'victory';

export type BiomeId = 'oasis' | 'canyon' | 'observatory' | 'saltflat';

export type DesertSoundEvent =
  | 'radar'
  | 'dig'
  | 'well'
  | 'npc'
  | 'rescue'
  | 'unlock'
  | 'victory';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WellEntity {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface NpcEntity {
  id: string;
  name: string;
  x: number;
  y: number;
  biome: BiomeId;
  clueShardId: string;
  dialogue: string;
  talked: boolean;
}

export interface ShardEntity {
  id: string;
  name: string;
  biome: BiomeId;
  x: number;
  y: number;
  discovered: boolean;
  collected: boolean;
}

export interface RadarReading {
  turnId: number;
  originX: number;
  originY: number;
  nearestShardId: string | null;
  distanceTiles: number;
  signalStrength: number;
  bearing: string;
  revealedCount: number;
  pulseAgeSec: number;
}

export interface DesertWorldData {
  seed: number;
  width: number;
  height: number;
  biomes: BiomeId[];
  solid: Uint8Array; // 1 = rock/wall obstacle, 0 = walkable
  spawn: Vec2;
  gate: { x: number; y: number; name: string };
  wells: WellEntity[];
  npcs: NpcEntity[];
  shards: ShardEntity[];
  connectivityOk: boolean;
}

export interface DesertSnapshot {
  mode: GameMode;
  seed: number;
  elapsedSec: number;
  ticks: number;
  player: {
    x: number;
    y: number;
    facingX: number;
    facingY: number;
    speedFactor: number;
  };
  biome: BiomeId;
  biomeName: string;
  hydration: number;
  maxHydration: number;
  rescues: number;
  shardsCollected: number;
  totalShards: number;
  gateUnlocked: boolean;
  exploredCount: number;
  exploredPercent: number;
  minimapOpen: boolean;
  muted: boolean;
  activeDialogue: { speaker: string; text: string } | null;
  lastRadar: RadarReading | null;
  npcsTalked: number;
  wells: WellEntity[];
  npcs: Array<{ id: string; name: string; x: number; y: number; talked: boolean; biome: BiomeId }>;
  shards: Array<{ id: string; name: string; x: number; y: number; biome: BiomeId; discovered: boolean; collected: boolean }>;
  gate: { x: number; y: number; name: string };
  lastLog: string;
  logs: string[];
}
