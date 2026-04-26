# Web API 服务

基于 Express.js 的 RESTful API 服务器，提供影像报告关键描述遗漏检测功能。

## 启动服务

```bash
# 使用 npm scripts
npm run api

# 或指定端口
npm run api -- --port=8080

# 直接运行 TypeScript
npx ts-node src/api/server.ts --port=3000

# 运行编译后的 JavaScript
node dist/api/server.js --port=3000
```

## API 接口

### 健康检查

```
GET /api/health
```

返回服务状态信息。

**响应示例：**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "version": "1.0.0",
  "service": "image-report-keyword-detector"
}
```

### 获取规则列表

```
GET /api/rules
```

返回所有可用的检查部位规则列表。

**响应示例：**
```json
{
  "success": true,
  "count": 5,
  "rules": [
    {
      "examPart": "胸部CT",
      "description": "胸部CT检查部位规则",
      "requiredKeywordsCount": 8,
      "optionalKeywordsCount": 3
    }
  ]
}
```

### 获取特定规则详情

```
GET /api/rules/:examPart
```

返回指定检查部位的完整规则信息。

**参数：**
- `examPart`: 检查部位名称（URL 编码）

**响应示例：**
```json
{
  "success": true,
  "rule": {
    "examPart": "胸部CT",
    "requiredKeywords": ["肺野", "纵隔", "胸腔", "肺叶纹理", ...],
    "optionalKeywords": ["肺门", ...],
    "description": "胸部CT检查部位规则"
  }
}
```

### 上传文件检测

```
POST /api/detect
Content-Type: multipart/form-data
```

上传影像报告文件进行检测。

**参数：**
- `file`: 报告文件（CSV、JSON、Excel 格式）

**响应示例：**
```json
{
  "success": true,
  "result": {
    "totalReports": 100,
    "omissionRate": 0.35,
    "omissionCount": 35,
    "byExamPart": [...],
    "detectionTimeMs": 1250,
    "detectedAt": "2024-01-01T12:00:00.000Z"
  },
  "omissions": [
    {
      "reportId": "RPT001",
      "examPart": "胸部CT",
      "missingKeyword": "肺野",
      "context": "两肺门结构清晰...",
      "patientId": "P001",
      "reportDate": "2024-01-01"
    }
  ],
  "summary": {
    "totalReports": 100,
    "reportsWithOmissions": 30,
    "omissionRate": "35.00%"
  }
}
```

### 提交 JSON 数据检测

```
POST /api/detect/json
Content-Type: application/json
```

直接提交 JSON 格式的报告数据进行检测。

**请求体：**
```json
{
  "reports": [
    {
      "reportId": "RPT001",
      "patientId": "P001",
      "examType": "CT",
      "examPart": "胸部CT",
      "reportText": "两肺野清晰...",
      "reportDate": "2024-01-01"
    }
  ]
}
```

### 获取统计信息

```
GET /api/stats
```

返回系统统计信息。

**响应示例：**
```json
{
  "success": true,
  "stats": {
    "totalRules": 5,
    "totalRequiredKeywords": 45,
    "supportedFormats": ["csv", "json", "xlsx", "xls"],
    "version": "1.0.0"
  }
}
```

## 使用示例

### cURL

```bash
# 健康检查
curl http://localhost:3000/api/health

# 上传文件检测
curl -X POST http://localhost:3000/api/detect \
  -F "file=@./data/sample-reports.csv"

# JSON 数据检测
curl -X POST http://localhost:3000/api/detect/json \
  -H "Content-Type: application/json" \
  -d '{"reports":[{"reportId":"R001","patientId":"P001","examType":"CT","examPart":"胸部CT","reportText":"两肺野清晰，纵隔无偏移","reportDate":"2024-01-01"}]}'

# 获取规则列表
curl http://localhost:3000/api/rules

# 获取统计信息
curl http://localhost:3000/api/stats
```

### JavaScript / Fetch

```javascript
// 上传文件检测
const formData = new FormData();
formData.append('file', fileInput.files[0]);

const response = await fetch('http://localhost:3000/api/detect', {
  method: 'POST',
  body: formData,
});

const result = await response.json();
console.log(result);
```

### Python

```python
import requests

# 健康检查
r = requests.get('http://localhost:3000/api/health')
print(r.json())

# 上传文件检测
with open('reports.csv', 'rb') as f:
    files = {'file': f}
    r = requests.post('http://localhost:3000/api/detect', files=files)
    print(r.json())
```

## 错误响应

所有接口在出错时返回统一格式的错误响应：

```json
{
  "success": false,
  "error": "错误类型",
  "message": "详细错误信息"
}
```

**HTTP 状态码：**
- `200`: 成功
- `400`: 请求参数错误
- `404`: 资源不存在
- `500`: 服务器内部错误
