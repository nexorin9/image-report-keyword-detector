/**
 * HTML 报告生成器
 * 生成带 ECharts 图表的 HTML 可视化报告
 */

import * as fs from 'fs';
import * as path from 'path';
import { DetectionResult, KeywordOmission } from '../types';
import { Language, Translations } from '../i18n';

/**
 * HTML 报告生成器类
 */
export class HtmlGenerator {
  private lang: Language;
  private tr: Translations;

  constructor(lang: Language = 'zh-CN') {
    this.lang = lang;
    // 动态导入 i18n 以避免循环依赖
    const { getTranslations } = require('../i18n');
    this.tr = getTranslations(lang);
  }

  /**
   * 生成 HTML 报告
   * @param result 检测结果
   * @param outputPath 输出文件路径
   * @param options 可选配置
   */
  public generateReport(result: DetectionResult, outputPath: string, options?: { includeJsonLink?: boolean; lang?: Language }): void {
    if (options?.lang) {
      this.lang = options.lang;
      const { getTranslations } = require('../i18n');
      this.tr = getTranslations(options.lang);
    }
    const html = this.buildHtml(result, options);
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(outputPath, html, 'utf-8');

    // 复制 styles.css 到输出目录，确保 HTML 报告可独立运行
    const stylesCssPath = path.join(__dirname, 'styles.css');
    const outputCssPath = path.join(dir, 'styles.css');
    if (fs.existsSync(stylesCssPath)) {
      fs.copyFileSync(stylesCssPath, outputCssPath);
    }
  }

