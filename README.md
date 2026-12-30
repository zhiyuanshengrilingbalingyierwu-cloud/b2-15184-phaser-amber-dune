# 《琥珀沙海考古漫游（Amber Dune Expedition）》— B2 Phaser 开放世界探索开发评测题

- **对应任务**：ClawHunt `#15184`（B2 · Phaser · 开放世界探索 · 中等）
- **技术栈**：Phaser 3（`phaser@^3.87`，配置 `Phaser.CANVAS` 无独显稳定兼容模式）+ TypeScript + Vite + Vitest + Playwright
- **核心特性**：60×60 四群落无缝开放沙漠地图（绿洲营地/砂岩峡谷/风蚀观星台/白盐碱地）、地形速度与水分消耗系数、绿洲水井补水与脱水营救循环、`F` 脉冲雷达距离衰减探测、4 名科考队员坐标线索对话、5 枚星盘碎片挖掘与中央遗迹大门解锁通关、`M` 实时小地图与任务日志、`?seed=42` 确定性复现。

## 目录结构

```text
b2-15184-phaser-amber-dune/
├── README.md
├── LICENSE
├── PROVENANCE.md
├── 01_prompt/
│   └── requirement.md              # 18 条编号需求 REQ-01..REQ-18
├── 02_starter/                     # 可构建启动的 Phaser 3 起始工程（核心玩法留空，用于反对照）
├── 03_reference_solution/          # 完整可玩 Phaser 3 参考成品 + BUILD_AND_RUN.md
├── 04_verification/
│   ├── verify_manifest.mjs         # 四要素结构与 JSON Schema 校验 + SHA-256 清单生成
│   ├── executable_tests/           # Vitest 逻辑单测 + Playwright 无头正反对照 E2E
│   └── agent_playtest/             # 按键手册、3 阶段试玩目标、28 条绑定 req_id 二元 Rubric
├── 05_bonus_records/               # 设计改版记录 v0.1->v1.0、AI 开发轨迹、试玩反馈
└── evidence/                       # 实跑报告 verify_report.json、构建测试日志、SHA-256 与 4 张实跑 PNG 截图
```

## 快速四步复现验证（离线零外部依赖）

前置环境：`Node.js >= 20 LTS`（含 `npm`）。

```bash
# 1. 校验四要素齐全与数据 Schema，生成 SHA-256 清单
node 04_verification/verify_manifest.mjs

# 2. 验证起始工程与参考成品均可干净安装、类型检查与构建（退出码均为 0）
cd 02_starter && npm ci && npm run build && npx tsc --noEmit && cd ..
cd 03_reference_solution && npm ci && npm run build && npx tsc --noEmit && cd ..

# 3. 运行 Vitest 核心规则单测 + Playwright 无头正反对照 E2E（?seed=42）
cd 04_verification/executable_tests && npm ci
npm run test:unit
npm run test:e2e -- --target=reference
npm run test:e2e -- --target=starter   # 反对照：预期空工程玩法断言失败，证明测试无空过
```

如需本地试玩参考成品：

```bash
cd 03_reference_solution && npm run preview -- --port 4174
# 浏览器打开 http://127.0.0.1:4174/?seed=42
```
