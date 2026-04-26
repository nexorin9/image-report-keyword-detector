/**
 * 工具模块导出
 */

// 文本预处理
export {
  TextPreprocessor,
  getTextPreprocessor,
  createTextPreprocessor,
  normalizeText,
  splitSentences,
  extractPhrases,
  standardizeKeyword,
  standardizeKeywords,
  extractStandardKeywords,
} from './text-preprocessor';

export type { SynonymMap } from './text-preprocessor';

// 日志模块
export {
  Logger,
  ProgressBar,
  getLogger,
  setLogger,
  createLogger,
  log,
  progress,
} from './logger';

export type { LogLevel, LogEntry } from './logger';

// 彩色控制台输出
export {
  success,
  error,
  warning,
  warn,
  info,
  muted,
  highlight,
  dim,
  title,
  divider,
  listItem,
} from './console';
