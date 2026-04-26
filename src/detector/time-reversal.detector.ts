/**
 * 时间倒流检测器
 * Time Reversal Detector
 * 检测时间线中时间倒流的异常：后一条记录时间早于前一条
 */

import { TimelineEvent, Anomaly, AnomalyType } from '../types';

/**
 * 时间倒流检测结果
 */
export interface TimeReversalDetectionResult {
  /** 检测到的异常列表 */
  anomalies: Anomaly[];
  /** 检测到的时间倒流数量 */
  reversalCount: number;
  /** 原始事件列表 */
  events: TimelineEvent[];
}

/**
 * 时间倒流检测器
 * 检查按时间排序的事件序列，检测是否存在时间倒流现象
 */
export class TimeReversalDetector {
  /** 检测器名称 */
  readonly name: string = '时间倒流检测器';

  /** 异常类型 */
  readonly anomalyType: AnomalyType = 'time_reversal';

  /** 时间倒流阈值（毫秒），小于此值视为时间相同（处理时间精度问题） */
  private readonly timeThresholdMs: number = 1000;

  /**
   * 检测时间倒流异常
   * @param events 已按时间排序的事件列表
   * @returns 检测结果
   */
  detect(events: TimelineEvent[]): TimeReversalDetectionResult {
    const anomalies: Anomaly[] = [];

    if (events.length < 2) {
      return {
        anomalies,
        reversalCount: 0,
        events
      };
    }

    // 遍历相邻的事件对，检查时间是否倒流
    for (let i = 1; i < events.length; i++) {
      const prevEvent = events[i - 1];
      const currEvent = events[i];

      const prevTime = prevEvent.eventTime.getTime();
      const currTime = currEvent.eventTime.getTime();

      // 检查是否存在时间倒流（当前事件时间早于前一事件时间）
      if (currTime < prevTime - this.timeThresholdMs) {
        const anomaly = this.generateAnomaly(prevEvent, currEvent, i);
        anomalies.push(anomaly);
      }
    }

    return {
      anomalies,
      reversalCount: anomalies.length,
      events
    };
  }

  /**
   * 生成异常报告
   * @param prevEvent 前一个事件
   * @param currEvent 当前事件（时间倒流的事件）
   * @param index 当前事件在序列中的索引
   * @returns 异常对象
   */
  private generateAnomaly(prevEvent: TimelineEvent, currEvent: TimelineEvent, index: number): Anomaly {
    // 计算时间倒流量（毫秒）
    const timeDiffMs = prevEvent.eventTime.getTime() - currEvent.eventTime.getTime();
    const timeDiffMinutes = Math.round(timeDiffMs / (1000 * 60));
    const timeDiffHours = Math.round(timeDiffMs / (1000 * 60 * 60) * 100) / 100;

    // 生成异常描述
    const description = this.buildDescription(prevEvent, currEvent, timeDiffMinutes, timeDiffHours);

    // 生成建议处理方式
    const suggestedAction = this.buildSuggestedAction(prevEvent, currEvent, timeDiffHours);

    // 确定严重程度：倒流超过1小时为 critical，否则为 warning
    const severity: 'warning' | 'critical' = timeDiffMs > 60 * 60 * 1000 ? 'critical' : 'warning';

    const anomaly: Anomaly = {
      id: `anomaly_time_reversal_${currEvent.id}_${Date.now()}`,
      anomalyType: this.anomalyType,
      severity,
      title: `时间倒流异常：${currEvent.eventName}`,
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
    timeDiffMinutes: number,
    timeDiffHours: number
  ): string {
    const prevTimeStr = this.formatTime(prevEvent.eventTime);
    const currTimeStr = this.formatTime(currEvent.eventTime);
    const prevType = this.getEventTypeLabel(prevEvent.eventType);
    const currType = this.getEventTypeLabel(currEvent.eventType);

    const timeDiffStr = timeDiffHours >= 1
      ? `${timeDiffHours} 小时`
      : `${timeDiffMinutes} 分钟`;

    return `检测到时间倒流：第 ${currEvent.inpatientId} 住院患者的 ${currType}事件「${currEvent.eventName}」发生于 ${currTimeStr}，早于前一 ${prevType}事件「${prevEvent.eventName}」的发生时间 ${prevTimeStr}，倒流量约 ${timeDiffStr}。这可能是数据录入错误、系统时间同步问题或记录缺失导致的时间逻辑矛盾。`;
  }

  /**
   * 构建建议处理方式
   */
  private buildSuggestedAction(
    prevEvent: TimelineEvent,
    currEvent: TimelineEvent,
    timeDiffHours: number
  ): string {
    const actions: string[] = [];

    // 基本建议
    actions.push('1. 核实数据来源：检查是否因数据导入、格式转换或系统迁移导致的时间戳错误');

    // 如果倒流时间较长
    if (timeDiffHours >= 1) {
      actions.push('2. 检查系统时钟：核实相关系统的服务器时间是否同步，是否存在时区设置问题');
      actions.push('3. 联系信息科：协助排查是否有后台任务异常修改了记录时间戳');
    }

    // 针对不同事件类型
    if (currEvent.eventType === 'order') {
      actions.push('4. 核实医嘱执行情况：确认该医嘱是否实际已执行，如已执行则需修正执行时间');
    } else if (currEvent.eventType === 'billing') {
      actions.push('4. 核实计费记录：确认该计费是否有效，如为补计则需补充说明');
    } else if (currEvent.eventType === 'nursing') {
      actions.push('4. 核实护理记录：如为补录，需按规范补充说明；检查是否影响护理评估的时效性');
    }

    actions.push('5. 人工复核确认后，在系统中备注说明或修正时间戳');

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