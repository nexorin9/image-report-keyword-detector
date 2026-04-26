/**
 * 检测结果缓存模块
 * 支持增量检测，跳过已检测的报告
 */

import * as fs from 'fs';
import * as path from 'path';
import { DetectionResult, KeywordOmission } from '../types';
import { Logger, getLogger } from '../utils/logger';

/**
 * 单个报告的缓存条目
 */
export interface CacheEntry {
  /** 报告ID */
  reportId: string;
  /** 检测结果哈希（用于判断是否需要重新检测） */
  resultHash: string;
  /** 缺失关键词列表 */
  omissions: KeywordOmission[];
  /** 检测时间 */
  detectedAt: string;
  /** 规则版本 */
  ruleVersion: number;
}

/**
 * 检测缓存数据结构
 */
export interface DetectorCache {
  /** 缓存版本 */
  version: number;
  /** 最后检测时间 */
  lastDetectionTime: string;
  /** 缓存数据 */
  entries: Record<string, CacheEntry>;
  /** 规则版本 */
  ruleVersion: number;
}

/**
 * 检测缓存管理器
 */
export class DetectorCacheManager {
  private cache: DetectorCache;
  private cacheFilePath: string;
  private logger: Logger;
  private dataDir: string;

  constructor(dataDir?: string, logger?: Logger) {
    this.logger = logger || getLogger();
    // 默认缓存在 data/.detector-cache.json
    this.dataDir = dataDir || path.join(process.cwd(), 'data');
    this.cacheFilePath = path.join(this.dataDir, '.detector-cache.json');
    this.cache = this.initEmptyCache();
  }

  /**
   * 初始化空缓存
   */
  private initEmptyCache(): DetectorCache {
    return {
      version: 1,
      lastDetectionTime: new Date().toISOString(),
      entries: {},
      ruleVersion: 0,
    };
  }

  /**
   * 加载缓存
   */
  public load(): boolean {
    try {
      if (fs.existsSync(this.cacheFilePath)) {
        const content = fs.readFileSync(this.cacheFilePath, 'utf-8');
        this.cache = JSON.parse(content) as DetectorCache;
        this.logger.verbose(`已加载检测缓存: ${this.cacheFilePath}`);
        this.logger.verbose(`缓存记录数: ${Object.keys(this.cache.entries).length}`);
        this.logger.verbose(`最后检测时间: ${this.cache.lastDetectionTime}`);
        return true;
      }
    } catch (err) {
      this.logger.warn(`加载缓存失败: ${(err as Error).message}，将创建新缓存`);
    }
    this.cache = this.initEmptyCache();
    return false;
  }

  /**
   * 保存缓存
   */
  public save(): void {
    try {
      // 确保 data 目录存在
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      this.cache.lastDetectionTime = new Date().toISOString();
      fs.writeFileSync(this.cacheFilePath, JSON.stringify(this.cache, null, 2), 'utf-8');
      this.logger.verbose(`缓存已保存: ${this.cacheFilePath}`);
    } catch (err) {
      this.logger.warn(`保存缓存失败: ${(err as Error).message}`);
    }
  }

  /**
   * 更新缓存中的检测结果
   * @param reports 待检测的报告列表
   * @param result 检测结果
   * @param ruleVersion 当前规则版本
   */
  public updateCache(
    reports: Array<{ reportId: string; reportText: string }>,
    result: DetectionResult,
    ruleVersion: number
  ): void {
    // 按报告ID分组缺失记录
    const omissionsByReport = new Map<string, KeywordOmission[]>();
    for (const omission of result.omissions) {
      if (!omissionsByReport.has(omission.reportId)) {
        omissionsByReport.set(omission.reportId, []);
      }
      omissionsByReport.get(omission.reportId)!.push(omission);
    }

    // 更新缓存
    for (const report of reports) {
      const omissions = omissionsByReport.get(report.reportId) || [];
      const entry: CacheEntry = {
        reportId: report.reportId,
        resultHash: this.computeHash(report.reportText),
        omissions: omissions,
        detectedAt: new Date().toISOString(),
        ruleVersion: ruleVersion,
      };
      this.cache.entries[report.reportId] = entry;
    }

    this.cache.ruleVersion = ruleVersion;
    this.save();
  }

