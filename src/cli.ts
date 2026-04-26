/**
 * 影像报告关键描述遗漏检测系统 - CLI 主入口
 * 使用 commander.js 实现命令行接口
 */

import { Command, Option } from 'commander';
import { ImagingReport } from './types';
import { DataLoaderFactory } from './data-loader';
import { getDefaultRulesManager } from './rules/rules-manager';
import { KeywordDetector, DetectorCacheManager } from './detector';
import { HtmlGenerator, CsvExporter, JsonExporter } from './report-generator';
import { generateSampleData, reportsToCSV } from './commands/generate-sample';
import { runInteractiveMode } from './commands/interactive';
import { getLogger, setLogger, createLogger } from './utils/logger';
import { success, error, info, warn } from './utils/console';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import { loadConfig, getConfigSummary } from './config';
import readline from 'readline';
import packageJson from '../package.json';
import { setCurrentLanguage, t } from './i18n';

// 获取版本号
const version = packageJson.version as string;

// 创建全局 Logger
const globalLogger = createLogger('info', false);
setLogger(globalLogger);

// 创建 CLI 程序实例
const program = new Command();

// ==================== detect 命令 ====================
program
  .command('detect <input>')
  .description('对影像报告文件进行关键描述词缺失检测')
  .addOption(new Option('-o, --output <dir>', '输出目录').default('./output'))
  .addOption(new Option('-r, --rules <file>', '规则文件路径（可选，默认使用内置规则）'))
  .addOption(new Option('-f, --format <format>', '输出格式').choices(['csv', 'json', 'html', 'both']).default('both'))
  .addOption(new Option('--verbose', '显示详细处理过程').default(false))
  .addOption(new Option('--since <date>', '只检测指定日期之后的新报告（YYYY-MM-DD）'))
  .addOption(new Option('--batch-size <size>', '批处理大小').default(1000))
  .addOption(new Option('-c, --config <file>', '配置文件路径（JSON格式，可选）'))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect ./data/sample-reports.csv'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect ./reports.xlsx --output ./output --rules ./rules'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect ./data.json --format csv --verbose'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect ./reports.csv --since 2024-01-01 --batch-size 500'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect ./data.csv -c ./config/default-config.json'));
  })
  .action(async (input: string, options: any) => {
    const logger = getLogger();

    // 设置语言（从全局选项获取，因为 commander 在子命令中重复定义选项时有 bug）
    setCurrentLanguage(program.opts().lang as 'zh-CN' | 'en');
    const tr = t();

    // 加载配置文件（如果指定）
    if (options.config) {
      try {
        const appConfig = loadConfig(options.config);
        logger.verbose(`Config loaded: ${options.config}`);
        logger.verbose(getConfigSummary(appConfig));
      } catch (err) {
        warn(`${tr.cli.configLoadFailed}: ${(err as Error).message}`);
      }
    }

    // 设置 verbose 模式
    if (options.verbose) {
      logger.setVerbose(true);
    }

    const stepTimings: Array<{ name: string; durationMs: number; count?: number }> = [];
    const overallStartTime = Date.now();

    try {
      logger.printTitle(tr.cli.detecting);
      info(`${tr.cli.inputFile}: ${input}`);

      // 1. 加载数据
      const dataLoadStart = Date.now();
      const dataLoaderFactory = new DataLoaderFactory(logger);
      const reports: ImagingReport[] = dataLoaderFactory.load(input);
      stepTimings.push({ name: tr.logger.stepDataLoading, durationMs: Date.now() - dataLoadStart, count: reports.length });
      info(tr.cli.loadedReports.replace('{count}', String(reports.length)));

      // 过滤日期（如果指定了 since）
      let filteredReports = reports;
      let cacheManager: DetectorCacheManager | undefined;
      let useCache = false;

      if (options.since) {
        const sinceDate = new Date(options.since);
        // 初始化缓存管理器
        cacheManager = new DetectorCacheManager(path.dirname(path.resolve(input)), logger);
        cacheManager.load();
        useCache = true;

        // 使用缓存过滤需要检测的报告
        const rulesManager = getDefaultRulesManager();
        const currentRuleVersion = rulesManager.getCurrentVersion();

        filteredReports = cacheManager.filterUndetected(
          reports.map(r => ({ reportId: r.reportId, reportText: r.reportText, reportDate: r.reportDate })),
          sinceDate,
          currentRuleVersion
        ) as ImagingReport[];

        const cachedCount = filteredReports.filter(r => (r as any).cached).length;
        const newCount = filteredReports.length - cachedCount;

        if (cachedCount > 0) {
          info(`${tr.cli.incrementalMode}: ${filteredReports.length} ${tr.common.reports}`);
          info(`  - ${tr.cli.newReports}: ${newCount} ${tr.common.reports}`);
          info(`  - ${tr.cli.cacheHit}: ${cachedCount} ${tr.common.reports}`);
        } else {
          info(`${tr.cli.filteredReports}: ${filteredReports.length} ${tr.common.reports}`);
        }
      }

      // 2. 加载规则
      const rulesLoadStart = Date.now();
      const rulesManager = getDefaultRulesManager();
      if (options.rules) {
        rulesManager.loadRulesFromFile(options.rules);
        logger.verbose(`${tr.cli.loadedCustomRules}: ${options.rules}`);
      } else {
        logger.verbose(tr.cli.usingBuiltInRules.replace('{count}', String(rulesManager.getRulesCount())));
      }
      logger.verbose(`${tr.cli.ruleVersion}: v${rulesManager.getCurrentVersion()}`);
      stepTimings.push({ name: tr.logger.stepRuleLoading, durationMs: Date.now() - rulesLoadStart });

      // 3. 执行检测
      const detectStart = Date.now();
      const detector = new KeywordDetector(rulesManager, logger);

      // 设置批处理大小
      const batchSize = options.batchSize || 1000;
      detector.setBatchSize(batchSize);

      const allCachedOmissions: import('./types').KeywordOmission[] = [];
      let newReportsForDetection: ImagingReport[] = [];

      // 分离缓存命中的报告和新报告
      if (useCache && cacheManager) {
        for (const report of filteredReports) {
          if ((report as any).cached && (report as any).cachedOmissions) {
            allCachedOmissions.push(...(report as any).cachedOmissions);
          } else {
            newReportsForDetection.push(report);
          }
        }
        logger.verbose(`Cached omissions: ${allCachedOmissions.length}`);
        logger.verbose(`Reports to detect: ${newReportsForDetection.length}`);
      } else {
        newReportsForDetection = filteredReports;
      }

      // 对新报告执行检测
      let newDetectionResult: import('./types').DetectionResult | null = null;
      if (newReportsForDetection.length > 0) {
        // 大于10条报告时显示进度
        detector.setShowProgress(newReportsForDetection.length > 10 && !options.verbose);

        // 根据数据量选择检测方式
        if (newReportsForDetection.length > 5000 && batchSize > 0) {
          // 大数据量分批处理
          logger.verbose(tr.logger.usingBatchMode.replace('{size}', String(batchSize)));
          const batches: ImagingReport[][] = [];
          for (let i = 0; i < newReportsForDetection.length; i += batchSize) {
            batches.push(newReportsForDetection.slice(i, i + batchSize));
          }
          newDetectionResult = detector.detectBatches(batches);
        } else {
          newDetectionResult = detector.detect(newReportsForDetection);
        }

        // 更新缓存
        if (cacheManager) {
          cacheManager.updateCache(
            newReportsForDetection.map(r => ({ reportId: r.reportId, reportText: r.reportText })),
            newDetectionResult,
            rulesManager.getCurrentVersion()
          );
        }
      }

      // 合并缓存结果和新检测结果
      const result = newDetectionResult || {
        totalReports: 0,
        omissions: [],
        omissionRate: 0,
        byExamPart: [],
        detectionTimeMs: 0,
        detectedAt: new Date().toISOString(),
      };

      // 合并缺失记录
      const allOmissions = [...allCachedOmissions, ...result.omissions];

      // 使用 newDetectionResult 的统计信息（如果存在），否则从缓存报告重新统计
      let byExamPartStats: import('./types').ExamPartStatistics[] = [];

      if (newDetectionResult && newReportsForDetection.length > 0) {
        // 合并缓存报告和新报告的统计数据
        const examPartStatsMap = new Map<string, import('./types').ExamPartStatistics>();

        // 初始化所有规则部位的统计
        const rules = rulesManager.listRules();
        for (const rule of rules) {
          examPartStatsMap.set(rule.examPart, {
            examPart: rule.examPart,
            totalReports: 0,
            omissionCount: 0,
            reportsWithOmissions: 0,
            omissionRate: 0,
            keywordFrequency: {},
          });
        }

        // 添加新检测结果的统计
        for (const stat of newDetectionResult.byExamPart) {
          const existing = examPartStatsMap.get(stat.examPart);
          if (existing) {
            existing.totalReports += stat.totalReports;
            existing.omissionCount += stat.omissionCount;
            existing.reportsWithOmissions += stat.reportsWithOmissions;
            // 合并关键词频次
            for (const [kw, count] of Object.entries(stat.keywordFrequency)) {
              existing.keywordFrequency[kw] = (existing.keywordFrequency[kw] || 0) + count;
            }
          }
        }

        // 统计缓存命中的报告（只需要总数，不需要计算缺失，因为缺失已包含在 allCachedOmissions）
        for (const report of filteredReports) {
          if ((report as any).cached) {
            const matchedRule = rules.find(r => detector.matchExamPart(report.examPart, r.examPart));
            if (matchedRule) {
              const stats = examPartStatsMap.get(matchedRule.examPart);
              if (stats) {
                stats.totalReports++;
              }
            }
          }
        }

        byExamPartStats = Array.from(examPartStatsMap.values()).filter(s => s.totalReports > 0);

        // 更新各部位的缺失率
        for (const stats of byExamPartStats) {
          if (stats.totalReports > 0) {
            stats.omissionRate = Math.round((stats.reportsWithOmissions / stats.totalReports) * 10000) / 100;
          }
        }
      }

      // 计算总体缺失率
      const totalReportsWithRules = byExamPartStats.reduce((sum, s) => sum + s.totalReports, 0);
      const omissionRate = totalReportsWithRules > 0
        ? Math.round((allOmissions.length / totalReportsWithRules) * 10000) / 100
        : 0;

      const finalResult: import('./types').DetectionResult = {
        totalReports: filteredReports.length,
        omissions: allOmissions,
        omissionRate: omissionRate,
        byExamPart: byExamPartStats,
        detectionTimeMs: Date.now() - detectStart,
        detectedAt: new Date().toISOString(),
      };

      stepTimings.push({ name: tr.logger.stepDetectionAnalysis, durationMs: Date.now() - detectStart, count: finalResult.omissions.length });

      info(`${tr.cli.totalReports}: ${finalResult.totalReports}`);
      info(`${tr.cli.missingKeywords}: ${finalResult.omissions.length}`);
      info(`${tr.cli.overallOmissionRate}: ${finalResult.omissionRate.toFixed(2)}%`);

      // 4. 生成输出
      const outputStart = Date.now();
      const outputDir = path.resolve(options.output);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // 生成 HTML 报告
      if (options.format === 'html' || options.format === 'both') {
        const htmlGenerator = new HtmlGenerator(program.opts().lang as 'zh-CN' | 'en');
        const htmlPath = path.join(outputDir, 'detection-report.html');
        htmlGenerator.generateReport(finalResult, htmlPath, { includeJsonLink: options.format === 'both' });
        success(`${tr.cli.htmlReportGenerated}: ${htmlPath}`);
      }

      // 导出 CSV 清单
      if (options.format === 'csv' || options.format === 'both') {
        const csvExporter = new CsvExporter();
        const omissionsCsvPath = path.join(outputDir, 'omissions.csv');
        const summaryCsvPath = path.join(outputDir, 'summary.csv');
        csvExporter.exportOmissionsCSV(finalResult, omissionsCsvPath);
        csvExporter.exportSummaryCSV(finalResult, summaryCsvPath);
        success(`${tr.cli.csvReportGenerated}: ${omissionsCsvPath}`);
        success(`${tr.cli.summaryCsvGenerated}: ${summaryCsvPath}`);
      }

      // 导出 JSON 结果
      if (options.format === 'json' || options.format === 'both') {
        const jsonExporter = new JsonExporter();
        const jsonPath = path.join(outputDir, 'detection-result.json');
        jsonExporter.exportResultJSON(finalResult, jsonPath);
        success(`${tr.cli.jsonResultGenerated}: ${jsonPath}`);
      }

      stepTimings.push({ name: tr.logger.stepReportGeneration, durationMs: Date.now() - outputStart });

      // 打印步骤摘要
      const totalElapsed = Date.now() - overallStartTime;
      stepTimings.push({ name: tr.logger.stepTotal, durationMs: totalElapsed });

      logger.printStepSummary(stepTimings);
      success(tr.cli.detectionComplete);
    } catch (err) {
      error(`${tr.cli.detectionFailed}: ${(err as Error).message}`);
      if (options.verbose) {
        console.error(err);
      }
      process.exit(1);
    }
  });

