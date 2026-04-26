/**
 * 日志模块
 * 提供分级日志输出和进度条显示功能
 */

export type LogLevel = 'debug' | 'verbose' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: Date;
}

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
};

const levelColors: Record<LogLevel, string> = {
  debug: colors.gray,
  verbose: colors.cyan,
  info: colors.cyan,
  warn: colors.yellow,
  error: colors.red,
};

const levelIcons: Record<LogLevel, string> = {
  debug: '[D]',
  verbose: '[V]',
  info: 'ℹ',
  warn: '⚠',
  error: '✗',
};

/**
 * 进度条类
 */
export class ProgressBar {
  private total: number;
  private current: number = 0;
  private message: string;
  private startTime: number;
  private width: number = 40;
  private lastUpdate: number = 0;
  private updateInterval: number = 50; // ms, minimum interval between updates

  constructor(message: string, total: number) {
    this.message = message;
    this.total = total;
    this.startTime = Date.now();
  }

  /**
   * 更新进度
   */
  update(current: number): void {
    const now = Date.now();
    // Throttle updates to avoid too frequent renders
    if (now - this.lastUpdate < this.updateInterval && current < this.total) {
      return;
    }
    this.lastUpdate = now;
    this.current = current;
    this.render();
  }

  /**
   * 增加进度
   */
  increment(delta: number = 1): void {
    this.update(this.current + delta);
  }

  /**
   * 渲染进度条
   */
  private render(): void {
    if (this.total === 0) {
      process.stdout.write(`\r${this.message}: 完成 ${this.current}/${this.total}`);
      return;
    }

    const percentage = Math.min(100, Math.round((this.current / this.total) * 100));
    const filled = Math.round((this.current / this.total) * this.width);
    const empty = this.width - filled;
    const elapsed = Date.now() - this.startTime;
    const rate = this.current / (elapsed / 1000); // items per second

    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const rateStr = rate > 0 ? ` ${rate.toFixed(1)}/s` : '';

    process.stdout.write(
      `\r${colors.cyan}${this.message}${colors.reset}: ${colors.green}${bar}${colors.reset} ${colors.white}${percentage}%${colors.reset} (${this.current}/${this.total}${rateStr})`
    );
  }

  /**
   * 完成进度条
   */
  stop(): void {
    this.current = this.total;
    this.render();
    process.stdout.write('\n');
  }

  /**
   * 获取经过的时间（毫秒）
   */
  getElapsedMs(): number {
    return Date.now() - this.startTime;
  }

  /**
   * 获取当前速度（项/秒）
   */
  getRate(): number {
    const elapsed = this.getElapsedMs() / 1000;
    return elapsed > 0 ? this.current / elapsed : 0;
  }
}

/**
 * Logger 类
 * 提供分级日志输出和进度条功能
 */
export class Logger {
  private minLevel: LogLevel;
  private logHistory: LogEntry[] = [];
  private enableColors: boolean = true;
  private _verbose: boolean = false;

  // Log level priority
  private static levelPriority: Record<LogLevel, number> = {
    debug: 0,
    verbose: 1,
    info: 2,
    warn: 3,
    error: 4,
  };

  constructor(minLevel: LogLevel = 'info', verbose: boolean = false) {
    this.minLevel = minLevel;
    this._verbose = verbose;
    // Auto-disable colors in non-TTY environments (e.g., CI)
    this.enableColors = process.stdout.isTTY;
  }

  /**
   * 设置 verbose 模式
   */
  setVerbose(verbose: boolean): void {
    this._verbose = verbose;
    if (verbose && this.minLevel === 'info') {
      this.minLevel = 'verbose';
    } else if (!verbose && this.minLevel === 'verbose') {
      this.minLevel = 'info';
    }
  }

  /**
   * 获取 verbose 状态
   */
  isVerbose(): boolean {
    return this._verbose;
  }

  /**
   * 检查是否应该输出某级别
   */
  private shouldLog(level: LogLevel): boolean {
    return Logger.levelPriority[level] >= Logger.levelPriority[this.minLevel];
  }

