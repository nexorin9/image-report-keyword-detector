/**
 * 缺失描述词检测引擎 - 单元测试
 */

import { KeywordDetector } from '../src/detector/keyword-detector';
import { RulesManager } from '../src/rules/rules-manager';
import { ExamPartRule, ImagingReport } from '../src/types';
import { getDefaultRulesManager } from '../src/rules/rules-manager';
import { Logger, getLogger } from '../src/utils/logger';

describe('KeywordDetector', () => {
  let detector: KeywordDetector;
  let rulesManager: RulesManager;
  let logger: Logger;

  beforeEach(() => {
    logger = getLogger();
    rulesManager = getDefaultRulesManager();
    detector = new KeywordDetector(rulesManager, logger);
  });

  describe('matchExamPart', () => {
    it('should match exact exam part', () => {
      expect(detector.matchExamPart('胸部CT检查报告', '胸部')).toBe(true);
    });

    it('should match exam part with extra whitespace', () => {
      expect(detector.matchExamPart('胸 部  CT', '胸部')).toBe(true);
    });

    it('should match synonyms for 胸部', () => {
      expect(detector.matchExamPart('胸廓正常', '胸部')).toBe(true);
      expect(detector.matchExamPart('肺部纹理清晰', '胸部')).toBe(true);
      expect(detector.matchExamPart('肺野未见异常', '胸部')).toBe(true);
    });

    it('should match synonyms for 腹部', () => {
      expect(detector.matchExamPart('腹腔正常', '腹部')).toBe(true);
      expect(detector.matchExamPart('腹膜未见异常', '腹部')).toBe(true);
    });

    it('should match synonyms for 头颅', () => {
      expect(detector.matchExamPart('颅脑MRI', '头颅')).toBe(true);
      expect(detector.matchExamPart('脑部检查', '头颅')).toBe(true);
      expect(detector.matchExamPart('颅内未见异常', '头颅')).toBe(true);
    });

    it('should match synonyms for 颈椎', () => {
      expect(detector.matchExamPart('颈段椎体', '颈椎')).toBe(true);
      expect(detector.matchExamPart('颈部检查', '颈椎')).toBe(true);
    });

    it('should match synonyms for 腰椎', () => {
      expect(detector.matchExamPart('腰段椎体', '腰椎')).toBe(true);
      expect(detector.matchExamPart('腰部检查', '腰椎')).toBe(true);
    });

    it('should match CT keyword for 胸部', () => {
      expect(detector.matchExamPart('CT显示肺部正常', '胸部')).toBe(true);
      // 'ct' substring matches in 'ctscan' type inputs
      expect(detector.matchExamPart('CT平扫肺部', '胸部')).toBe(true);
    });

    it('should match ultrasound keyword for 腹部', () => {
      expect(detector.matchExamPart('B超显示肝脏正常', '腹部')).toBe(true);
      expect(detector.matchExamPart('ultrasound', '腹部')).toBe(true);
      expect(detector.matchExamPart('彩超', '腹部')).toBe(true);
    });

    it('should match MRI keyword for 头颅', () => {
      expect(detector.matchExamPart('MRI显示脑部正常', '头颅')).toBe(true);
      expect(detector.matchExamPart('磁共振', '头颅')).toBe(true);
    });

    it('should match X-ray keyword for 颈椎 and 腰椎', () => {
      expect(detector.matchExamPart('X光显示颈椎', '颈椎')).toBe(true);
      expect(detector.matchExamPart('x-ray显示腰椎', '腰椎')).toBe(true);
      expect(detector.matchExamPart('DR片显示', '颈椎')).toBe(true);
    });

    it('should return false for non-matching text', () => {
      expect(detector.matchExamPart('这是一份无关的报告', '胸部')).toBe(false);
    });

    it('should be case insensitive', () => {
      expect(detector.matchExamPart('CT显示正常', '胸部')).toBe(true);
      expect(detector.matchExamPart('ct显示正常', '胸部')).toBe(true);
      expect(detector.matchExamPart('MRI显示正常', '头颅')).toBe(true);
    });
  });

  describe('findMissingKeywords', () => {
    it('should return empty array when all keywords are present', () => {
      const rule: ExamPartRule = {
        examPart: '胸部CT',
        requiredKeywords: ['肺野', '纵隔', '胸腔'],
        description: '胸部CT规则',
      };
      const reportText = '肺野清晰，纵隔居中，胸腔未见积液';
      const missing = detector.findMissingKeywords(reportText, rule);
      expect(missing).toEqual([]);
    });

    it('should detect missing required keywords', () => {
      const rule: ExamPartRule = {
        examPart: '胸部CT',
        requiredKeywords: ['肺野', '纵隔', '胸腔', '肺叶纹理'],
        description: '胸部CT规则',
      };
      const reportText = '肺野清晰，纵隔居中'; // missing 胸腔 and 肺叶纹理
      const missing = detector.findMissingKeywords(reportText, rule);
      expect(missing).toContain('胸腔');
      expect(missing).toContain('肺叶纹理');
    });

    it('should recognize lung field synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '胸部CT',
        requiredKeywords: ['肺野'],
        description: '胸部CT规则',
      };
      // Various synonyms for lung field
      expect(detector.findMissingKeywords('两肺野清晰', rule)).toEqual([]);
      expect(detector.findMissingKeywords('双肺野清晰', rule)).toEqual([]);
      expect(detector.findMissingKeywords('肺野未见明显异常', rule)).toEqual([]);
    });

    it('should recognize mediastinum synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '胸部CT',
        requiredKeywords: ['纵隔'],
        description: '胸部CT规则',
      };
      expect(detector.findMissingKeywords('纵隔结构清晰', rule)).toEqual([]);
      expect(detector.findMissingKeywords('纵隔窗显示正常', rule)).toEqual([]);
    });

    it('should recognize liver synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '腹部B超',
        requiredKeywords: ['肝脏'],
        description: '腹部B超规则',
      };
      expect(detector.findMissingKeywords('肝实质回声均匀', rule)).toEqual([]);
      expect(detector.findMissingKeywords('肝脏大小正常', rule)).toEqual([]);
      expect(detector.findMissingKeywords('肝未见明显异常', rule)).toEqual([]);
    });

    it('should recognize gallbladder synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '腹部B超',
        requiredKeywords: ['胆囊'],
        description: '腹部B超规则',
      };
      expect(detector.findMissingKeywords('胆囊壁光滑', rule)).toEqual([]);
      expect(detector.findMissingKeywords('胆囊内未见结石', rule)).toEqual([]);
    });

    it('should recognize kidney synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '腹部B超',
        requiredKeywords: ['肾脏'],
        description: '腹部B超规则',
      };
      expect(detector.findMissingKeywords('双肾大小正常', rule)).toEqual([]);
      expect(detector.findMissingKeywords('肾实质回声正常', rule)).toEqual([]);
    });

    it('should recognize brain parenchyma synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '头颅MRI',
        requiredKeywords: ['脑实质'],
        description: '头颅MRI规则',
      };
      expect(detector.findMissingKeywords('脑组织未见异常', rule)).toEqual([]);
      expect(detector.findMissingKeywords('脑部信号正常', rule)).toEqual([]);
    });

    it('should recognize ventricle system synonyms', () => {
      const rule: ExamPartRule = {
        examPart: '头颅MRI',
        requiredKeywords: ['脑室系统'],
        description: '头颅MRI规则',
      };
      expect(detector.findMissingKeywords('侧脑室形态正常', rule)).toEqual([]);
      expect(detector.findMissingKeywords('第三脑室无扩大', rule)).toEqual([]);
    });

    it('should handle empty report text', () => {
      const rule: ExamPartRule = {
        examPart: '胸部CT',
        requiredKeywords: ['肺野'],
        description: '胸部CT规则',
      };
      expect(detector.findMissingKeywords('', rule)).toEqual([]);
      expect(detector.findMissingKeywords(null as any, rule)).toEqual([]);
    });

    it('should detect multiple missing keywords', () => {
      const rule: ExamPartRule = {
        examPart: '胸部CT',
        requiredKeywords: ['肺野', '纵隔', '胸腔', '肺叶纹理', '肺门', '结构', '密度'],
        description: '胸部CT规则',
      };
      const reportText = '双肺野清晰'; // only has 肺野
      const missing = detector.findMissingKeywords(reportText, rule);
      expect(missing.length).toBe(6);
      expect(missing).toContain('纵隔');
      expect(missing).toContain('胸腔');
      expect(missing).toContain('肺叶纹理');
      expect(missing).toContain('肺门');
      expect(missing).toContain('结构');
      expect(missing).toContain('密度');
    });

    it('should detect missing for spine X-ray', () => {
      const rule: ExamPartRule = {
        examPart: '腰椎X光',
        requiredKeywords: ['椎体', '椎间隙', '棘突', '生理曲度', '骨质增生'],
        description: '腰椎X光规则',
      };
      const reportText = '椎体形态正常，椎间隙未见狭窄'; // missing 棘突, 生理曲度, 骨质增生
      const missing = detector.findMissingKeywords(reportText, rule);
      expect(missing).toContain('棘突');
      expect(missing).toContain('生理曲度');
      expect(missing).toContain('骨质增生');
    });
  });

  describe('findKeywordContext', () => {
    it('should find sentence containing keyword', () => {
      const reportText = '肺野清晰，纹理增粗。纵隔居中，无明显肿大淋巴结。胸腔未见积液。';
      const context = detector.findKeywordContext(reportText, '纵隔');
      expect(context).toBe('纵隔居中，无明显肿大淋巴结');
    });

    it('should find sentence containing keyword synonym', () => {
      const reportText = '两肺野清晰，纹理增粗。纵隔结构居中。胸腔未见积液。';
      const context = detector.findKeywordContext(reportText, '纵隔');
      expect(context).toBe('纵隔结构居中');
    });

    it('should return first sentence when keyword not found but synonym found', () => {
      const reportText = '这是第一句。肝脏大小正常。胆囊壁光滑。';
      const context = detector.findKeywordContext(reportText, '肝脏');
      expect(context).toBe('肝脏大小正常');
    });

    it('should return first sentence when nothing matches', () => {
      const reportText = '这是第一句。没有关键词。';
      const context = detector.findKeywordContext(reportText, '肝脏');
      expect(context).toBe('这是第一句');
    });

    it('should handle empty report text', () => {
      expect(detector.findKeywordContext('', '肺野')).toBe('');
      expect(detector.findKeywordContext(null as any, '肺野')).toBe('');
    });

    it('should split by multiple sentence delimiters', () => {
      const reportText = '第一句！第二句？第三句。';
      const context = detector.findKeywordContext(reportText, '第二');
      expect(context).toBe('第二句');
    });
  });

  describe('detect', () => {
    it('should detect omissions in a complete report list', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰，纵隔居中，胸腔未见积液，肺叶纹理增粗，肺门结构正常，密度影未见异常，结构清晰',
          reportDate: '2024-01-01',
        },
        {
          reportId: 'R002',
          patientId: 'P002',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰，纵隔居中', // missing most keywords
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.totalReports).toBe(2);
      expect(result.omissions.length).toBeGreaterThan(0);
      // R002 should have more omissions than R001
      const r002Omissions = result.omissions.filter(o => o.reportId === 'R002');
      const r001Omissions = result.omissions.filter(o => o.reportId === 'R001');
      expect(r002Omissions.length).toBeGreaterThan(r001Omissions.length);
    });

    it('should skip reports without reportText', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '', // empty text
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.totalReports).toBe(1);
      expect(result.omissions.length).toBe(0);
    });

    it('should calculate omission rate correctly', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰，纵隔居中，胸腔未见积液，肺叶纹理增粗，肺门结构正常，密度影未见异常，结构清晰',
          reportDate: '2024-01-01',
        },
        {
          reportId: 'R002',
          patientId: 'P002',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰', // 1 omission (6 missing keywords)
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.totalReports).toBe(2);
      // R001 has 0 omissions, R002 has 6 omissions
      expect(result.omissionRate).toBeGreaterThan(0);
    });

    it('should return exam part statistics', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰，纵隔居中，胸腔未见积液，肺叶纹理增粗，肺门结构正常，密度影未见异常，结构清晰',
          reportDate: '2024-01-01',
        },
        {
          reportId: 'R002',
          patientId: 'P002',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰', // 6 missing
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.byExamPart.length).toBeGreaterThan(0);
      const chestCTStats = result.byExamPart.find(s => s.examPart === '胸部CT');
      expect(chestCTStats).toBeDefined();
      expect(chestCTStats!.totalReports).toBe(2);
      expect(chestCTStats!.omissionCount).toBe(6);
    });

    it('should handle multiple exam parts', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰，纵隔居中，胸腔未见积液，肺叶纹理增粗，肺门结构正常，密度影未见异常，结构清晰',
          reportDate: '2024-01-01',
        },
        {
          reportId: 'R002',
          patientId: 'P002',
          examType: 'B超',
          examPart: '腹部B超',
          reportText: '肝脏大小正常，胆囊壁光滑，胰腺显示清晰，脾脏正常，双肾正常，腹腔未见积液，实质回声均匀',
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.byExamPart.length).toBe(2);
    });

    it('should populate omission records with correct fields', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰', // missing many
          reportDate: '2024-01-01',
          reporter: 'Dr. Wang',
        },
      ];
      const result = detector.detect(reports);
      expect(result.omissions.length).toBeGreaterThan(0);
      const omission = result.omissions[0];
      expect(omission.reportId).toBe('R001');
      expect(omission.examPart).toBe('胸部CT');
      expect(omission.missingKeyword).toBeDefined();
      expect(omission.context).toBeDefined();
      expect(omission.patientId).toBe('P001');
      expect(omission.reportDate).toBe('2024-01-01');
    });

    it('should include detection metadata', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '胸部CT',
          reportText: '肺野清晰',
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.detectionTimeMs).toBeDefined();
      expect(result.detectedAt).toBeDefined();
      expect(result.detectedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should handle empty reports array', () => {
      const result = detector.detect([]);
      expect(result.totalReports).toBe(0);
      expect(result.omissions).toEqual([]);
      expect(result.omissionRate).toBe(0);
      expect(result.byExamPart).toEqual([]);
    });

    it('should skip reports without matching rules', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '其他',
          reportText: '这是一份不匹配的报告',
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      expect(result.omissions.length).toBe(0);
    });

    it('should detect omissions when exam part is in reportText', () => {
      const reports: ImagingReport[] = [
        {
          reportId: 'R001',
          patientId: 'P001',
          examType: 'CT',
          examPart: '', // empty exam part
          reportText: '胸部CT检查：两肺野清晰，纹理增粗，余描述不详',
          reportDate: '2024-01-01',
        },
      ];
      const result = detector.detect(reports);
      // Should still detect because exam part is inferred from reportText
      expect(result.omissions.length).toBeGreaterThan(0);
    });
  });
});