// ==================== rules 命令 ====================
const rulesCommand = program
  .command('rules')
  .description('规则管理命令：查看、添加、删除、导出、回滚检查部位规则')
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('可用子命令 (Subcommands):'));
    console.log('  ' + chalk.cyan('rules list') + '          列出所有检查部位规则');
    console.log('  ' + chalk.cyan('rules view <部位>') + '     查看指定部位的完整规则');
    console.log('  ' + chalk.cyan('rules add <file>') + '      从 JSON 文件添加规则');
    console.log('  ' + chalk.cyan('rules remove <部位>') + '   删除指定部位的规则');
    console.log('  ' + chalk.cyan('rules export <file>') + '   导出当前规则库到文件');
    console.log('  ' + chalk.cyan('rules history') + '         查看规则库版本历史');
    console.log('  ' + chalk.cyan('rules revert <version>') + ' 回滚到指定版本');
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules list'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules view 胸部CT'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules add ./my-rule.json'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules remove 腹部B超'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules export ./backup.json'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules history'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules revert 3'));
  });

rulesCommand
  .command('list')
  .description('列出所有检查部位规则')
  .addOption(new Option('--json', '以 JSON 格式输出').default(false))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules list'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules list --json'));
  })
  .action((options: any) => {
    const rulesManager = getDefaultRulesManager();
    const rules = rulesManager.listRules();

    if (options.json) {
      console.log(JSON.stringify(rules, null, 2));
    } else {
      console.log(chalk.bold(`\n规则列表 (共 ${rules.length} 条)\n`));
      rules.forEach((rule: any, index: number) => {
        console.log(chalk.cyan(`${index + 1}. ${rule.examPart}`));
        console.log(`   描述: ${rule.description}`);
        console.log(`   必填关键词 (${rule.requiredKeywords.length}): ${rule.requiredKeywords.slice(0, 5).join(', ')}${rule.requiredKeywords.length > 5 ? '...' : ''}`);
        if (rule.optionalKeywords && rule.optionalKeywords.length > 0) {
          console.log(`   可选关键词 (${rule.optionalKeywords.length}): ${rule.optionalKeywords.slice(0, 5).join(', ')}${rule.optionalKeywords.length > 5 ? '...' : ''}`);
        }
        console.log();
      });
    }
  });

