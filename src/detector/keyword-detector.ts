/**
 * 影像报告关键描述遗漏检测引擎
 * 核心检测逻辑：对每份报告按检查部位匹配规则，检测缺失的关键描述词
 */

import {
  ImagingReport,
  ExamPartRule,
  KeywordOmission,
  DetectionResult,
  ExamPartStatistics,
  RulesManager,
} from '../types';
import { Logger, getLogger, ProgressBar } from '../utils/logger';

/**
 * 关键词检测器类
 */
export class KeywordDetector {
  private rulesManager: RulesManager;
  private logger: Logger;
  private showProgress: boolean = false;
  private batchSize: number = 1000;

  constructor(rulesManager: RulesManager, logger?: Logger) {
    this.rulesManager = rulesManager;
    this.logger = logger || getLogger();
  }

  /**
   * 设置是否显示进度
   */
  setShowProgress(show: boolean): void {
    this.showProgress = show;
  }

  /**
   * 设置批处理大小
   */
  setBatchSize(size: number): void {
    this.batchSize = size;
  }

  /**
   * 执行检测
   * @param reports 影像报告列表
   * @returns 检测结果
   */
  public detect(reports: ImagingReport[]): DetectionResult {
    const startTime = Date.now();
    const allOmissions: KeywordOmission[] = [];
    const examPartStats: Map<string, ExamPartStatistics> = new Map();

    // 初始化各检查部位的统计
    const rules = this.rulesManager.listRules();
    for (const rule of rules) {
      examPartStats.set(rule.examPart, {
        examPart: rule.examPart,
        totalReports: 0,
        omissionCount: 0,
        reportsWithOmissions: 0,
        omissionRate: 0,
        keywordFrequency: {},
      });
    }

    this.logger.verbose(`开始检测 ${reports.length} 份报告...`);

    // 创建进度条
    let progress: ProgressBar | undefined;
    if (this.showProgress && reports.length > 10) {
      progress = this.logger.createProgress('检测进度', reports.length);
    }

    // 统计每个报告的缺失关键词
    for (let i = 0; i < reports.length; i++) {
      const report = reports[i];

      if (progress) {
        progress.update(i + 1);
      }

      // 跳过没有报告文本的报告
      if (!report.reportText) {
        this.logger.debug(`报告 ${report.reportId} 缺少报告文本，跳过`);
        continue;
      }

      const matchedRule = this.findMatchedRule(report);
      if (!matchedRule) {
        if (this.logger.isVerbose()) {
          this.logger.debug(`报告 ${report.reportId} 未匹配到规则`);
        }
        continue;
      }

      // 更新该部位的报告总数
      const stats = examPartStats.get(matchedRule.examPart);
      if (stats) {
        stats.totalReports++;
      }

      // 查找缺失的关键词
      const missingKeywords = this.findMissingKeywords(report.reportText, matchedRule);

      if (missingKeywords.length > 0) {
        // 报告有缺失，每份报告只计一次
        if (stats) {
          stats.reportsWithOmissions++;
        }
        // 为每个缺失的关键词创建记录
        for (const keyword of missingKeywords) {
          const context = this.findKeywordContext(report.reportText, keyword);
          const omission: KeywordOmission = {
            reportId: report.reportId,
            examPart: matchedRule.examPart,
            missingKeyword: keyword,
            context: context,
            patientId: report.patientId,
            reportDate: report.reportDate,
          };
          allOmissions.push(omission);

          // 更新统计
          if (stats) {
            stats.omissionCount++;
            stats.keywordFrequency[keyword] = (stats.keywordFrequency[keyword] || 0) + 1;
          }
        }
      }
    }

    if (progress) {
      progress.stop();
    }

    // 计算各部位的缺失率
    for (const stats of examPartStats.values()) {
      if (stats.totalReports > 0) {
        stats.omissionRate = Math.round((stats.reportsWithOmissions / stats.totalReports) * 10000) / 100;
      }
    }

    // 计算总体缺失率
    const totalReportsWithRules = Array.from(examPartStats.values()).reduce(
      (sum, s) => sum + s.totalReports,
      0
    );
    const totalReportsWithOmissions = Array.from(examPartStats.values()).reduce(
      (sum, s) => sum + s.reportsWithOmissions,
      0
    );
    const omissionRate =
      totalReportsWithRules > 0
        ? Math.round((totalReportsWithOmissions / totalReportsWithRules) * 10000) / 100
        : 0;

    const result: DetectionResult = {
      totalReports: reports.length,
      omissions: allOmissions,
      omissionRate: omissionRate,
      byExamPart: Array.from(examPartStats.values()).filter(s => s.totalReports > 0),
      detectionTimeMs: Date.now() - startTime,
      detectedAt: new Date().toISOString(),
    };

    this.logger.verbose(`检测完成: ${result.totalReports} 份报告, ${allOmissions.length} 处缺失, 耗时 ${result.detectionTimeMs}ms`);

    return result;
  }

