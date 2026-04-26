/**
 * 数据加载器统一入口
 * 根据文件扩展名自动选择合适的加载器
 */

import * as path from 'path';
import * as fs from 'fs';
import { ImagingReport } from '../types';
import { CsvLoader, StreamLoadOptions } from './csv-loader';
import { JsonLoader } from './json-loader';
import { ExcelLoader } from './excel-loader';
import { Logger, getLogger } from '../utils/logger';

/**
 * 支持的文件格式
 */
export type FileFormat = 'csv' | 'json' | 'excel';

/**
 * 数据加载器接口
 */
export interface DataLoader {
  load(filePath: string): ImagingReport[];
}

/**
 * 数据加载器工厂类
 * 根据文件扩展名自动选择合适的加载器
 */
export class DataLoaderFactory {
  private csvLoader: CsvLoader;
  private jsonLoader: JsonLoader;
  private excelLoader: ExcelLoader;
  private logger: Logger;

  constructor(logger?: Logger) {
    this.csvLoader = new CsvLoader();
    this.jsonLoader = new JsonLoader();
    this.excelLoader = new ExcelLoader();
    this.logger = logger || getLogger();
  }

  /**
   * 根据文件路径检测文件格式
   * @param filePath 文件路径
   * @returns 文件格式
   */
  detectFormat(filePath: string): FileFormat {
    const ext = path.extname(filePath).toLowerCase();

    switch (ext) {
      case '.csv':
        return 'csv';
      case '.json':
        return 'json';
      case '.xlsx':
      case '.xls':
        return 'excel';
      default:
        // 尝试通过 MIME 类型或内容检测
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf-8').trim();
          // JSON 通常以 { 或 [ 开头
          if (content.startsWith('{') || content.startsWith('[')) {
            return 'json';
          }
          // CSV 通常以逗号分隔的第一行（表头）
          if (content.includes(',') && content.includes('\n')) {
            return 'csv';
          }
        }
        throw new Error(`无法识别的文件格式: ${ext}，支持的格式: .csv, .json, .xlsx, .xls`);
    }
  }

  /**
   * 设置 Logger 实例
   */
  setLogger(logger: Logger): void {
    this.logger = logger;
  }

  /**
   * 加载影像报告数据（自动检测格式）
   * @param filePath 文件路径
   * @returns 影像报告数组
   */
  load(filePath: string): ImagingReport[] {
    const format = this.detectFormat(filePath);
    const startTime = Date.now();

    this.logger.verbose(`开始加载文件: ${filePath} (格式: ${format})`);

    const reports = this.loadWithFormat(filePath, format);

    const elapsed = Date.now() - startTime;
    this.logger.verbose(`加载完成: ${reports.length} 条记录，耗时 ${elapsed}ms`);

    return reports;
  }

  /**
   * 使用指定格式加载数据
   * @param filePath 文件路径
   * @param format 文件格式
   * @returns 影像报告数组
   */
  loadWithFormat(filePath: string, format: FileFormat): ImagingReport[] {
    switch (format) {
      case 'csv':
        return this.csvLoader.load(filePath);
      case 'json':
        return this.jsonLoader.load(filePath);
      case 'excel':
        return this.excelLoader.load(filePath);
      default:
        throw new Error(`不支持的文件格式: ${format}`);
    }
  }

  /**
   * 流式加载大型数据文件（分批处理）
   * @param filePath 文件路径
   * @param options 流式加载选项
   * @returns 异步生成器，每次 yield 一批报告数组
   */
  async *loadStream(
    filePath: string,
    options: StreamLoadOptions = {}
  ): AsyncGenerator<ImagingReport[], void, unknown> {
    const format = this.detectFormat(filePath);

    if (format !== 'csv') {
      // 非 CSV 格式暂不支持流式加载，降级为普通加载
      this.logger.verbose(`格式 ${format} 不支持流式加载，降级为普通加载`);
      const reports = this.loadWithFormat(filePath, format);
      yield reports;
      return;
    }

    this.logger.verbose(`开始流式加载文件: ${filePath} (格式: ${format})`);

    const batchSize = options.batchSize || 1000;
    let totalLoaded = 0;

    for await (const batch of this.csvLoader.loadStream(filePath, {
      ...options,
      onProgress: (loaded, total) => {
        totalLoaded = loaded;
        options.onProgress?.(loaded, total);
      }
    })) {
      totalLoaded += batch.length;
      yield batch;
    }

    this.logger.verbose(`流式加载完成: 共加载 ${totalLoaded} 条记录`);
  }

  /**
   * 从标准输入读取数据
   * 通过检测文件扩展名或内容来确定格式
   * @returns 影像报告数组
   */
  loadFromStdin(): ImagingReport[] {
    // 尝试从环境变量或参数获取格式提示
    const formatHint = process.env['DATA_FORMAT'] as FileFormat | undefined;

    // 尝试异步读取 stdin
    let stdinContent: string;
    try {
      // 同步方式尝试读取（仅 Unix 有效）
      stdinContent = this.readStdinSync();
    } catch {
      stdinContent = '';
    }

    if (!stdinContent) {
      throw new Error('标准输入为空，无法加载数据');
    }

    // 如果有格式提示，直接使用
    if (formatHint && ['csv', 'json', 'excel'].includes(formatHint)) {
      return this.loadFromString(stdinContent, formatHint);
    }

    // 自动检测格式
    const trimmed = stdinContent.trim();

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return this.loadFromString(stdinContent, 'json');
    }

    if (trimmed.includes(',') && trimmed.includes('\n')) {
      return this.loadFromString(stdinContent, 'csv');
    }

    throw new Error('无法从标准输入检测数据格式，请设置 DATA_FORMAT 环境变量（csv/json/excel）');
  }

  /**
   * 从字符串内容加载数据
   * @param content 数据内容
   * @param format 数据格式
   * @returns 影像报告数组
   */
  private loadFromString(content: string, format: FileFormat): ImagingReport[] {
    // 创建临时文件
    const tmpDir = process.env['TMP'] || process.env['TEMP'] || '/tmp';
    const ext = format === 'csv' ? '.csv' : format === 'json' ? '.json' : '.xlsx';
    const tmpFile = path.join(tmpDir, `data-loader-stdin-${Date.now()}${ext}`);

    try {
      fs.writeFileSync(tmpFile, content, 'utf-8');
      return this.loadWithFormat(tmpFile, format);
    } finally {
      // 清理临时文件
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  }

  /**
   * 读取标准输入内容（异步）
   * @returns Promise<标准输入字符串>
   */
  private async readStdinAsync(): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      // 检查是否有数据通过管道传入
      if (process.stdin.isTTY) {
        reject(new Error('没有数据通过标准输入传递'));
        return;
      }

      let data = '';
      process.stdin.setEncoding('utf-8');

      process.stdin.on('data', (chunk: string) => {
        data += chunk;
      });

      process.stdin.on('end', () => {
        resolve(data);
      });

      process.stdin.on('error', (err) => {
        reject(err);
      });
    });
  }

  /**
   * 读取标准输入内容（同步后备，仅 Unix）
   * @returns 标准输入字符串或空
   */
  private readStdinSync(): string {
    try {
      const buffer: Buffer[] = [];
      const fd = fs.openSync('/dev/stdin', 'r');
      const stat = fs.fstatSync(fd);
      const chunkSize = stat.size > 0 ? stat.size : 4096;
      const chunk = Buffer.alloc(chunkSize);
      let bytesRead: number;

      while ((bytesRead = fs.readSync(fd, chunk, 0, chunkSize, null)) > 0) {
        buffer.push(chunk.slice(0, bytesRead));
      }

      fs.closeSync(fd);
      return Buffer.concat(buffer).toString('utf-8');
    } catch {
      return '';
    }
  }
}

/**
 * 默认数据加载器工厂实例（单例）
 */
export const defaultDataLoaderFactory = new DataLoaderFactory();

/**
 * 便捷函数：加载影像报告数据
 * @param filePath 文件路径
 * @returns 影像报告数组
 */
export function loadData(filePath: string): ImagingReport[] {
  return defaultDataLoaderFactory.load(filePath);
}

/**
 * 便捷函数：从标准输入加载数据
 * @returns 影像报告数组
 */
export function loadDataFromStdin(): ImagingReport[] {
  return defaultDataLoaderFactory.loadFromStdin();
}
