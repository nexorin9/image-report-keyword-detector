/**
 * English language pack
 */

import { ZhCN } from './zh-cn';

export const en: Omit<ZhCN, never> = {
  // CLI 通用
  cli: {
    name: 'Image Report Keyword Omission Detector',
    description: 'Detects missing key description words in imaging reports to assist radiology QC',
    version: 'Version',
    detecting: 'Starting Detection',
    detectionComplete: 'Detection complete!',
    detectionFailed: 'Detection failed',
    configLoadFailed: 'Config file load failed, using default config',
    inputFile: 'Input file',
    loadedReports: 'Loaded {count} reports',
    totalReports: 'Total reports',
    missingKeywords: 'Missing keywords',
    overallOmissionRate: 'Overall omission rate',
    incrementalMode: 'Incremental detection mode',
    newReports: 'New reports',
    cacheHit: 'Cache hit',
    filteredReports: 'After date filtering',
    usingBuiltInRules: 'Using built-in rules, {count} rules total',
    loadedCustomRules: 'Loaded custom rules',
    ruleVersion: 'Rule version',
    rulesLoaded: 'Rules loaded',
    dataLoaded: 'Data loaded',
    detectionAnalysis: 'Detection analysis',
    reportGenerated: 'Report generated',
    total: 'Total',
    htmlReportGenerated: 'HTML report generated',
    csvReportGenerated: 'Omissions CSV generated',
    summaryCsvGenerated: 'Summary CSV generated',
    jsonResultGenerated: 'JSON result generated',
  },

  // 规则管理命令
  rules: {
    listTitle: 'Rules List ({count} rules)',
    viewTitle: 'Exam Part Rule Details',
    historyTitle: 'Rule Library Version History ({count} versions)',
    noHistory: 'No version history',
    versionSnapshotsDir: 'Version snapshots directory',
    confirmDelete: 'Confirm delete this rule?',
    confirmRevert: 'Confirm revert? This will create a new version',
    yesSkip: '--yes flag set, deleting directly',
    yesSkipRevert: '--yes flag set, reverting directly',
    operationCancelled: 'Delete operation cancelled',
    revertCancelled: 'Revert operation cancelled',
    ruleDeleted: 'Rule deleted',
    ruleAddSuccess: 'Successfully added {count} rules',
    ruleExportSuccess: 'Rules exported',
    ruleExportFailed: 'Export rules failed',
    ruleAddFailed: 'Add rules failed',
    ruleNotFound: 'Exam part rule not found',
    availableRules: 'Available rules',
    ruleNotFoundForRemove: 'Rule not found',
    ruleDeleteFailed: 'Delete failed',
    invalidVersion: 'Invalid version number',
    versionNotExist: 'Version {version} does not exist',
    versionRange: 'Available version range',
    alreadyAtVersion: 'Already at version {version}, no need to revert',
    revertSuccess: 'Successfully reverted to version {version}, current rule library has {count} rules',
    revertFailed: 'Revert failed',
    rollingBackToVersion: 'About to revert to version info',
    targetVersion: 'Target version',
    createTime: 'Create time',
    changeType: 'Change type',
    changeDescription: 'Change description',
    ruleCount: 'Rule count',
    currentVersion: 'Current version',
    aboutToDeleteRule: 'About to delete rule',
    examPart: 'Exam part',
    description: 'Description',
    requiredKeywords: 'Required keywords',
    optionalKeywords: 'Optional keywords',
  },

  // 示例数据生成
  generateSample: {
    description: 'Generate sample imaging report dataset (for demo and testing)',
    outputSampleGenerated: 'Sample data generated',
  },

  // 交互式模式
  interactive: {
    description: 'Start interactive CLI mode, guide user through detection configuration',
    startDetection: 'Start detection',
    interactiveModeError: 'Interactive mode error',
  },

  // HTML 报告
  report: {
    title: 'Image Report Keyword Omission Detection Report',
    detectionTime: 'Detection time',
    detectionDuration: 'Detection duration',
    overallOmissionRateChart: 'Overall Omission Rate Distribution',
    examPartOmissionRate: 'Omission Rate by Exam Part',
    topMissingKeywords: 'Top 10 Missing Keywords',
    examPartReportCount: 'Report Count by Exam Part',
    suspiciousReportDetails: 'Suspicious Report Details ({count} records)',
    noMissingDetected: 'No missing keywords detected',
    totalReports: 'Total reports',
    missingRecords: 'Missing records',
    overallOmissionRate: 'Overall omission rate',
    coveredExamParts: 'Covered exam parts',
    averageOmissionRate: 'Average omission rate',
    completeReports: 'Complete reports',
    missingReports: 'Missing reports',
    reportId: 'Report ID',
    examPart: 'Exam Part',
    missingKeyword: 'Missing Keyword',
    context: 'Context',
    patientId: 'Patient ID',
    reportDate: 'Report Date',
    pageOf: 'Page {page} of {total}',
    previousPage: 'Previous',
    nextPage: 'Next',
    downloadJson: 'Download JSON Result',
    systemFooter: 'Image Report Keyword Detector',
    recordsSampled: '({total} total records, showing {display} sampled)',
    totalKeywords: '({total} total keywords, showing top {display})',
  },

  // 数据加载
  dataLoader: {
    fileNotFound: 'File not found',
    formatNotSupported: 'Unsupported file format',
    loadFailed: 'Data load failed',
    requiredFieldMissing: 'Required field missing',
    skippedRecord: 'Record skipped',
  },

  // 通用
  common: {
    reports: '',
    records: '',
    items: '',
    seconds: 's',
    yes: 'y',
    no: 'n',
  },

  // 控制台输出（logger）
  logger: {
    startingDetection: 'Starting detection',
    loadingData: 'Loading data',
    applyingRules: 'Applying rules',
    detecting: 'Detecting',
    generatingReport: 'Generating report',
    complete: 'Complete',
    stepDataLoading: 'Data loading',
    stepRuleLoading: 'Rule loading',
    stepDetectionAnalysis: 'Detection analysis',
    stepReportGeneration: 'Report generation',
    stepTotal: 'Total',
    detectedOmissions: 'Detected {count} omissions',
    cacheDir: 'Cache directory',
    usingBatchMode: 'Using batch detection mode, {size} per batch',
  },
};

export type En = typeof en;
