/**
 * 统计摘要生成器
 * Summary Generator
 * 生成时间线统计摘要
 */

import { TimelineEvent, Anomaly, TimelineStatistics, AnomalyType } from '../types';
import { TimelineEngine, EventTypeStats } from '../engine/timeline.engine';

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
 * 事件子类型统计
 */
interface SubTypeStats {
  type: string;
  label: string;
  count: number;
  percentage: number;
}

/**
 * 统计摘要生成器
 */
export class SummaryGenerator {
  private events: TimelineEvent[];
  private anomalies: Anomaly[];
  private engine: TimelineEngine;

  /**
   * 构造函数
   * @param events 事件列表
   * @param anomalies 异常列表
   * @param engine 时间线引擎（可选，用于获取统计数据）
   */
  constructor(events: TimelineEvent[], anomalies: Anomaly[], engine?: TimelineEngine) {
    this.events = events;
    this.anomalies = anomalies;
    this.engine = engine || new TimelineEngine(new Date());
    if (events.length > 0) {
      this.engine.addEvents(events);
    }
  }

  /**
   * 生成统计数据
   * @returns 时间线统计摘要
   */
  generateStats(): TimelineStatistics {
    const eventTypeStats = this.engine.getEventTypeStats();
    const timeRange = this.engine.getTimeRange();

    // 统计异常
    let totalAnomalies = 0;
    let criticalAnomalies = 0;
    let warningAnomalies = 0;

    for (const anomaly of this.anomalies) {
      totalAnomalies++;
      if (anomaly.severity === 'critical') {
        criticalAnomalies++;
      } else {
        warningAnomalies++;
      }
    }

    // 计算时间跨度
    const timelineSpanHours = timeRange?.spanHours || 0;

    // 计算事件密度（事件数/天）
    const eventDensityPerDay = timelineSpanHours > 0
      ? (this.events.length / (timelineSpanHours / 24))
      : 0;

    return {
      totalEvents: this.events.length,
      orderEvents: eventTypeStats.orderEvents,
      billingEvents: eventTypeStats.billingEvents,
      nursingEvents: eventTypeStats.nursingEvents,
      totalAnomalies,
      criticalAnomalies,
      warningAnomalies,
      timelineSpanHours,
      eventDensityPerDay
    };
  }

  /**
   * 获取按事件子类型统计的数据
   * @returns 子类型统计数组
   */
  getSubTypeStats(): SubTypeStats[] {
    const subTypeCount: Record<string, { count: number; label: string }> = {};

    for (const event of this.events) {
      const key = event.eventSubType || event.eventType;
      if (!subTypeCount[key]) {
        subTypeCount[key] = {
          count: 0,
          label: this.getSubTypeLabel(event.eventSubType, event.eventType)
        };
      }
      subTypeCount[key].count++;
    }

    const total = this.events.length || 1;
    const stats: SubTypeStats[] = [];

    for (const [type, data] of Object.entries(subTypeCount)) {
      stats.push({
        type,
        label: data.label,
        count: data.count,
        percentage: (data.count / total) * 100
      });
    }

    // 按数量降序排序
    stats.sort((a, b) => b.count - a.count);

    return stats;
  }

  /**
   * 获取按异常类型统计的数据
   * @returns 异常类型统计数组
   */
  getAnomalyTypeStats(): { type: string; meta: AnomalyTypeMeta; count: number }[] {
    const typeCount: Record<string, number> = {};

    for (const anomaly of this.anomalies) {
      const type = anomaly.anomalyType;
      typeCount[type] = (typeCount[type] || 0) + 1;
    }

    const stats: { type: string; meta: AnomalyTypeMeta; count: number }[] = [];

    for (const [type, count] of Object.entries(typeCount)) {
      stats.push({
        type,
        meta: ANOMALY_TYPE_META[type] || ANOMALY_TYPE_META['other'],
        count
      });
    }

    // 按数量降序排序
    stats.sort((a, b) => b.count - a.count);

    return stats;
  }

