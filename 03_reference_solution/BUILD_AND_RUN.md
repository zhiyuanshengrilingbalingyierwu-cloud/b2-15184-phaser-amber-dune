# 构建与运行说明（Amber Dune Expedition 参考成品）

## 环境要求
- `Node.js >= 20 LTS` 与 `npm`
- 使用 `Phaser 3`（`Phaser.CANVAS` 兼容模式），100% 离线构建运行，无 GPU 或外部网络依赖

## 安装、类型检查、构建与预览

```bash
npm ci
npx tsc --noEmit
npm run build
npm run preview -- --port 4174
```

打开 `http://127.0.0.1:4174/?seed=42` 即可畅玩。

## 键盘操控
- `Enter`：开始探索 / 通关后重开
- `W / A / S / D` 或 `方向键`：8 方向跨群落自由漫游
- `F`：发射地埋脉冲雷达（测距 + 方位 + 揭示半径 14 格内星盘碎片）
- `E`：与科考队员对话 / 在绿洲水井补满水分 / 挖掘星盘碎片 / 开启解封后的遗迹大门
- `M`：开关沙海实时小地图
- `P`：暂停 / 恢复
- `R`：立即彻底重开至绿洲营地
- `V`：静音开关
