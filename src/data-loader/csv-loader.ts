/**
 * CSV 格式影像报告数据加载器
 */

import * as fs from 'fs';
import * as readline from 'readline';
import { ImagingReport } from '../types';

/**
 * 流式加载选项
 */
export interface StreamLoadOptions {
  /** 批处理大小 */
  batchSize?: number;
  /** 进度回调 */
  onProgress?: (loaded: number, total?: number) => void;
  /** 总行数估计（用于进度显示） */
  estimatedTotal?: number;
}

/**
 * CSV 表头别名映射
 */
const HEADER_ALIASES: Record<string, keyof ImagingReport> = {
  // reportId 别名
  reportid: 'reportId',
  report_id: 'reportId',
  '报告ID': 'reportId',
  '报告id': 'reportId',
  '报告编号': 'reportId',
  id: 'reportId',
  // patientId 别名
  patientid: 'patientId',
  patient_id: 'patientId',
  '患者ID': 'patientId',
  '患者id': 'patientId',
  '患者编号': 'patientId',
  pid: 'patientId',
  // examType 别名
  examtype: 'examType',
  exam_type: 'examType',
  '检查类型': 'examType',
  '检查项目': 'examType',
  type: 'examType',
  modality: 'examType',
  // examPart 别名
  exampart: 'examPart',
  exam_part: 'examPart',
  '检查部位': 'examPart',
  '部位': 'examPart',
  part: 'examPart',
  region: 'examPart',
  // reportText 别名
  reporttext: 'reportText',
  report_text: 'reportText',
  '报告内容': 'reportText',
  '报告文本': 'reportText',
  '报告正文': 'reportText',
  content: 'reportText',
  text: 'reportText',
  description: 'reportText',
  // reportDate 别名
  reportdate: 'reportDate',
  report_date: 'reportDate',
  '报告日期': 'reportDate',
  date: 'reportDate',
  examdate: 'reportDate',
  exam_date: 'reportDate',
  // reporter 别名
  reporter: 'reporter',
  '报告医生': 'reporter',
  '报告人': 'reporter',
  '医生': 'reporter',
  doctor: 'reporter',
  physician: 'reporter',
};

/**
 * 必填字段列表
 */
const REQUIRED_FIELDS: (keyof ImagingReport)[] = ['reportId', 'examType', 'examPart', 'reportText'];

/**
 * CSV 加载器类
 */
export class CsvLoader {
  private headerMap: Map<string, keyof ImagingReport> = new Map();