  /**
   * 获取时间分布统计（按小时）
   * @returns 每小时的事件数量分布
   */
  getHourlyDistribution(): number[] {
    const hourlyCount = new Array(24).fill(0);

    for (const event of this.events) {
      const hour = new Date(event.eventTime).getHours();
      hourlyCount[hour]++;
    }

    return hourlyCount;
  }

  /**
   * 获取每日统计
   * @returns 每天的事件数量分布
   */
  getDailyDistribution(): { date: string; count: number }[] {
    const dailyCount: Record<string, number> = {};

    for (const event of this.events) {
      const dateStr = this.formatDate(new Date(event.eventTime));
      dailyCount[dateStr] = (dailyCount[dateStr] || 0) + 1;
    }

    const result: { date: string; count: number }[] = [];
    for (const [date, count] of Object.entries(dailyCount)) {
      result.push({ date, count });
    }

    // 按日期排序
    result.sort((a, b) => a.date.localeCompare(b.date));

    return result;
  }

  /**
   * 获取科室分布统计
   * @returns 科室事件统计
   */
  getDepartmentStats(): { department: string; count: number }[] {
    const deptCount: Record<string, number> = {};

    for (const event of this.events) {
      const dept = event.departmentName || '未知科室';
      deptCount[dept] = (deptCount[dept] || 0) + 1;
    }

    const result: { department: string; count: number }[] = [];
    for (const [department, count] of Object.entries(deptCount)) {
      result.push({ department, count });
    }

    // 按数量降序排序
    result.sort((a, b) => b.count - a.count);

    return result;
  }

  /**
   * 生成统计摘要 HTML
   * @param stats 统计数据（可选，如果不提供则重新生成）
   * @returns HTML 字符串
   */
  generateSummaryHTML(stats?: TimelineStatistics): string {
    const statistics = stats || this.generateStats();
    const subTypeStats = this.getSubTypeStats();
    const anomalyTypeStats = this.getAnomalyTypeStats();
    const dailyDist = this.getDailyDistribution();

    // 生成事件类型卡片
    const eventTypeCards = this.generateEventTypeCards(statistics);

    // 生成异常类型卡片
    const anomalyTypeCards = this.generateAnomalyTypeCards(anomalyTypeStats);

    // 生成子类型分布
    const subTypeDistribution = this.generateSubTypeDistribution(subTypeStats);

    // 生成每日趋势图（纯文本/ASCII）
    const dailyTrend = this.generateDailyTrend(dailyDist);

    // 生成统计表格
    const statsTable = this.generateStatsTable(statistics, subTypeStats, anomalyTypeStats);

    return `
      <div class="summary-section">
        <h2>📊 统计摘要</h2>

        <div class="summary-stats-grid">
          ${eventTypeCards}
        </div>

        <div class="summary-anomaly-section">
          <h3>⚠️ 异常统计</h3>
          <div class="summary-anomaly-grid">
            <div class="stat-card critical">
              <div class="stat-label">关键异常</div>
              <div class="stat-value">${statistics.criticalAnomalies}</div>
              <div class="stat-sub">需立即处理</div>
            </div>
            <div class="stat-card warning">
              <div class="stat-label">警告异常</div>
              <div class="stat-value">${statistics.warningAnomalies}</div>
              <div class="stat-sub">建议关注</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">异常总数</div>
              <div class="stat-value">${statistics.totalAnomalies}</div>
              <div class="stat-sub">占比 ${statistics.totalEvents > 0 ? ((statistics.totalAnomalies / statistics.totalEvents) * 100).toFixed(1) : 0}%</div>
            </div>
          </div>

          ${anomalyTypeCards.length > 0 ? `
          <div class="anomaly-type-breakdown">
            <h4>异常类型分布</h4>
            <div class="anomaly-type-list">
              ${anomalyTypeCards}
            </div>
          </div>
          ` : '<p class="empty-state-text">未检测到异常</p>'}
        </div>

        <div class="summary-distribution-section">
          <h3>📈 事件分布</h3>
          <div class="distribution-charts">
            ${subTypeDistribution}
          </div>
        </div>

        <div class="summary-trend-section">
          <h3>📅 每日趋势</h3>
          <pre class="daily-trend-chart">${dailyTrend}</pre>
        </div>

        <div class="summary-table-section">
          <h3>📋 详细统计</h3>
          ${statsTable}
        </div>
      </div>
    `;
  }

