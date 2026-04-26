/**
 * Excel 格式影像报告数据加载器
 */

import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { ImagingReport } from '../types';

/**
 * CSV 表头别名映射（复用 csv-loader 的逻辑）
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
 * Excel 加载器类
 */
export class ExcelLoader {
  private headerMap: Map<string, keyof ImagingReport> = new Map();

  /**
   * 从文件加载影像报告数据
   * @param filePath Excel 文件路径（.xlsx 或 .xls）
   * @returns 影像报告数组
   */
  load(filePath: string): ImagingReport[] {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Excel 文件不存在: ${filePath}`);
    }

    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.xlsx' && ext !== '.xls') {
      throw new Error(`不支持的 Excel 文件格式: ${ext}，仅支持 .xlsx 和 .xls`);
    }

    // 读取 Excel 文件
    const workbook = XLSX.readFile(filePath, { cellDates: true });

    // 获取第一个工作表
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new Error(`Excel 文件中没有找到工作表: ${filePath}`);
    }

    const worksheet = workbook.Sheets[sheetName];

    // 转换为 JSON
    const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

    if (jsonData.length < 1) {
      throw new Error(`Excel 文件中没有数据: ${filePath}`);
    }

    // 获取表头（第一行）
    const headers = Object.keys(jsonData[0]);
    this.headerMap = this.headerAutoDetect(headers);

    // 检查必填字段是否都已映射
    const mappedFields = Array.from(this.headerMap.values());
    const missingRequired = REQUIRED_FIELDS.filter(field => !mappedFields.includes(field));
    if (missingRequired.length > 0) {
      console.warn(`警告: Excel 缺少必填字段映射: ${missingRequired.join(', ')}`);
    }

    // 解析数据行
    const reports: ImagingReport[] = [];
    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i];

      try {
        const report = this.mapRowToReport(row, i + 2); // +2 因为Excel行号从1开始，且有表头行

        // 验证必填字段
        if (this.validateReport(report, i + 2)) {
          reports.push(report);
        }
      } catch (error) {
        console.warn(`警告: 跳过第 ${i + 2} 行数据，解析错误: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (reports.length === 0) {
      throw new Error('Excel 文件中没有有效的影像报告数据');
    }

    console.info(`成功加载 ${reports.length} 条影像报告数据（来自 ${sheetName}）`);
    return reports;
  }

  /**
   * 自动检测并映射表头
   * @param headers 表头数组
   * @returns 表头映射
   */
  private headerAutoDetect(headers: string[]): Map<string, keyof ImagingReport> {
    const headerMap = new Map<string, keyof ImagingReport>();

    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      const normalizedHeader = this.normalizeHeaderKey(header);

      // 直接匹配
      if (HEADER_ALIASES[normalizedHeader]) {
        headerMap.set(header, HEADER_ALIASES[normalizedHeader]);
        continue;
      }

      // 模糊匹配：检查是否包含某个别名关键词
      for (const [alias, field] of Object.entries(HEADER_ALIASES)) {
        if (normalizedHeader.includes(alias) || alias.includes(normalizedHeader)) {
          headerMap.set(header, field);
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
    return String(key)
      .replace(/[\s\-_()（）【】[\]]/g, '')
      .toLowerCase();
  }

  /**
   * 将 Excel 行映射为 ImagingReport 对象
   */
  private mapRowToReport(row: Record<string, unknown>, lineNumber: number): ImagingReport {
    const report: Record<string, unknown> = {};

    for (const [header, value] of Object.entries(row)) {
      const mappedField = this.headerMap.get(header);

      if (mappedField && value !== undefined && value !== '' && String(value).trim() !== '') {
        // 类型转换
        if (mappedField === 'reportDate') {
          // 处理日期：Excel可能返回Date对象或字符串
          if (value instanceof Date) {
            report[mappedField] = value.toISOString().split('T')[0];
          } else {
            report[mappedField] = String(value);
          }
        } else {
          report[mappedField] = String(value);
        }
      }
    }

    return report as unknown as ImagingReport;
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
 * 从标准输入读取 Excel 数据（通过管道输入文件路径）
 */
export function loadFromStdin(): ImagingReport[] {
  // Excel 加载器不支持从 stdin 直接读取，需要文件路径
  throw new Error('Excel 加载器不支持从标准输入读取，请提供文件路径');
}
