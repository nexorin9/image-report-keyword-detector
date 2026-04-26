/**
 * 文本预处理模块
 * 对影像报告文本进行预处理：分句、分词、去停用词、标准化描述词写法
 */

import * as fs from 'fs';
import * as path from 'path';

// 同义词映射表类型
export type SynonymMap = Record<string, string>;

/**
 * 加载同义词映射表
 */
function loadSynonymMap(): SynonymMap {
  try {
    const synonymFile = path.join(__dirname, 'keyword-synonyms.json');
    if (fs.existsSync(synonymFile)) {
      const content = fs.readFileSync(synonymFile, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn('Warning: Failed to load keyword-synonyms.json, using built-in defaults');
  }
  // 内置默认同义词映射
  return getDefaultSynonyms();
}

/**
 * 获取默认同义词映射
 */
function getDefaultSynonyms(): SynonymMap {
  return {
    // 肺野相关
    '两肺野': '肺野',
    '双肺野': '肺野',
    '肺野清晰': '肺野',
    '两肺野清晰': '肺野',
    '双肺野清晰': '肺野',
    '肺野未见异常': '肺野',
    '两肺野未见异常': '肺野',
    '双肺野未见异常': '肺野',

    // 纵隔相关
    '纵隔居中': '纵隔',
    '纵隔未见异常': '纵隔',
    '纵隔结构清晰': '纵隔',
    '纵隔结构正常': '纵隔',

    // 胸腔相关
    '胸腔未见积液': '胸腔',
    '双侧胸腔未见积液': '胸腔',
    '两侧胸腔未见积液': '胸腔',
    '胸腔无积液': '胸腔',

    // 肝脏相关
    '肝脏大小正常': '肝脏',
    '肝脏未见异常': '肝脏',
    '肝实质回声均匀': '肝脏',
    '肝脏实质回声均匀': '肝脏',

    // 胆囊相关
    '胆囊大小正常': '胆囊',
    '胆囊壁光滑': '胆囊',
    '胆囊未见异常': '胆囊',
    '胆囊内未见结石': '胆囊',

    // 肾脏相关
    '肾脏大小正常': '肾脏',
    '双肾大小正常': '肾脏',
    '肾脏未见异常': '肾脏',
    '双肾未见异常': '肾脏',
    '肾实质回声正常': '肾脏',

    // 清晰/未见异常相关
    '清': '清晰',
    '未见异常': '清晰',
    '未见明显异常': '清晰',
    '未见异常回声': '清晰',
    '未见明显异常回声': '清晰',
    '无异常': '清晰',
    '正常': '清晰',
    '未见': '清晰',

    // 纹理相关
    '肺纹理': '纹理',
    '肺纹理清晰': '纹理',
    '两肺纹理': '纹理',
    '双肺纹理': '纹理',
    '纹理清晰': '纹理',
    '纹理增粗': '纹理',
    '纹理模糊': '纹理',

    // 结构相关
    '结构清晰': '结构',
    '结构正常': '结构',
    '结构对称': '结构',
    '结构欠清晰': '结构',
    '结构紊乱': '结构',

    // 密度相关
    '密度均匀': '密度',
    '密度未见异常': '密度',
    '密度增高': '密度',
    '密度减低': '密度',
    '混合密度': '密度',

    // 脑室相关
    '脑室系统': '脑室',
    '脑室大小正常': '脑室',
    '脑室无扩大': '脑室',
    '脑室扩大': '脑室',

    // 中线相关
    '中线结构': '中线',
    '中线居中': '中线',
    '中线结构居中': '中线',

    // 椎体相关
    '椎体大小正常': '椎体',
    '椎体形态正常': '椎体',
    '椎体未见异常': '椎体',
    '椎体边缘': '椎体',

    // 椎间隙相关
    '椎间隙': '椎间隙',
    '椎间隙未见狭窄': '椎间隙',
    '椎间隙正常': '椎间隙',
    '椎间隙变窄': '椎间隙',
    '椎间隙狭窄': '椎间隙',

    // 棘突相关
    '棘突': '棘突',
    '棘突排列': '棘突',
    '棘突连线': '棘突',
    '棘突未见异常': '棘突',

    // 生理曲度相关
    '生理曲度': '曲度',
    '生理曲度存在': '曲度',
    '生理曲度正常': '曲度',
    '曲度存在': '曲度',
    '曲度正常': '曲度',
    '曲度变直': '曲度',
    '生理曲度变直': '曲度',

    // 骨质增生相关
    '骨质增生': '骨质',
    '未见骨质增生': '骨质',
    '骨质未见异常': '骨质',
    '骨质疏松': '骨质',
    '骨质破坏': '骨质',
  };
}

// 停用词列表（常见的无意义词）
const STOP_WORDS = new Set([
  '的', '了', '在', '是', '我', '有', '和', '就', '不', '人',
  '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去',
  '你', '会', '着', '没有', '看', '好', '自己', '这', '那', '但',
  '之', '与', '等', '及', '为', '以', '对', '于', '由', '因',
  '或', '而', '但', '如', '所', '其', '并', '且', '则', '于',
  '。', '，', '、', '；', '：', '？', '！', '“', '”', '‘', '’',
  '（', '）', '【', '】', '《', '》', '[', ']', '{', '}',
  '-', '—', '–', '～', '...', '……', '..',
]);

/**
 * 文本预处理器类
 */
export class TextPreprocessor {
  private synonymMap: SynonymMap;

  constructor(synonymMap?: SynonymMap) {
    this.synonymMap = synonymMap || loadSynonymMap();
  }

  /**
   * 更新同义词映射
   */
  setSynonymMap(map: SynonymMap): void {
    this.synonymMap = map;
  }

  /**
   * 合并自定义同义词到现有映射
   */
  mergeSynonyms(customMap: SynonymMap): void {
    this.synonymMap = { ...this.synonymMap, ...customMap };
  }

  /**
   * 标准化文本：去除多余空白、统一标点
   * @param text 原始文本
   * @returns 标准化后的文本
   */
  normalizeText(text: string): string {
    if (!text || typeof text !== 'string') {
      return '';
    }

    let result = text;

    // 去除 HTML 标签
    result = result.replace(/<[^>]*>/g, '');

    // 将全角字符转换为半角
    result = this.convertFullWidthToHalfWidth(result);

    // 统一换行符为单个空格
    result = result.replace(/[\r\n\t]+/g, ' ');

    // 去除连续多个空格
    result = result.replace(/\s+/g, ' ');

    // 去除首尾空白
    result = result.trim();

    // 统一中文标点为全角
    result = this.normalizeChinesePunctuation(result);

    return result;
  }

  /**
   * 将全角字符转换为半角
   */
  private convertFullWidthToHalfWidth(text: string): string {
    return text.replace(/[\uff01-\uff5e]/g, (char) => {
      const code = char.charCodeAt(0);
      // 全角数字、字母、符号转换为半角
      if (code >= 0xff01 && code <= 0xff5e) {
        return String.fromCharCode(code - 0xfee0);
      }
      // 全角空格
      if (code === 0x3000) {
        return ' ';
      }
      return char;
    });
  }

  /**
   * 统一中文标点
   */
  private normalizeChinesePunctuation(text: string): string {
    const punctuationMap: Record<string, string> = {
      ',': '，',
      '.': '。',
      ':': '：',
      ';': '；',
      '!': '！',
      '?': '？',
      '(': '（',
      ')': '）',
      '[': '【',
      ']': '】',
      '-': '－',
      '"': '"',
      "'": "'",
    };

    let result = text;
    for (const [half, full] of Object.entries(punctuationMap)) {
      result = result.split(half).join(full);
    }
    return result;
  }

  /**
   * 分句：按句号/换行分句
   * @param text 文本
   * @returns 句子数组
   */
  splitSentences(text: string): string[] {
    if (!text || typeof text !== 'string') {
      return [];
    }

    // 先规范化文本
    const normalized = this.normalizeText(text);

    // 按句号、感叹号、问号、换行分句
    const sentences = normalized
      .split(/[。！？\n\r]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    return sentences;
  }

  /**
   * 提取短语：使用简单正则进行中文分词
   * 对于影像报告，主要提取有意义的医学描述词
   * @param text 文本
   * @returns 短语数组
   */
  extractPhrases(text: string): string[] {
    if (!text || typeof text !== 'string') {
      return [];
    }

    const normalized = this.normalizeText(text);
    const phrases: string[] = [];

    // 提取 2-8 个字符的中文短语（医学描述词通常在这个长度范围）
    // 匹配模式：中文开头，包含中文/数字/常见医学符号
    const chinesePattern = /[\u4e00-\u9fa5]+/g;
    const matches = normalized.match(chinesePattern) || [];

    for (const match of matches) {
      // 过滤掉纯停用词
      if (!STOP_WORDS.has(match) && match.length >= 2) {
        phrases.push(match);
      }

      // 对于较长的短语，尝试进一步拆分
      if (match.length > 4) {
        // 尝试提取常见的组合词模式（如 肝·左叶 或 胆囊、胆管）
        const compoundPattern = /([\u4e00-\u9fa5]{2,4})[·、]([\u4e00-\u9fa5]{2,4})/g;
        let compoundMatch;
        while ((compoundMatch = compoundPattern.exec(match)) !== null) {
          const part1 = compoundMatch[1];
          const part2 = compoundMatch[2];
          if (!STOP_WORDS.has(part1) && !STOP_WORDS.has(part2)) {
            phrases.push(part1);
            phrases.push(part2);
          }
        }
      }
    }

    // 去重并保持顺序
    const uniquePhrases: string[] = [];
    const seen = new Set<string>();
    for (const phrase of phrases) {
      if (!seen.has(phrase)) {
        seen.add(phrase);
        uniquePhrases.push(phrase);
      }
    }

    return uniquePhrases;
  }

  /**
   * 标准化关键词：将同义词映射为标准词
   * @param keyword 原始关键词
   * @returns 标准化后的关键词
   */
  standardizeKeyword(keyword: string): string {
    if (!keyword || typeof keyword !== 'string') {
      return '';
    }

    const normalized = this.normalizeText(keyword);

    // 精确匹配同义词映射
    if (this.synonymMap[normalized]) {
      return this.synonymMap[normalized];
    }

    // 尝试部分匹配（包含关系）
    for (const [synonym, standard] of Object.entries(this.synonymMap)) {
      if (normalized.includes(synonym) || synonym.includes(normalized)) {
        // 返回标准词
        return standard;
      }
    }

    // 如果没有匹配，返回原始标准化后的词
    return normalized;
  }

  /**
   * 批量标准化关键词
   * @param keywords 关键词数组
   * @returns 标准化后的关键词数组
   */
  standardizeKeywords(keywords: string[]): string[] {
    return keywords.map((k) => this.standardizeKeyword(k));
  }

  /**
   * 提取文本中存在的标准关键词
   * @param text 文本
   * @param standardKeywords 标准关键词列表
   * @returns 在文本中找到的标准化关键词列表
   */
  extractStandardKeywords(text: string, standardKeywords: string[]): string[] {
    const normalized = this.normalizeText(text);
    const found: string[] = [];

    for (const keyword of standardKeywords) {
      const standardized = this.standardizeKeyword(keyword);
      // 检查标准化后的关键词或其变体是否在文本中
      if (normalized.includes(standardized) ||
          normalized.includes(keyword) ||
          this.containsSynonym(normalized, keyword)) {
        if (!found.includes(standardized)) {
          found.push(standardized);
        }
      }
    }

    return found;
  }

  /**
   * 检查文本是否包含关键词的同义词
   */
  private containsSynonym(text: string, keyword: string): boolean {
    for (const [synonym, standard] of Object.entries(this.synonymMap)) {
      if (standard === this.standardizeKeyword(keyword) && text.includes(synonym)) {
        return true;
      }
    }
    return false;
  }

  /**
   * 获取停用词列表
   */
  getStopWords(): Set<string> {
    return STOP_WORDS;
  }

  /**
   * 检查是否为停用词
   */
  isStopWord(word: string): boolean {
    return STOP_WORDS.has(word);
  }
}

// 导出单例预处理器
let preprocessorInstance: TextPreprocessor | null = null;

export function getTextPreprocessor(): TextPreprocessor {
  if (!preprocessorInstance) {
    preprocessorInstance = new TextPreprocessor();
  }
  return preprocessorInstance;
}

export function createTextPreprocessor(synonymMap?: SynonymMap): TextPreprocessor {
  preprocessorInstance = new TextPreprocessor(synonymMap);
  return preprocessorInstance;
}

// 导出便捷函数
export const normalizeText = (text: string): string => {
  return getTextPreprocessor().normalizeText(text);
};

export const splitSentences = (text: string): string[] => {
  return getTextPreprocessor().splitSentences(text);
};

export const extractPhrases = (text: string): string[] => {
  return getTextPreprocessor().extractPhrases(text);
};

export const standardizeKeyword = (keyword: string): string => {
  return getTextPreprocessor().standardizeKeyword(keyword);
};

export const standardizeKeywords = (keywords: string[]): string[] => {
  return getTextPreprocessor().standardizeKeywords(keywords);
};

export const extractStandardKeywords = (text: string, standardKeywords: string[]): string[] => {
  return getTextPreprocessor().extractStandardKeywords(text, standardKeywords);
};
