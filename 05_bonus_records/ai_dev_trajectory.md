# AI 开发轨迹摘要（Amber Dune Expedition）

1. **需求结构化与数值建模（阶段 1）**：围绕 Phaser 3 开放世界探索定位，设计 60×60 四群落地图、地形速度与脱水系数矩阵、3 水井、4 科考 NPC、5 枚星盘碎片与中央遗迹大门，形成 `REQ-01..REQ-18` 完整契约。
2. **解耦式固定步长内核实现（阶段 2）**：编写零 DOM 依赖的 `DesertMap.ts` 与 `DesertExploreSim.ts`，实现 `mulberry32` 确定性地图生成、BFS 全点可达校验、碰撞滑动、水分消耗/补水/脱水营救与高精度脉冲雷达公式。
3. **Phaser 3 渲染场景与起始工程（阶段 3）**：在 `ExpeditionScene.ts` 中使用 `Phaser.CANVAS` + `textures.createCanvas` 程序化烘焙 1920×1920 沙漠世界，并实现平滑跟随相机、实时 HUD、对话弹窗与 `M` 键动态小地图；同步提供可构建的 `02_starter` 基线工程。
4. **全自动正反对照验证与视觉核验（阶段 4）**：跑通双工程构建、Vitest 核心数学/状态机单测、Playwright 跨四群落收集 5 碎片通关 E2E、反对照失败验证与 4 张实跑截图视觉复核。