  /**
   * 分批执行检测（用于大数据集）
   * @param reportBatches 报告批次数组
   * @returns 检测结果
   */
  public detectBatches(reportBatches: ImagingReport[][]): DetectionResult {
    const startTime = Date.now();
    const allOmissions: KeywordOmission[] = [];
    const examPartStats: Map<string, ExamPartStatistics> = new Map();
    let totalReports = 0;

    // 初始化各检查部位的统计
    const rules = this.rulesManager.listRules();
    for (const rule of rules) {
      examPartStats.set(rule.examPart, {
        examPart: rule.examPart,
        totalReports: 0,
        omissionCount: 0,
        reportsWithOmissions: 0,
        omissionRate: 0,
        keywordFrequency: {},
      });
    }

    const totalBatches = reportBatches.length;
    this.logger.verbose(`开始分批检测，共 ${totalBatches} 批，每批 ${this.batchSize} 条...`);

    // 创建进度条
    let progress: ProgressBar | undefined;
    if (this.showProgress && totalBatches > 1) {
      progress = this.logger.createProgress('批量检测进度', totalBatches);
    }

    for (let batchIndex = 0; batchIndex < reportBatches.length; batchIndex++) {
      const reports = reportBatches[batchIndex];
      totalReports += reports.length;

      if (progress) {
        progress.update(batchIndex + 1);
      }

      // 处理当前批次
      for (const report of reports) {
        // 跳过没有报告文本的报告
        if (!report.reportText) {
          continue;
        }

        const matchedRule = this.findMatchedRule(report);
        if (!matchedRule) {
          continue;
        }

        // 更新该部位的报告总数
        const stats = examPartStats.get(matchedRule.examPart);
        if (stats) {
          stats.totalReports++;
        }

        // 查找缺失的关键词
        const missingKeywords = this.findMissingKeywords(report.reportText, matchedRule);

        if (missingKeywords.length > 0) {
          for (const keyword of missingKeywords) {
            const context = this.findKeywordContext(report.reportText, keyword);
            const omission: KeywordOmission = {
              reportId: report.reportId,
              examPart: matchedRule.examPart,
              missingKeyword: keyword,
              context: context,
              patientId: report.patientId,
              reportDate: report.reportDate,
            };
            allOmissions.push(omission);

            if (stats) {
              stats.omissionCount++;
              stats.keywordFrequency[keyword] = (stats.keywordFrequency[keyword] || 0) + 1;
            }
          }
        }
      }
    }

    if (progress) {
      progress.stop();
    }

    // 计算各部位的缺失率
    for (const stats of examPartStats.values()) {
      if (stats.totalReports > 0) {
        stats.omissionRate = Math.round((stats.reportsWithOmissions / stats.totalReports) * 10000) / 100;
      }
    }

    // 计算总体缺失率
    const totalReportsWithRules = Array.from(examPartStats.values()).reduce(
      (sum, s) => sum + s.totalReports,
      0
    );
    const totalReportsWithOmissions = Array.from(examPartStats.values()).reduce(
      (sum, s) => sum + s.reportsWithOmissions,
      0
    );
    const omissionRate =
      totalReportsWithRules > 0
        ? Math.round((totalReportsWithOmissions / totalReportsWithRules) * 10000) / 100
        : 0;

    const result: DetectionResult = {
      totalReports: totalReports,
      omissions: allOmissions,
      omissionRate: omissionRate,
      byExamPart: Array.from(examPartStats.values()).filter(s => s.totalReports > 0),
      detectionTimeMs: Date.now() - startTime,
      detectedAt: new Date().toISOString(),
    };

    this.logger.verbose(`分批检测完成: ${result.totalReports} 份报告, ${allOmissions.length} 处缺失, 耗时 ${result.detectionTimeMs}ms`);

    return result;
  }

