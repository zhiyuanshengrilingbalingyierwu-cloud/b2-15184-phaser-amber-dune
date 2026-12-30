import Phaser from 'phaser';
import desertConfig from '../data/desertConfig.json';
import { DesertSynthAudio } from '../audio/DesertSynthAudio';
import { DesertExploreSim } from '../sim/DesertExploreSim';
import type { DesertSnapshot } from '../sim/types';

declare global {
  interface Window {
    __GAME_STATE__?: DesertSnapshot;
  }
}

const TILE = desertConfig.world.tileSize;
const VIEW_W = 960;
const VIEW_H = 640;

export class ExpeditionScene extends Phaser.Scene {
  public sim!: DesertExploreSim;
  private audio = new DesertSynthAudio();
  private seed: number;

  private worldGfx!: Phaser.GameObjects.Graphics;
  private hudGfx!: Phaser.GameObjects.Graphics;
  private hudTexts: Record<string, Phaser.GameObjects.Text> = {};
  private overlayContainer!: Phaser.GameObjects.Container;
  private overlayBg!: Phaser.GameObjects.Rectangle;
  private overlayBox!: Phaser.GameObjects.Rectangle;
  private overlayTitle!: Phaser.GameObjects.Text;
  private overlaySub!: Phaser.GameObjects.Text;
  private overlayBody!: Phaser.GameObjects.Text;
  private overlayCta!: Phaser.GameObjects.Text;

