/**
 * CSV 数据加载器单元测试
 */

import * as path from 'path';
import { CsvLoader } from '../src/data-loader/csv-loader';
import { ImagingReport } from '../src/types';

describe('CsvLoader', () => {
  const fixturesDir = path.join(__dirname, 'fixtures');
  let loader: CsvLoader;

  beforeEach(() => {
    loader = new CsvLoader();
  });

  describe('load', () => {
    it('should load CSV file with standard headers', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');
      const reports = loader.load(filePath);

      expect(reports).toBeDefined();
      expect(Array.isArray(reports)).toBe(true);
      expect(reports.length).toBeGreaterThan(0);
    });

    it('should correctly parse report fields', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');
      const reports = loader.load(filePath);

      const firstReport = reports[0];
      expect(firstReport.reportId).toBe('R001');
      expect(firstReport.patientId).toBe('P001');
      expect(firstReport.examType).toBe('CT');
      expect(firstReport.examPart).toBe('胸部CT');
      expect(firstReport.reportText).toContain('双肺野清晰');
      expect(firstReport.reportDate).toBe('2024-01-15');
      expect(firstReport.reporter).toBe('张医生');
    });

    it('should load CSV file with Chinese headers', () => {
      const filePath = path.join(fixturesDir, 'sample-reports-chinese-headers.csv');
      const reports = loader.load(filePath);

      expect(reports).toBeDefined();
      expect(reports.length).toBe(2);
      expect(reports[0].reportId).toBe('R001');
      expect(reports[0].examPart).toBe('胸部CT');
    });

    it('should skip rows with missing required fields', () => {
      const filePath = path.join(fixturesDir, 'missing-required-fields.csv');

      // 这个文件有4行数据，但只有2行是完整的
      const reports = loader.load(filePath);

      // 应该只加载有效的记录
      expect(reports.length).toBeGreaterThan(0);
      // 所有返回的记录都应有完整的必填字段
      reports.forEach(report => {
        expect(report.reportId).toBeDefined();
        expect(report.examType).toBeDefined();
        expect(report.examPart).toBeDefined();
        expect(report.reportText).toBeDefined();
      });
    });

    it('should handle quoted CSV values with commas', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');
      const reports = loader.load(filePath);

      // 验证包含逗号的值被正确解析
      const reportWithComma = reports.find(r => r.reportText.includes('，'));
      expect(reportWithComma).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should throw error when file does not exist', () => {
      const nonExistentPath = path.join(fixturesDir, 'non-existent-file.csv');

      expect(() => loader.load(nonExistentPath)).toThrow(/CSV 文件不存在/);
    });

    it('should throw error when CSV file is empty', () => {
      const emptyFilePath = path.join(fixturesDir, 'empty.csv');

      // Create an empty file for this test
      const fs = require('fs');
      fs.writeFileSync(emptyFilePath, '');

      expect(() => loader.load(emptyFilePath)).toThrow(/CSV 文件内容不足/);

      // Clean up
      fs.unlinkSync(emptyFilePath);
    });

    it('should throw error when CSV has only headers no data', () => {
      const headerOnlyPath = path.join(fixturesDir, 'header-only.csv');

      const fs = require('fs');
      fs.writeFileSync(headerOnlyPath, 'reportId,examType,examPart,reportText\n');

      expect(() => loader.load(headerOnlyPath)).toThrow(/CSV 文件内容不足/);

      // Clean up
      fs.unlinkSync(headerOnlyPath);
    });
  });

  describe('header auto-detection', () => {
    it('should handle alternate header names', () => {
      // 创建一个使用别名的 CSV 文件
      const fs = require('fs');
      const alternateHeadersPath = path.join(fixturesDir, 'alternate-headers.csv');

      fs.writeFileSync(alternateHeadersPath, 'id,pid,检查类型,部位,content\nR001,P001,CT,胸部CT,双肺野清晰。');

      const reports = loader.load(alternateHeadersPath);

      expect(reports.length).toBe(1);
      expect(reports[0].reportId).toBe('R001');
      expect(reports[0].patientId).toBe('P001');
      expect(reports[0].examPart).toBe('胸部CT');

      // Clean up
      fs.unlinkSync(alternateHeadersPath);
    });
  });
});