  /**
   * 从文件加载影像报告数据
   * @param filePath CSV 文件路径
   * @returns 影像报告数组
   */
  load(filePath: string): ImagingReport[] {
    if (!fs.existsSync(filePath)) {
      throw new Error(`CSV 文件不存在: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');

    if (lines.length < 2) {
      throw new Error(`CSV 文件内容不足（需要表头和至少一行数据）: ${filePath}`);
    }

    // 解析表头
    const headers = this.parseCSVLine(lines[0]);
    this.headerMap = this.headerAutoDetect(headers);

    // 检查必填字段是否都已映射
    const mappedFields = Array.from(this.headerMap.values());
    const missingRequired = REQUIRED_FIELDS.filter(field => !mappedFields.includes(field));
    if (missingRequired.length > 0) {
      console.warn(`警告: CSV 缺少必填字段映射: ${missingRequired.join(', ')}`);
    }

    // 解析数据行
    const reports: ImagingReport[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      try {
        const values = this.parseCSVLine(line);
        const report = this.mapToReport(headers, values, i + 1);

        // 验证必填字段
        if (this.validateReport(report, i + 1)) {
          reports.push(report);
        }
      } catch (error) {
        console.warn(`警告: 跳过第 ${i + 1} 行数据，解析错误: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (reports.length === 0) {
      throw new Error('CSV 文件中没有有效的影像报告数据');
    }

    console.info(`成功加载 ${reports.length} 条影像报告数据`);
    return reports;
  }

  /**
   * 流式加载大型 CSV 文件（分批处理）
   * @param filePath CSV 文件路径
   * @param options 流式加载选项
   * @returns 生成器函数，每次 yield 一批报告
   */
  async *loadStream(
    filePath: string,
    options: StreamLoadOptions = {}
  ): AsyncGenerator<ImagingReport[], void, unknown> {
    const { batchSize = 1000, onProgress, estimatedTotal } = options;

    if (!fs.existsSync(filePath)) {
      throw new Error(`CSV 文件不存在: ${filePath}`);
    }

    // 首先读取第一行获取表头
    const fileStream = fs.createReadStream(filePath, { encoding: 'utf-8' });
    const rl = readline.createInterface({ input: fileStream });

    let headerLine: string | undefined;
    let totalLines = 0;

    // 获取总行数用于进度显示
    await new Promise<void>((resolve, reject) => {
      const countStream = fs.createReadStream(filePath, { encoding: 'utf-8' });
      let lineCount = 0;
      countStream.on('data', (chunk: string | Buffer) => {
        const chunkStr = typeof chunk === 'string' ? chunk : chunk.toString('utf-8');
        lineCount += (chunkStr.match(/\n/g) || []).length;
      });
      countStream.on('end', () => {
        totalLines = lineCount;
        resolve();
      });
      countStream.on('error', reject);
    });

    const headers: string[] = [];
    this.headerMap = new Map();

    let lineNumber = 0;
    let batch: ImagingReport[] = [];

    for await (const line of rl) {
      lineNumber++;

      if (lineNumber === 1) {
        // 表头行
        headerLine = line;
        headers.push(...this.parseCSVLine(line));
        this.headerMap = this.headerAutoDetect(headers);

        // 检查必填字段
        const mappedFields = Array.from(this.headerMap.values());
        const missingRequired = REQUIRED_FIELDS.filter(field => !mappedFields.includes(field));
        if (missingRequired.length > 0) {
          console.warn(`警告: CSV 缺少必填字段映射: ${missingRequired.join(', ')}`);
        }
        continue;
      }

      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      try {
        const values = this.parseCSVLine(trimmedLine);
        const report = this.mapToReport(headers, values, lineNumber);

        if (this.validateReport(report, lineNumber)) {
          batch.push(report);

          if (batch.length >= batchSize) {
            onProgress?.(lineNumber - 1, totalLines);
            yield batch;
            batch = [];
          }
        }
      } catch (error) {
        console.warn(`警告: 跳过第 ${lineNumber} 行数据，解析错误: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // 处理最后一批
    if (batch.length > 0) {
      onProgress?.(lineNumber, totalLines);
      yield batch;
    }

    fileStream.close();
  }

  /**
   * 估算文件行数（快速方法，用于进度显示）
   */
  estimateLineCount(filePath: string): number {
    const stat = fs.statSync(filePath);
    // 假设平均每行约 200 字节
    return Math.ceil(stat.size / 200);
  }

  /**
   * 自动检测并映射表头
   * @param headers 表头数组
   * @returns 表头映射
   */
  private headerAutoDetect(headers: string[]): Map<string, keyof ImagingReport> {
    const headerMap = new Map<string, keyof ImagingReport>();

    for (let i = 0; i < headers.length; i++) {
      const header = headers[i].trim().toLowerCase();
      const normalizedHeader = this.normalizeHeaderKey(header);

      // 直接匹配
      if (HEADER_ALIASES[normalizedHeader]) {
        headerMap.set(headers[i], HEADER_ALIASES[normalizedHeader]);
        continue;
      }

      // 模糊匹配：检查是否包含某个别名关键词
      for (const [alias, field] of Object.entries(HEADER_ALIASES)) {
        if (normalizedHeader.includes(alias) || alias.includes(normalizedHeader)) {
          headerMap.set(headers[i], field);
          break;
        }
      }
    }

    return headerMap;
  }

  /**
   * 标准化表头键名
   */
  private normalizeHeaderKey(key: string): string {
    return key
      .replace(/[\s\-_()（）【】[\]]/g, '')
      .toLowerCase();
  }

  /**
   * 解析 CSV 行（处理引号包围的值）
   */
  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // 转义引号
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result;
  }

  /**
   * 将 CSV 行映射为 ImagingReport 对象
   */
  private mapToReport(headers: string[], values: string[], lineNumber: number): ImagingReport {
    const report: Partial<ImagingReport> = {};

    for (let i = 0; i < headers.length && i < values.length; i++) {
      const header = headers[i];
      const value = values[i];
      const mappedField = this.headerMap.get(header);

      if (mappedField && value !== undefined && value !== '') {
        (report as Record<string, unknown>)[mappedField] = value;
      }
    }

    // 类型转换
    if (report.reportDate) {
      // 确保日期格式一致
      report.reportDate = String(report.reportDate);
    }

    return report as ImagingReport;
  }

  /**
   * 验证报告对象的必填字段
   */
  private validateReport(report: ImagingReport, lineNumber: number): boolean {
    const missingFields: string[] = [];

    for (const field of REQUIRED_FIELDS) {
      const value = report[field];
      if (value === undefined || value === null || String(value).trim() === '') {
        missingFields.push(field);
      }
    }

    if (missingFields.length > 0) {
      console.warn(
        `警告: 跳过第 ${lineNumber} 行数据，缺少必填字段: ${missingFields.join(', ')}`
      );
      return false;
    }

    return true;
  }
}

/**
 * 从标准输入读取 CSV 数据
 */
export function loadFromStdin(): ImagingReport[] {
  return new CsvLoader().load('/dev/stdin');
}