  /**
   * 生成事件类型卡片 HTML
   */
  private generateEventTypeCards(stats: TimelineStatistics): string {
    const total = stats.totalEvents || 1;

    return `
      <div class="stat-card">
        <div class="stat-label">总事件数</div>
        <div class="stat-value">${stats.totalEvents}</div>
        <div class="stat-sub">时间线事件总数</div>
      </div>
      <div class="stat-card order">
        <div class="stat-label">医嘱事件</div>
        <div class="stat-value">${stats.orderEvents}</div>
        <div class="stat-sub">占比 ${((stats.orderEvents / total) * 100).toFixed(1)}%</div>
      </div>
      <div class="stat-card billing">
        <div class="stat-label">计费事件</div>
        <div class="stat-value">${stats.billingEvents}</div>
        <div class="stat-sub">占比 ${((stats.billingEvents / total) * 100).toFixed(1)}%</div>
      </div>
      <div class="stat-card nursing">
        <div class="stat-label">护理事件</div>
        <div class="stat-value">${stats.nursingEvents}</div>
        <div class="stat-sub">占比 ${((stats.nursingEvents / total) * 100).toFixed(1)}%</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">事件密度</div>
        <div class="stat-value">${stats.eventDensityPerDay.toFixed(1)}</div>
        <div class="stat-sub">事件/天</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">时间跨度</div>
        <div class="stat-value">${this.formatTimeSpan(stats.timelineSpanHours)}</div>
        <div class="stat-sub">${stats.timelineSpanHours.toFixed(1)} 小时</div>
      </div>
    `;
  }

  /**
   * 生成异常类型卡片 HTML
   */
  private generateAnomalyTypeCards(stats: { type: string; meta: AnomalyTypeMeta; count: number }[]): string {
    if (stats.length === 0) {
      return '';
    }

    return stats.map(s => `
      <div class="anomaly-type-item ${s.meta.severity}">
        <span class="anomaly-icon">${s.meta.icon}</span>
        <span class="anomaly-name">${s.meta.name}</span>
        <span class="anomaly-count">${s.count}</span>
      </div>
    `).join('');
  }

  /**
   * 生成子类型分布 HTML
   */
  private generateSubTypeDistribution(stats: SubTypeStats[]): string {
    if (stats.length === 0) {
      return '<p class="empty-state-text">无子类型数据</p>';
    }

    const maxCount = Math.max(...stats.map(s => s.count), 1);
    const bars = stats.slice(0, 10).map(s => {
      const barWidth = (s.count / maxCount) * 100;
      return `
        <div class="distribution-bar-row">
          <span class="bar-label">${s.label}</span>
          <div class="bar-container">
            <div class="bar-fill" style="width: ${barWidth}%"></div>
          </div>
          <span class="bar-count">${s.count} (${s.percentage.toFixed(1)}%)</span>
        </div>
      `;
    }).join('');

    return `
      <div class="sub-type-distribution">
        <h4>事件子类型分布（Top 10）</h4>
        ${bars}
      </div>
    `;
  }