  /**
   * 构建完整 HTML 页面
   * @param result 检测结果
   * @param options 可选配置
   * @returns HTML 字符串
   */
  private buildHtml(result: DetectionResult, options?: { includeJsonLink?: boolean }): string {
    const omissionRateChartOption = this.buildOmissionRateChartOption(result);
    const byExamPartChartOption = this.buildByExamPartChartOption(result);
    const topKeywordsChartOption = this.buildTopKeywordsChartOption(result);
    const examPartCountChartOption = this.buildExamPartCountChartOption(result);
    const summaryCards = this.renderSummaryCard(result);
    const detailTable = this.renderDetailTable(result.omissions);

    const locale = this.lang === 'en' ? 'en-US' : 'zh-CN';
    const reportDate = result.detectedAt ? new Date(result.detectedAt).toLocaleString(locale) : new Date().toLocaleString(locale);
    const duration = result.detectionTimeMs ? (result.detectionTimeMs / 1000).toFixed(2) + this.tr.common.seconds : '-';

    return `<!DOCTYPE html>
<html lang="${this.lang === 'en' ? 'en' : 'zh-CN'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${this.tr.report.title}</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${this.tr.report.title}</h1>
      <div class="subtitle">
        ${this.tr.report.detectionTime}: ${reportDate}
        &nbsp;|&nbsp;
        ${this.tr.report.detectionDuration}: ${duration}
      </div>
    </div>

    <div class="summary-cards">
      ${summaryCards}
    </div>

    <div class="charts-grid">
      <div class="chart-card">
        <div class="chart-title">${this.tr.report.overallOmissionRateChart}</div>
        <div class="chart-container" id="omissionRateChart"></div>
      </div>
      <div class="chart-card">
        <div class="chart-title">${this.tr.report.examPartOmissionRate}</div>
        <div class="chart-container" id="byExamPartChart"></div>
      </div>
      <div class="chart-card">
        <div class="chart-title">${this.tr.report.topMissingKeywords}</div>
        <div class="chart-container" id="topKeywordsChart"></div>
      </div>
      <div class="chart-card">
        <div class="chart-title">${this.tr.report.examPartReportCount}</div>
        <div class="chart-container" id="examPartCountChart"></div>
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-title">${this.tr.report.suspiciousReportDetails.replace('{count}', String(result.omissions.length))}</div>
      ${result.omissions.length > 0 ? detailTable : `<div class="empty-state"><div class="icon">🎉</div><div>${this.tr.report.noMissingDetected}</div></div>`}
    </div>

    <div class="footer">
      ${options?.includeJsonLink ? `<div class="download-links"><a href="detection-result.json" class="download-link">📥 ${this.tr.report.downloadJson}</a></div>` : ''}
      ${this.tr.report.systemFooter}
    </div>
  </div>

  <script>
    document.addEventListener('DOMContentLoaded', function() {
      // 缺失率饼图
      const omissionRateChart = echarts.init(document.getElementById('omissionRateChart'));
      omissionRateChart.setOption(${omissionRateChartOption});

      // 各部位缺失率对比
      const byExamPartChart = echarts.init(document.getElementById('byExamPartChart'));
      byExamPartChart.setOption(${byExamPartChartOption});

      // 高频缺失关键词
      const topKeywordsChart = echarts.init(document.getElementById('topKeywordsChart'));
      topKeywordsChart.setOption(${topKeywordsChartOption});

      // 各部位报告数量
      const examPartCountChart = echarts.init(document.getElementById('examPartCountChart'));
      examPartCountChart.setOption(${examPartCountChartOption});

      // 响应式调整
      window.addEventListener('resize', function() {
        omissionRateChart.resize();
        byExamPartChart.resize();
        topKeywordsChart.resize();
        examPartCountChart.resize();
      });

      // 表格排序
      initTableSort();
    });

    // 表格排序功能
    function initTableSort() {
      const headers = document.querySelectorAll('th[data-sort]');
      let currentSort = { column: null, direction: 'asc' };

      headers.forEach(function(header) {
        header.addEventListener('click', function() {
          const column = this.dataset.sort;
          const table = document.querySelector('table');
          const tbody = table.querySelector('tbody');
          const rows = Array.from(tbody.querySelectorAll('tr'));

          if (currentSort.column === column) {
            currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
          } else {
            currentSort.column = column;
            currentSort.direction = 'asc';
          }

          headers.forEach(function(h) { h.classList.remove('sorted'); });
          this.classList.add('sorted');
          this.querySelector('.sort-icon').textContent = currentSort.direction === 'asc' ? '↑' : '↓';

          rows.sort(function(a, b) {
            const aEl = a.querySelector('[data-' + column + ']');
            const bEl = b.querySelector('[data-' + column + ']');
            let aVal = aEl ? aEl.dataset[column] : '';
            let bVal = bEl ? bEl.dataset[column] : '';

            if (column === 'reportDate' || column === 'patientId') {
              if (!aVal) aVal = '0';
              if (!bVal) bVal = '0';
              return currentSort.direction === 'asc'
                ? aVal.localeCompare(bVal, 'zh-CN')
                : bVal.localeCompare(aVal, 'zh-CN');
            }

            return currentSort.direction === 'asc'
              ? aVal.localeCompare(bVal, 'zh-CN')
              : bVal.localeCompare(aVal, 'zh-CN');
          });

          rows.forEach(function(row) { tbody.appendChild(row); });
        });
      });
    }

    // 分页功能
    var PAGE_SIZE = 50;
    var currentPage = 1;
    function goToPage(page) {
      currentPage = page;
      var rows = document.querySelectorAll('#detailTable tbody tr');
      var totalPages = Math.ceil(rows.length / PAGE_SIZE);
      var start = (page - 1) * PAGE_SIZE;
      var end = start + PAGE_SIZE;

      rows.forEach(function(row, i) {
        row.style.display = (i >= start && i < end) ? '' : 'none';
      });

      document.getElementById('pageInfo').textContent =
        (window.__I18N_PAGE_OF__ || '第 {page} 页，共 {total} 页')
          .replace('{page}', page)
          .replace('{total}', totalPages);
      document.getElementById('prevBtn').disabled = page <= 1;
      document.getElementById('nextBtn').disabled = page >= totalPages;
    }
    window.__I18N_PAGE_OF__ = '${this.lang === 'en' ? 'Page {page} of {total}' : '第 {page} 页，共 {total} 页'}';
  </script>
</body>
</html>`;
  }

