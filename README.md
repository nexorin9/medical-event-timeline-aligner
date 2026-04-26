# 医疗事件时间线对齐与断点检测系统

## 项目简介

跨系统医疗事件时间线对齐与断点检测系统 - 将同一住院事件在医嘱、计费、护理记录里的时间线自动对齐，标出可疑断点供人工复核，生成追溯报告。

## 核心功能

- **多格式数据加载**：支持 CSV、JSON、Excel 格式的医嘱、计费、护理记录
- **时序对齐引擎**：以入院时间为基准点，自动对齐多系统数据
- **断点检测**：检测时间倒流、间隔过长、医嘱计费不一致等异常
- **HTML 报告生成**：可视化时间线和异常断点

## 技术栈

- Node.js / TypeScript
- CSV 解析：csv-parse / csv-stringify
- Excel 解析：xlsx
- Faker：生成模拟测试数据
- Commander：CLI 交互工具

## 项目结构

```
medical-event-timeline-aligner/
├── src/
│   ├── loaders/        # 数据加载器
│   ├── engine/         # 时序对齐引擎
│   ├── detector/       # 断点检测器
│   ├── report/         # 报告生成器
│   ├── cli/            # CLI 交互工具
│   └── types/          # 类型定义
├── templates/           # HTML 报告模板
├── data/                # 测试数据
└── scripts/            # 数据生成脚本
```

## 安装

```bash
# 安装依赖
npm install

# 编译 TypeScript
npm run build
```

## 使用方法

```bash
# 基本用法
npm start -- --orders <医嘱数据路径> --billing <计费数据路径> --nursing <护理记录路径> --output <输出报告路径>

# 指定入院基准时间
npm start -- --orders data/sample-orders.json --billing data/sample-billing.json --nursing data/sample-nursing.json --output reports/report.html --baseline "2024-01-15T10:00:00"

# 使用示例数据
npm start -- --orders data/sample-orders.json --billing data/sample-billing.json --nursing data/sample-nursing.json --output reports/report.html
```

## CLI 参数说明

| 参数 | 说明 | 必需 |
|------|------|------|
| --orders | 医嘱数据文件路径 | 是 |
| --billing | 计费数据文件路径 | 是 |
| --nursing | 护理记录文件路径 | 是 |
| --output | 输出报告路径 | 是 |
| --baseline | 入院基准时间（ISO 格式） | 否 |

## 输出报告

生成的 HTML 报告包含：

- **时间线视图**：按时间顺序展示所有事件
- **异常标记**：高亮显示检测到的断点
- **统计摘要**：总事件数、各类型事件数、异常数等
- **异常详情**：每种异常的类型、位置、描述

## 检测的异常类型

1. **时间倒流**：后一条记录时间早于前一条
2. **间隔过长**：超过指定时间（如4小时）无任何记录
3. **医嘱计费不一致**：医嘱已停但仍在计费
4. **护理执行时间偏差**：护理执行时间与医嘱要求时间不匹配

## 生成测试数据

```bash
# 生成模拟医嘱数据
npx ts-node scripts/generate-order-data.ts

# 生成模拟计费数据
npx ts-node scripts/generate-billing-data.ts

# 生成模拟护理记录
npx ts-node scripts/generate-nursing-data.ts

# 生成带异常的测试数据
npx ts-node scripts/generate-anomaly-data.ts
```

## 开发

```bash
# 开发模式（直接运行 TypeScript）
npm run dev

# 构建
npm run build

# 清理构建产物
npm run clean
```

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