  private keys!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
  };

  private accumulator = 0;

  constructor(seed: number) {
    super({ key: 'ExpeditionScene' });
    this.seed = seed;
  }

  public create(): void {
    this.sim = new DesertExploreSim(this.seed, (ev) => this.audio.play(ev));

    const worldW = this.sim.world.width * TILE;
    const worldH = this.sim.world.height * TILE;
    this.buildWorldTexture(worldW, worldH);
    this.add.image(0, 0, 'desert-world').setOrigin(0, 0).setDepth(0);

    this.worldGfx = this.add.graphics().setDepth(10);

    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.centerOn(this.sim.playerX * TILE, this.sim.playerY * TILE);

    this.setupHud();
    this.setupOverlay();
    this.setupInputs();
    this.bindDomButtons();

    this.syncSnapshot();
    this.drawDynamicWorld();
    this.drawHud();
  }

  private buildWorldTexture(worldW: number, worldH: number): void {
    if (this.textures.exists('desert-world')) {
      this.textures.remove('desert-world');
    }
    const tex = this.textures.createCanvas('desert-world', worldW, worldH);
    if (!tex) return;
    const ctx = tex.getContext();
    const { width, height, biomes, solid } = this.sim.world;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const b = biomes[idx];
        const px = x * TILE;
        const py = y * TILE;
        const checker = (x + y) % 2 === 0;

        if (b === 'oasis') {
          ctx.fillStyle = checker ? '#7aa35b' : '#6e9752';
        } else if (b === 'canyon') {
          ctx.fillStyle = checker ? '#c67a44' : '#b96e3b';
        } else if (b === 'observatory') {
          ctx.fillStyle = checker ? '#b49a73' : '#a98e67';
        } else {
          ctx.fillStyle = checker ? '#e5dfd1' : '#d8d1c2';
        }
        ctx.fillRect(px, py, TILE, TILE);

        // Subtle dune ripple / surface motif
        if ((x * 7 + y * 13) % 5 === 0) {
          ctx.fillStyle = b === 'saltflat' ? 'rgba(255,255,255,0.35)' : 'rgba(60,35,15,0.08)';
          ctx.fillRect(px + 4, py + 14, TILE - 8, 2);
        }

        if (solid[idx] === 1) {
          ctx.fillStyle = b === 'observatory' ? '#6d5d4b' : b === 'oasis' ? '#3d5932' : '#7a3f22';
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.fillStyle = b === 'observatory' ? '#8c7a64' : b === 'oasis' ? '#4f7340' : '#96512e';
          ctx.fillRect(px + 4, py + 4, TILE - 8, 8);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px + 2, py + TILE - 6, TILE - 4, 4);
        }
      }
    }

    // Draw observatory ruin plaza ring around Pyramid Gate
    const gx = this.sim.world.gate.x * TILE + TILE / 2;
    const gy = this.sim.world.gate.y * TILE + TILE / 2;
    ctx.strokeStyle = 'rgba(104, 78, 43, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(gx, gy, TILE * 3.1, 0, Math.PI * 2);
    ctx.stroke();

    tex.refresh();
  }

  private setupHud(): void {
    this.hudGfx = this.add.graphics().setScrollFactor(0).setDepth(50);

    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#fdf3dc'
    };
    this.hudTexts.topLeft = this.add.text(14, 10, '', { ...style, fontStyle: 'bold', color: '#fbbf24' }).setScrollFactor(0).setDepth(55);
    this.hudTexts.hydration = this.add.text(14, 32, '', style).setScrollFactor(0).setDepth(55);
    this.hudTexts.topMid = this.add.text(320, 10, '', style).setScrollFactor(0).setDepth(55);
    this.hudTexts.topRight = this.add.text(650, 10, '', { ...style, color: '#93c5fd' }).setScrollFactor(0).setDepth(55);
    this.hudTexts.radar = this.add.text(320, 32, '', { ...style, color: '#fde68a' }).setScrollFactor(0).setDepth(55);
    this.hudTexts.log = this.add.text(14, VIEW_H - 30, '', { ...style, fontSize: '12px', color: '#f3e4c6' }).setScrollFactor(0).setDepth(55);
    this.hudTexts.dialogueSpeaker = this.add.text(150, VIEW_H - 134, '', { ...style, fontStyle: 'bold', color: '#fbbf24' }).setScrollFactor(0).setDepth(65);
    this.hudTexts.dialogueBody = this.add.text(150, VIEW_H - 110, '', { ...style, fontSize: '12px', wordWrap: { width: 650 } }).setScrollFactor(0).setDepth(65);
    this.hudTexts.minimapTitle = this.add.text(VIEW_W - 216, 74, '沙海小地图 (M 关闭)', { ...style, fontSize: '12px', fontStyle: 'bold', color: '#fde68a' }).setScrollFactor(0).setDepth(65);
    this.hudTexts.minimapLegend = this.add.text(VIEW_W - 216, 286, '蓝=你 青=水井 紫=队员\n金=星盘 橙/绿=遗迹大门', { ...style, fontSize: '11px', color: '#d6c5a7' }).setScrollFactor(0).setDepth(65);
  }

  private setupOverlay(): void {
    this.overlayBg = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x0d0905, 0.78).setScrollFactor(0);
    this.overlayBox = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 660, 330, 0x1e1710, 0.96).setStrokeStyle(2, 0xf59e0b).setScrollFactor(0);
    this.overlayTitle = this.add.text(VIEW_W / 2, 210, '', { fontFamily: 'monospace', fontSize: '30px', fontStyle: 'bold', color: '#fbbf24' }).setOrigin(0.5).setScrollFactor(0);
    this.overlaySub = this.add.text(VIEW_W / 2, 252, '', { fontFamily: 'monospace', fontSize: '14px', color: '#d8c3a2' }).setOrigin(0.5).setScrollFactor(0);
    this.overlayBody = this.add.text(VIEW_W / 2, 334, '', { fontFamily: 'monospace', fontSize: '13px', color: '#f7ebd2', align: 'center', lineSpacing: 8 }).setOrigin(0.5).setScrollFactor(0);
    this.overlayCta = this.add.text(VIEW_W / 2, 448, '', { fontFamily: 'monospace', fontSize: '15px', fontStyle: 'bold', color: '#fbbf24' }).setOrigin(0.5).setScrollFactor(0);

    this.overlayContainer = this.add
      .container(0, 0, [this.overlayBg, this.overlayBox, this.overlayTitle, this.overlaySub, this.overlayBody, this.overlayCta])
      .setScrollFactor(0)
      .setDepth(90);
  }

  private setupInputs(): void {
    const kb = this.input.keyboard!;
    this.keys = {
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D)
    };

    kb.on('keydown-ENTER', () => {
      if (this.sim.mode === 'title' || this.sim.mode === 'victory') {
        this.sim.startGame();
        this.syncSnapshot();
      }
    });
    kb.on('keydown-F', () => {
      this.sim.triggerRadar();
      this.syncSnapshot();
    });
    kb.on('keydown-E', () => {
      this.sim.interact();
      this.syncSnapshot();
    });
    kb.on('keydown-M', () => {
      this.sim.toggleMinimap();
      this.syncSnapshot();
    });
    kb.on('keydown-P', () => {
      this.sim.togglePause();
      this.syncSnapshot();
    });
    kb.on('keydown-R', () => {
      this.sim.resetRun('playing');
      this.syncSnapshot();
    });
    kb.on('keydown-V', () => {
      this.sim.toggleMute();
      this.syncSnapshot();
    });
  }

  private bindDomButtons(): void {
    document.getElementById('btn-start')?.addEventListener('click', () => { this.sim.startGame(); this.syncSnapshot(); });
    document.getElementById('btn-radar')?.addEventListener('click', () => { this.sim.triggerRadar(); this.syncSnapshot(); });
    document.getElementById('btn-interact')?.addEventListener('click', () => { this.sim.interact(); this.syncSnapshot(); });
    document.getElementById('btn-map')?.addEventListener('click', () => { this.sim.toggleMinimap(); this.syncSnapshot(); });
    document.getElementById('btn-pause')?.addEventListener('click', () => { this.sim.togglePause(); this.syncSnapshot(); });
    document.getElementById('btn-restart')?.addEventListener('click', () => { this.sim.resetRun('playing'); this.syncSnapshot(); });
    document.getElementById('btn-mute')?.addEventListener('click', () => { this.sim.toggleMute(); this.syncSnapshot(); });
  }

  public update(_time: number, delta: number): void {
    const dtSec = Math.min(0.1, delta / 1000);
    const fixedDt = desertConfig.world.fixedDt;
    this.accumulator += dtSec;

    let ix = 0;
    let iy = 0;
    if (this.keys.left.isDown || this.keys.a.isDown) ix -= 1;
    if (this.keys.right.isDown || this.keys.d.isDown) ix += 1;
    if (this.keys.up.isDown || this.keys.w.isDown) iy -= 1;
    if (this.keys.down.isDown || this.keys.s.isDown) iy += 1;

    while (this.accumulator >= fixedDt) {
      this.sim.step(ix, iy, fixedDt);
      this.accumulator -= fixedDt;
    }

    // Smooth camera follow
    const targetCamX = this.sim.playerX * TILE - VIEW_W / 2;
    const targetCamY = this.sim.playerY * TILE - VIEW_H / 2;
    const cam = this.cameras.main;
    cam.scrollX += (targetCamX - cam.scrollX) * 0.25;
    cam.scrollY += (targetCamY - cam.scrollY) * 0.25;

    this.drawDynamicWorld();
    this.drawHud();
    this.syncSnapshot();
  }

  private drawDynamicWorld(): void {
    const g = this.worldGfx;
    g.clear();

    // 1. Oasis Wells
    for (const w of this.sim.world.wells) {
      const cx = (w.x + 0.5) * TILE;
      const cy = (w.y + 0.5) * TILE;
      g.fillStyle(0x0284c7, 0.9);
      g.fillCircle(cx, cy, 18);
      g.fillStyle(0x38bdf8, 0.95);
      g.fillCircle(cx, cy, 12);
      g.lineStyle(2, 0xe0f2fe, 0.8);
      g.strokeCircle(cx, cy, 18);
    }

    // 2. Pyramid Gate
    const gate = this.sim.world.gate;
    const gx = (gate.x + 0.5) * TILE;
    const gy = (gate.y + 0.5) * TILE;
    const unlocked = this.sim.isGateUnlocked();
    g.fillStyle(unlocked ? 0x16a34a : 0x92400e, 0.95);
    g.fillRect(gx - 28, gy - 28, 56, 56);
    g.lineStyle(3, unlocked ? 0x86efac : 0xfbbf24, 1);
    g.strokeRect(gx - 28, gy - 28, 56, 56);
    g.fillStyle(unlocked ? 0x4ade80 : 0xf59e0b, 0.85);
    g.fillCircle(gx, gy, 14);

    // 3. Buried / Discovered Shards
    for (const s of this.sim.world.shards) {
      if (s.collected) continue;
      const sx = (s.x + 0.5) * TILE;
      const sy = (s.y + 0.5) * TILE;
      if (s.discovered) {
        g.fillStyle(0xfbbf24, 0.35);
        g.fillCircle(sx, sy, 18);
        g.fillStyle(0xfef08a, 1);
        g.fillRect(sx - 6, sy - 6, 12, 12);
        g.lineStyle(2, 0xf59e0b, 1);
        g.strokeCircle(sx, sy, 14);
      } else {
        // Subtle sand mound glint
        g.fillStyle(0xfde68a, 0.25);
        g.fillCircle(sx, sy, 6);
      }
    }

    // 4. Expedition NPCs
    for (const npc of this.sim.world.npcs) {
      const nx = (npc.x + 0.5) * TILE;
      const ny = (npc.y + 0.5) * TILE;
      g.fillStyle(0x7c3aed, 1);
      g.fillCircle(nx, ny, 12);
      g.fillStyle(0xfde68a, 1);
      g.fillCircle(nx, ny - 4, 6);
      g.lineStyle(2, npc.talked ? 0x4ade80 : 0xfbbf24, 1);
      g.strokeCircle(nx, ny, 14);
    }

    // 5. Radar pulse ring
    const rad = this.sim.lastRadar;
    if (rad && rad.pulseAgeSec < 1.8) {
      const progress = rad.pulseAgeSec / 1.8;
      const radiusPx = progress * desertConfig.world.radarRevealRadius * TILE;
      g.lineStyle(3, 0x38bdf8, Math.max(0.05, 1 - progress));
      g.strokeCircle(rad.originX * TILE, rad.originY * TILE, radiusPx);
    }

    // 6. Explorer Player
    const px = this.sim.playerX * TILE;
    const py = this.sim.playerY * TILE;
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(px, py + 11, 22, 10);
    g.fillStyle(0x2563eb, 1);
    g.fillCircle(px, py, 12);
    g.fillStyle(0xfef3c7, 1);
    g.fillCircle(px, py - 3, 6);
    // Explorer pith hat brim
    g.fillStyle(0xd97706, 1);
    g.fillRect(px - 10, py - 9, 20, 4);
    // Facing directional dot
    g.fillStyle(0x38bdf8, 1);
    g.fillCircle(px + this.sim.facingX * 14, py + this.sim.facingY * 14, 3);
  }

  private drawHud(): void {
    const h = this.hudGfx;
    h.clear();

    // Top HUD Bar
    h.fillStyle(0x16110b, 0.88);
    h.fillRect(0, 0, VIEW_W, 56);
    h.lineStyle(1, 0x6b4d2a, 1);
    h.lineBetween(0, 56, VIEW_W, 56);

    // Hydration bar
    const hyRatio = Math.max(0, Math.min(1, this.sim.hydration / desertConfig.hydration.max));
    h.fillStyle(0x2d2217, 1);
    h.fillRect(104, 33, 180, 12);
    h.fillStyle(hyRatio > 0.3 ? 0x38bdf8 : 0xef4444, 1);
    h.fillRect(104, 33, Math.round(180 * hyRatio), 12);

    // Bottom Log Strip
    h.fillStyle(0x16110b, 0.86);
    h.fillRect(0, VIEW_H - 38, VIEW_W, 38);
    h.lineStyle(1, 0x6b4d2a, 1);
    h.lineBetween(0, VIEW_H - 38, VIEW_W, VIEW_H - 38);

    const snap = this.sim.getSnapshot();
    this.hudTexts.topLeft.setText(`琥珀沙海 · ${snap.biomeName} (速度 ${snap.player.speedFactor.toFixed(2)}x)`);
    this.hudTexts.hydration.setText(`水分 ${Math.round(snap.hydration)}%`);
    this.hudTexts.topMid.setText(
      `星盘碎片: ${snap.shardsCollected}/${snap.totalShards}  |  探索度: ${snap.exploredPercent}%  |  营救: ${snap.rescues}`
    );
    this.hudTexts.topRight.setText(
      `Seed:${snap.seed} | ${snap.elapsedSec.toFixed(1)}s | 大门:${snap.gateUnlocked ? '已解封' : '封印'}`
    );
    this.hudTexts.radar.setText(
      snap.lastRadar
        ? `脉冲雷达: ${snap.lastRadar.bearing} ${snap.lastRadar.distanceTiles.toFixed(1)}格 (信号 ${(snap.lastRadar.signalStrength * 100).toFixed(1)}%)`
        : '脉冲雷达: 待机（按 F 扫描附近星盘碎片）'
    );
    this.hudTexts.log.setText(`▸ ${snap.lastLog}`);

    // Dialogue box
    const dlg = snap.activeDialogue;
    if (dlg && snap.mode === 'playing') {
      h.fillStyle(0x1c150e, 0.94);
      h.fillRect(134, VIEW_H - 146, 692, 96);
      h.lineStyle(2, 0xf59e0b, 1);
      h.strokeRect(134, VIEW_H - 146, 692, 96);
      this.hudTexts.dialogueSpeaker.setVisible(true).setText(`【${dlg.speaker}】`);
      this.hudTexts.dialogueBody.setVisible(true).setText(dlg.text);
    } else {
      this.hudTexts.dialogueSpeaker.setVisible(false);
      this.hudTexts.dialogueBody.setVisible(false);
    }

    // Minimap Panel (M)
    if (snap.minimapOpen && snap.mode !== 'title') {
      const mx = VIEW_W - 224;
      const my = 66;
      const cell = 3;
      const mapPx = this.sim.world.width * cell;
      h.fillStyle(0x140f0a, 0.94);
      h.fillRect(mx, my, 212, 260);
      h.lineStyle(2, 0xd97706, 1);
      h.strokeRect(mx, my, 212, 260);

      const ox = mx + 16;
      const oy = my + 30;
      h.fillStyle(0x0b0805, 1);
      h.fillRect(ox, oy, mapPx, mapPx);

      for (let y = 0; y < this.sim.world.height; y += 1) {
        for (let x = 0; x < this.sim.world.width; x += 1) {
          const idx = y * this.sim.world.width + x;
          if (!this.sim.explored[idx]) continue;
          const b = this.sim.world.biomes[idx];
          const col =
            this.sim.world.solid[idx] === 1
              ? 0x3b2a1e
              : b === 'oasis'
                ? 0x5f8f52
                : b === 'canyon'
                  ? 0xb86b3a
                  : b === 'observatory'
                    ? 0xa88f68
                    : 0xd8d3c5;
          h.fillStyle(col, 1);
          h.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }

      // Wells, NPCs, discovered shards, Gate, Player
      for (const w of this.sim.world.wells) {
        h.fillStyle(0x38bdf8, 1);
        h.fillRect(ox + w.x * cell - 1, oy + w.y * cell - 1, 5, 5);
      }
      for (const n of this.sim.world.npcs) {
        h.fillStyle(0xa855f7, 1);
        h.fillRect(ox + n.x * cell - 1, oy + n.y * cell - 1, 4, 4);
      }
      for (const s of this.sim.world.shards) {
        if (!s.collected && s.discovered) {
          h.fillStyle(0xfacc15, 1);
          h.fillRect(ox + s.x * cell - 1, oy + s.y * cell - 1, 5, 5);
        }
      }
      h.fillStyle(snap.gateUnlocked ? 0x22c55e : 0xf97316, 1);
      h.fillRect(ox + snap.gate.x * cell - 2, oy + snap.gate.y * cell - 2, 6, 6);
      h.fillStyle(0x2563eb, 1);
      h.fillRect(ox + Math.floor(this.sim.playerX) * cell - 2, oy + Math.floor(this.sim.playerY) * cell - 2, 6, 6);

      this.hudTexts.minimapTitle.setVisible(true);
      this.hudTexts.minimapLegend.setVisible(true);
    } else {
      this.hudTexts.minimapTitle.setVisible(false);
      this.hudTexts.minimapLegend.setVisible(false);
    }

    // Overlays
    if (snap.mode === 'title') {
      this.overlayContainer.setVisible(true);
      this.overlayBox.setStrokeStyle(2, 0xf59e0b);
      this.overlayTitle.setText('琥 珀 沙 海 考 古 漫 游').setColor('#fbbf24');
      this.overlaySub.setText(`AMBER DUNE EXPEDITION · PHASER 3 OPEN-WORLD · Seed ${snap.seed}`);
      this.overlayBody.setText(
        '自由漫游绿洲营地、砂岩峡谷、风蚀观星台与白盐碱地四大群落\n' +
          'WASD/方向键移动 · F 发射地埋脉冲雷达 · E 补水/对话/挖掘星盘碎片 · M 开关小地图\n' +
          '集齐全部 5 枚星盘碎片，前往东南观星台开启「琥珀遗迹大门」通关'
      );
      this.overlayCta.setText('按 Enter 或点击下方「启程」开始探索').setColor('#fbbf24');
    } else if (snap.mode === 'paused') {
      this.overlayContainer.setVisible(true);
      this.overlayBox.setStrokeStyle(2, 0xeab308);
      this.overlayTitle.setText('探 险 暂 停').setColor('#eab308');
      this.overlaySub.setText(`当前群落：${snap.biomeName} · 碎片 ${snap.shardsCollected}/${snap.totalShards}`);
      this.overlayBody.setText('水分消耗与计时已冻结\n按 P 继续探索，或按 R 彻底重置本局');
      this.overlayCta.setText('PAUSED').setColor('#eab308');
    } else if (snap.mode === 'victory') {
      this.overlayContainer.setVisible(true);
      this.overlayBox.setStrokeStyle(2, 0x22c55e);
      this.overlayTitle.setText('琥 珀 遗 迹 大 门 开 启').setColor('#4ade80');
      this.overlaySub.setText('EXPEDITION COMPLETE · 考古探险通关');
      this.overlayBody.setText(
        `收集星盘碎片：${snap.shardsCollected}/${snap.totalShards} · 对话队员：${snap.npcsTalked}/4\n` +
          `总探索度：${snap.exploredPercent}% · 耗时：${snap.elapsedSec.toFixed(1)} 秒 · 脱水营救：${snap.rescues} 次`
      );
      this.overlayCta.setText('按 R 或 Enter 开启新一轮沙漠考古').setColor('#4ade80');
    } else {
      this.overlayContainer.setVisible(false);
    }
  }

  private syncSnapshot(): void {
    window.__GAME_STATE__ = Object.freeze(this.sim.getSnapshot());
    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
      muteBtn.textContent = this.sim.muted ? '音效: 关 (V)' : '音效: 开 (V)';
    }
  }
}
