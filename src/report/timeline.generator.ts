/**
 * HTML 报告生成器
 * Timeline Report Generator
 * 将时间线和异常数据渲染到 HTML 报告
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  TimelineEvent,
  Anomaly,
  TimelineAnalysisResult,
  TimelineStatistics,
  ReportConfig
} from '../types';

/**
 * 异常类型元数据
 */
interface AnomalyTypeMeta {
  name: string;
  icon: string;
  severity: 'critical' | 'warning';
}

/**
 * 异常类型映射表
 */
const ANOMALY_TYPE_META: Record<string, AnomalyTypeMeta> = {
  'time_reversal': { name: '时间倒流', icon: '⏪', severity: 'critical' },
  'gap_overflow': { name: '间隔过长', icon: '⏳', severity: 'warning' },
  'order_billing_mismatch': { name: '医嘱计费不一致', icon: '💰', severity: 'critical' },
  'nursing_time_deviation': { name: '护理时间偏差', icon: '🕐', severity: 'warning' },
  'cost_overrun': { name: '费用超限', icon: '💳', severity: 'warning' },
  'record_missing': { name: '记录缺失', icon: '📋', severity: 'critical' },
  'data_format_error': { name: '数据格式错误', icon: '⚠️', severity: 'warning' },
  'other': { name: '其他异常', icon: '❓', severity: 'warning' }
};

/**
 * 事件类型标签映射
 */
const EVENT_TYPE_LABELS: Record<string, string> = {
  'order': '医嘱',
  'billing': '计费',
  'nursing': '护理'
};

/**
 * 时间线报告生成器
 */
export class TimelineReportGenerator {
  private config: ReportConfig;
  private templatePath: string;

  /**
   * 构造函数
   * @param config 报告配置
   * @param templatePath 模板文件路径
   */
  constructor(config: ReportConfig, templatePath?: string) {
    this.config = config;
    this.templatePath = templatePath || path.join(__dirname, '../../templates/timeline-report.html');
  }

  /**
   * 生成完整 HTML 报告
   * @param result 时间线分析结果
   * @returns HTML 字符串
   */
  render(result: TimelineAnalysisResult): string {
    // 读取模板
    let template = '';
    try {
      template = fs.readFileSync(this.templatePath, 'utf-8');
    } catch (error) {
      console.error(`Failed to read template: ${this.templatePath}`);
      template = this.getDefaultTemplate();
    }

    // 生成各部分 HTML
    const titleHTML = this.generateTitleHTML(result);
    const statsHTML = this.config.includeStatistics
      ? this.generateStatisticsHTML(result.statistics)
      : '';
    const anomalyOverviewHTML = this.config.includeAnomalyDetails
      ? this.generateAnomalyOverviewHTML(result.anomalies)
      : '';
    const timelineHTML = this.config.generateVisualTimeline
      ? this.generateTimelineHTML(result.events, result.anomalies)
      : '';
    const anomalyDetailsHTML = this.config.includeAnomalyDetails
      ? this.generateAnomalyDetailsHTML(result.anomalies)
      : '';

    // 替换模板占位符
    let html = template;

    // 替换页面标题和元数据
    html = this.replacePlaceholder(html, 'TITLE', this.config.title || '医疗事件时间线分析报告');
    html = this.replacePlaceholder(html, 'GENERATED_AT', this.formatDateTime(new Date()));
    html = this.replacePlaceholder(html, 'PATIENT_ID', result.patientId || 'N/A');
    html = this.replacePlaceholder(html, 'INPATIENT_ID', result.inpatientId || 'N/A');
    html = this.replacePlaceholder(html, 'TIMELINE_SPAN', this.formatTimeSpan(result.statistics.timelineSpanHours));

    // 替换统计部分
    html = this.replacePlaceholder(html, 'TOTAL_EVENTS', String(result.statistics.totalEvents));
    html = this.replacePlaceholder(html, 'ORDER_EVENTS', String(result.statistics.orderEvents));
    html = this.replacePlaceholder(html, 'BILLING_EVENTS', String(result.statistics.billingEvents));
    html = this.replacePlaceholder(html, 'NURSING_EVENTS', String(result.statistics.nursingEvents));
    html = this.replacePlaceholder(html, 'CRITICAL_ANOMALIES', String(result.statistics.criticalAnomalies));
    html = this.replacePlaceholder(html, 'WARNING_ANOMALIES', String(result.statistics.warningAnomalies));
    html = this.replacePlaceholder(html, 'EVENT_DENSITY', result.statistics.eventDensityPerDay.toFixed(1));

    // 计算各类事件占比
    const total = result.statistics.totalEvents || 1;
    html = this.replacePlaceholder(html, 'ORDER_RATIO',
      ((result.statistics.orderEvents / total) * 100).toFixed(1) + '%');
    html = this.replacePlaceholder(html, 'BILLING_RATIO',
      ((result.statistics.billingEvents / total) * 100).toFixed(1) + '%');
    html = this.replacePlaceholder(html, 'NURSING_RATIO',
      ((result.statistics.nursingEvents / total) * 100).toFixed(1) + '%');

    // 替换条件区块
    html = this.replaceConditional(html, 'INCLUDE_STATISTICS', this.config.includeStatistics);
    html = this.replaceConditional(html, 'INCLUDE_ANOMALY_OVERVIEW', this.config.includeAnomalyDetails && result.anomalies.length > 0);
    html = this.replaceConditional(html, 'INCLUDE_TIMELINE', this.config.generateVisualTimeline);
    html = this.replaceConditional(html, 'INCLUDE_ANOMALY_DETAILS', this.config.includeAnomalyDetails && result.anomalies.length > 0);

    // 替换时间线事件
    html = this.replacePlaceholder(html, 'TIMELINE_EVENTS', timelineHTML);

    // 替换异常概览
    html = this.replacePlaceholder(html, 'ANOMALY_TYPES', anomalyOverviewHTML);

    // 替换异常详情
    html = this.replacePlaceholder(html, 'ANOMALIES', anomalyDetailsHTML);

    return html;
  }

