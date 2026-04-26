/**
 * Web API 服务器
 * 提供 HTTP 接口进行影像报告检测
 */

import express, { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { ImagingReport, DetectionResult } from '../types';
import { DataLoaderFactory } from '../data-loader';
import { RulesManager, getDefaultRulesManager } from '../rules/rules-manager';
import { KeywordDetector } from '../detector/keyword-detector';
import { Logger, getLogger } from '../utils/logger';

const app = express();
const PORT = process.env.PORT || 3000;

// 配置 multer 用于文件上传
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB 限制
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.csv', '.json', '.xlsx', '.xls'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('只支持 CSV、JSON、Excel 文件格式'));
    }
  },
});

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 请求日志中间件
app.use((req: Request, _res: Response, next: NextFunction) => {
  const logger = getLogger();
  logger.info(`[API] ${req.method} ${req.path}`);
  next();
});

// 初始化组件
let rulesManager: RulesManager;
let detector: KeywordDetector;
let dataLoaderFactory: DataLoaderFactory;
let logger: Logger;

function initializeComponents(): void {
  rulesManager = getDefaultRulesManager();
  detector = new KeywordDetector(rulesManager);
  dataLoaderFactory = new DataLoaderFactory();
  logger = getLogger();
}

/**
 * 健康检查接口
 * GET /api/health
 */
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    service: 'image-report-keyword-detector',
  });
});

/**
 * 获取可用规则列表
 * GET /api/rules
 */