  /**
   * 渲染摘要卡片 HTML
   */
  private renderSummaryCard(result: DetectionResult): string {
    const totalReports = result.totalReports;
    const omissionCount = result.omissions.length;
    const omissionRate = result.omissionRate;
    const examParts = result.byExamPart.length;
    const avgOmissionRate = examParts > 0
      ? (result.byExamPart.reduce((sum, ep) => sum + ep.omissionRate, 0) / examParts).toFixed(1)
      : '0';

    let rateClass = 'success';
    if (omissionRate >= 20) rateClass = 'danger';
    else if (omissionRate >= 10) rateClass = 'warning';

    const reportsUnit = this.tr.common.reports;
    const recordsUnit = this.tr.common.records;
    const itemsUnit = this.tr.common.items;
    const secondsUnit = this.tr.common.seconds;

    return `
      <div class="summary-card">
        <div class="label">${this.tr.report.totalReports}</div>
        <div class="value primary">${totalReports}<span class="unit"> ${reportsUnit}</span></div>
      </div>
      <div class="summary-card">
        <div class="label">${this.tr.report.missingRecords}</div>
        <div class="value danger">${omissionCount}<span class="unit"> ${recordsUnit}</span></div>
      </div>
      <div class="summary-card">
        <div class="label">${this.tr.report.overallOmissionRate}</div>
        <div class="value ${rateClass}">${omissionRate}<span class="unit">%</span></div>
      </div>
      <div class="summary-card">
        <div class="label">${this.tr.report.coveredExamParts}</div>
        <div class="value primary">${examParts}<span class="unit"> ${itemsUnit}</span></div>
      </div>
      <div class="summary-card">
        <div class="label">${this.tr.report.averageOmissionRate}</div>
        <div class="value ${parseFloat(avgOmissionRate) >= 15 ? 'danger' : parseFloat(avgOmissionRate) >= 8 ? 'warning' : 'success'}">${avgOmissionRate}<span class="unit">%</span></div>
      </div>
      <div class="summary-card">
        <div class="label">${this.tr.report.detectionDuration}</div>
        <div class="value primary">${result.detectionTimeMs ? (result.detectionTimeMs / 1000).toFixed(2) : '-'}<span class="unit"> ${secondsUnit}</span></div>
      </div>
    `;
  }