  /**
   * 格式化日志消息
   */
  private formatMessage(level: LogLevel, message: string): string {
    const color = this.enableColors ? levelColors[level] : '';
    const reset = this.enableColors ? colors.reset : '';
    const icon = this.enableColors ? levelIcons[level] : `[${level.toUpperCase()}]`;
    const timestamp = this.enableColors
      ? `${colors.gray}${new Date().toLocaleTimeString('zh-CN')}${colors.reset}`
      : new Date().toLocaleTimeString('zh-CN');

    return `${timestamp} ${color}${icon}${reset} ${message}`;
  }

  /**
   * 记录日志
   */
  private log(level: LogLevel, message: string): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date(),
    };
    this.logHistory.push(entry);

    const formatted = this.formatMessage(level, message);

    if (level === 'error') {
      console.error(formatted);
    } else {
      console.log(formatted);
    }
  }

  /**
   * Debug 级别日志
   */
  debug(message: string): void {
    this.log('debug', message);
  }

  /**
   * Verbose 级别日志（详细信息）
   */
  verbose(message: string): void {
    this.log('verbose', message);
  }

  /**
   * Info 级别日志
   */
  info(message: string): void {
    this.log('info', message);
  }

  /**
   * Warn 级别日志
   */
  warn(message: string): void {
    this.log('warn', message);
  }

  /**
   * Error 级别日志
   */
  error(message: string): void {
    this.log('error', message);
  }

  /**
   * 创建进度条
   */
  createProgress(message: string, total: number): ProgressBar {
    return new ProgressBar(message, total);
  }

  /**
   * 打印分隔线
   */
  printDivider(): void {
    const divider = this.enableColors
      ? `${colors.gray}${'─'.repeat(60)}${colors.reset}`
      : '─'.repeat(60);
    console.log(divider);
  }

  /**
   * 打印标题
   */
  printTitle(title: string): void {
    const formatted = this.enableColors
      ? `${colors.bright}${colors.cyan}${title}${colors.reset}`
      : title;
    console.log(`\n${formatted}\n`);
  }

  /**
   * 打印步骤摘要
   */
  printStepSummary(steps: Array<{ name: string; durationMs: number; count?: number }>): void {
    this.printDivider();
    console.log(`${colors.bright}步骤耗时摘要${colors.reset}`);
    this.printDivider();

    let totalMs = 0;
    for (const step of steps) {
      totalMs += step.durationMs;
      const countStr = step.count !== undefined ? ` (${step.count} 项)` : '';
      const durationStr = step.durationMs < 1000
        ? `${step.durationMs}ms`
        : `${(step.durationMs / 1000).toFixed(2)}s`;
      console.log(`  ${step.name}${countStr}: ${colors.green}${durationStr}${colors.reset}`);
    }

    this.printDivider();
    console.log(`  总耗时: ${colors.green}${totalMs < 1000 ? `${totalMs}ms` : `${(totalMs / 1000).toFixed(2)}s`}${colors.reset}`);
    this.printDivider();
  }

  /**
   * 获取日志历史
   */
  getHistory(): LogEntry[] {
    return [...this.logHistory];
  }

  /**
   * 清除日志历史
   */
  clearHistory(): void {
    this.logHistory = [];
  }

  /**
   * 获取日志条目数量
   */
  getHistoryCount(): number {
    return this.logHistory.length;
  }
}

// 默认全局 Logger 实例
let defaultLogger: Logger | null = null;

/**
 * 获取默认 Logger 实例
 */
export function getLogger(): Logger {
  if (!defaultLogger) {
    defaultLogger = new Logger();
  }
  return defaultLogger;
}

/**
 * 设置默认 Logger
 */
export function setLogger(logger: Logger): void {
  defaultLogger = logger;
}

/**
 * 便捷函数：创建新 Logger
 */
export function createLogger(minLevel: LogLevel = 'info', verbose: boolean = false): Logger {
  return new Logger(minLevel, verbose);
}

// 导出便捷函数
export const log = {
  debug: (msg: string) => getLogger().debug(msg),
  verbose: (msg: string) => getLogger().verbose(msg),
  info: (msg: string) => getLogger().info(msg),
  warn: (msg: string) => getLogger().warn(msg),
  error: (msg: string) => getLogger().error(msg),
};

export const progress = (message: string, total: number) => getLogger().createProgress(message, total);
