/**
 * 配置文件加载模块
 * 支持从 JSON 配置文件和环境变量加载配置
 */

import * as fs from 'fs';
import * as path from 'path';
import { Config } from '../types';

// 默认配置
const DEFAULT_CONFIG: AppConfig = {
  outputDir: './output',
  format: 'both',
  lang: 'zh-CN',
  verbose: false,
  batchSize: 1000,
};

/**
 * 应用配置接口
 */
export interface AppConfig {
  /** 规则文件路径 */
  rulesFile?: string;
  /** 输出目录 */
  outputDir: string;
  /** 输出格式 */
  format: 'csv' | 'json' | 'html' | 'both';
  /** 语言 */
  lang: 'zh-CN' | 'en';
  /** 详细输出模式 */
  verbose: boolean;
  /** 增量检测起始日期 */
  since?: string;
  /** 批处理大小 */
  batchSize: number;
  /** 配置文件路径 */
  configFile?: string;
  /** 检测配置 */
  detection?: {
    caseSensitive: boolean;
    fuzzyMatch: boolean;
    minKeywordLength: number;
  };
  /** 输出配置 */
  output?: {
    html?: {
      theme: string;
      includeCharts: boolean;
      includeDetailTable: boolean;
    };
    csv?: {
      encoding: string;
      includeHeader: boolean;
    };
  };
  /** 启用的检查部位 */
  examParts?: Array<{
    name: string;
    enabled: boolean;
  }>;
}

/**
 * 从 JSON 文件加载配置
 */
function loadConfigFromFile(filePath: string): Partial<AppConfig> {
  try {
    const absolutePath = path.resolve(filePath);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`配置文件不存在: ${absolutePath}`);
    }
    const content = fs.readFileSync(absolutePath, 'utf-8');
    const config = JSON.parse(content);
    return config;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`加载配置文件失败: ${error.message}`);
    }
    throw error;
  }
}

/**
 * 从环境变量加载配置
 */
function loadConfigFromEnv(): Partial<AppConfig> {
  const config: Partial<AppConfig> = {};

  // 检查环境变量
  if (process.env.RULES_FILE) {
    config.rulesFile = process.env.RULES_FILE;
  }
  if (process.env.OUTPUT_DIR) {
    config.outputDir = process.env.OUTPUT_DIR;
  }
  if (process.env.VERBOSE) {
    config.verbose = process.env.VERBOSE === 'true';
  }
  if (process.env.LANG) {
    config.lang = process.env.LANG as 'zh-CN' | 'en';
  }
  if (process.env.SINCE) {
    config.since = process.env.SINCE;
  }
  if (process.env.BATCH_SIZE) {
    config.batchSize = parseInt(process.env.BATCH_SIZE, 10);
  }
  if (process.env.FORMAT) {
    const format = process.env.FORMAT.toLowerCase();
    if (format === 'csv' || format === 'json' || format === 'html' || format === 'both') {
      config.format = format;
    }
  }
  if (process.env.CONFIG_FILE) {
    config.configFile = process.env.CONFIG_FILE;
  }

  return config;
}

/**
 * 加载 .env 文件（简单的 key=value 格式解析）
 */
function loadEnvFile(): void {
  const envPath = path.resolve('.env');
  if (!fs.existsSync(envPath)) {
    return;
  }

  try {
    const content = fs.readFileSync(envPath, 'utf-8');
    const lines = content.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      // 跳过空行和注释
      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      const equalIndex = trimmed.indexOf('=');
      if (equalIndex === -1) {
        continue;
      }

      const key = trimmed.substring(0, equalIndex).trim();
      let value = trimmed.substring(equalIndex + 1).trim();

      // 去除引号
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }

      // 只在环境变量未设置时才设置
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch (error) {
    // .env 文件加载失败不影响主流程
    console.warn('警告: 加载 .env 文件失败:', error);
  }
}

/**
 * 合并配置（后面的覆盖前面的）
 */
function mergeConfig(...configs: Partial<AppConfig>[]): AppConfig {
  const result: AppConfig = { ...DEFAULT_CONFIG };

  for (const config of configs) {
    if (config) {
      // 只赋值已定义的属性
      if (config.rulesFile !== undefined) result.rulesFile = config.rulesFile;
      if (config.outputDir !== undefined) result.outputDir = config.outputDir;
      if (config.format !== undefined) result.format = config.format;
      if (config.lang !== undefined) result.lang = config.lang;
      if (config.verbose !== undefined) result.verbose = config.verbose;
      if (config.since !== undefined) result.since = config.since;
      if (config.batchSize !== undefined) result.batchSize = config.batchSize;
      if (config.configFile !== undefined) result.configFile = config.configFile;
      if (config.detection !== undefined) result.detection = config.detection;
      if (config.output !== undefined) result.output = config.output;
      if (config.examParts !== undefined) result.examParts = config.examParts;
    }
  }

  return result;
}

/**
 * 加载配置
 * 优先级（从低到高）：
 * 1. 默认配置
 * 2. 配置文件
 * 3. .env 文件
 * 4. 环境变量
 * 5. CLI 参数（由调用方处理）
 */
export function loadConfig(configFilePath?: string): AppConfig {
  // 首先尝试加载 .env 文件
  loadEnvFile();

  // 收集各来源的配置
  const configs: Partial<AppConfig>[] = [];

  // 1. 默认配置
  configs.push(DEFAULT_CONFIG);

  // 2. 配置文件
  const filePath = configFilePath || process.env.CONFIG_FILE || './config/default-config.json';
  try {
    const fileConfig = loadConfigFromFile(filePath);
    configs.push(fileConfig);
  } catch (error) {
    // 配置文件不存在或解析失败，使用默认配置
    console.warn(`配置文件加载失败，将使用默认配置: ${error instanceof Error ? error.message : error}`);
  }

  // 3. 环境变量
  configs.push(loadConfigFromEnv());

  // 4. 合并所有配置
  return mergeConfig(...configs);
}

/**
 * 获取配置摘要信息
 */
export function getConfigSummary(config: AppConfig): string {
  const lines: string[] = [
    '配置摘要:',
    `  输出目录: ${config.outputDir}`,
    `  输出格式: ${config.format}`,
    `  语言: ${config.lang}`,
    `  详细模式: ${config.verbose ? '是' : '否'}`,
    `  批处理大小: ${config.batchSize}`,
  ];

  if (config.rulesFile) {
    lines.push(`  规则文件: ${config.rulesFile}`);
  }

  if (config.since) {
    lines.push(`  增量检测起始日期: ${config.since}`);
  }

  if (config.examParts && config.examParts.length > 0) {
    const enabledParts = config.examParts.filter(p => p.enabled).map(p => p.name);
    lines.push(`  启用的检查部位: ${enabledParts.join(', ')}`);
  }

  return lines.join('\n');
}

export { loadConfigFromFile, loadConfigFromEnv };