  /**
   * 模糊匹配检查部位
   * @param reportText 报告文本
   * @param examPart 检查部位
   * @returns 是否匹配
   */
  public matchExamPart(reportText: string, examPart: string): boolean {
    const normalizedText = reportText.toLowerCase().replace(/\s+/g, '');
    const normalizedExamPart = examPart.toLowerCase().replace(/\s+/g, '');

    // 直接包含
    if (normalizedText.includes(normalizedExamPart)) {
      return true;
    }

    // 常见同义词映射
    const synonyms: Record<string, string[]> = {
      胸部: ['胸廓', '肺部', '肺野', '纵隔', '胸腔'],
      腹部: ['腹腔', '腹膜', '腹部脏器'],
      头颅: ['颅脑', '脑部', '颅内'],
      颈椎: ['颈段', '颈部'],
      腰椎: ['腰段', '腰部'],
    };

    // 检查同义词
    const examSynonyms = synonyms[examPart] || [];
    for (const syn of examSynonyms) {
      if (normalizedText.includes(syn.toLowerCase().replace(/\s+/g, ''))) {
        return true;
      }
    }

    // 检查部位关键词
    const partKeywords: Record<string, string[]> = {
      胸部: ['ct', 'computed tomography'],
      腹部: ['b超', 'ultrasound', '彩超'],
      头颅: ['mri', '磁共振'],
      颈椎: ['x光', 'x-ray', 'dr'],
      腰椎: ['x光', 'x-ray', 'dr'],
    };

    const examKeywords = partKeywords[examPart] || [];
    for (const kw of examKeywords) {
      if (normalizedText.includes(kw.toLowerCase())) {
        return true;
      }
    }

    return false;
  }

  /**
   * 查找缺失的关键词
   * @param reportText 报告文本
   * @param rule 检查部位规则
   * @returns 缺失的关键词列表
   */
  public findMissingKeywords(reportText: string, rule: ExamPartRule): string[] {
    const missingKeywords: string[] = [];
    if (!reportText) {
      return missingKeywords;
    }
    const normalizedText = reportText.toLowerCase();

    // 标准化关键词
    const keywordSynonyms: Record<string, string[]> = {
      // 胸部CT
      肺野清晰: ['肺野', '两肺野', '肺野清晰', '两肺野清晰', '双肺野清晰', '肺野未见明显异常'],
      纵隔: ['纵隔', '纵隔结构', '纵隔窗'],
      胸腔: ['胸腔', '胸腔内'],
      肺叶纹理: ['肺叶纹理', '肺纹理', '纹理', '肺纹'],
      肺门: ['肺门', '肺门结构', '肺门影'],
      结构清晰: ['结构清晰', '结构显示清晰', '未见明显异常'],
      密度影: ['密度', '密度影', 'ct值'],
      // 腹部B超
      肝脏: ['肝脏', '肝实质', '肝'],
      胆囊: ['胆囊', '胆囊壁', '胆囊内'],
      胰腺: ['胰腺', '胰头', '胰体', '胰尾'],
      脾脏: ['脾脏', '脾', '脾内'],
      肾脏: ['肾脏', '肾实质', '双肾', '肾'],
      腹腔: ['腹腔', '腹腔内'],
      实质回声: ['实质回声', '回声', '实质'],
      // 头颅MRI
      脑实质: ['脑实质', '脑组织', '脑'],
      脑室系统: ['脑室', '脑室系统', '侧脑室', '第三脑室', '第四脑室'],
      中线结构: ['中线结构', '中线', '脑正中'],
      信号: ['信号', 't1w', 't2w', 'flair', '弥散'],
      // 颈椎/腰椎X光
      椎体: ['椎体', '椎体形态', '椎体骨质'],
      椎间隙: ['椎间隙', '椎间盘', '间隙'],
      棘突: ['棘突', '棘突排列'],
      生理曲度: ['生理曲度', '曲度', '弧度'],
      骨质增生: ['骨质增生', '骨刺', '骨质增生退变'],
    };

    for (const requiredKeyword of rule.requiredKeywords) {
      // 获取该关键词的同义词列表
      const synonymList = keywordSynonyms[requiredKeyword] || [requiredKeyword];
      let found = false;

      for (const syn of synonymList) {
        if (normalizedText.includes(syn.toLowerCase())) {
          found = true;
          break;
        }
      }

      if (!found) {
        missingKeywords.push(requiredKeyword);
      }
    }

    return missingKeywords;
  }

