/**
 * 数据加载器工厂集成测试
 */

import * as path from 'path';
import { DataLoaderFactory, FileFormat } from '../src/data-loader/index';
import { ImagingReport } from '../src/types';

describe('DataLoaderFactory', () => {
  const fixturesDir = path.join(__dirname, 'fixtures');
  let factory: DataLoaderFactory;

  beforeEach(() => {
    factory = new DataLoaderFactory();
  });

  describe('detectFormat', () => {
    it('should detect CSV format by extension', () => {
      expect(factory.detectFormat('data/reports.csv')).toBe('csv');
    });

    it('should detect JSON format by extension', () => {
      expect(factory.detectFormat('data/reports.json')).toBe('json');
    });

    it('should detect XLSX format by extension', () => {
      expect(factory.detectFormat('data/reports.xlsx')).toBe('excel');
    });

    it('should detect XLS format by extension', () => {
      expect(factory.detectFormat('data/reports.xls')).toBe('excel');
    });

    it('should detect JSON format by content when extension is unknown', () => {
      const fs = require('fs');
      const tempFile = path.join(fixturesDir, 'temp-detect.json');
      fs.writeFileSync(tempFile, JSON.stringify([{ reportId: 'R001' }]));

      try {
        expect(factory.detectFormat(tempFile)).toBe('json');
      } finally {
        fs.unlinkSync(tempFile);
      }
    });

    it('should detect CSV format by content when extension is unknown', () => {
      const fs = require('fs');
      const tempFile = path.join(fixturesDir, 'temp-detect.csv');
      fs.writeFileSync(tempFile, 'reportId,examType\nexamPart,reportText\nR001,CT');

      try {
        expect(factory.detectFormat(tempFile)).toBe('csv');
      } finally {
        fs.unlinkSync(tempFile);
      }
    });

    it('should throw error for unsupported format', () => {
      expect(() => factory.detectFormat('data/report.xml')).toThrow(/无法识别的文件格式/);
    });
  });

  describe('load', () => {
    it('should load CSV file automatically', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');
      const reports = factory.load(filePath);

      expect(reports).toBeDefined();
      expect(Array.isArray(reports)).toBe(true);
      expect(reports.length).toBeGreaterThan(0);
    });

    it('should load JSON file automatically', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.json');
      const reports = factory.load(filePath);

      expect(reports).toBeDefined();
      expect(Array.isArray(reports)).toBe(true);
      expect(reports.length).toBeGreaterThan(0);
    });

    it('should correctly load report data from CSV', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');
      const reports = factory.load(filePath);

      const firstReport = reports[0];
      expect(firstReport.reportId).toBe('R001');
      expect(firstReport.examPart).toBe('胸部CT');
    });

    it('should correctly load report data from JSON', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.json');
      const reports = factory.load(filePath);

      const firstReport = reports[0];
      expect(firstReport.reportId).toBe('R001');
      expect(firstReport.examPart).toBe('胸部CT');
    });

    it('should handle wrapped JSON formats', () => {
      const wrappedPath = path.join(fixturesDir, 'sample-reports-wrapped.json');
      const reports = factory.load(wrappedPath);

      expect(reports.length).toBe(2);
      expect(reports[0].reportId).toBe('R001');
    });

    it('should handle data-key JSON format', () => {
      const dataPath = path.join(fixturesDir, 'sample-reports-data-key.json');
      const reports = factory.load(dataPath);

      expect(reports.length).toBe(2);
      expect(reports[0].reportId).toBe('R001');
    });

    it('should throw error when file does not exist', () => {
      expect(() => factory.load('non-existent-file.csv')).toThrow();
    });
  });

  describe('loadWithFormat', () => {
    it('should load CSV with explicit format', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');
      const reports = factory.loadWithFormat(filePath, 'csv');

      expect(reports.length).toBeGreaterThan(0);
    });

    it('should load JSON with explicit format', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.json');
      const reports = factory.loadWithFormat(filePath, 'json');

      expect(reports.length).toBeGreaterThan(0);
    });

    it('should throw error for invalid format', () => {
      const filePath = path.join(fixturesDir, 'sample-reports.csv');

      expect(() => factory.loadWithFormat(filePath, 'excel' as FileFormat)).toThrow(/不支持的 Excel 文件格式/);
    });
  });

  describe('setLogger', () => {
    it('should allow setting a custom logger', () => {
      const mockLogger = {
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        verbose: jest.fn(),
        debug: jest.fn(),
      };

      factory.setLogger(mockLogger as any);

      // Should not throw
      expect(() => {
        const filePath = path.join(fixturesDir, 'sample-reports.csv');
        factory.load(filePath);
      }).not.toThrow();
    });
  });

  describe('default instance', () => {
    it('should export defaultDataLoaderFactory', () => {
      const { defaultDataLoaderFactory } = require('../src/data-loader/index');

      expect(defaultDataLoaderFactory).toBeDefined();
      expect(typeof defaultDataLoaderFactory.load).toBe('function');
    });

    it('should export loadData convenience function', () => {
      const { loadData } = require('../src/data-loader/index');

      expect(typeof loadData).toBe('function');
    });
  });
});