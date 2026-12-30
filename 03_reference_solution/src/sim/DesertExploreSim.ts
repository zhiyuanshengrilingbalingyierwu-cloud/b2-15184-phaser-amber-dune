import desertConfig from '../data/desertConfig.json';
import { generateDesertWorld } from '../world/DesertMap';
import type {
  BiomeId,
  DesertSnapshot,
  DesertSoundEvent,
  DesertWorldData,
  GameMode,
  RadarReading
} from './types';

export function computeRadarSignal(distanceTiles: number, scaleTiles = desertConfig.world.radarScaleTiles): number {
  const ratio = Math.max(0, distanceTiles) / scaleTiles;
  return 1 / (1 + ratio * ratio);
}

export function bearingLabel(dx: number, dy: number): string {
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle >= -22.5 && angle < 22.5) return '正东';
  if (angle >= 22.5 && angle < 67.5) return '东南';
  if (angle >= 67.5 && angle < 112.5) return '正南';
  if (angle >= 112.5 && angle < 157.5) return '西南';
  if (angle >= 157.5 || angle < -157.5) return '正西';
  if (angle >= -157.5 && angle < -112.5) return '西北';
  if (angle >= -112.5 && angle < -67.5) return '正北';
  return '东北';
}

export class DesertExploreSim {
  public mode: GameMode = 'title';
  public seed: number;
  public elapsedSec = 0;
  public ticks = 0;
  public world!: DesertWorldData;

  public playerX = 12;
  public playerY = 12;
  public facingX = 1;
  public facingY = 0;
  public hydration = 100;
  public rescues = 0;
  public minimapOpen = false;
  public muted = false;

  public explored!: Uint8Array;
  public exploredCount = 0;
  public activeDialogue: { speaker: string; text: string } | null = null;
  public lastRadar: RadarReading | null = null;
  public logs: string[] = [];

  private radarCooldown = 0;
  private radarSeq = 0;
  private onSound?: (event: DesertSoundEvent) => void;

  constructor(seed = 42, onSound?: (event: DesertSoundEvent) => void) {
    this.seed = Number.isFinite(seed) ? Math.floor(seed) : 42;
    this.onSound = onSound;
    this.resetRun('title');
  }

  public resetRun(targetMode: GameMode = 'playing'): void {
    this.mode = targetMode;
    this.elapsedSec = 0;
    this.ticks = 0;
    this.world = generateDesertWorld(this.seed);
    this.playerX = this.world.spawn.x + 0.5;
    this.playerY = this.world.spawn.y + 0.5;
    this.facingX = 1;
    this.facingY = 0;
    this.hydration = desertConfig.hydration.max;
    this.rescues = 0;
    this.minimapOpen = false;
    this.activeDialogue = null;
    this.lastRadar = null;
    this.radarCooldown = 0;
    this.radarSeq = 0;
    this.logs = [];

    this.explored = new Uint8Array(this.world.width * this.world.height);
    this.exploredCount = 0;
    this.revealAroundPlayer();
    this.pushLog(`抵达琥珀沙海绿洲营地（Seed: ${this.seed}）。按 F 雷达扫描、E 交互、M 开关小地图。`);
  }

  public startGame(): void {
    if (this.mode === 'title') {
      this.mode = 'playing';
      this.pushLog('科考启程！先与林博士对话（E）或向东南雷达扫描星盘碎片（F）。');
    } else if (this.mode === 'victory') {
      this.resetRun('playing');
    }
  }

