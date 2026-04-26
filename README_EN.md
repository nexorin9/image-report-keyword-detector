# Image Report Keyword Omission Detection System

[![npm version](https://img.shields.io/npm/v/image-report-keyword-detector.svg)](https://www.npmjs.com/package/image-report-keyword-detector)
[![Node.js version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Detects missing key descriptions in imaging report text, outputs HTML visualization reports and CSV suspicious report lists, assisting radiology quality control.

## Features

- **Multi-format Data Loading**: Supports CSV, JSON, and Excel formats for imaging report data
- **Exam Part Rule Library**: Built-in rules for Chest CT, Abdominal B-ultrasound, Brain MRI, Cervical/Lumbar X-ray
- **Intelligent Omission Detection**: Matches rules by exam part to detect missing key description keywords
- **HTML Visualization Report**: ECharts charts showing omission rate trends, distribution by body part, keyword rankings
- **CLI Interactive Tool**: Rich command-line interface supporting rule management and sample data generation
- **Custom Rule Support**: Add or modify exam part rules via JSON files

## Installation

```bash
npm install
```

## Usage

### Detecting Image Reports

```bash
# Demo with sample data
npm run cli -- generate-sample --count 50 --output ./data/sample-reports.csv
npm run cli -- detect ./data/sample-reports.csv --output ./output

# Use custom rule library
npm run cli -- detect ./data/reports.csv --rules ./rules --output ./output

# Show detailed logs
npm run cli -- detect ./data/reports.csv --output ./output --verbose
```

### Rule Management

```bash
# List all rules
npm run cli -- rules list

# Add custom rule
npm run cli -- rules add ./rules/my-custom-rule.json

# Export rule library
npm run cli -- rules export ./my-rules-export.json

# View specific exam part rules
npm run cli -- rules view chest-ct
```

### Generate Sample Data

```bash
npm run cli -- generate-sample --count 100 --output ./data/sample-reports.csv
```

## Output Files

After detection, the following files are generated in the specified output directory:

- `report.html` - HTML visualization report (with ECharts charts)
- `omissions.csv` - Suspicious report list
- `summary.csv` - Summary by exam part

## Screenshot

![HTML Report Sample](assets/sample-report.png)

> **Note**: After the first run, the HTML report will be saved at `output/detection-report.html` and can be opened directly in a browser.

### HTML Report Contents

The generated HTML report contains:

```
┌─────────────────────────────────────────────────────────┐
│  📊 Image Report Key Description Omission Report        │
├─────────────────────────────────────────────────────────┤
│  Summary Cards                                          │
│  ├── Total Reports: 50                                  │
│  ├── Omitted Keywords: 39                                │
│  ├── Overall Omission Rate: 78.0%                       │
│  └── Detection Time: 56ms                               │
├─────────────────────────────────────────────────────────┤
│  📈 ECharts                                             │
│  ├── Omission Rate Pie Chart (by exam part)             │
│  ├── Omission Rate Bar Chart by Exam Part               │
│  ├── Top Omitted Keywords Ranking                       │
│  └── Report Count Distribution Pie Chart                │
├─────────────────────────────────────────────────────────┤
│  📋 Suspicious Report Details (Paginated)               │
│  └── Contains: Report ID, Exam Part, Omitted Keywords  │
│                Context, Date                             │
└─────────────────────────────────────────────────────────┘
```

### CLI Output Example

```bash
$ npm run cli -- detect ./data/sample-reports.csv --output ./output --verbose

📊 Image Report Key Description Omission Detection
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Starting detection

ℹ Input file: ./data/sample-reports.csv
Successfully loaded 50 imaging reports
ℹ Loaded 50 reports
Detection progress: █████████████████████████████████████████ 100% (50/50 25000.0/s)
ℹ Total reports: 50
ℹ Omitted keywords: 39
ℹ Overall omission rate: 7800.00%
✓ HTML report generated: ./output/detection-report.html
✓ Omissions CSV generated: ./output/omissions.csv
✓ Summary CSV generated: ./output/summary.csv
✓ JSON results generated: ./output/detection-result.json
────────────────────────────────────────────────────────────
  Step Time Summary
────────────────────────────────────────────────────────────
  Data loading (50 items): 1ms
  Rule loading: 1ms
  Detection analysis (39 items): 2ms
  Report generation: 23ms
  Total: 29ms
────────────────────────────────────────────────────────────
  Total time: 56ms
────────────────────────────────────────────────────────────
✓ Detection complete!
```

## Rule Library

The system includes built-in rules for the following exam parts:

| Exam Part | Key Description Keywords |
|-----------|-------------------------|
| Chest CT | Lung fields, Mediastinum, Pleural cavity, Lung lobe markings, Hila, Structure clear/unclear, Density shadow |
| Abdominal B-ultrasound | Liver, Gallbladder, Pancreas, Spleen, Kidneys, Peritoneal cavity, Parenchymal echogenicity |
| Brain MRI | Brain parenchyma, Ventricular system, Midline structures, T1W/T2W signal, Diffusion restriction |
| Cervical/Lumbar X-ray | Vertebral body, Intervertebral space, Spinous process, Physiological curvature, Osteophyte |

### Custom Rules

Create `rules/my-rule.json`:

```json
{
  "examPart": "Prostate CT",
  "requiredKeywords": ["Prostate", "Size", "Shape", "Density", "Border", "Seminal vesicles"],
  "optionalKeywords": ["Calcification", "Hemorrhage", "Necrosis"],
  "description": "Prostate CT key description keyword rules"
}
```

## Tech Stack

- Node.js / TypeScript
- TypeScript + ts-node
- ECharts (Visualization)
- xlsx (Excel support)
- commander.js (CLI framework)
- chalk (Colorful output)

## Project Structure

```
image-report-keyword-detector/
├── src/
│   ├── cli.ts                 # CLI main entry
│   ├── types/                 # TypeScript type definitions
│   ├── rules/                 # Rule management
│   ├── data-loader/           # Data loader
│   ├── detector/              # Detection engine
│   ├── report-generator/      # Report generator
│   ├── utils/                 # Utilities
│   └── commands/              # CLI commands
├── rules/                     # Rule library files
├── data/                      # Sample data
├── package.json
├── tsconfig.json
└── README.md
```

## Command Line Arguments

```
Usage: cli.js <command>

Commands:
  detect <input>     Detect key description omissions in image reports
  rules <action>     Rule management (list|add|remove|export|view)
  generate-sample    Generate sample image report data

Options:
  --version         Show version number
  --help            Show help information
```

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
