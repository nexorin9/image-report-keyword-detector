/**
 * 端到端集成测试：完整检测流程
 * 测试 CLI detect 命令的完整执行流程
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const CLI_PATH = path.join(__dirname, '..', 'dist', 'cli.js');
const SAMPLE_DATA_PATH = path.join(__dirname, '..', 'data', 'sample-reports.csv');
const TEST_OUTPUT_DIR = path.join(__dirname, '..', 'tmp', 'e2e-test-output');

// Helper function to run CLI command
function runCli(args: string[]): { stdout: string; stderr: string; status: number } {
  const cmd = `node ${CLI_PATH} ${args.join(' ')}`;
  try {
    const stdout = execSync(cmd, { encoding: 'utf-8' });
    return { stdout, stderr: '', status: 0 };
  } catch (error: any) {
    return {
      stdout: error.stdout ? error.stdout.toString() : '',
      stderr: error.stderr ? error.stderr.toString() : '',
      status: error.status || 1,
    };
  }
}

// Helper function to clean up test output directory
function cleanupOutputDir() {
  if (fs.existsSync(TEST_OUTPUT_DIR)) {
    fs.rmSync(TEST_OUTPUT_DIR, { recursive: true, force: true });
  }
}

describe('E2E: 完整检测流程', () => {
  beforeAll(() => {
    // 清理之前的测试输出
    cleanupOutputDir();
  });

  afterAll(() => {
    // 测试结束后清理
    cleanupOutputDir();
  });

  describe('detect 命令 - format=both (HTML + CSV + JSON)', () => {
    let stdout: string;
    let stderr: string;
    let status: number;

    beforeAll(() => {
      const result = runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', TEST_OUTPUT_DIR,
        '--format', 'both',
      ]);
      stdout = result.stdout;
      stderr = result.stderr;
      status = result.status;
    });

    it('命令执行成功', () => {
      expect(status).toBe(0);
    });

    it('输出包含检测摘要信息', () => {
      expect(stdout).toContain('总报告数');
      expect(stdout).toContain('缺失描述词');
      expect(stdout).toContain('总体缺失率');
    });

    it('HTML 报告文件存在且非空', () => {
      const htmlPath = path.join(TEST_OUTPUT_DIR, 'detection-report.html');
      expect(fs.existsSync(htmlPath)).toBe(true);

      const content = fs.readFileSync(htmlPath, 'utf-8');
      expect(content.length).toBeGreaterThan(1000); // HTML 应有合理大小

      // 验证 HTML 结构
      expect(content).toContain('<!DOCTYPE html>');
      expect(content).toContain('<html');
      expect(content).toContain('</html>');
    });

    it('CSV 缺失清单文件存在且包含数据', () => {
      const csvPath = path.join(TEST_OUTPUT_DIR, 'omissions.csv');
      expect(fs.existsSync(csvPath)).toBe(true);

      const content = fs.readFileSync(csvPath, 'utf-8');
      expect(content.length).toBeGreaterThan(10);

      // 验证 CSV 表头
      expect(content).toContain('reportId');
      expect(content).toContain('examPart');
      expect(content).toContain('missingKeyword');

      // 验证 CSV 有数据行（表头后至少有一行）
      const lines = content.trim().split('\n');
      expect(lines.length).toBeGreaterThan(1);
    });

    it('CSV 汇总文件存在且包含数据', () => {
      const csvPath = path.join(TEST_OUTPUT_DIR, 'summary.csv');
      expect(fs.existsSync(csvPath)).toBe(true);

      const content = fs.readFileSync(csvPath, 'utf-8');
      expect(content.length).toBeGreaterThan(10);

      // 验证 CSV 表头
      expect(content).toContain('examPart');
      expect(content).toContain('totalReports');
      expect(content).toContain('omissionCount');
      expect(content).toContain('omissionRate');

      // 验证 CSV 有数据行
      const lines = content.trim().split('\n');
      expect(lines.length).toBeGreaterThan(1);
    });

    it('JSON 结果文件存在且是有效 JSON', () => {
      const jsonPath = path.join(TEST_OUTPUT_DIR, 'detection-result.json');
      expect(fs.existsSync(jsonPath)).toBe(true);

      const content = fs.readFileSync(jsonPath, 'utf-8');
      expect(content.length).toBeGreaterThan(10);

      // 验证是有效 JSON
      expect(() => JSON.parse(content)).not.toThrow();

      // 验证 JSON 结构
      const result = JSON.parse(content);
      expect(result).toHaveProperty('totalReports');
      expect(result).toHaveProperty('omissions');
      expect(result).toHaveProperty('omissionRate');
      expect(result).toHaveProperty('byExamPart');
      expect(Array.isArray(result.omissions)).toBe(true);
      expect(Array.isArray(result.byExamPart)).toBe(true);
    });

    it('HTML 报告中包含关键数据', () => {
      const htmlPath = path.join(TEST_OUTPUT_DIR, 'detection-report.html');
      const content = fs.readFileSync(htmlPath, 'utf-8');

      // HTML 应包含 ECharts 图表容器
      expect(content).toContain('echarts');

      // 应包含数据统计相关元素
      expect(content.includes('总报告数') || content.includes('Total Reports')).toBe(true);

      // 应包含图表标题
      expect(content.includes('缺失率') || content.includes('Omission')).toBe(true);
    });
  });

  describe('detect 命令 - format=csv', () => {
    const csvOutputDir = path.join(TEST_OUTPUT_DIR, 'csv-only');

    beforeAll(() => {
      cleanupOutputDir();
      runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', csvOutputDir,
        '--format', 'csv',
      ]);
    });

    it('只生成 CSV 文件，不生成 HTML', () => {
      const htmlPath = path.join(csvOutputDir, 'detection-report.html');
      const csvPath = path.join(csvOutputDir, 'omissions.csv');

      expect(fs.existsSync(csvPath)).toBe(true);
      // HTML 不应存在
      expect(fs.existsSync(htmlPath)).toBe(false);
    });

    it('CSV 文件内容正确', () => {
      const csvPath = path.join(csvOutputDir, 'omissions.csv');
      const content = fs.readFileSync(csvPath, 'utf-8');

      expect(content).toContain('reportId');
      expect(content).toContain('examPart');
      expect(content).toContain('missingKeyword');
    });
  });

  describe('detect 命令 - format=json', () => {
    const jsonOutputDir = path.join(TEST_OUTPUT_DIR, 'json-only');

    beforeAll(() => {
      cleanupOutputDir();
      runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', jsonOutputDir,
        '--format', 'json',
      ]);
    });

    it('只生成 JSON 文件，不生成 HTML 和 CSV', () => {
      const jsonPath = path.join(jsonOutputDir, 'detection-result.json');
      const htmlPath = path.join(jsonOutputDir, 'detection-report.html');
      const csvPath = path.join(jsonOutputDir, 'omissions.csv');

      expect(fs.existsSync(jsonPath)).toBe(true);
      expect(fs.existsSync(htmlPath)).toBe(false);
      expect(fs.existsSync(csvPath)).toBe(false);
    });

    it('JSON 文件内容正确', () => {
      const jsonPath = path.join(jsonOutputDir, 'detection-result.json');
      const content = fs.readFileSync(jsonPath, 'utf-8');
      const result = JSON.parse(content);

      expect(result).toHaveProperty('totalReports');
      expect(result).toHaveProperty('omissions');
      expect(result).toHaveProperty('omissionRate');
      expect(result).toHaveProperty('byExamPart');
    });
  });

  describe('detect 命令 - format=html', () => {
    const htmlOutputDir = path.join(TEST_OUTPUT_DIR, 'html-only');

    beforeAll(() => {
      cleanupOutputDir();
      runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', htmlOutputDir,
        '--format', 'html',
      ]);
    });

    it('只生成 HTML 文件，不生成 CSV', () => {
      const htmlPath = path.join(htmlOutputDir, 'detection-report.html');
      const csvPath = path.join(htmlOutputDir, 'omissions.csv');

      expect(fs.existsSync(htmlPath)).toBe(true);
      expect(fs.existsSync(csvPath)).toBe(false);
    });

    it('HTML 文件是完整的 HTML 文档', () => {
      const htmlPath = path.join(htmlOutputDir, 'detection-report.html');
      const content = fs.readFileSync(htmlPath, 'utf-8');

      expect(content).toContain('<!DOCTYPE html>');
      expect(content).toContain('<head>');
      expect(content).toContain('</head>');
      expect(content).toContain('<body>');
      expect(content).toContain('</body>');
    });
  });

  describe('detect 命令 - 错误处理', () => {
    it('输入文件不存在时返回错误', () => {
      const result = runCli([
        'detect',
        '/nonexistent/file.csv',
        '--output', TEST_OUTPUT_DIR,
      ]);

      expect(result.status).not.toBe(0);
    });

    it('缺少输入文件参数时返回错误', () => {
      const result = runCli([
        'detect',
        '--output', TEST_OUTPUT_DIR,
      ]);

      // commander 会显示错误并退出
      expect(result.stderr).toContain('error');
    });
  });

  describe('增量检测模式 (--since)', () => {
    const cacheOutputDir = path.join(TEST_OUTPUT_DIR, 'cache-test');

    beforeAll(() => {
      cleanupOutputDir();
      // 第一次运行
      runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', cacheOutputDir,
        '--format', 'csv',
      ]);
    });

    it('第二次运行使用增量检测', () => {
      // 第二次运行同一文件，使用 --since 参数触发增量检测
      const result = runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', cacheOutputDir,
        '--format', 'csv',
        '--since', '2020-01-01',
      ]);

      expect(result.status).toBe(0);
      // 输出应包含缓存相关信息
      expect(result.stdout.includes('增量检测模式') || result.stdout.includes('缓存命中')).toBe(true);
    });
  });

  describe('verbose 模式', () => {
    it('--verbose 显示详细处理信息', () => {
      cleanupOutputDir();
      const result = runCli([
        'detect',
        SAMPLE_DATA_PATH,
        '--output', TEST_OUTPUT_DIR,
        '--verbose',
      ]);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('开始检测');
      expect(result.stdout).toContain('已加载');
    });
  });
});
