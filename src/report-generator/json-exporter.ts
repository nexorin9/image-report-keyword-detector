/**
 * JSON 报告导出器
 * 将检测结果导出为 JSON 格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { DetectionResult } from '../types';

/**
 * JSON 导出器类
 */
export class JsonExporter {
  /**
   * 导出检测结果 JSON
   * @param result 检测结果
   * @param outputPath 输出文件路径
   */
  public exportResultJSON(result: DetectionResult, outputPath: string): void {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const jsonContent = JSON.stringify(result, null, 2);
    fs.writeFileSync(outputPath, jsonContent, 'utf-8');
  }
}

// 创建并导出单例
let jsonExporterInstance: JsonExporter | null = null;

export function getJsonExporter(): JsonExporter {
  if (!jsonExporterInstance) {
    jsonExporterInstance = new JsonExporter();
  }
  return jsonExporterInstance;
}

export function exportResultJSON(result: DetectionResult, outputPath: string): void {
  getJsonExporter().exportResultJSON(result, outputPath);
}