  /**
   * 构建缺失率饼图 ECharts 配置
   */
  private buildOmissionRateChartOption(result: DetectionResult): string {
    const completeReports = new Set(
      result.omissions.map(o => o.reportId)
    );
    const completeCount = result.totalReports - completeReports.size;
    const omissionCount = completeReports.size;

    const reportsUnit = this.lang === 'en' ? '' : '份';

    const option = {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      legend: {
        bottom: 10,
        left: 'center'
      },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 8,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}\n{c}' + reportsUnit
        },
        data: [
          { value: completeCount, name: this.tr.report.completeReports, itemStyle: { color: '#27ae60' } },
          { value: omissionCount, name: this.tr.report.missingReports, itemStyle: { color: '#e74c3c' } }
        ]
      }]
    };

    return JSON.stringify(option);
  }

  /**
   * 构建各检查部位缺失率图表 ECharts 配置
   */
  private buildByExamPartChartOption(result: DetectionResult): string {
    const sortedByRate = [...result.byExamPart].sort((a, b) => b.omissionRate - a.omissionRate);
    const rateLabel = this.lang === 'en' ? 'Rate' : '缺失率';

    const option = {
      tooltip: {
        trigger: 'axis' as const,
        axisPointer: { type: 'shadow' },
        formatter: function(params: any) {
          const data = params[0];
          return data.name + '<br/>' + rateLabel + ': ' + data.value + '%';
        }
      },
      grid: {
        left: '3%',
        right: '10%',
        bottom: '3%',
        top: '3%',
        containLabel: true
      },
      xAxis: {
        type: 'value' as const,
        max: 100,
        axisLabel: {
          formatter: '{value}%'
        }
      },
      yAxis: {
        type: 'category' as const,
        data: sortedByRate.map(ep => ep.examPart),
        axisLabel: {
          fontSize: 12
        }
      },
      series: [{
        type: 'bar' as const,
        data: sortedByRate.map(ep => ({
          value: ep.omissionRate,
          itemStyle: {
            color: ep.omissionRate >= 20 ? '#e74c3c' : ep.omissionRate >= 10 ? '#f39c12' : '#27ae60'
          }
        })),
        barWidth: '60%',
        label: {
          show: true,
          position: 'right' as const,
          formatter: '{c}%'
        }
      }]
    };

    return JSON.stringify(option);
  }

  /**
   * 构建高频缺失关键词图表 ECharts 配置
   * 对大数据集进行采样以提升渲染性能
   */
  private buildTopKeywordsChartOption(result: DetectionResult, maxDisplayItems: number = 10): string {
    const keywordCount: Record<string, number> = {};
    for (const omission of result.omissions) {
      keywordCount[omission.missingKeyword] = (keywordCount[omission.missingKeyword] || 0) + 1;
    }

    const sortedKeywords = Object.entries(keywordCount)
      .sort((a, b) => b[1] - a[1]);

    // 大数据集采样：超过50个关键词时进行采样显示
    let topKeywords = sortedKeywords.slice(0, maxDisplayItems);
    let hasMore = sortedKeywords.length > maxDisplayItems;

    // 如果数据量很大，使用采样策略
    if (sortedKeywords.length > 50 && result.omissions.length > 1000) {
      // 保留TOP N + 随机采样中间部分 + TOP M（确保重要数据不丢失）
      const topN = 5;
      const sampleMiddle = 3;
      topKeywords = [
        ...sortedKeywords.slice(0, topN),
        ...this.sampleArray(sortedKeywords.slice(topN, sortedKeywords.length - topN), sampleMiddle),
        ...sortedKeywords.slice(-topN)
      ];
      hasMore = true;
    }

    const frequencyLabel = this.lang === 'en' ? 'Frequency' : '频次';
    const timesUnit = this.lang === 'en' ? '' : '次';

    const option = {
      tooltip: {
        trigger: 'axis' as const,
        axisPointer: { type: 'shadow' },
        formatter: function(params: any) {
          const data = params[0];
          return data.name + '<br/>' + frequencyLabel + ': ' + data.value + ' ' + timesUnit;
        }
      },
      grid: {
        left: '3%',
        right: '10%',
        bottom: '3%',
        top: hasMore ? '13%' : '3%',
        containLabel: true
      },
      title: hasMore ? {
        text: this.tr.report.totalKeywords
          .replace('{total}', String(sortedKeywords.length))
          .replace('{display}', String(maxDisplayItems)),
        left: 'center',
        top: 0,
        textStyle: {
          fontSize: 11,
          fontWeight: 'normal',
          color: '#999'
        }
      } : {},
      xAxis: {
        type: 'value' as const
      },
      yAxis: {
        type: 'category' as const,
        data: topKeywords.map(([kw]) => kw),
        axisLabel: {
          fontSize: 12
        }
      },
      series: [{
        type: 'bar' as const,
        data: topKeywords.map(([, count]) => count),
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 1, y2: 0,
            colorStops: [
              { offset: 0, color: '#667eea' },
              { offset: 1, color: '#764ba2' }
            ]
          }
        },
        barWidth: '50%',
        label: {
          show: true,
          position: 'right' as const
        }
      }]
    };

    return JSON.stringify(option);
  }

  /**
   * 数组随机采样
   */
  private sampleArray<T>(arr: T[], sampleSize: number): T[] {
    if (arr.length <= sampleSize) return arr;
    const result: T[] = [];
    const step = arr.length / sampleSize;
    for (let i = 0; i < sampleSize; i++) {
      const idx = Math.floor(i * step + step / 2);
      if (idx < arr.length) result.push(arr[idx]);
    }
    return result;
  }

  /**
   * 构建各部位报告数量分布图 ECharts 配置
   */
  private buildExamPartCountChartOption(result: DetectionResult): string {
    const reportsUnit = this.lang === 'en' ? '' : '份';

    const option = {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      legend: {
        bottom: 10,
        left: 'center'
      },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 8,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}\n{c}' + reportsUnit
        },
        data: result.byExamPart.map(ep => ({
          value: ep.totalReports,
          name: ep.examPart,
          itemStyle: {
            color: this.getExamPartColor(ep.examPart)
          }
        }))
      }]
    };

    return JSON.stringify(option);
  }

  /**
   * 获取检查部位对应的颜色
   */
  private getExamPartColor(examPart: string): string {
    const colors: Record<string, string> = {
      '胸部CT': '#667eea',
      '腹部B超': '#27ae60',
      '头颅MRI': '#e74c3c',
      '颈椎X光': '#f39c12',
      '腰椎X光': '#3498db'
    };
    return colors[examPart] || '#95a5a6';
  }

  /**
   * 渲染可疑报告明细表
   * 对大数据集采用虚拟滚动采样策略
   */
  private renderDetailTable(omissions: KeywordOmission[]): string {
    // 大数据集采样策略
    const MAX_DISPLAY_ROWS = 5000;
    const PAGE_SIZE = 50;

    let displayOmissions = omissions;
    let isSampled = false;
    let sampleInfo = '';

    if (omissions.length > MAX_DISPLAY_ROWS) {
      // 随机采样保持数据分布特征
      displayOmissions = this.sampleOmissionList(omissions, MAX_DISPLAY_ROWS);
      isSampled = true;
      sampleInfo = `<div class="sample-notice">${this.tr.report.recordsSampled
        .replace('{total}', String(omissions.length))
        .replace('{display}', String(MAX_DISPLAY_ROWS))}</div>`;
    }

    const totalPages = Math.ceil(displayOmissions.length / PAGE_SIZE);

    const rows = displayOmissions.map((o) => `
      <tr>
        <td data-reportId="${o.reportId}">${o.reportId}</td>
        <td data-examPart="${o.examPart}">${o.examPart}</td>
        <td data-missingKeyword="${o.missingKeyword}">
          <span class="badge badge-danger">${o.missingKeyword}</span>
        </td>
        <td data-context="${this.escapeHtml(o.context)}" title="${this.escapeHtml(o.context)}">${this.escapeHtml(o.context)}</td>
        <td data-patientId="${o.patientId || ''}">${o.patientId || '-'}</td>
        <td data-reportDate="${o.reportDate || ''}">${o.reportDate || '-'}</td>
      </tr>
    `).join('');

    const pageOf = this.tr.report.pageOf;
    const prevPage = this.tr.report.previousPage;
    const nextPage = this.tr.report.nextPage;

    return `
      ${isSampled ? sampleInfo : ''}
      <div class="table-wrapper">
        <table id="detailTable">
          <thead>
            <tr>
              <th data-sort="reportId">${this.tr.report.reportId} <span class="sort-icon">↕</span></th>
              <th data-sort="examPart">${this.tr.report.examPart} <span class="sort-icon">↕</span></th>
              <th data-sort="missingKeyword">${this.tr.report.missingKeyword} <span class="sort-icon">↕</span></th>
              <th>${this.tr.report.context}</th>
              <th data-sort="patientId">${this.tr.report.patientId} <span class="sort-icon">↕</span></th>
              <th data-sort="reportDate">${this.tr.report.reportDate} <span class="sort-icon">↕</span></th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
      <div class="pagination">
        <div class="pagination-info" id="pageInfo">${pageOf.replace('{page}', '1').replace('{total}', String(totalPages))}</div>
        <div class="pagination-buttons">
          <button class="pagination-btn" id="prevBtn" onclick="goToPage(1)" disabled>${prevPage}</button>
          <button class="pagination-btn" id="nextBtn" onclick="goToPage(2)" ${totalPages <= 1 ? 'disabled' : ''}>${nextPage}</button>
        </div>
      </div>
      <script>goToPage(1);</script>
    `;
  }

  /**
   * 对缺失记录列表进行分层采样
   * 保持数据分布特征（按检查部位和关键词分布）
   */
  private sampleOmissionList(omissions: KeywordOmission[], maxSize: number): KeywordOmission[] {
    if (omissions.length <= maxSize) return omissions;

    // 按检查部位分层采样
    const byExamPart = new Map<string, KeywordOmission[]>();
    for (const omission of omissions) {
      const list = byExamPart.get(omission.examPart) || [];
      list.push(omission);
      byExamPart.set(omission.examPart, list);
    }

    const sampled: KeywordOmission[] = [];
    const samplesPerPart = Math.ceil(maxSize / byExamPart.size);

    for (const [, partOmissions] of byExamPart) {
      if (partOmissions.length <= samplesPerPart) {
        sampled.push(...partOmissions);
      } else {
        // 伪随机采样（基于索引）
        const step = Math.floor(partOmissions.length / samplesPerPart);
        for (let i = 0; i < samplesPerPart; i++) {
          sampled.push(partOmissions[i * step]);
        }
      }
    }

    return sampled;
  }

  /**
   * HTML 转义
   */
  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }
}

// 创建并导出单例
let htmlGeneratorInstance: HtmlGenerator | null = null;

export function getHtmlGenerator(): HtmlGenerator {
  if (!htmlGeneratorInstance) {
    htmlGeneratorInstance = new HtmlGenerator();
  }
  return htmlGeneratorInstance;
}

export function generateHtmlReport(result: DetectionResult, outputPath: string): void {
  getHtmlGenerator().generateReport(result, outputPath);
}
