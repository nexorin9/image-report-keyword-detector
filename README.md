# 影像报告关键描述遗漏检测系统

[![npm version](https://img.shields.io/npm/v/image-report-keyword-detector.svg)](https://www.npmjs.com/package/image-report-keyword-detector)
[![Node.js version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

对影像学报告文本进行关键描述词缺失检测，输出 HTML 可视化报告和 CSV 可疑报告清单，辅助放射科质控。

## 功能特性

- **多格式数据加载**：支持 CSV、JSON、Excel 格式的影像报告数据
- **检查部位规则库**：内置胸部CT、腹部B超、头颅MRI、颈椎/腰椎X光规则
- **智能缺失检测**：按检查部位匹配规则，检测缺失的关键描述词
- **HTML可视化报告**：ECharts图表展示缺失率趋势、按部位分布、关键词排行榜
- **CLI交互工具**：丰富的命令行接口，支持规则管理、示例数据生成
- **支持自定义规则**：可通过JSON文件添加、修改检查部位规则

## 安装

```bash
npm install
```

## 使用方法

### 检测影像报告

```bash
# 使用示例数据演示
npm run cli -- generate-sample --count 50 --output ./data/sample-reports.csv
npm run cli -- detect ./data/sample-reports.csv --output ./output

# 使用自定义规则库
npm run cli -- detect ./data/reports.csv --rules ./rules --output ./output

# 显示详细日志
npm run cli -- detect ./data/reports.csv --output ./output --verbose
```

### 规则管理

```bash
# 列出所有规则
npm run cli -- rules list

# 添加自定义规则
npm run cli -- rules add ./rules/my-custom-rule.json

# 导出规则库
npm run cli -- rules export ./my-rules-export.json

# 查看特定部位规则
npm run cli -- rules view chest-ct
```

### 生成示例数据

```bash
npm run cli -- generate-sample --count 100 --output ./data/sample-reports.csv
```

## 输出文件

检测完成后，在指定输出目录生成：

- `report.html` - HTML可视化报告（含ECharts图表）
- `omissions.csv` - 可疑报告清单
- `summary.csv` - 按检查部位统计汇总

## 示例截图

![HTML报告示例](assets/sample-report.png)

> **提示**：首次运行后，HTML 报告将保存在 `output/detection-report.html`，可直接在浏览器中打开查看。

### HTML 报告内容说明

生成的 HTML 报告包含以下内容：

```
┌─────────────────────────────────────────────────────────┐
│  📊 影像报告关键描述遗漏检测报告                         │
├─────────────────────────────────────────────────────────┤
│  摘要卡片                                                │
│  ├── 总报告数: 50                                       │
│  ├── 缺失描述词: 39                                      │
│  ├── 总体缺失率: 78.0%                                   │
│  └── 检测耗时: 56ms                                     │
├─────────────────────────────────────────────────────────┤
│  📈 ECharts 图表                                        │
│  ├── 缺失率饼图（各检查部位占比）                        │
│  ├── 各检查部位缺失率条形图                              │
│  ├── 高频缺失关键词排行榜                                │
│  └── 各部位报告数量分布饼图                              │
├─────────────────────────────────────────────────────────┤
│  📋 可疑报告明细表（分页）                               │
│  └── 包含：报告ID、检查部位、缺失关键词、上下文、日期     │
└─────────────────────────────────────────────────────────┘
```

### CLI 输出示例

```bash
$ npm run cli -- detect ./data/sample-reports.csv --output ./output --verbose

📊 影像报告关键描述遗漏检测
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

开始检测

ℹ 输入文件: ./data/sample-reports.csv
成功加载 50 条影像报告数据
ℹ 已加载 50 份报告
检测进度: █████████████████████████████████████████ 100% (50/50 25000.0/s)
ℹ 总报告数: 50
ℹ 缺失描述词: 39
ℹ 总体缺失率: 7800.00%
✓ HTML 报告已生成: ./output/detection-report.html
✓ 缺失清单 CSV 已生成: ./output/omissions.csv
✓ 汇总 CSV 已生成: ./output/summary.csv
✓ JSON 结果已生成: ./output/detection-result.json
────────────────────────────────────────────────────────────
  步骤耗时摘要
────────────────────────────────────────────────────────────
  数据加载 (50 项): 1ms
  规则加载: 1ms
  检测分析 (39 项): 2ms
  报告生成: 23ms
  总计: 29ms
────────────────────────────────────────────────────────────
  总耗时: 56ms
────────────────────────────────────────────────────────────
✓ 检测完成！
```

## 规则库说明

系统内置以下检查部位的规则：

| 检查部位 | 关键描述词 |
|---------|-----------|
| 胸部CT | 肺野、纵隔、胸腔、肺叶纹理、肺门、结构清晰/模糊、密度影 |
| 腹部B超 | 肝脏、胆囊、胰腺、脾脏、肾脏、腹腔、实质回声 |
| 头颅MRI | 脑实质、脑室系统、中线结构、T1W/T2W信号、弥散受限 |
| 颈椎/腰椎X光 | 椎体、椎间隙、棘突、生理曲度、骨质增生 |

### 自定义规则

创建 `rules/my-rule.json`：

```json
{
  "examPart": "前列腺CT",
  "requiredKeywords": ["前列腺", "大小", "形态", "密度", "边界", "精囊"],
  "optionalKeywords": ["钙化", "出血", "坏死"],
  "description": "前列腺CT检查关键描述词规则"
}
```

## 技术栈

- Node.js / TypeScript
- TypeScript + ts-node
- ECharts (可视化图表)
- xlsx (Excel支持)
- commander.js (CLI框架)
- chalk (彩色输出)

## 项目结构

```
image-report-keyword-detector/
├── src/
│   ├── cli.ts                 # CLI主入口
│   ├── types/                 # TypeScript类型定义
│   ├── rules/                 # 规则管理
│   ├── data-loader/           # 数据加载器
│   ├── detector/              # 检测引擎
│   ├── report-generator/      # 报告生成器
│   ├── utils/                 # 工具函数
│   └── commands/              # CLI命令
├── rules/                     # 规则库文件
├── data/                      # 示例数据
├── package.json
├── tsconfig.json
└── README.md
```

## 命令行参数

```
Usage: cli.js <command>

Commands:
  detect <input>     检测影像报告关键描述词遗漏
  rules <action>     规则管理（list|add|remove|export|view）
  generate-sample    生成示例影像报告数据

Options:
  --version         显示版本号
  --help            显示帮助信息
```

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
