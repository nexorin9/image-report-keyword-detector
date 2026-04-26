/**
 * 国际化（i18n）模块
 * 支持中文（zh-CN）和英文（en）两种语言
 */

import { zhCN, ZhCN } from './zh-cn';
import { en, En } from './en';

export type Language = 'zh-CN' | 'en';

export type TranslationStrings = ZhCN | En;

export interface Translations {
  cli: TranslationStrings['cli'];
  rules: TranslationStrings['rules'];
  generateSample: TranslationStrings['generateSample'];
  interactive: TranslationStrings['interactive'];
  report: TranslationStrings['report'];
  dataLoader: TranslationStrings['dataLoader'];
  common: TranslationStrings['common'];
  logger: TranslationStrings['logger'];
}

// 语言包映射
const translationsMap: Record<Language, Translations> = {
  'zh-CN': zhCN,
  'en': en,
};

// 当前语言
let currentLanguage: Language = 'zh-CN';

// 全局翻译实例
let i18nInstance: Translations = translationsMap[currentLanguage];

/**
 * 获取当前语言
 */
export function getCurrentLanguage(): Language {
  return currentLanguage;
}

/**
 * 设置当前语言
 */
export function setCurrentLanguage(lang: Language): void {
  currentLanguage = lang;
  i18nInstance = translationsMap[lang];
}

/**
 * 获取翻译实例
 */
export function t(): Translations {
  return i18nInstance;
}

/**
 * 获取指定语言的翻译
 */
export function getTranslations(lang: Language): Translations {
  return translationsMap[lang];
}

/**
 * 格式化字符串模板
 * 支持 {placeholder} 格式
 */
export function format(str: string, values: Record<string, string | number>): string {
  let result = str;
  for (const [key, value] of Object.entries(values)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value));
  }
  return result;
}

/**
 * 导出语言包供直接引用
 */
export { zhCN, en };