rulesCommand
  .command('view <examPart>')
  .description('查看指定检查部位的完整规则')
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules view 胸部CT'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules view 腹部B超'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules view 头颅MRI'));
  })
  .action((examPart: string) => {
    const rulesManager = getDefaultRulesManager();
    const rule = rulesManager.getRule(examPart);

    if (!rule) {
      error(`未找到检查部位规则: ${examPart}`);
      const availableRules = rulesManager.listRules().map(r => r.examPart);
      info(`可用规则: ${availableRules.join(', ')}`);
      process.exit(1);
    }

    console.log(JSON.stringify(rule, null, 2));
  });

rulesCommand
  .command('add <file>')
  .description('从 JSON 文件添加规则')
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules add ./rules/my-custom-rule.json'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules add ./rules/chest-ct.json'));
  })
  .action((file: string) => {
    try {
      const rulesManager = getDefaultRulesManager();
      const loadedRules = rulesManager.loadRulesFromFile(file);
      success(`成功添加 ${loadedRules.length} 条规则`);
    } catch (err) {
      error(`添加规则失败: ${(err as Error).message}`);
      process.exit(1);
    }
  });

rulesCommand
  .command('remove <examPart>')
  .description('删除指定检查部位的规则')
  .addOption(new Option('-y, --yes', '跳过确认提示直接删除').default(false))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules remove 胸部CT'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules remove 腹部B超 --yes'));
  })
  .action(async (examPart: string, options: any) => {
    const rulesManager = getDefaultRulesManager();

    if (!rulesManager.hasRule(examPart)) {
      error(`未找到规则: ${examPart}`);
      const availableRules = rulesManager.listRules().map(r => r.examPart);
      info(`可用规则: ${availableRules.join(', ')}`);
      process.exit(1);
    }

    // 显示待删除规则信息
    const rule = rulesManager.getRule(examPart)!;
    console.log(chalk.bold('\n即将删除规则:'));
    console.log(`  检查部位: ${chalk.cyan(examPart)}`);
    console.log(`  描述: ${rule.description}`);
    console.log(`  必填关键词 (${rule.requiredKeywords.length}): ${rule.requiredKeywords.slice(0, 5).join(', ')}${rule.requiredKeywords.length > 5 ? '...' : ''}`);

    // 确认提示
    if (options.yes) {
      console.log(chalk.yellow('--yes 参数已设置，直接删除'));
    } else {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });

      const answer = await new Promise<string>((resolve) => {
        rl.question(chalk.yellow('\n确认删除此规则? (y/N): '), (ans: string) => {
          rl.close();
          resolve(ans);
        });
      });

      if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
        info('已取消删除操作');
        process.exit(0);
      }
    }

    const deleted = rulesManager.removeRule(examPart);
    if (deleted) {
      success(`已删除规则: ${examPart}`);
    } else {
      error('删除失败');
      process.exit(1);
    }
  });

