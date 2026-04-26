# 规则库说明

本目录包含影像报告关键描述遗漏检测系统的内置规则库。

## 目录结构

```
rules/
├── index.json          # 规则索引文件
├── chest-ct.json       # 胸部CT规则
├── abdomen-us.json     # 腹部B超规则
├── brain-mri.json      # 头颅MRI规则
├── spine-xray.json     # 颈椎/腰椎X光规则
└── README.md           # 本文件
```

## 内置规则

### 胸部CT (chest-ct.json)

**必填描述词**：
- 肺野
- 纵隔
- 胸腔
- 肺叶纹理
- 肺门
- 结构
- 密度

**可选描述词**：胸膜、心影、大血管、淋巴结、气管、支气管

### 腹部B超 (abdomen-us.json)

**必填描述词**：
- 肝脏
- 胆囊
- 胰腺
- 脾脏
- 肾脏
- 腹腔
- 实质回声

**可选描述词**：肝内外胆管、门静脉、脾静脉、腹水、肠气、肠管

### 头颅MRI (brain-mri.json)

**必填描述词**：
- 脑实质
- 脑室系统
- 中线结构
- T1W
- T2W
- 弥散受限

**可选描述词**：硬膜下、硬膜外、脑沟、脑裂、小脑、脑干、信号

### 颈椎/腰椎X光 (spine-xray.json)

**必填描述词**：
- 椎体
- 椎间隙
- 棘突
- 生理曲度
- 骨质增生

**可选描述词**：椎间盘、韧带、钙化、滑脱、序列、骨质、骶骨（腰椎）

## 自定义规则

### 方法一：修改现有规则文件

直接编辑对应的 JSON 文件，修改 `requiredKeywords` 和 `optionalKeywords` 数组。

### 方法二：添加新检查部位规则

1. 创建新的 JSON 文件（如 `new-exam.json`）
2. 遵循 `ExamPartRule` 接口格式：

```json
{
  "examPart": "新检查部位名称",
  "requiredKeywords": ["关键词1", "关键词2"],
  "optionalKeywords": ["可选关键词"],
  "description": "规则描述",
  "version": "1.0.0",
  "createdAt": "2026-04-19T00:00:00.000Z",
  "updatedAt": "2026-04-19T00:00:00.000Z"
}
```

3. 使用 CLI 添加规则：
```bash
node dist/cli.js rules add ./rules/new-exam.json
```

### 方法三：使用 CLI 导出并修改

1. 导出当前规则库：
```bash
node dist/cli.js rules export ./rules/custom-rules.json
```

2. 编辑导出的文件

3. 使用修改后的规则进行检测：
```bash
node dist/cli.js detect ./data/reports.csv --rules ./rules/custom-rules.json
```

## 规则匹配说明

检测时，系统会根据报告的 `examPart` 字段自动匹配对应规则：
- `胸部CT` → chest-ct.json
- `腹部B超` → abdomen-us.json
- `头颅MRI` → brain-mri.json
- `颈椎X光` / `腰椎X光` → spine-xray.json

匹配采用模糊匹配（大小写不敏感），支持全角/半角兼容。