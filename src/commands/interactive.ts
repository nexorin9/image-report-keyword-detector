/**
 * 交互式 CLI 模式
 * 使用 inquirer.js 实现交互式选择
 */

import * as path from 'path';
import * as fs from 'fs';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { getDefaultRulesManager } from '../rules/rules-manager';
import { success, error, info, warning } from '../utils/console';

/**
 * 交互式检测流程
 * 逐步引导用户选择：输入文件、规则库、输出目录、报告格式
 */
export async function runInteractiveMode(): Promise<{
  input: string;
  rules: string | undefined;
  output: string;
  format: 'csv' | 'json' | 'html' | 'both';
  verbose: boolean;
}> {
  console.log(chalk.bold('\n📋 影像报告关键描述遗漏检测系统 - 交互模式\n'));
  console.log(chalk.dim('='.repeat(50)));
  console.log(chalk.dim('按提示逐步完成检测配置\n'));

  const projectRoot = process.cwd();
  const dataDir = path.join(projectRoot, 'data');
  const rulesDir = path.join(projectRoot, 'rules');

  // 1. 选择输入文件
  console.log(chalk.cyan('\n📁 步骤 1/5: 选择输入文件\n'));

  // 获取 data 目录下可用的报告文件
  const availableFiles: Array<{ name: string; value: string }> = [];

  if (fs.existsSync(dataDir)) {
    const files = fs.readdirSync(dataDir);
    for (const file of files) {
      const ext = path.extname(file).toLowerCase();
      if (['.csv', '.json', '.xlsx', '.xls'].includes(ext)) {
        availableFiles.push({
          name: `  ${file}`,
          value: path.join(dataDir, file),
        });
      }
    }
  }

  // 添加手动输入选项
  const inputChoices: Array<{ name: string; value: string }> = [
    ...availableFiles.map(f => ({
      name: f.name,
      value: f.value,
    })),
    {
      name: '  🔤 手动输入文件路径',
      value: '__manual__',
    },
  ];

  const inputAnswer = await inquirer.prompt([
    {
      type: 'select',
      name: 'inputMethod',
      message: '请选择输入文件：',
      choices: inputChoices,
      pageSize: 15,
    },
  ]);

  let inputPath: string;

  if (inputAnswer.inputMethod === '__manual__') {
    const manualAnswer = await inquirer.prompt([
      {
        type: 'input',
        name: 'inputPath',
        message: '请输入报告文件路径：',
        validate: (input: string) => {
          if (!input.trim()) {
            return '文件路径不能为空';
          }
          const resolved = path.resolve(input.trim());
          if (!fs.existsSync(resolved)) {
            return `文件不存在: ${resolved}`;
          }
          return true;
        },
      },
    ]);
    inputPath = path.resolve(manualAnswer.inputPath.trim());
  } else {
    inputPath = inputAnswer.inputMethod;
  }

  console.log(chalk.green(`  ✓ 已选择: ${path.basename(inputPath)}`));

  // 2. 选择规则库
  console.log(chalk.cyan('\n📋 步骤 2/5: 选择规则库\n'));

  const rulesManager = getDefaultRulesManager();
  const builtInRules = rulesManager.getBuiltInRules();

  const rulesAnswer = await inquirer.prompt([
    {
      type: 'select',
      name: 'rulesChoice',
      message: '请选择规则库：',
      choices: [
        {
          name: '  📦 使用内置规则（推荐）',
          value: 'builtin',
        },
        {
          name: '  📁 加载自定义规则文件',
          value: 'custom',
        },
        {
          name: '  🔤 不加载额外规则（使用当前已加载的规则）',
          value: 'none',
        },
      ],
    },
  ]);

  let rulesPath: string | undefined;

  if (rulesAnswer.rulesChoice === 'builtin') {
    rulesPath = undefined; // 使用内置规则
    console.log(chalk.green(`  ✓ 将使用内置规则（${builtInRules.length} 条检查部位规则）`));
  } else if (rulesAnswer.rulesChoice === 'custom') {
    // 列出 rules 目录下的规则文件
    const ruleFiles: Array<{ name: string; value: string }> = [];

    if (fs.existsSync(rulesDir)) {
      const files = fs.readdirSync(rulesDir);
      for (const file of files) {
        const ext = path.extname(file).toLowerCase();
        if (ext === '.json' && file !== 'index.json') {
          ruleFiles.push({
            name: `  ${file}`,
            value: path.join(rulesDir, file),
          });
        }
      }
    }

    if (ruleFiles.length === 0) {
      warning('  rules 目录下未找到自定义规则文件，将使用内置规则');
      rulesPath = undefined;
    } else {
      const customRuleAnswer = await inquirer.prompt([
        {
          type: 'select',
          name: 'ruleFile',
          message: '请选择规则文件：',
          choices: [
            ...ruleFiles,
            {
              name: '  🔤 手动输入规则文件路径',
              value: '__manual__',
            },
          ],
          pageSize: 15,
        },
      ]);

      if (customRuleAnswer.ruleFile === '__manual__') {
        const manualAnswer = await inquirer.prompt([
          {
            type: 'input',
            name: 'rulesPath',
            message: '请输入规则文件路径：',
            validate: (input: string) => {
              if (!input.trim()) {
                return '文件路径不能为空';
              }
              const resolved = path.resolve(input.trim());
              if (!fs.existsSync(resolved)) {
                return `文件不存在: ${resolved}`;
              }
              return true;
            },
          },
        ]);
        rulesPath = path.resolve(manualAnswer.rulesPath.trim());
      } else {
        rulesPath = customRuleAnswer.ruleFile;
      }

      console.log(chalk.green(`  ✓ 已选择规则: ${path.basename(rulesPath!)}`));
    }
  } else {
    rulesPath = undefined;
    console.log(chalk.green(`  ✓ 将使用当前已加载的规则`));
  }

  // 3. 选择输出目录
  console.log(chalk.cyan('\n📋 步骤 3/5: 选择输出目录\n'));

  const outputAnswer = await inquirer.prompt([
    {
      type: 'select',
      name: 'outputChoice',
      message: '请选择输出目录：',
      choices: [
        {
          name: '  📂 使用默认目录 (./output)',
          value: './output',
        },
        {
          name: '  📁 选择已有目录',
          value: '__select__',
        },
        {
          name: '  🔤 手动输入目录路径',
          value: '__manual__',
        },
      ],
    },
  ]);

  let outputDir: string;

  if (outputAnswer.outputChoice === './output') {
    outputDir = './output';
  } else if (outputAnswer.outputChoice === '__select__') {
    // 列出当前目录下的一级子目录
    const subDirs: Array<{ name: string; value: string }> = [];
    const entries = fs.readdirSync(projectRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        subDirs.push({
          name: `  ${entry.name}/`,
          value: path.join(projectRoot, entry.name),
        });
      }
    }

    if (subDirs.length === 0) {
      warning('  未找到可用的子目录，将使用默认目录');
      outputDir = './output';
    } else {
      const selectAnswer = await inquirer.prompt([
        {
          type: 'select',
          name: 'outputDir',
          message: '请选择输出目录：',
          choices: [
            ...subDirs,
            {
              name: '  🔤 手动输入目录路径',
              value: '__manual__',
            },
          ],
          pageSize: 15,
        },
      ]);

      if (selectAnswer.outputDir === '__manual__') {
        const manualAnswer = await inquirer.prompt([
          {
            type: 'input',
            name: 'outputDir',
            message: '请输入输出目录路径：',
            validate: (input: string) => {
              if (!input.trim()) {
                return '目录路径不能为空';
              }
              return true;
            },
          },
        ]);
        outputDir = path.resolve(manualAnswer.outputDir.trim());
      } else {
        outputDir = selectAnswer.outputDir;
      }
    }
  } else {
    const manualAnswer = await inquirer.prompt([
      {
        type: 'input',
        name: 'outputDir',
        message: '请输入输出目录路径：',
        validate: (input: string) => {
          if (!input.trim()) {
            return '目录路径不能为空';
          }
          return true;
        },
      },
    ]);
    outputDir = path.resolve(manualAnswer.outputDir.trim());
  }

  // 确保输出目录存在
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  console.log(chalk.green(`  ✓ 输出目录: ${outputDir}`));

  // 4. 选择报告格式
  console.log(chalk.cyan('\n📋 步骤 4/5: 选择报告格式\n'));

  const formatAnswer = await inquirer.prompt([
    {
      type: 'select',
      name: 'format',
      message: '请选择输出格式：',
      choices: [
        {
          name: '  📊 HTML + CSV + JSON（完整报告，推荐）',
          value: 'both',
        },
        {
          name: '  📄 仅 HTML 报告',
          value: 'html',
        },
        {
          name: '  📋 仅 CSV 清单',
          value: 'csv',
        },
        {
          name: '  📦 仅 JSON 结果',
          value: 'json',
        },
      ],
    },
  ]);

  console.log(chalk.green(`  ✓ 已选择格式: ${formatAnswer.format}`));

  // 5. 是否启用详细输出
  console.log(chalk.cyan('\n📋 步骤 5/5: 输出详细程度\n'));

  const verboseAnswer = await inquirer.prompt([
    {
      type: 'select',
      name: 'verbose',
      message: '是否显示详细处理过程：',
      choices: [
        {
          name: '  📝 是（显示详细日志）',
          value: true,
        },
        {
          name: '  🚫 否（简洁输出）',
          value: false,
        },
      ],
    },
  ]);

  console.log(chalk.green(`  ✓ 详细模式: ${verboseAnswer.verbose ? '开启' : '关闭'}`));

  // 汇总确认
  console.log(chalk.dim('\n' + '='.repeat(50)));
  console.log(chalk.bold('\n📋 配置汇总\n'));
  console.log(`  ${chalk.cyan('输入文件:')} ${path.basename(inputPath)}`);
  if (rulesPath) {
    console.log(`  ${chalk.cyan('规则文件:')} ${path.basename(rulesPath)}`);
  } else {
    console.log(`  ${chalk.cyan('规则文件:')} 内置规则`);
  }
  console.log(`  ${chalk.cyan('输出目录:')} ${outputDir}`);
  console.log(`  ${chalk.cyan('输出格式:')} ${formatAnswer.format}`);
  console.log(`  ${chalk.cyan('详细模式:')} ${verboseAnswer.verbose ? '开启' : '关闭'}`);

  const confirmAnswer = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirmed',
      message: '\n确认开始检测？',
      default: true,
    },
  ]);

  if (!confirmAnswer.confirmed) {
    console.log(chalk.yellow('\n已取消操作'));
    process.exit(0);
  }

  return {
    input: inputPath,
    rules: rulesPath,
    output: outputDir,
    format: formatAnswer.format,
    verbose: verboseAnswer.verbose,
  };
}