rulesCommand
  .command('export <file>')
  .description('导出当前规则库到指定文件')
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules export ./backup/rules-backup.json'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules export ./rules/my-rules.json'));
  })
  .action((file: string) => {
    try {
      const rulesManager = getDefaultRulesManager();
      rulesManager.exportRules(file);
      success(`规则已导出: ${file}`);
    } catch (err) {
      error(`导出规则失败: ${(err as Error).message}`);
      process.exit(1);
    }
  });

rulesCommand
  .command('history')
  .description('查看规则库版本历史')
  .addOption(new Option('--json', '以 JSON 格式输出').default(false))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules history'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules history --json'));
  })
  .action((options: any) => {
    const rulesManager = getDefaultRulesManager();
    const history = rulesManager.getVersionHistory();

    if (history.length === 0) {
      info('暂无版本历史记录');
      return;
    }

    if (options.json) {
      console.log(JSON.stringify(history, null, 2));
    } else {
      console.log(chalk.bold(`\n规则库版本历史 (共 ${history.length} 个版本)\n`));
      console.log(chalk.dim('版本   时间                      类型      描述                        规则数'));
      console.log(chalk.dim('─'.repeat(90)));

      for (const entry of history) {
        const time = new Date(entry.timestamp).toLocaleString('zh-CN');
        const changeTypeColor = entry.changeType === 'add' ? chalk.green :
          entry.changeType === 'update' ? chalk.yellow :
            entry.changeType === 'remove' ? chalk.red :
              entry.changeType === 'load' ? chalk.cyan : chalk.dim;
        console.log(
          `v${entry.version.toString().padEnd(6)}` +
          chalk.dim(time.padEnd(24)) +
          changeTypeColor(entry.changeType.padEnd(8)) +
          chalk.white(entry.description.padEnd(26)) +
          chalk.gray(entry.rulesCount.toString())
        );
      }
      console.log();
      info(`版本快照存储目录: ${rulesManager.getVersionsDir()}`);
    }
  });

