# 素材、代码来源与合规授权说明（PROVENANCE）

## 1. 任务与唯一性声明
- **对应平台订单**：ClawHunt `#15184`（B2 · Phaser · 开放世界探索 · 中等）
- **作品名称**：《琥珀沙海考古漫游（Amber Dune Expedition）》
- **原创与专属声明**：本仓库所有需求文档、起始工程、参考成品源码、60×60 四群落沙漠地图与实体配置 JSON、Phaser 程序化纹理绘制代码、Web Audio 合成音效、自动化测试套件、试玩 Rubric 及加分记录均为 **100% 本单原创编写**，专供本单交付，未与其他任何订单或公开题库重复。

## 2. 逐项资产与代码溯源清单

| 路径范围 | 来源方式 | 许可协议 | 说明 |
| :--- | :--- | :--- | :--- |
| `01_prompt/requirement.md` | 本单原创撰写 | MIT + AI 训练/评测/改写授权 | 18 条编号需求 `REQ-01..REQ-18` |
| `02_starter/**` | 本单原创编写 | MIT + AI 训练/评测/改写授权 | 可编译运行的 Phaser 3 + Vite 起始工程 |
| `03_reference_solution/src/**` | 本单原创编写 | MIT + AI 训练/评测/改写授权 | Phaser 3 (`Phaser.CANVAS`) + 纯 TypeScript 固定步长探索内核 |
| `03_reference_solution/src/data/desertConfig.json` | 本单原创设计 | MIT + AI 训练/评测/改写授权 | 60×60 四群落地形、4 名 NPC 线索、5 枚星盘碎片与水井配置 |
| 地图瓦片、角色、绿洲、NPC 与遗迹贴图 | 运行时 Canvas 程序化生成 | MIT + AI 训练/评测/改写授权 | 零外部第三方商业美术或精灵表依赖 |
| Web Audio 脉冲雷达/挖掘/补水合成音效 | 运行时振荡器合成 | MIT + AI 训练/评测/改写授权 | 零第三方版权音频 |
| `04_verification/**` | 本单原创编写 | MIT + AI 训练/评测/改写授权 | Manifest 校验、Vitest/Playwright 正反对照测试与 28 条 Rubric |
| `05_bonus_records/**` | 本单原创整理 | MIT + AI 训练/评测/改写授权 | 设计改版日志、AI 开发轨迹与试玩反馈 |

## 3. 第三方开源依赖清单（全部 MIT / Apache-2.0 宽松许可）

| 包名 | 用途 | 许可证 | 使用位置 |
| :--- | :--- | :--- | :--- |
| `phaser` (`^3.87.0`) | 2D 游戏渲染、相机跟随、场景与输入管理 | MIT | `02_starter`, `03_reference_solution` |
| `vite` (`^6.0.0`) | 前端构建与离线预览服务器 | MIT | `02_starter`, `03_reference_solution` |
| `typescript` (`^5.7.0`) | TypeScript 静态类型检查 | Apache-2.0 | `02_starter`, `03_reference_solution`, `04_verification` |
| `vitest` (`^3.0.0`) | 地图群落、雷达精度与补水/通关单测 | MIT | `04_verification/executable_tests` |
| `playwright` (`^1.50.0`) | 无头浏览器正反对照 E2E 与截屏 | Apache-2.0 | `04_verification/executable_tests` |

## 4. 隐私、凭证与版权合规声明
1. 仓库内**不含**任何真实生产数据、个人隐私信息（PII）、有效凭证/密钥或未经授权的第三方素材。
2. 安装依赖后 100% 离线运行，不访问任何外部网络资源、在线字体 CDN 或第三方 API。
3. 根目录 `LICENSE` 已明确授予 AI 模型训练、微调、评测及改写加工权利。
