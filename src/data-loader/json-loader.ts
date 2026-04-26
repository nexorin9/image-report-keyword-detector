/**
 * JSON 格式影像报告数据加载器
 */

import * as fs from 'fs';
import { ImagingReport } from '../types';

/**
 * JSON 数据包装格式
 */
interface WrappedReports {
  reports?: ImagingReport[];
  data?: ImagingReport[];
  [key: string]: unknown;
}

/**
 * JSON 加载器类
 */
export class JsonLoader {
  /**
   * 从文件加载影像报告数据
   * @param filePath JSON 文件路径
   * @returns 影像报告数组
   */
  load(filePath: string): ImagingReport[] {
    if (!fs.existsSync(filePath)) {
      throw new Error(`JSON 文件不存在: ${filePath}`);
    }

    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
      throw new Error(`读取 JSON 文件失败: ${filePath}, ${error instanceof Error ? error.message : String(error)}`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      throw new Error(`JSON 解析失败: ${filePath}, ${error instanceof Error ? error.message : String(error)}`);
    }

    // 规范化数据格式
    const reports = this.normalizeData(parsed, filePath);

    if (!Array.isArray(reports)) {
      throw new Error(`JSON 数据格式不正确，应为数组或包含 reports/data 字段的对象: ${filePath}`);
    }

    if (reports.length === 0) {
      throw new Error(`JSON 文件中没有有效的影像报告数据: ${filePath}`);
    }

    // 验证每条记录的必填字段
    const validReports: ImagingReport[] = [];
    const requiredFields: (keyof ImagingReport)[] = ['reportId', 'examType', 'examPart', 'reportText'];

    for (let i = 0; i < reports.length; i++) {
      const report = reports[i];
      const missingFields = requiredFields.filter(field => {
        const value = report[field];
        return value === undefined || value === null || String(value).trim() === '';
      });

      if (missingFields.length > 0) {
        console.warn(`警告: 跳过第 ${i + 1} 条数据，缺少必填字段: ${missingFields.join(', ')}`);
        continue;
      }

      validReports.push(report);
    }

    if (validReports.length === 0) {
      throw new Error(`JSON 文件中没有有效的影像报告数据（所有记录都缺少必填字段）: ${filePath}`);
    }

    console.info(`成功加载 ${validReports.length} 条影像报告数据`);
    return validReports;
  }

  /**
   * 规范化数据格式，支持多种包装格式
   */
  private normalizeData(data: unknown, filePath: string): ImagingReport[] {
    // 直接是数组
    if (Array.isArray(data)) {
      return data as ImagingReport[];
    }

    // 是对象，尝试提取数组
    if (typeof data === 'object' && data !== null) {
      const wrapped = data as WrappedReports;

      // 尝试 { reports: [...] } 格式
      if (Array.isArray(wrapped.reports)) {
        return wrapped.reports;
      }

      // 尝试 { data: [...] } 格式
      if (Array.isArray(wrapped.data)) {
        return wrapped.data;
      }

      // 尝试从对象中查找第一个数组类型的属性
      for (const [key, value] of Object.entries(wrapped)) {
        if (Array.isArray(value) && value.length > 0) {
          // 检查是否是 ImagingReport 类型的数组
          if (this.isImagingReportArray(value)) {
            console.warn(`警告: 使用非标准格式 "${key}" 作为数据数组`);
            return value as ImagingReport[];
          }
        }
      }

      throw new Error(`JSON 格式不正确: ${filePath}，应包含 reports 或 data 数组字段`);
    }

    throw new Error(`JSON 数据类型不正确: ${filePath}，应为数组或对象`);
  }

  /**
   * 检查是否是 ImagingReport 类型的数组
   */
  private isImagingReportArray(arr: unknown[]): boolean {
    if (arr.length === 0) return true;

    const first = arr[0];
    if (typeof first !== 'object' || first === null) return false;

    const report = first as Record<string, unknown>;
    const requiredFields: (keyof ImagingReport)[] = ['reportId', 'examType', 'examPart', 'reportText'];

    return requiredFields.some(field => field in report);
  }
}

/**
 * 从标准输入读取 JSON 数据
 */
export function loadJsonFromStdin(): ImagingReport[] {
  return new JsonLoader().load('/dev/stdin');
}