rulesCommand
  .command('revert <version>')
  .description('回滚到指定版本（version 为版本号）')
  .addOption(new Option('-y, --yes', '跳过确认提示直接回滚').default(false))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules revert 3'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules revert 1 --yes'));
  })
  .action(async (versionStr: string, options: any) => {
    const version = parseInt(versionStr, 10);
    if (isNaN(version) || version < 1) {
      error(`无效的版本号: ${versionStr}，请输入正整数`);
      process.exit(1);
    }

    const rulesManager = getDefaultRulesManager();
    const currentVersion = rulesManager.getCurrentVersion();

    if (version === currentVersion) {
      info(`当前已是版本 ${version}，无需回滚`);
      return;
    }

    const snapshot = rulesManager.getVersionSnapshot(version);
    if (!snapshot) {
      error(`版本 ${version} 不存在，可用的版本范围: 1 - ${currentVersion - 1}`);
      process.exit(1);
    }

    // 显示待回滚版本信息
    const snapshotTime = new Date(snapshot.timestamp).toLocaleString('zh-CN');
    console.log(chalk.bold('\n即将回滚到版本信息:'));
    console.log(`  目标版本: ${chalk.cyan('v' + version)}`);
    console.log(`  创建时间: ${snapshotTime}`);
    console.log(`  变更类型: ${snapshot.changeType}`);
    console.log(`  变更描述: ${snapshot.description}`);
    console.log(`  规则数量: ${snapshot.rules.length}`);
    console.log(`  当前版本: ${chalk.yellow('v' + currentVersion)}`);

    // 确认提示
    if (options.yes) {
      console.log(chalk.yellow('--yes 参数已设置，直接回滚'));
    } else {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });

      const answer = await new Promise<string>((resolve) => {
        rl.question(chalk.yellow('\n确认回滚? 此操作将创建新版本 (y/N): '), (ans: string) => {
          rl.close();
          resolve(ans);
        });
      });

      if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
        info('已取消回滚操作');
        process.exit(0);
      }
    }

    try {
      const revertedRules = rulesManager.revertToVersion(version);
      success(`已成功回滚到版本 ${version}，当前规则库共 ${revertedRules.length} 条规则`);
    } catch (err) {
      error(`回滚失败: ${(err as Error).message}`);
      process.exit(1);
    }
  });