  public togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.pushLog('探险已暂停（按 P 继续）。');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.pushLog('探险继续。');
    }
  }

  public toggleMinimap(): void {
    if (this.mode === 'title') return;
    this.minimapOpen = !this.minimapOpen;
  }

  public toggleMute(): void {
    this.muted = !this.muted;
  }

  public dismissDialogue(): void {
    this.activeDialogue = null;
  }

  private emitSound(ev: DesertSoundEvent): void {
    if (!this.muted && this.onSound) {
      this.onSound(ev);
    }
  }

  private pushLog(text: string): void {
    this.logs.unshift(text);
    if (this.logs.length > 30) this.logs.length = 30;
  }

  public getBiomeAt(x: number, y: number): BiomeId {
    const gx = Math.max(0, Math.min(this.world.width - 1, Math.floor(x)));
    const gy = Math.max(0, Math.min(this.world.height - 1, Math.floor(y)));
    return this.world.biomes[gy * this.world.width + gx];
  }

  public isGateUnlocked(): boolean {
    return this.getShardsCollected() >= this.world.shards.length;
  }

  public getShardsCollected(): number {
    return this.world.shards.reduce((acc, s) => acc + (s.collected ? 1 : 0), 0);
  }

  private isPositionBlocked(px: number, py: number): boolean {
    const r = 0.32;
    const pts = [
      [px - r, py - r],
      [px + r, py - r],
      [px - r, py + r],
      [px + r, py + r]
    ];
    for (const [cx, cy] of pts) {
      const gx = Math.floor(cx);
      const gy = Math.floor(cy);
      if (gx < 0 || gy < 0 || gx >= this.world.width || gy >= this.world.height) return true;
      if (this.world.solid[gy * this.world.width + gx] === 1) return true;
    }
    return false;
  }

  private revealAroundPlayer(): void {
    const r = desertConfig.world.exploreRadius;
    const r2 = r * r;
    const cx = Math.floor(this.playerX);
    const cy = Math.floor(this.playerY);
    const minX = Math.max(0, cx - r);
    const maxX = Math.min(this.world.width - 1, cx + r);
    const minY = Math.max(0, cy - r);
    const maxY = Math.min(this.world.height - 1, cy + r);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
          const idx = y * this.world.width + x;
          if (this.explored[idx] === 0) {
            this.explored[idx] = 1;
            this.exploredCount += 1;
          }
        }
      }
    }
  }

  public step(inputX: number, inputY: number, dt = desertConfig.world.fixedDt): void {
    if (this.mode !== 'playing') return;
    this.ticks += 1;
    this.elapsedSec += dt;

    if (this.radarCooldown > 0) {
      this.radarCooldown = Math.max(0, this.radarCooldown - dt);
    }
    if (this.lastRadar && this.lastRadar.pulseAgeSec < 2.0) {
      this.lastRadar = { ...this.lastRadar, pulseAgeSec: this.lastRadar.pulseAgeSec + dt };
    }

    const len = Math.hypot(inputX, inputY);
    const biome = this.getBiomeAt(this.playerX, this.playerY);
    const bCfg = desertConfig.biomes[biome];

    if (len > 0.001) {
      this.activeDialogue = null;
      const nx = inputX / len;
      const ny = inputY / len;
      this.facingX = nx;
      this.facingY = ny;

      const dist = desertConfig.world.baseSpeedTilesPerSec * bCfg.speedFactor * dt;
      const tryX = this.playerX + nx * dist;
      if (!this.isPositionBlocked(tryX, this.playerY)) {
        this.playerX = tryX;
      }
      const tryY = this.playerY + ny * dist;
      if (!this.isPositionBlocked(this.playerX, tryY)) {
        this.playerY = tryY;
      }

      this.revealAroundPlayer();

      // Hydration drain outside oasis
      const drain = desertConfig.hydration.baseDrainPerSec * bCfg.drainFactor * dt;
      if (drain > 0) {
        this.hydration = Math.max(0, this.hydration - drain);
        if (this.hydration <= 0) {
          this.triggerDehydrationRescue();
          return;
        }
      }

      // Auto-complete if stepping directly onto unlocked gate center
      if (
        this.isGateUnlocked() &&
        Math.hypot(this.playerX - (this.world.gate.x + 0.5), this.playerY - (this.world.gate.y + 0.5)) <= 1.25
      ) {
        this.completeExpedition();
      }
    }
  }

  public triggerDehydrationRescue(): void {
    this.rescues += 1;
    this.playerX = this.world.spawn.x + 0.5;
    this.playerY = this.world.spawn.y + 0.5;
    this.hydration = desertConfig.hydration.rescueRestore;
    this.activeDialogue = null;
    this.revealAroundPlayer();
    this.emitSound('rescue');
    this.pushLog(`水分耗尽！科考救援队已将你护送回绿洲主营地（水分恢复至 ${this.hydration}%，累计营救 ${this.rescues} 次）。`);
  }

  public triggerRadar(): RadarReading | null {
    if (this.mode !== 'playing') return null;
    if (this.radarCooldown > 0) return this.lastRadar;

    this.radarCooldown = desertConfig.world.radarCooldownSec;
    this.radarSeq += 1;
    this.emitSound('radar');

    const remaining = this.world.shards.filter((s) => !s.collected);
    if (remaining.length === 0) {
      const gDist = Math.hypot(this.world.gate.x + 0.5 - this.playerX, this.world.gate.y + 0.5 - this.playerY);
      const reading: RadarReading = {
        turnId: this.radarSeq,
        originX: this.playerX,
        originY: this.playerY,
        nearestShardId: null,
        distanceTiles: Number(gDist.toFixed(4)),
        signalStrength: Number(computeRadarSignal(gDist).toFixed(6)),
        bearing: bearingLabel(this.world.gate.x + 0.5 - this.playerX, this.world.gate.y + 0.5 - this.playerY),
        revealedCount: 0,
        pulseAgeSec: 0
      };
      this.lastRadar = reading;
      this.pushLog(`星盘碎片已集齐！琥珀遗迹大门位于${reading.bearing}方向约 ${gDist.toFixed(1)} 格处。`);
      return reading;
    }

    let nearest = remaining[0];
    let bestDist = Infinity;
    let revealed = 0;
    for (const s of remaining) {
      const d = Math.hypot(s.x + 0.5 - this.playerX, s.y + 0.5 - this.playerY);
      if (d <= desertConfig.world.radarRevealRadius) {
        if (!s.discovered) {
          s.discovered = true;
          revealed += 1;
        }
      }
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }

    const sig = computeRadarSignal(bestDist);
    const bearing = bearingLabel(nearest.x + 0.5 - this.playerX, nearest.y + 0.5 - this.playerY);
    const reading: RadarReading = {
      turnId: this.radarSeq,
      originX: this.playerX,
      originY: this.playerY,
      nearestShardId: nearest.id,
      distanceTiles: Number(bestDist.toFixed(4)),
      signalStrength: Number(sig.toFixed(6)),
      bearing,
      revealedCount: revealed,
      pulseAgeSec: 0
    };
    this.lastRadar = reading;
    this.pushLog(
      `脉冲雷达回波：最近星盘位于${bearing}方向 ${bestDist.toFixed(1)} 格（信号强度 ${(sig * 100).toFixed(1)}%）。`
    );
    return reading;
  }

  public interact(): string | null {
    if (this.mode !== 'playing') return null;

    // 1. Unlocked Pyramid Gate -> Victory
    const gateDist = Math.hypot(this.world.gate.x + 0.5 - this.playerX, this.world.gate.y + 0.5 - this.playerY);
    if (gateDist <= desertConfig.world.gateRadius) {
      if (this.isGateUnlocked()) {
        this.completeExpedition();
        return 'gate_victory';
      }
      this.pushLog(
        `琥珀遗迹大门尚未解封：需集齐 5 枚星盘碎片（当前 ${this.getShardsCollected()}/${this.world.shards.length}）。`
      );
      return 'gate_locked';
    }

    // 2. Excavate nearby buried shard
    for (const s of this.world.shards) {
      if (s.collected) continue;
      const d = Math.hypot(s.x + 0.5 - this.playerX, s.y + 0.5 - this.playerY);
      if (d <= desertConfig.world.digRadius) {
        s.discovered = true;
        s.collected = true;
        this.emitSound('dig');
        const count = this.getShardsCollected();
        this.pushLog(`成功挖掘「${s.name}」（星盘碎片 ${count}/${this.world.shards.length}）！`);
        if (count >= this.world.shards.length) {
          this.emitSound('unlock');
          this.pushLog('全部 5 枚星盘碎片集齐！东南风蚀观星台「琥珀遗迹大门」封印已解除！');
        }
        return `dig:${s.id}`;
      }
    }

    // 3. Refill hydration at Oasis Well
    for (const w of this.world.wells) {
      const d = Math.hypot(w.x + 0.5 - this.playerX, w.y + 0.5 - this.playerY);
      if (d <= desertConfig.world.interactRadius) {
        this.hydration = Math.min(desertConfig.hydration.max, desertConfig.hydration.max);
        this.emitSound('well');
        this.pushLog(`在「${w.name}」补满水壶，当前水分 100%！`);
        return `well:${w.id}`;
      }
    }

    // 4. Talk to Expedition NPC
    for (const npc of this.world.npcs) {
      const d = Math.hypot(npc.x + 0.5 - this.playerX, npc.y + 0.5 - this.playerY);
      if (d <= desertConfig.world.interactRadius) {
        npc.talked = true;
        const clueShard = this.world.shards.find((s) => s.id === npc.clueShardId);
        if (clueShard) clueShard.discovered = true;
        this.activeDialogue = { speaker: npc.name, text: npc.dialogue };
        this.emitSound('npc');
        this.pushLog(`【${npc.name}】${npc.dialogue}`);
        return `npc:${npc.id}`;
      }
    }

    this.pushLog('附近没有可交互的水井、队员或星盘碎片（先按 F 雷达扫描定位）。');
    return null;
  }

  private completeExpedition(): void {
    this.mode = 'victory';
    this.activeDialogue = null;
    this.emitSound('victory');
    this.pushLog(`成功开启琥珀遗迹大门！耗时 ${this.elapsedSec.toFixed(1)} 秒，探索度 ${this.getExploredPercent()}%。`);
  }

  public getExploredPercent(): number {
    return Number(((this.exploredCount / (this.world.width * this.world.height)) * 100).toFixed(1));
  }

  public getSnapshot(): DesertSnapshot {
    const biome = this.getBiomeAt(this.playerX, this.playerY);
    const bCfg = desertConfig.biomes[biome];
    return {
      mode: this.mode,
      seed: this.seed,
      elapsedSec: Number(this.elapsedSec.toFixed(2)),
      ticks: this.ticks,
      player: {
        x: Number(this.playerX.toFixed(3)),
        y: Number(this.playerY.toFixed(3)),
        facingX: Number(this.facingX.toFixed(3)),
        facingY: Number(this.facingY.toFixed(3)),
        speedFactor: bCfg.speedFactor
      },
      biome,
      biomeName: bCfg.name,
      hydration: Number(this.hydration.toFixed(2)),
      maxHydration: desertConfig.hydration.max,
      rescues: this.rescues,
      shardsCollected: this.getShardsCollected(),
      totalShards: this.world.shards.length,
      gateUnlocked: this.isGateUnlocked(),
      exploredCount: this.exploredCount,
      exploredPercent: this.getExploredPercent(),
      minimapOpen: this.minimapOpen,
      muted: this.muted,
      activeDialogue: this.activeDialogue ? { ...this.activeDialogue } : null,
      lastRadar: this.lastRadar ? { ...this.lastRadar } : null,
      npcsTalked: this.world.npcs.filter((n) => n.talked).length,
      wells: this.world.wells.map((w) => ({ ...w })),
      npcs: this.world.npcs.map((n) => ({
        id: n.id,
        name: n.name,
        x: n.x,
        y: n.y,
        talked: n.talked,
        biome: n.biome
      })),
      shards: this.world.shards.map((s) => ({
        id: s.id,
        name: s.name,
        x: s.x,
        y: s.y,
        biome: s.biome,
        discovered: s.discovered,
        collected: s.collected
      })),
      gate: { ...this.world.gate },
      lastLog: this.logs[0] ?? '',
      logs: this.logs.slice(0, 6)
    };
  }
}
