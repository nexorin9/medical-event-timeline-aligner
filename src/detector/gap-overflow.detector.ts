/**
 * 间隔过长检测器
 * Gap Overflow Detector
 * 检测超过指定时间间隔（如4小时）无任何记录的异常
 */

import { TimelineEvent, Anomaly, AnomalyType } from '../types';

/**
 * 间隔过长检测结果
 */
export interface GapOverflowDetectionResult {
  /** 检测到的异常列表 */
  anomalies: Anomaly[];
  /** 检测到的间隔过长数量 */
  gapCount: number;
  /** 原始事件列表 */
  events: TimelineEvent[];
}

/**
 * 间隔过长检测器
 * 检查相邻事件之间的时间间隔，检测是否存在超过阈值的空白期
 */
export class GapOverflowDetector {
  /** 检测器名称 */
  readonly name: string = '间隔过长检测器';

  /** 异常类型 */
  readonly anomalyType: AnomalyType = 'gap_overflow';

  /** 默认间隔阈值（毫秒），默认4小时 */
  private readonly defaultThresholdMs: number = 4 * 60 * 60 * 1000;

  /** 可配置的间隔阈值（毫秒） */
  private thresholdMs: number;

  /**
   * 构造函数
   * @param gapThresholdHours 间隔阈值（小时），默认4小时
   */
  constructor(gapThresholdHours: number = 4) {
    this.thresholdMs = gapThresholdHours * 60 * 60 * 1000;
  }

  /**
   * 设置间隔阈值
   * @param hours 小时数
   */
  setThreshold(hours: number): void {
    this.thresholdMs = hours * 60 * 60 * 1000;
  }

  /**
   * 获取当前阈值（小时）
   */
  getThresholdHours(): number {
    return this.thresholdMs / (60 * 60 * 1000);
  }

  /**
   * 检测间隔过长异常
   * @param events 已按时间排序的事件列表
   * @returns 检测结果
   */
  detect(events: TimelineEvent[]): GapOverflowDetectionResult {
    const anomalies: Anomaly[] = [];

    if (events.length < 2) {
      return {
        anomalies,
        gapCount: 0,
        events
      };
    }

    // 遍历相邻的事件对，检查时间间隔是否过长
    for (let i = 1; i < events.length; i++) {
      const prevEvent = events[i - 1];
      const currEvent = events[i];

      const prevTime = prevEvent.eventTime.getTime();
      const currTime = currEvent.eventTime.getTime();
      const gapMs = currTime - prevTime;

      // 检查间隔是否超过阈值
      if (gapMs > this.thresholdMs) {
        const anomaly = this.generateAnomaly(prevEvent, currEvent, gapMs, i);
        anomalies.push(anomaly);
      }
    }

    return {
      anomalies,
      gapCount: anomalies.length,
      events
    };
  }

  /**
   * 生成异常报告
   * @param prevEvent 前一个事件
   * @param currEvent 当前事件
   * @param gapMs 间隔（毫秒）
   * @param index 当前事件在序列中的索引
   * @returns 异常对象
   */
  private generateAnomaly(prevEvent: TimelineEvent, currEvent: TimelineEvent, gapMs: number, index: number): Anomaly {
    const gapHours = Math.round(gapMs / (1000 * 60 * 60) * 100) / 100;
    const gapMinutes = Math.round(gapMs / (1000 * 60));

    // 生成异常描述
    const description = this.buildDescription(prevEvent, currEvent, gapHours, gapMinutes);

    // 生成建议处理方式
    const suggestedAction = this.buildSuggestedAction(prevEvent, currEvent, gapHours);

    // 确定严重程度：超过8小时为 critical，否则为 warning
    const severity: 'warning' | 'critical' = gapMs > 8 * 60 * 60 * 1000 ? 'critical' : 'warning';

    const anomaly: Anomaly = {
      id: `anomaly_gap_overflow_${currEvent.id}_${Date.now()}`,
      anomalyType: this.anomalyType,
      severity,
      title: `间隔过长异常：${gapHours} 小时空白期`,
      description,
      detectedAt: new Date(),
      relatedEventIds: [prevEvent.id, currEvent.id],
      involvedRecordIds: [prevEvent.sourceId, currEvent.sourceId],
      patientId: currEvent.patientId,
      inpatientId: currEvent.inpatientId,
      suggestedAction,
      reviewed: false
    };

    return anomaly;
  }

  /**
   * 构建异常描述
   */
  private buildDescription(
    prevEvent: TimelineEvent,
    currEvent: TimelineEvent,
    gapHours: number,
    gapMinutes: number
  ): string {
    const prevTimeStr = this.formatTime(prevEvent.eventTime);
    const currTimeStr = this.formatTime(currEvent.eventTime);
    const prevType = this.getEventTypeLabel(prevEvent.eventType);
    const currType = this.getEventTypeLabel(currEvent.eventType);
    const thresholdHours = this.getThresholdHours();

    const gapStr = gapHours >= 1
      ? `${gapHours} 小时`
      : `${gapMinutes} 分钟`;

    return `检测到时间间隔过长：第 ${currEvent.inpatientId} 住院患者的时间线在 ${prevType}事件「${prevEvent.eventName}」（${prevTimeStr}）与 ${currType}事件「${currEvent.eventName}」（${currTimeStr}）之间存在约 ${gapStr} 的空白期，超过设定的 ${thresholdHours} 小时阈值。这可能是患者离院、记录缺失、系统故障或数据同步延迟导致。`;
  }

  /**
   * 构建建议处理方式
   */
  private buildSuggestedAction(
    prevEvent: TimelineEvent,
    currEvent: TimelineEvent,
    gapHours: number
  ): string {
    const actions: string[] = [];

    // 基本建议
    actions.push('1. 核实患者状态：确认该时间段内患者是否在院、是否外出检查或转科');

    // 如果间隔时间较长
    if (gapHours >= 8) {
      actions.push('2. 检查病历记录：查阅纸质病历或相关系统，确认该时间段是否有医疗活动');
      actions.push('3. 联系护理站：核实该时间段是否有护理记录未录入系统');
    }

    // 根据前一个事件类型
    if (prevEvent.eventType === 'order') {
      actions.push(`4. 核实医嘱执行：确认「${prevEvent.eventName}」后续医嘱是否正常执行`);
    } else if (prevEvent.eventType === 'billing') {
      actions.push('4. 核实计费情况：确认该时间段内是否有漏计费用');
    } else if (prevEvent.eventType === 'nursing') {
      actions.push('4. 核实护理连续性：确认护理评估和记录是否完整');
    }

    actions.push(`5. 如确认无医疗活动，在时间线中备注说明；如为数据问题，联系信息科补录或修正`);

    return actions.join('\n');
  }

  /**
   * 格式化时间
   */
  private formatTime(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }

  /**
   * 获取事件类型标签
   */
  private getEventTypeLabel(eventType: string): string {
    const labels: Record<string, string> = {
      'order': '医嘱',
      'billing': '计费',
      'nursing': '护理'
    };
    return labels[eventType] || eventType;
  }
}