// ==================== generate-sample 命令 ====================
program
  .command('generate-sample')
  .description('生成模拟影像报告数据集（用于演示和测试）')
  .addOption(new Option('-c, --count <number>', '生成报告数量').default(50))
  .addOption(new Option('-o, --output <file>', '输出文件路径（默认输出到 stdout）'))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector generate-sample'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector generate-sample --count 100 --output ./data/reports.csv'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector generate-sample -c 200 -o ./sample-data.csv'));
  })
  .action((options: any) => {
    const count = parseInt(options.count, 10);
    const reports = generateSampleData(count);
    const csvContent = reportsToCSV(reports);

    if (options.output) {
      const outputPath = path.resolve(options.output);
      const outputDir = path.dirname(outputPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
      fs.writeFileSync(outputPath, csvContent, 'utf-8');
      success(`示例数据已生成: ${outputPath}`);
    } else {
      console.log(csvContent);
    }
  });

// ==================== 全局参数 ====================
program
  .name('image-report-keyword-detector')
  .description('影像报告关键描述遗漏检测系统 - 对影像学报告文本进行关键描述词缺失检测，辅助放射科质控')
  .version(version)
  .addOption(new Option('-v, --verbose', '显示详细处理过程').default(false))
  .addOption(new Option('--lang <lang>', '语言').choices(['zh-CN', 'en']).default('zh-CN'))
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('快速开始 (Quick Start):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect ./data/reports.csv'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules list'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector generate-sample --count 50 --output ./data/sample.csv'));
    console.log('');
    console.log(chalk.bold('查看完整帮助:'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector detect --help'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector rules --help'));
  });