  /**
   * 生成标题区域 HTML
   */
  private generateTitleHTML(result: TimelineAnalysisResult): string {
    return `
      <h1>${this.config.title || '医疗事件时间线分析报告'}</h1>
      <div class="report-meta">
        <span>📅 生成时间: ${this.formatDateTime(new Date())}</span>
        <span>🏥 患者: ${result.patientId || 'N/A'}</span>
        <span>📋 住院号: ${result.inpatientId || 'N/A'}</span>
        <span>⏱️ 时间跨度: ${this.formatTimeSpan(result.statistics.timelineSpanHours)}</span>
      </div>
    `;
  }

  /**
   * 生成统计摘要 HTML
   */
  private generateStatisticsHTML(stats: TimelineStatistics): string {
    const total = stats.totalEvents || 1;
    return `
      <div class="stat-card">
        <div class="stat-label">总事件数</div>
        <div class="stat-value">${stats.totalEvents}</div>
        <div class="stat-sub">时间线事件总数</div>
      </div>
      <div class="stat-card success">
        <div class="stat-label">医嘱事件</div>
        <div class="stat-value">${stats.orderEvents}</div>
        <div class="stat-sub">占比 ${((stats.orderEvents / total) * 100).toFixed(1)}%</div>
      </div>
      <div class="stat-card success">
        <div class="stat-label">计费事件</div>
        <div class="stat-value">${stats.billingEvents}</div>
        <div class="stat-sub">占比 ${((stats.billingEvents / total) * 100).toFixed(1)}%</div>
      </div>
      <div class="stat-card success">
        <div class="stat-label">护理事件</div>
        <div class="stat-value">${stats.nursingEvents}</div>
        <div class="stat-sub">占比 ${((stats.nursingEvents / total) * 100).toFixed(1)}%</div>
      </div>
      <div class="stat-card critical">
        <div class="stat-label">关键异常</div>
        <div class="stat-value">${stats.criticalAnomalies}</div>
        <div class="stat-sub">需立即处理</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-label">警告异常</div>
        <div class="stat-value">${stats.warningAnomalies}</div>
        <div class="stat-sub">建议关注</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">事件密度</div>
        <div class="stat-value">${stats.eventDensityPerDay.toFixed(1)}</div>
        <div class="stat-sub">事件/天</div>
      </div>
    `;
  }

  /**
   * 生成异常概览 HTML
   */
  private generateAnomalyOverviewHTML(anomalies: Anomaly[]): string {
    // 按类型分组统计
    const typeCount: Record<string, number> = {};
    const typeSeverity: Record<string, 'critical' | 'warning'> = {};

    for (const anomaly of anomalies) {
      const type = anomaly.anomalyType;
      typeCount[type] = (typeCount[type] || 0) + 1;
      if (anomaly.severity === 'critical') {
        typeSeverity[type] = 'critical';
      } else if (!typeSeverity[type]) {
        typeSeverity[type] = 'warning';
      }
    }

    const cards: string[] = [];
    for (const [type, count] of Object.entries(typeCount)) {
      const meta = ANOMALY_TYPE_META[type] || ANOMALY_TYPE_META['other'];
      cards.push(`
        <div class="anomaly-type-card ${typeSeverity[type]}">
          <div class="anomaly-type-icon">${meta.icon}</div>
          <div class="anomaly-type-info">
            <div class="anomaly-type-name">${meta.name}</div>
            <div class="anomaly-type-count">${count} 个异常</div>
          </div>
        </div>
      `);
    }

    if (cards.length === 0) {
      return '<p class="empty-state-text">未检测到异常</p>';
    }

    return cards.join('');
  }

