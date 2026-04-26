/**
 * JSON 数据加载器单元测试
 */

import * as path from 'path';
import { JsonLoader } from '../src/data-loader/json-loader';
import { ImagingReport } from '../src/types';

describe('JsonLoader', () => {
  const fixturesDir = path.join(__dirname, 'fixtures');
  let loader: JsonLoader;

  beforeEach(() => {
    loader = new JsonLoader();
  });

  describe('load', () => {
    it('should load JSON file with direct array format', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.json');
      const reports = loader.load(filePath);

      expect(reports).toBeDefined();
      expect(Array.isArray(reports)).toBe(true);
      expect(reports.length).toBeGreaterThan(0);
    });

    it('should correctly parse report fields from array format', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.json');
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

    it('should load JSON file with "reports" wrapper', () => {
      const filePath = path.join(fixturesDir, 'sample-reports-wrapped.json');
      const reports = loader.load(filePath);

      expect(reports).toBeDefined();
      expect(reports.length).toBe(2);
      expect(reports[0].reportId).toBe('R001');
    });

    it('should load JSON file with "data" wrapper', () => {
      const filePath = path.join(fixturesDir, 'sample-reports-data-key.json');
      const reports = loader.load(filePath);

      expect(reports).toBeDefined();
      expect(reports.length).toBe(2);
      expect(reports[0].reportId).toBe('R001');
    });

    it('should skip records with missing required fields', () => {
      const fs = require('fs');
      const mixedFilePath = path.join(fixturesDir, 'mixed-valid-invalid.json');

      // Create a file with some valid and some invalid records
      const content = JSON.stringify([
        { reportId: 'R001', examType: 'CT', examPart: '胸部CT', reportText: '双肺野清晰' },
        { reportId: 'R002', examType: 'CT', examPart: '', reportText: '右肺结节' }, // missing examPart
        { reportId: 'R003', examType: 'CT', examPart: '胸部CT', reportText: '左肺清晰' },
        { reportId: '', examType: 'CT', examPart: '胸部CT', reportText: '右肺清晰' }, // missing reportId
      ]);

      fs.writeFileSync(mixedFilePath, content);

      const reports = loader.load(mixedFilePath);

      // Should only have valid records
      expect(reports.length).toBeGreaterThan(0);
      expect(reports.length).toBeLessThan(4);
      reports.forEach(report => {
        expect(report.reportId).toBeTruthy();
        expect(report.examPart).toBeTruthy();
      });

      // Clean up
      fs.unlinkSync(mixedFilePath);
    });
  });

  describe('error handling', () => {
    it('should throw error when file does not exist', () => {
      const nonExistentPath = path.join(fixturesDir, 'non-existent-file.json');

      expect(() => loader.load(nonExistentPath)).toThrow(/JSON 文件不存在/);
    });

    it('should throw error when JSON is empty array', () => {
      const filePath = path.join(fixturesDir, 'invalid-empty.json');

      expect(() => loader.load(filePath)).toThrow(/JSON 文件中没有有效的影像报告数据/);
    });

    it('should throw error when JSON is not an array or wrapped object', () => {
      const filePath = path.join(fixturesDir, 'invalid-not-an-array.json');

      expect(() => loader.load(filePath)).toThrow(/JSON 格式不正确/);
    });

    it('should throw error when JSON file is invalid', () => {
      const fs = require('fs');
      const invalidJsonPath = path.join(fixturesDir, 'invalid-json.json');

      fs.writeFileSync(invalidJsonPath, '{ invalid json content }');

      expect(() => loader.load(invalidJsonPath)).toThrow(/JSON 解析失败/);

      // Clean up
      fs.unlinkSync(invalidJsonPath);
    });

    it('should throw error when all records are missing required fields', () => {
      const fs = require('fs');
      const allInvalidPath = path.join(fixturesDir, 'all-invalid.json');

      const content = JSON.stringify([
        { reportId: '', examType: 'CT', examPart: '胸部CT', reportText: 'text' },
        { reportId: 'R001', examType: '', examPart: '胸部CT', reportText: 'text' },
      ]);

      fs.writeFileSync(allInvalidPath, content);

      expect(() => loader.load(allInvalidPath)).toThrow(/JSON 文件中没有有效的影像报告数据/);

      // Clean up
      fs.unlinkSync(allInvalidPath);
    });
  });

  describe('normalizeData', () => {
    it('should handle direct array format', () => {
      const data = [
        { reportId: 'R001', examType: 'CT', examPart: '胸部CT', reportText: 'test' },
        { reportId: 'R002', examType: 'CT', examPart: '胸部CT', reportText: 'test2' },
      ];

      // Access private method through any
      const reports = (loader as any).normalizeData(data, 'test.json');

      expect(reports.length).toBe(2);
    });

    it('should handle wrapped format with reports key', () => {
      const data = {
        reports: [
          { reportId: 'R001', examType: 'CT', examPart: '胸部CT', reportText: 'test' },
        ],
      };

      const reports = (loader as any).normalizeData(data, 'test.json');

      expect(reports.length).toBe(1);
    });

    it('should handle wrapped format with data key', () => {
      const data = {
        data: [
          { reportId: 'R001', examType: 'CT', examPart: '胸部CT', reportText: 'test' },
        ],
      };

      const reports = (loader as any).normalizeData(data, 'test.json');

      expect(reports.length).toBe(1);
    });

    it('should throw error for invalid data type', () => {
      expect(() => (loader as any).normalizeData('string', 'test.json')).toThrow(/JSON 数据类型不正确/);
    });

    it('should throw error for object without reports or data array', () => {
      const data = { total: 100, page: 1 };

      expect(() => (loader as any).normalizeData(data, 'test.json')).toThrow(/JSON 格式不正确/);
    });
  });
});