  /**
   * 查找关键词所在上下文句子
   * @param reportText 报告文本
   * @param keyword 关键词
   * @returns 上下文句子
   */
  public findKeywordContext(reportText: string, keyword: string): string {
    if (!reportText) {
      return '';
    }
    // 标准化处理
    const normalizedText = reportText.toLowerCase();
    const _normalizedKeyword = keyword.toLowerCase();

    // 关键词同义词
    const keywordSynonyms: Record<string, string[]> = {
      肺野清晰: ['肺野', '两肺野', '肺野清晰', '两肺野清晰', '双肺野清晰', '肺野未见明显异常'],
      纵隔: ['纵隔', '纵隔结构', '纵隔窗'],
      胸腔: ['胸腔', '胸腔内'],
      肝脏: ['肝脏', '肝实质', '肝'],
      胆囊: ['胆囊', '胆囊壁', '胆囊内'],
      胰腺: ['胰腺', '胰头', '胰体', '胰尾'],
      脾脏: ['脾脏', '脾', '脾内'],
      肾脏: ['肾脏', '肾实质', '双肾', '肾'],
      脑实质: ['脑实质', '脑组织', '脑'],
      脑室系统: ['脑室', '脑室系统', '侧脑室', '第三脑室', '第四脑室'],
      中线结构: ['中线结构', '中线', '脑正中'],
    };

    const synonyms = keywordSynonyms[keyword] || [keyword];
    let searchKeyword = keyword;

    for (const syn of synonyms) {
      if (normalizedText.includes(syn.toLowerCase())) {
        searchKeyword = syn;
        break;
      }
    }

    // 按中英文标点分句
    const sentences = reportText.split(/[。.；;！!？?\n\r]+/);

    for (const sentence of sentences) {
      if (sentence.toLowerCase().includes(searchKeyword.toLowerCase())) {
        return sentence.trim();
      }
    }

    // 如果没找到，返回最接近的句子（包含关键词同义词）
    for (const syn of synonyms) {
      for (const sentence of sentences) {
        if (sentence.toLowerCase().includes(syn.toLowerCase())) {
          return sentence.trim();
        }
      }
    }

    // 返回空字符串或第一句
    return sentences.length > 0 ? sentences[0].trim() : '';
  }

  /**
   * 查找匹配的规则
   * @param report 影像报告
   * @returns 匹配的规则，未找到返回 undefined
   */
  private findMatchedRule(report: ImagingReport): ExamPartRule | undefined {
    // 防御性检查：确保必填字段存在
    if (!report.examPart && !report.reportText) {
      return undefined;
    }

    const rules = this.rulesManager.listRules();

    // 首先尝试精确匹配检查部位
    for (const rule of rules) {
      if (report.examPart && this.matchExamPart(report.examPart, rule.examPart)) {
        return rule;
      }
    }

    // 尝试从报告文本中推断检查部位
    for (const rule of rules) {
      if (report.reportText && this.matchExamPart(report.reportText, rule.examPart)) {
        return rule;
      }
    }

    // 尝试模糊匹配
    if (!report.examPart || !report.reportText) {
      return undefined;
    }
    const examPartLower = report.examPart.toLowerCase().replace(/\s+/g, '');
    const reportTextLower = report.reportText.toLowerCase();

    for (const rule of rules) {
      const ruleExamPartLower = rule.examPart.toLowerCase().replace(/\s+/g, '');
      if (
        examPartLower.includes(ruleExamPartLower) ||
        ruleExamPartLower.includes(examPartLower) ||
        reportTextLower.includes(ruleExamPartLower)
      ) {
        return rule;
      }
    }

    return undefined;
  }
}

/**
 * 创建检测器实例
 * @param rulesManager 规则管理器
 * @returns KeywordDetector 实例
 */
export function createKeywordDetector(rulesManager: RulesManager): KeywordDetector {
  return new KeywordDetector(rulesManager);
}
