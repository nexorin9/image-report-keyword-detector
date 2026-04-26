/**
 * 影像报告关键描述遗漏检测系统 - 数据模型定义
 */

/**
 * 影像报告接口
 */
export interface ImagingReport {
  /** 报告ID */
  reportId: string;
  /** 患者ID */
  patientId: string;
  /** 检查类型（如 CT、MRI、B超、X光） */
  examType: string;
  /** 检查部位（如 胸部、腹部、头颅、颈椎、腰椎） */
  examPart: string;
  /** 报告文本内容 */
  reportText: string;
  /** 报告日期 */
  reportDate: string;
  /** 报告医生 */
  reporter?: string;
  /** 额外元数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 检查部位规则接口
 */
export interface ExamPartRule {
  /** 检查部位（如 胸部CT、腹部B超、头颅MRI） */
  examPart: string;
  /** 必填关键描述词列表 */
  requiredKeywords: string[];
  /** 可选关键描述词列表 */
  optionalKeywords?: string[];
  /** 规则描述 */
  description: string;
  /** 版本号 */
  version?: string;
  /** 创建时间 */
  createdAt?: string;
  /** 更新时间 */
  updatedAt?: string;
}

/**
 * 缺失描述词记录接口
 */
export interface KeywordOmission {
  /** 报告ID */
  reportId: string;
  /** 检查部位 */
  examPart: string;
  /** 缺失的关键词 */
  missingKeyword: string;
  /** 缺失位置（字符偏移） */
  position?: number;
  /** 上下文（所在句子） */
  context: string;
  /** 患者ID */
  patientId?: string;
  /** 报告日期 */
  reportDate?: string;
}

/**
 * 检测结果接口
 */
export interface DetectionResult {
  /** 总报告数 */
  totalReports: number;
  /** 缺失描述词记录列表 */
  omissions: KeywordOmission[];
  /** 总体缺失率 */
  omissionRate: number;
  /** 按检查部位统计 */
  byExamPart: ExamPartStatistics[];
  /** 检测耗时（毫秒） */
  detectionTimeMs?: number;
  /** 检测时间戳 */
  detectedAt?: string;
}

/**
 * 按检查部位统计
 */
export interface ExamPartStatistics {
  /** 检查部位 */
  examPart: string;
  /** 该部位报告总数 */
  totalReports: number;
  /** 缺失描述词记录数（每个缺失关键词算一条记录） */
  omissionCount: number;
  /** 有缺失的报告中出现缺失的关键词总次数 */
  reportsWithOmissions: number;
  /** 缺失率（= reportsWithOmissions / totalReports * 100） */
  omissionRate: number;
  /** 缺失关键词频次 */
  keywordFrequency: Record<string, number>;
}

/**
 * 配置接口
 */
export interface Config {
  /** 规则文件路径 */
  rulesFile?: string;
  /** 输入文件路径 */
  inputFile?: string;
  /** 输出目录 */
  outputDir: string;
  /** 输出格式 */
  format: 'csv' | 'json' | 'html' | 'both';
  /** 语言 */
  lang?: 'zh-CN' | 'en';
  /** 详细输出模式 */
  verbose?: boolean;
  /** 增量检测起始日期 */
  since?: string;
  /** 批处理大小 */
  batchSize?: number;
  /** 配置文件路径 */
  configFile?: string;
}

/**
 * 数据加载器接口
 */
export interface DataLoader {
  /** 加载数据 */
  load(filePath: string): ImagingReport[];
}

/**
 * 规则管理器接口
 */
export interface RulesManager {
  /** 从文件加载规则 */
  loadRulesFromFile(filePath: string): ExamPartRule[];
  /** 添加规则 */
  addRule(rule: ExamPartRule): void;
  /** 删除规则 */
  removeRule(examPart: string): void;
  /** 更新规则 */
  updateRule(examPart: string, rule: ExamPartRule): void;
  /** 列出所有规则 */
  listRules(): ExamPartRule[];
  /** 导出规则到文件 */
  exportRules(filePath: string): void;
  /** 获取内置规则 */
  getBuiltInRules(): ExamPartRule[];
}

/**
 * 检测器接口
 */
export interface Detector {
  /** 执行检测 */
  detect(reports: ImagingReport[]): DetectionResult;
}

/**
 * 报告生成器接口
 */
export interface ReportGenerator {
  /** 生成 HTML 报告 */
  generateHtml(result: DetectionResult, outputPath: string): void;
  /** 导出 CSV 清单 */
  exportCsv(result: DetectionResult, outputPath: string): void;
  /** 导出 JSON 结果 */
  exportJson(result: DetectionResult, outputPath: string): void;
}

/**
 * CLI 命令选项接口
 */
export interface CliOptions {
  /** 输入文件路径 */
  input?: string;
  /** 输出目录 */
  output?: string;
  /** 规则文件路径 */
  rules?: string;
  /** 输出格式 */
  format?: 'csv' | 'json' | 'html' | 'both';
  /** 语言 */
  lang?: 'zh-CN' | 'en';
  /** 详细输出模式 */
  verbose?: boolean;
  /** 交互式模式 */
  interactive?: boolean;
  /** 增量检测起始日期 */
  since?: string;
  /** 批处理大小 */
  batchSize?: number;
  /** 配置文件路径 */
  config?: string;
}

/**
 * 日志级别
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/**
 * 日志条目接口
 */
export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: string;
}
