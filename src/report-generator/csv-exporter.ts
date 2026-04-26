/**
 * CSV 报告导出器
 * 将检测结果导出为 CSV 格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { DetectionResult, KeywordOmission } from '../types';

/**
 * CSV 导出器类
 */
export class CsvExporter {
  /**
   * 导出可疑报告清单 CSV
   * @param result 检测结果
   * @param outputPath 输出文件路径
   */
  public exportOmissionsCSV(result: DetectionResult, outputPath: string): void {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const header = 'reportId,examPart,missingKeyword,context,patientId,reportDate';
    const rows = result.omissions.map((o) =>
      [
        this.escapeCsvField(o.reportId),
        this.escapeCsvField(o.examPart),
        this.escapeCsvField(o.missingKeyword),
        this.escapeCsvField(o.context),
        this.escapeCsvField(o.patientId || ''),
        this.escapeCsvField(o.reportDate || ''),
      ].join(',')
    );

    const csvContent = [header, ...rows].join('\n');
    fs.writeFileSync(outputPath, csvContent, 'utf-8');
  }

  /**
   * 导出汇总统计 CSV
   * @param result 检测结果
   * @param outputPath 输出文件路径
   */
  public exportSummaryCSV(result: DetectionResult, outputPath: string): void {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const header = 'examPart,totalReports,omissionCount,omissionRate';
    const rows = result.byExamPart.map((ep) =>
      [
        this.escapeCsvField(ep.examPart),
        ep.totalReports.toString(),
        ep.omissionCount.toString(),
        ep.omissionRate.toFixed(2) + '%',
      ].join(',')
    );

    const csvContent = [header, ...rows].join('\n');
    fs.writeFileSync(outputPath, csvContent, 'utf-8');
  }

  /**
   * 转义 CSV 字段
   * - 包含逗号、引号或换行符的字段用双引号包裹
   * - 双引号用两个双引号转义
   * @param field 字段值
   * @returns 转义后的字段值
   */
  private escapeCsvField(field: string): string {
    if (!field) return '';

    // 如果字段包含逗号、引号或换行符，需要用双引号包裹
    if (field.includes(',') || field.includes('"') || field.includes('\n') || field.includes('\r')) {
      // 双引号用两个双引号转义
      const escaped = field.replace(/"/g, '""');
      return `"${escaped}"`;
    }

    return field;
  }
}

// 创建并导出单例
let csvExporterInstance: CsvExporter | null = null;

export function getCsvExporter(): CsvExporter {
  if (!csvExporterInstance) {
    csvExporterInstance = new CsvExporter();
  }
  return csvExporterInstance;
}

export function exportOmissionsCSV(result: DetectionResult, outputPath: string): void {
  getCsvExporter().exportOmissionsCSV(result, outputPath);
}

export function exportSummaryCSV(result: DetectionResult, outputPath: string): void {
  getCsvExporter().exportSummaryCSV(result, outputPath);
}