// ==================== interactive 命令 ====================
program
  .command('interactive')
  .description('启动交互式 CLI 模式，逐步引导用户完成检测配置')
  .on('--help', () => {
    console.log('');
    console.log(chalk.bold('示例 (Examples):'));
    console.log('  ' + chalk.cyan('image-report-keyword-detector interactive'));
  })
  .action(async () => {
    try {
      // 运行交互式模式获取配置
      const config = await runInteractiveMode();

      // 设置 verbose 模式
      const logger = getLogger();
      if (config.verbose) {
        logger.setVerbose(true);
      }

      const stepTimings: Array<{ name: string; durationMs: number; count?: number }> = [];
      const overallStartTime = Date.now();

      try {
        logger.printTitle('开始检测');
        info(`输入文件: ${config.input}`);

        // 1. 加载数据
        const dataLoadStart = Date.now();
        const dataLoaderFactory = new DataLoaderFactory(logger);
        const reports: ImagingReport[] = dataLoaderFactory.load(config.input);
        stepTimings.push({ name: '数据加载', durationMs: Date.now() - dataLoadStart, count: reports.length });
        info(`已加载 ${reports.length} 份报告`);

        // 2. 加载规则
        const rulesLoadStart = Date.now();
        const rulesManager = getDefaultRulesManager();
        if (config.rules) {
          rulesManager.loadRulesFromFile(config.rules);
          logger.verbose(`已加载自定义规则: ${config.rules}`);
        } else {
          logger.verbose(`使用内置规则库，共 ${rulesManager.getRulesCount()} 条规则`);
        }
        logger.verbose(`规则库版本: v${rulesManager.getCurrentVersion()}`);
        stepTimings.push({ name: '规则加载', durationMs: Date.now() - rulesLoadStart });

        // 3. 执行检测
        const detectStart = Date.now();
        const detector = new KeywordDetector(rulesManager, logger);

        detector.setShowProgress(reports.length > 10 && !config.verbose);
        const detectionResult = detector.detect(reports);
        stepTimings.push({ name: '检测分析', durationMs: Date.now() - detectStart, count: detectionResult.omissions.length });

        info(`总报告数: ${detectionResult.totalReports}`);
        info(`缺失描述词: ${detectionResult.omissions.length}`);
        info(`总体缺失率: ${detectionResult.omissionRate.toFixed(2)}%`);

        // 4. 生成输出
        const outputStart = Date.now();
        const outputDir = path.resolve(config.output);
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }

        // 生成 HTML 报告
        if (config.format === 'html' || config.format === 'both') {
          const htmlGenerator = new HtmlGenerator(program.opts().lang as 'zh-CN' | 'en');
          const htmlPath = path.join(outputDir, 'detection-report.html');
          htmlGenerator.generateReport(detectionResult, htmlPath, { includeJsonLink: config.format === 'both' });
          success(`HTML 报告已生成: ${htmlPath}`);
        }

        // 导出 CSV 清单
        if (config.format === 'csv' || config.format === 'both') {
          const csvExporter = new CsvExporter();
          const omissionsCsvPath = path.join(outputDir, 'omissions.csv');
          const summaryCsvPath = path.join(outputDir, 'summary.csv');
          csvExporter.exportOmissionsCSV(detectionResult, omissionsCsvPath);
          csvExporter.exportSummaryCSV(detectionResult, summaryCsvPath);
          success(`缺失清单 CSV 已生成: ${omissionsCsvPath}`);
          success(`汇总 CSV 已生成: ${summaryCsvPath}`);
        }

        // 导出 JSON 结果
        if (config.format === 'json' || config.format === 'both') {
          const jsonExporter = new JsonExporter();
          const jsonPath = path.join(outputDir, 'detection-result.json');
          jsonExporter.exportResultJSON(detectionResult, jsonPath);
          success(`JSON 结果已生成: ${jsonPath}`);
        }

        stepTimings.push({ name: '报告生成', durationMs: Date.now() - outputStart });

        // 打印步骤摘要
        const totalElapsed = Date.now() - overallStartTime;
        stepTimings.push({ name: '总计', durationMs: totalElapsed });

        logger.printStepSummary(stepTimings);
        success('检测完成！');
      } catch (err) {
        error(`检测失败: ${(err as Error).message}`);
        if (config.verbose) {
          console.error(err);
        }
        process.exit(1);
      }
    } catch (err) {
      error(`交互模式异常: ${(err as Error).message}`);
      process.exit(1);
    }
  });

// 解析命令行参数
program.parse(process.argv);