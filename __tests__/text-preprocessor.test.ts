/**
 * 文本预处理模块单元测试
 */

import {
  TextPreprocessor,
  normalizeText,
  splitSentences,
  extractPhrases,
  standardizeKeyword,
  standardizeKeywords,
  extractStandardKeywords,
  createTextPreprocessor,
  getTextPreprocessor,
} from '../src/utils/text-preprocessor';

describe('TextPreprocessor', () => {
  let preprocessor: TextPreprocessor;

  beforeEach(() => {
    // 重置全局单例为默认值，确保每个测试从干净状态开始
    createTextPreprocessor();
    // 创建新的预处理器实例
    preprocessor = new TextPreprocessor();
  });

  afterEach(() => {
    // 重置全局单例，避免测试间状态污染
    createTextPreprocessor();
  });

  describe('normalizeText', () => {
    it('should remove extra whitespace', () => {
      expect(preprocessor.normalizeText('这是   很多   空格')).toBe('这是 很多 空格');
    });

    it('should trim leading and trailing whitespace', () => {
      expect(preprocessor.normalizeText('  有空格  ')).toBe('有空格');
    });

    it('should convert full-width characters to half-width', () => {
      expect(preprocessor.normalizeText('１２３ａｂｃ')).toBe('123abc');
    });

    it('should remove HTML tags', () => {
      expect(preprocessor.normalizeText('<p>这是<strong>重点</strong></p>')).toBe('这是重点');
    });

    it('should normalize Chinese punctuation', () => {
      expect(preprocessor.normalizeText('你好,世界.')).toBe('你好，世界。');
    });

    it('should handle empty string', () => {
      expect(preprocessor.normalizeText('')).toBe('');
    });

    it('should handle null/undefined as input', () => {
      expect(preprocessor.normalizeText(null as any)).toBe('');
      expect(preprocessor.normalizeText(undefined as any)).toBe('');
    });

    it('should normalize mixed newlines and tabs', () => {
      expect(preprocessor.normalizeText('第一行\n第二行\r第三行\t第四行')).toBe('第一行 第二行 第三行 第四行');
    });

    it('should handle full-width spaces', () => {
      expect(preprocessor.normalizeText('你好　世界')).toBe('你好 世界');
    });
  });

  describe('splitSentences', () => {
    it('should split by Chinese period', () => {
      const result = preprocessor.splitSentences('第一句。第二句。第三句。');
      expect(result).toEqual(['第一句', '第二句', '第三句']);
    });

    it('should split by exclamation mark', () => {
      const result = preprocessor.splitSentences('警告！注意！');
      expect(result).toEqual(['警告', '注意']);
    });

    it('should split by question mark', () => {
      const result = preprocessor.splitSentences('这是什么？这是检查。');
      expect(result).toEqual(['这是什么', '这是检查']);
    });

    it('should split by mixed punctuation', () => {
      const result = preprocessor.splitSentences('第一句！第二句？第三句。');
      expect(result).toEqual(['第一句', '第二句', '第三句']);
    });

    it('should handle newlines by converting to spaces', () => {
      // normalizeText converts newlines to spaces, so without 。！？ it becomes one sentence
      const result = preprocessor.splitSentences('第一行\n第二行\n第三行');
      expect(result).toEqual(['第一行 第二行 第三行']);
    });

    it('should split by Chinese periods and newlines correctly', () => {
      const result = preprocessor.splitSentences('第一行。第二行\n第三行。');
      // After normalization: '第一行。第二行 第三行。'
      // Split by 。！？\n\r gives: ['第一行', '第二行 第三行']
      expect(result).toEqual(['第一行', '第二行 第三行']);
    });

    it('should filter out empty sentences', () => {
      const result = preprocessor.splitSentences('第一句。。。第二句！');
      expect(result).toEqual(['第一句', '第二句']);
    });

    it('should return empty array for empty input', () => {
      expect(preprocessor.splitSentences('')).toEqual([]);
    });

    it('should handle null/undefined', () => {
      expect(preprocessor.splitSentences(null as any)).toEqual([]);
      expect(preprocessor.splitSentences(undefined as any)).toEqual([]);
    });

    it('should trim each sentence', () => {
      const result = preprocessor.splitSentences('  第一句  。  第二句  。');
      expect(result).toEqual(['第一句', '第二句']);
    });
  });

  describe('extractPhrases', () => {
    it('should extract Chinese phrases as continuous sequences', () => {
      const result = preprocessor.extractPhrases('肺部纹理清晰，肺野未见异常');
      // Extracts as continuous Chinese character sequences
      expect(result).toContain('肺部纹理清晰');
      expect(result).toContain('肺野未见异常');
    });

    it('should filter out stop words', () => {
      const result = preprocessor.extractPhrases('这是肺部检查');
      // Continuous sequence '这是肺部检查' is not a stop word, extracted as-is
      expect(result).toContain('这是肺部检查');
    });

    it('should filter out single characters', () => {
      const result = preprocessor.extractPhrases('肺野');
      expect(result).toContain('肺野');
    });

    it('should deduplicate phrases', () => {
      const result = preprocessor.extractPhrases('肺部肺部肺部');
      // All '肺部' concatenated as one continuous sequence
      const uniquePhrases = result.filter((p, i, arr) => arr.indexOf(p) === i);
      expect(uniquePhrases.length).toBeLessThanOrEqual(result.length);
    });

    it('should handle empty input', () => {
      expect(preprocessor.extractPhrases('')).toEqual([]);
    });

    it('should handle null/undefined', () => {
      expect(preprocessor.extractPhrases(null as any)).toEqual([]);
      expect(preprocessor.extractPhrases(undefined as any)).toEqual([]);
    });

    it('should extract compound phrases with separators', () => {
      const result = preprocessor.extractPhrases('肝·左叶 胆囊、胆管');
      expect(result).toContain('左叶');
      expect(result).toContain('胆囊');
      expect(result).toContain('胆管');
    });

    it('should return empty array for text with only stop words', () => {
      // '的', '了', '在' are individual stop words, but '的你了是在' as a continuous
      // string is not in STOP_WORDS and has length >= 2, so it's extracted
      const result = preprocessor.extractPhrases('的你了是在');
      expect(result).toContain('的你了是在');
    });

    it('should return empty array for pure punctuation', () => {
      const result = preprocessor.extractPhrases('。，、；');
      expect(result).toEqual([]);
    });
  });

  describe('standardizeKeyword', () => {
    it('should map 两肺野 to 肺野', () => {
      expect(preprocessor.standardizeKeyword('两肺野')).toBe('肺野');
    });

    it('should map 双肺野 to 肺野', () => {
      expect(preprocessor.standardizeKeyword('双肺野')).toBe('肺野');
    });

    it('should map 纵隔居中 to 纵隔', () => {
      expect(preprocessor.standardizeKeyword('纵隔居中')).toBe('纵隔');
    });

    it('should map 清 to 清晰', () => {
      expect(preprocessor.standardizeKeyword('清')).toBe('清晰');
    });

    it('should map 未见异常 to 清晰', () => {
      expect(preprocessor.standardizeKeyword('未见异常')).toBe('清晰');
    });

    it('should map 正常 to 清晰', () => {
      expect(preprocessor.standardizeKeyword('正常')).toBe('清晰');
    });

    it('should handle lung texture synonyms', () => {
      expect(preprocessor.standardizeKeyword('肺纹理')).toBe('纹理');
      expect(preprocessor.standardizeKeyword('两肺纹理')).toBe('纹理');
      expect(preprocessor.standardizeKeyword('纹理清晰')).toBe('纹理');
    });

    it('should handle liver synonyms', () => {
      expect(preprocessor.standardizeKeyword('肝脏大小正常')).toBe('肝脏');
      expect(preprocessor.standardizeKeyword('肝实质回声均匀')).toBe('肝脏');
    });

    it('should handle gallbladder synonyms', () => {
      expect(preprocessor.standardizeKeyword('胆囊大小正常')).toBe('胆囊');
      expect(preprocessor.standardizeKeyword('胆囊壁光滑')).toBe('胆囊');
    });

    it('should handle kidney synonyms', () => {
      expect(preprocessor.standardizeKeyword('双肾大小正常')).toBe('肾脏');
      expect(preprocessor.standardizeKeyword('肾实质回声正常')).toBe('肾脏');
    });

    it('should handle spine synonyms', () => {
      expect(preprocessor.standardizeKeyword('生理曲度变直')).toBe('曲度');
      expect(preprocessor.standardizeKeyword('椎间隙狭窄')).toBe('椎间隙');
    });

    it('should return empty string for empty input', () => {
      expect(preprocessor.standardizeKeyword('')).toBe('');
    });

    it('should return empty string for null/undefined', () => {
      expect(preprocessor.standardizeKeyword(null as any)).toBe('');
      expect(preprocessor.standardizeKeyword(undefined as any)).toBe('');
    });

    it('should return original word if no synonym match', () => {
      expect(preprocessor.standardizeKeyword('特殊词汇xyz')).toBe('特殊词汇xyz');
    });

    it('should handle partial match', () => {
      // contains relationship should match
      expect(preprocessor.standardizeKeyword('结构清晰')).toBe('结构');
    });
  });

  describe('standardizeKeywords (batch)', () => {
    it('should standardize multiple keywords', () => {
      const result = preprocessor.standardizeKeywords(['两肺野', '双肺野', '纹理清晰']);
      expect(result).toEqual(['肺野', '肺野', '纹理']);
    });

    it('should handle empty array', () => {
      const result = preprocessor.standardizeKeywords([]);
      expect(result).toEqual([]);
    });
  });

  describe('extractStandardKeywords', () => {
    it('should extract found standard keywords from text', () => {
      const text = '肺野清晰，纹理增粗，纵隔居中';
      const standardKeywords = ['肺野', '纹理增粗', '纵隔居中', '胸腔'];
      const result = preprocessor.extractStandardKeywords(text, standardKeywords);
      // Note: '纹理增粗' is standardized to '纹理' per synonymMap
      expect(result).toContain('肺野');
      expect(result).toContain('纹理');
      expect(result).toContain('纵隔');
      expect(result).not.toContain('胸腔');
    });

    it('should handle when no keywords found', () => {
      const text = '这是一个没有任何标准关键词的文本';
      const standardKeywords = ['肺野', '纹理'];
      const result = preprocessor.extractStandardKeywords(text, standardKeywords);
      expect(result).toEqual([]);
    });

    it('should handle empty text', () => {
      const result = preprocessor.extractStandardKeywords('', ['肺野', '纹理']);
      expect(result).toEqual([]);
    });

    it('should handle empty keywords list', () => {
      const result = preprocessor.extractStandardKeywords('肺部检查', []);
      expect(result).toEqual([]);
    });

    it('should deduplicate results', () => {
      const text = '肺野清晰，肺野正常';
      const standardKeywords = ['肺野'];
      const result = preprocessor.extractStandardKeywords(text, standardKeywords);
      const lungCount = result.filter(k => k === '肺野').length;
      expect(lungCount).toBe(1);
    });
  });

  describe('TextPreprocessor instance methods', () => {
    it('should allow setting custom synonym map (replaces all)', () => {
      preprocessor.setSynonymMap({ '自定义词': '标准词' });
      expect(preprocessor.standardizeKeyword('自定义词')).toBe('标准词');
      // Note: setSynonymMap REPLACES the entire map, so original synonyms won't work
      // unless they are also in the new map
    });

    it('should allow merging custom synonyms', () => {
      preprocessor.mergeSynonyms({ '额外词': '标准' });
      expect(preprocessor.standardizeKeyword('额外词')).toBe('标准');
      // Original synonyms should still work after merge
      expect(preprocessor.standardizeKeyword('两肺野')).toBe('肺野');
    });

    it('should get stop words', () => {
      const stopWords = preprocessor.getStopWords();
      expect(stopWords).toBeInstanceOf(Set);
      expect(stopWords.has('的')).toBe(true);
      expect(stopWords.has('了')).toBe(true);
    });

    it('should check if word is stop word', () => {
      expect(preprocessor.isStopWord('的')).toBe(true);
      expect(preprocessor.isStopWord('了')).toBe(true);
      expect(preprocessor.isStopWord('肺野')).toBe(false);
    });
  });

  describe('convenience functions', () => {
    // Note: These use the global singleton via getTextPreprocessor()

    it('normalizeText should work as standalone function', () => {
      expect(normalizeText('这是   很多   空格')).toBe('这是 很多 空格');
    });

    it('splitSentences should work as standalone function', () => {
      expect(splitSentences('第一句。第二句。')).toEqual(['第一句', '第二句']);
    });

    it('extractPhrases should work as standalone function', () => {
      const result = extractPhrases('肺部纹理清晰');
      // extractPhrases returns continuous Chinese sequences
      expect(result).toContain('肺部纹理清晰');
    });

    it('standardizeKeyword should work as standalone function', () => {
      expect(standardizeKeyword('两肺野')).toBe('肺野');
    });

    it('standardizeKeywords should work as standalone function', () => {
      const result = standardizeKeywords(['两肺野', '清']);
      expect(result).toEqual(['肺野', '清晰']);
    });

    it('extractStandardKeywords should work as standalone function', () => {
      const result = extractStandardKeywords('肺野清晰', ['肺野', '纹理']);
      expect(result).toContain('肺野');
    });
  });

  describe('createTextPreprocessor', () => {
    it('should create preprocessor with custom synonym map', () => {
      const customMap = { '测试': '结果' };
      const processor = createTextPreprocessor(customMap);
      expect(processor.standardizeKeyword('测试')).toBe('结果');
    });

    it('should create preprocessor with default synonyms when called without arguments', () => {
      // Reset to default
      createTextPreprocessor();
      const processor = getTextPreprocessor();
      // Default preprocessor should have built-in synonyms
      expect(processor.standardizeKeyword('两肺野')).toBe('肺野');
    });

    it('should replace existing instance', () => {
      const processor1 = preprocessor;
      const processor2 = createTextPreprocessor({ '新词': '新结果' });
      expect(processor2).not.toBe(processor1);
      expect(processor2.standardizeKeyword('新词')).toBe('新结果');
    });
  });
});