app.get('/api/rules', (_req: Request, res: Response) => {
  try {
    const rules = rulesManager.listRules();
    const rulesSummary = rules.map((rule) => ({
      examPart: rule.examPart,
      description: rule.description,
      requiredKeywordsCount: rule.requiredKeywords.length,
      optionalKeywordsCount: rule.optionalKeywords?.length || 0,
    }));

    res.json({
      success: true,
      count: rules.length,
      rules: rulesSummary,
    });
  } catch (error) {
    logger.error(`获取规则列表失败: ${error}`);
    res.status(500).json({
      success: false,
      error: '获取规则列表失败',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * 获取特定规则的详细信息
 * GET /api/rules/:examPart
 */
app.get('/api/rules/:examPart', (req: Request, res: Response) => {
  try {
    const examPartParam = req.params.examPart;
    const examPart = decodeURIComponent(Array.isArray(examPartParam) ? examPartParam[0] : examPartParam);
    const rules = rulesManager.listRules();
    const rule = rules.find(
      (r) => r.examPart.toLowerCase() === examPart.toLowerCase()
    );

    if (!rule) {
      res.status(404).json({
        success: false,
        error: '规则不存在',
        examPart,
      });
      return;
    }

    res.json({
      success: true,
      rule,
    });
  } catch (error) {
    logger.error(`获取规则详情失败: ${error}`);
    res.status(500).json({
      success: false,
      error: '获取规则详情失败',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * 上传并检测文件
 * POST /api/detect
 * Content-Type: multipart/form-data
 * 文件字段: file (CSV/JSON/Excel)
 * 可选参数: rulesFile (规则文件路径)
 */
app.post(
  '/api/detect',
  upload.single('file'),
  async (req: Request, res: Response): Promise<void> => {
    const tempFilePath = path.join(
      process.cwd(),
      'tmp',
      `upload-${Date.now()}.tmp`
    );

    try {
      // 检查是否上传了文件
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: '未上传文件',
          message: '请上传 CSV、JSON 或 Excel 格式的影像报告文件',
        });
        return;
      }

      // 保存上传文件到临时目录
      const tmpDir = path.join(process.cwd(), 'tmp');
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      fs.writeFileSync(tempFilePath, req.file.buffer);

      logger.info(`接收到文件: ${req.file.originalname}, 大小: ${req.file.size} bytes`);

      // 加载数据
      let reports: ImagingReport[];
      try {
        reports = dataLoaderFactory.load(tempFilePath);
        logger.info(`成功加载 ${reports.length} 份报告`);
      } catch (loadError) {
        logger.error(`数据加载失败: ${loadError}`);
        res.status(400).json({
          success: false,
          error: '数据加载失败',
          message:
            loadError instanceof Error
              ? loadError.message
              : String(loadError),
        });
        return;
      }

      if (reports.length === 0) {
        res.status(400).json({
          success: false,
          error: '数据为空',
          message: '报告中没有找到有效数据',
        });
        return;
      }

      // 执行检测
      const result = detector.detect(reports);

      // 返回 JSON 结果
      res.json({
        success: true,
        result: {
          totalReports: result.totalReports,
          omissionRate: result.omissionRate,
          omissionCount: result.omissions.length,
          byExamPart: result.byExamPart,
          detectionTimeMs: result.detectionTimeMs,
          detectedAt: result.detectedAt,
        },
        omissions: result.omissions.slice(0, 100), // 最多返回100条缺失记录
        summary: {
          totalReports: result.totalReports,
          reportsWithOmissions: new Set(result.omissions.map((o) => o.reportId))
            .size,
          omissionRate: `${(result.omissionRate * 100).toFixed(2)}%`,
        },
      });
    } catch (error) {
      logger.error(`检测失败: ${error}`);
      res.status(500).json({
        success: false,
        error: '检测失败',
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      // 清理临时文件
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    }
  }
);

/**
 * 直接提交 JSON 数据进行检测
 * POST /api/detect/json
 * Content-Type: application/json
 */
app.post('/api/detect/json', (req: Request, res: Response): void => {
  try {
    const { reports } = req.body;

    if (!Array.isArray(reports)) {
      res.status(400).json({
        success: false,
        error: '无效的请求格式',
        message: '请提交数组格式的 reports 数据',
      });
      return;
    }

    logger.info(`接收到 JSON 数据: ${reports.length} 份报告`);

    // 执行检测
    const result = detector.detect(reports as ImagingReport[]);

    res.json({
      success: true,
      result: {
        totalReports: result.totalReports,
        omissionRate: result.omissionRate,
        omissionCount: result.omissions.length,
        byExamPart: result.byExamPart,
        detectionTimeMs: result.detectionTimeMs,
        detectedAt: result.detectedAt,
      },
      omissions: result.omissions.slice(0, 100),
      summary: {
        totalReports: result.totalReports,
        reportsWithOmissions: new Set(result.omissions.map((o) => o.reportId))
          .size,
        omissionRate: `${(result.omissionRate * 100).toFixed(2)}%`,
      },
    });
  } catch (error) {
    logger.error(`JSON 检测失败: ${error}`);
    res.status(500).json({
      success: false,
      error: '检测失败',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * 获取检测统计信息
 * GET /api/stats
 */
app.get('/api/stats', (_req: Request, res: Response) => {
  try {
    const rules = rulesManager.listRules();
    const rulesCount = rules.length;
    const totalKeywords = rules.reduce(
      (sum, rule) => sum + rule.requiredKeywords.length,
      0
    );

    res.json({
      success: true,
      stats: {
        totalRules: rulesCount,
        totalRequiredKeywords: totalKeywords,
        supportedFormats: ['csv', 'json', 'xlsx', 'xls'],
        version: '1.0.0',
      },
    });
  } catch (error) {
    logger.error(`获取统计信息失败: ${error}`);
    res.status(500).json({
      success: false,
      error: '获取统计信息失败',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

// 错误处理中间件
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error(`API 错误: ${err.message}`);
  res.status(500).json({
    success: false,
    error: '服务器错误',
    message: err.message,
  });
});

// 404 处理
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: '接口不存在',
    message: '请访问 /api/health 查看可用接口',
  });
});

// 启动服务器
function startServer(port: number = Number(process.env.PORT) || 3000): void {
  initializeComponents();

  app.listen(port, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║     影像报告关键描述遗漏检测系统 - Web API 服务器          ║
╠═══════════════════════════════════════════════════════════╣
║  服务器地址: http://localhost:${port}                        ║
║                                                           ║
║  可用接口:                                                 ║
║    GET  /api/health     - 健康检查                        ║
║    GET  /api/rules      - 获取规则列表                     ║
║    GET  /api/rules/:examPart - 获取特定规则详情           ║
║    GET  /api/stats      - 获取统计信息                    ║
║    POST /api/detect     - 上传文件进行检测 (multipart)    ║
║    POST /api/detect/json - 提交 JSON 数据进行检测        ║
║                                                           ║
║  示例:                                                     ║
║    curl -X POST http://localhost:${port}/api/detect \\      ║
║      -F "file=@reports.csv"                               ║
╚═══════════════════════════════════════════════════════════╝
    `);
    logger.info(`Web API 服务器已启动，监听端口 ${port}`);
  });
}

// 导出 app 和 startServer
export { app, startServer };

// 如果是直接运行此文件，则启动服务器
if (require.main === module) {
  const args = process.argv.slice(2);
  const portArg = args.find((arg) => arg.startsWith('--port='));
  const port = portArg ? parseInt(portArg.split('=')[1], 10) : Number(process.env.PORT) || 3000;
  startServer(port);
}