  /**
   * 过滤出需要重新检测的报告（增量检测）
   * @param reports 全部报告列表
   * @param sinceDate 起始日期（可选）
   * @param ruleVersion 当前规则版本
   * @returns 需要检测的报告列表
   */
  public filterUndetected(
    reports: Array<{ reportId: string; reportText: string; reportDate?: string }>,
    sinceDate?: Date,
    ruleVersion?: number
  ): Array<{ reportId: string; reportText: string; reportDate?: string; cached?: boolean; cachedOmissions?: KeywordOmission[] }> {
    const result: Array<{ reportId: string; reportText: string; reportDate?: string; cached?: boolean; cachedOmissions?: KeywordOmission[] }> = [];

    for (const report of reports) {
      const entry = this.cache.entries[report.reportId];

      // 如果没有缓存记录，需要检测
      if (!entry) {
        // 如果指定了日期，且报告日期在日期之前，跳过
        if (sinceDate && report.reportDate) {
          const reportDate = new Date(report.reportDate);
          if (reportDate < sinceDate) {
            this.logger.verbose(`跳过（日期过滤）: ${report.reportId}`);
            continue;
          }
        }
        result.push(report);
        continue;
      }

      // 如果指定了日期过滤
      if (sinceDate && report.reportDate) {
        const reportDate = new Date(report.reportDate);
        if (reportDate < sinceDate) {
          this.logger.verbose(`跳过（日期过滤）: ${report.reportId}`);
          continue;
        }
      }

      // 检查内容是否变化（哈希不同）
      const currentHash = this.computeHash(report.reportText);
      if (currentHash !== entry.resultHash) {
        this.logger.verbose(`内容已变化，重新检测: ${report.reportId}`);
        result.push(report);
        continue;
      }

      // 检查规则版本是否变化
      if (ruleVersion !== undefined && entry.ruleVersion !== ruleVersion) {
        this.logger.verbose(`规则版本已变化，重新检测: ${report.reportId}`);
        result.push(report);
        continue;
      }

      // 使用缓存结果
      result.push({
        ...report,
        cached: true,
        cachedOmissions: entry.omissions,
      });
    }

    return result;
  }

  /**
   * 从缓存获取检测结果（用于合并）
   * @param reportId 报告ID
   * @returns 缓存的缺失记录列表
   */
  public getCachedOmissions(reportId: string): KeywordOmission[] | undefined {
    const entry = this.cache.entries[reportId];
    return entry ? entry.omissions : undefined;
  }

  /**
   * 计算文本哈希值
   */
  private computeHash(text: string): string {
    // 简单的哈希实现
    let hash = 0;
    const normalized = text.toLowerCase().replace(/\s+/g, '');
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(16);
  }

  /**
   * 获取缓存统计信息
   */
  public getStats(): { totalEntries: number; lastDetectionTime: string; ruleVersion: number } {
    return {
      totalEntries: Object.keys(this.cache.entries).length,
      lastDetectionTime: this.cache.lastDetectionTime,
      ruleVersion: this.cache.ruleVersion,
    };
  }

  /**
   * 清除缓存
   */
  public clear(): void {
    this.cache = this.initEmptyCache();
    if (fs.existsSync(this.cacheFilePath)) {
      fs.unlinkSync(this.cacheFilePath);
    }
    this.logger.verbose('缓存已清除');
  }

  /**
   * 获取缓存文件路径
   */
  public getCacheFilePath(): string {
    return this.cacheFilePath;
  }
}

/**
 * 创建检测缓存管理器实例
 */
export function createDetectorCacheManager(dataDir?: string, logger?: Logger): DetectorCacheManager {
  return new DetectorCacheManager(dataDir, logger);
}