  /**
   * 生成时间线 HTML
   */
  private generateTimelineHTML(events: TimelineEvent[], anomalies: Anomaly[]): string {
    // 构建异常事件 ID 集合
    const anomalyEventIds = new Set<string>();
    for (const anomaly of anomalies) {
      for (const eventId of anomaly.relatedEventIds) {
        anomalyEventIds.add(eventId);
      }
    }

    const eventCards: string[] = [];
    for (const event of events) {
      const eventTypeLabel = EVENT_TYPE_LABELS[event.sourceType] || event.sourceType;
      const hasAnomaly = anomalyEventIds.has(event.id);
      const hasWarning = false; // 可以扩展为检测是否有 warning 级别的关联异常

      const eventClass = [
        'timeline-event',
        event.sourceType,
        hasAnomaly ? 'anomaly' : '',
        hasWarning ? 'anomaly-warning' : ''
      ].filter(Boolean).join(' ');

      eventCards.push(`
        <div class="${eventClass.trim()}"
             data-type="${event.sourceType}"
             data-anomaly="${hasAnomaly}">
          <div class="event-header">
            <span class="event-type-badge ${event.sourceType}">${eventTypeLabel}</span>
            <span class="event-time">${this.formatDateTime(event.eventTime)}</span>
          </div>
          <div class="event-title">${this.escapeHtml(event.eventName)}</div>
          <div class="event-description">${this.escapeHtml(event.description)}</div>
          <div class="event-meta">
            ${event.departmentName ? `<span class="event-meta-item">🏥 ${this.escapeHtml(event.departmentName)}</span>` : ''}
            <span class="event-meta-item">📎 ${this.escapeHtml(event.sourceId)}</span>
          </div>
        </div>
      `);
    }

    return eventCards.join('');
  }

  /**
   * 生成异常详情 HTML
   */
  private generateAnomalyDetailsHTML(anomalies: Anomaly[]): string {
    if (anomalies.length === 0) {
      return '<p class="empty-state-text">未检测到异常</p>';
    }

    const cards: string[] = [];
    for (const anomaly of anomalies) {
      const meta = ANOMALY_TYPE_META[anomaly.anomalyType] || ANOMALY_TYPE_META['other'];
      const severityLabel = anomaly.severity === 'critical' ? '关键' : '警告';

      cards.push(`
        <div class="anomaly-detail-card ${anomaly.severity}">
          <div class="anomaly-detail-header">
            <span class="anomaly-detail-title">${this.escapeHtml(anomaly.title)}</span>
            <span class="anomaly-severity-badge ${anomaly.severity}">${severityLabel}</span>
          </div>
          <div class="anomaly-detail-description">${this.escapeHtml(anomaly.description)}</div>
          <div class="anomaly-detail-meta">
            <span>🕐 检测时间: ${this.formatDateTime(anomaly.detectedAt)}</span>
            ${anomaly.inpatientId ? `<span>📋 住院号: ${this.escapeHtml(anomaly.inpatientId)}</span>` : ''}
            ${anomaly.relatedEventIds.length > 0 ? `<span>📎 关联事件: ${anomaly.relatedEventIds.join(', ')}</span>` : ''}
          </div>
          ${anomaly.suggestedAction ? `
          <div class="suggested-action">
            <strong>💡 建议处理:</strong>
            ${this.escapeHtml(anomaly.suggestedAction)}
          </div>
          ` : ''}
        </div>
      `);
    }

    return cards.join('');
  }

  /**
   * 替换模板占位符
   */
  private replacePlaceholder(html: string, key: string, value: string): string {
    const pattern = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    return html.replace(pattern, value);
  }

  /**
   * 替换条件区块
   */
  private replaceConditional(html: string, key: string, condition: boolean): string {
    const ifPattern = new RegExp(`\\{\\{#if\\s+${key}\\}\\}([\\s\\S]*?)\\{\\{/if\\}\\}`, 'g');
    return html.replace(ifPattern, condition ? '$1' : '');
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
    return text.replace(/[&<>"']/g, (char) => map[char] || char);
  }

  /**
   * 格式化日期时间
   */
  private formatDateTime(date: Date): string {
    const d = new Date(date);
    return d.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  /**
   * 格式化时间跨度
   */
  private formatTimeSpan(hours: number): string {
    if (hours < 1) {
      return `${Math.round(hours * 60)} 分钟`;
    } else if (hours < 24) {
      return `${hours.toFixed(1)} 小时`;
    } else {
      const days = Math.floor(hours / 24);
      const remainingHours = Math.round(hours % 24);
      return `${days} 天 ${remainingHours} 小时`;
    }
  }

  /**
   * 获取默认模板（当模板文件不存在时使用）
   */
  private getDefaultTemplate(): string {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>${this.config.title || '医疗事件时间线分析报告'}</title>
</head>
<body>
  <div class="report-container">
    <h1>${this.config.title || '医疗事件时间线分析报告'}</h1>
    <p>生成时间: ${this.formatDateTime(new Date())}</p>
  </div>
</body>
</html>`;
  }

  /**
   * 将报告写入文件
   * @param html HTML 内容
   * @param outputPath 输出路径
   */
  writeReport(html: string, outputPath?: string): void {
    const targetPath = outputPath || this.config.outputPath;
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(targetPath, html, 'utf-8');
    console.log(`Report written to: ${targetPath}`);
  }
}

export default TimelineReportGenerator;