  /**
   * 生成每日趋势 ASCII 图
   */
  private generateDailyTrend(dailyData: { date: string; count: number }[]): string {
    if (dailyData.length === 0) {
      return '无数据';
    }

    const maxCount = Math.max(...dailyData.map(d => d.count), 1);
    const chartHeight = 10;
    const chartWidth = Math.min(dailyData.length, 30);

    // 简化显示最近的数据
    const displayData = dailyData.slice(-chartWidth);

    let chart = '每日事件数量趋势:\n';
    chart += '数量 |\n';

    for (let h = chartHeight; h >= 0; h--) {
      const threshold = (h / chartHeight) * maxCount;
      let row = (threshold >= 1 ? Math.round(threshold) : threshold.toFixed(1)).toString().padStart(4) + ' |';
      for (const day of displayData) {
        row += day.count >= threshold ? '█' : ' ';
      }
      chart += row + '\n';
    }

    chart += '     +' + '-'.repeat(displayData.length) + '\n';
    chart += '      ' + displayData.map(d => d.date.substring(5)).join('');

    return chart;
  }

  /**
   * 生成统计表格 HTML
   */
  private generateStatsTable(
    stats: TimelineStatistics,
    subTypeStats: SubTypeStats[],
    anomalyTypeStats: { type: string; meta: AnomalyTypeMeta; count: number }[]
  ): string {
    const deptStats = this.getDepartmentStats();
    const hourlyDist = this.getHourlyDistribution();

    return `
      <div class="stats-table-container">
        <table class="stats-table">
          <thead>
            <tr>
              <th colspan="2">事件统计</th>
              <th colspan="2">异常统计</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>总事件数</td><td>${stats.totalEvents}</td>
              <td>异常总数</td><td>${stats.totalAnomalies}</td>
            </tr>
            <tr>
              <td>医嘱事件</td><td>${stats.orderEvents}</td>
              <td>关键异常</td><td>${stats.criticalAnomalies}</td>
            </tr>
            <tr>
              <td>计费事件</td><td>${stats.billingEvents}</td>
              <td>警告异常</td><td>${stats.warningAnomalies}</td>
            </tr>
            <tr>
              <td>护理事件</td><td>${stats.nursingEvents}</td>
              <td>异常占比</td><td>${stats.totalEvents > 0 ? ((stats.totalAnomalies / stats.totalEvents) * 100).toFixed(2) : 0}%</td>
            </tr>
            <tr>
              <td>事件密度</td><td>${stats.eventDensityPerDay.toFixed(2)} 事件/天</td>
              <td>时间跨度</td><td>${this.formatTimeSpan(stats.timelineSpanHours)}</td>
            </tr>
          </tbody>
        </table>

        ${deptStats.length > 0 ? `
        <h4>科室分布（Top 5）</h4>
        <table class="stats-table">
          <thead>
            <tr><th>科室</th><th>事件数</th><th>占比</th></tr>
          </thead>
          <tbody>
            ${deptStats.slice(0, 5).map(d => `
              <tr>
                <td>${this.escapeHtml(d.department)}</td>
                <td>${d.count}</td>
                <td>${((d.count / stats.totalEvents) * 100).toFixed(1)}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ` : ''}

        <h4>小时分布</h4>
        <div class="hourly-dist">
          ${hourlyDist.map((count, hour) => `
            <span class="hour-bar" title="${hour}:00 - ${count}事件" style="height: ${Math.max(count > 0 ? (count / Math.max(...hourlyDist, 1)) * 50 : 5, 5)}px"></span>
          `).join('')}
        </div>
        <div class="hour-labels">
          ${Array.from({ length: 24 }, (_, i) => `<span>${i}</span>`).join('')}
        </div>
      </div>
    `;
  }

  /**
   * 获取子类型标签
   */
  private getSubTypeLabel(subType?: string, eventType?: string): string {
    if (subType) {
      return subType;
    }
    const labels: Record<string, string> = {
      'order': '医嘱',
      'billing': '计费',
      'nursing': '护理'
    };
    return labels[eventType || ''] || eventType || '未知';
  }

  /**
   * 格式化日期
   */
  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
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
   * HTML 转义
   */
  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039'
    };
    return text.replace(/[&<>"']/g, (char) => map[char] || char);
  }
}

export default SummaryGenerator;