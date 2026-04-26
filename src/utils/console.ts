/**
 * 彩色终端输出模块
 * 使用 chalk 实现跨平台彩色输出（Windows 兼容）
 */

import chalk from 'chalk';

// 彩色输出函数
export function success(msg: string): void {
  console.log(`${chalk.green('✓')} ${msg}`);
}

export function error(msg: string): void {
  console.error(`${chalk.red('✗')} ${msg}`);
}

export function warning(msg: string): void {
  console.log(`${chalk.yellow('⚠')} ${msg}`);
}

export const warn = warning;

export function info(msg: string): void {
  console.log(`${chalk.cyan('ℹ')} ${msg}`);
}

export function muted(msg: string): void {
  console.log(chalk.gray(msg));
}

export function highlight(msg: string): void {
  console.log(chalk.bold.cyan(msg));
}

export function dim(msg: string): void {
  console.log(chalk.dim(msg));
}

// 带颜色的标题输出（用于 --verbose 模式）
export function title(msg: string): void {
  console.log(chalk.bold.cyan(`\n=== ${msg} ===`));
}

// 分隔线
export function divider(): void {
  console.log(chalk.gray('─'.repeat(60)));
}

// 列表项输出
export function listItem(label: string, value: string | number): void {
  console.log(`  ${chalk.cyan(label)}: ${value}`);
}