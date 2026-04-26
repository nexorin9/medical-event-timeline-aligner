/**
 * 统一断点检测器
 * Anomaly Detector Index
 * 整合所有检测规则，统一输出异常列表
 */

import { TimelineEvent, Anomaly, AnomalyType } from '../types';
import { TimeReversalDetector } from './time-reversal.detector';
import { GapOverflowDetector } from './gap-overflow.detector';
import { OrderBillingMismatchDetector } from './order-billing-mismatch.detector';
import { NursingTimeDeviationDetector } from './nursing-time-deviation.detector';

/**
 * 检测器接口
 */
export interface IDetector {
  /** 检测器名称 */
  name: string;
  /** 异常类型 */
  anomalyType: AnomalyType;
  /** 执行检测 */
  detect(...args: any[]): any;
}

/**
 * 统一检测结果
 */
export interface UnifiedDetectionResult {
  /** 所有检测到的异常 */
  anomalies: Anomaly[];
  /** 各检测器检测结果映射 */
  detectionResults: {
    timeReversal: {
      anomalyCount: number;
      anomalies: Anomaly[];
    };
    gapOverflow: {
      anomalyCount: number;
      anomalies: Anomaly[];
    };
    orderBillingMismatch: {
      anomalyCount: number;
      anomalies: Anomaly[];
    };
    nursingTimeDeviation: {
      anomalyCount: number;
      anomalies: Anomaly[];
    };
  };
  /** 总异常数 */
  totalAnomalies: number;
  /** 关键异常数 */
  criticalAnomalies: number;
  /** 警告异常数 */
  warningAnomalies: number;
}

/**
 * 统一断点检测器
 * 整合所有检测器，提供统一的检测接口
 */
export class AnomalyDetector {
  /** 时间倒流检测器 */
  private timeReversalDetector: TimeReversalDetector;

  /** 间隔过长检测器 */
  private gapOverflowDetector: GapOverflowDetector;

  /** 医嘱计费不一致检测器 */
  private orderBillingMismatchDetector: OrderBillingMismatchDetector;

  /** 护理执行时间偏差检测器 */
  private nursingTimeDeviationDetector: NursingTimeDeviationDetector;

  /** 间隔阈值（小时），用于GapOverflowDetector */
  private gapThresholdHours: number;

  /** 停嘱宽限期（分钟），用于OrderBillingMismatchDetector */
  private gracePeriodMinutes: number;

  /** 护理时间偏差阈值（分钟），用于NursingTimeDeviationDetector */
  private nursingDeviationThresholdMinutes: number;

  /**
   * 构造函数
   * @param options 配置选项
   */
  constructor(options?: {
    gapThresholdHours?: number;
    gracePeriodMinutes?: number;
    nursingDeviationThresholdMinutes?: number;
  }) {
    this.gapThresholdHours = options?.gapThresholdHours ?? 4;
    this.gracePeriodMinutes = options?.gracePeriodMinutes ?? 30;
    this.nursingDeviationThresholdMinutes = options?.nursingDeviationThresholdMinutes ?? 30;

    // 初始化各检测器
    this.timeReversalDetector = new TimeReversalDetector();
    this.gapOverflowDetector = new GapOverflowDetector(this.gapThresholdHours);
    this.orderBillingMismatchDetector = new OrderBillingMismatchDetector(this.gracePeriodMinutes);
    this.nursingTimeDeviationDetector = new NursingTimeDeviationDetector(this.nursingDeviationThresholdMinutes);
  }

  /**
   * 运行所有检测规则
   * @param events 已按时间排序的事件列表
   * @returns 统一检测结果
   */
  detectAll(events: TimelineEvent[]): UnifiedDetectionResult {
    const allAnomalies: Anomaly[] = [];

    // 1. 时间倒流检测（适用于已排序的时间线）
    const timeReversalResult = this.timeReversalDetector.detect(events);
    allAnomalies.push(...timeReversalResult.anomalies);

    // 2. 间隔过长检测
    const gapOverflowResult = this.gapOverflowDetector.detect(events);
    allAnomalies.push(...gapOverflowResult.anomalies);

    // 3. 医嘱计费不一致检测（需要从事件中提取医嘱和计费记录）
    const orderBillingResult = this.orderBillingMismatchDetector.detectFromTimeline(events);
    allAnomalies.push(...orderBillingResult.anomalies);

    // 4. 护理执行时间偏差检测（需要从事件中提取护理记录和医嘱）
    const nursingDeviationResult = this.nursingTimeDeviationDetector.detectFromTimeline(events);
    allAnomalies.push(...nursingDeviationResult.anomalies);

    // 计算统计
    const criticalAnomalies = allAnomalies.filter(a => a.severity === 'critical').length;
    const warningAnomalies = allAnomalies.filter(a => a.severity === 'warning').length;

    return {
      anomalies: allAnomalies,
      detectionResults: {
        timeReversal: {
          anomalyCount: timeReversalResult.reversalCount,
          anomalies: timeReversalResult.anomalies
        },
        gapOverflow: {
          anomalyCount: gapOverflowResult.gapCount,
          anomalies: gapOverflowResult.anomalies
        },
        orderBillingMismatch: {
          anomalyCount: orderBillingResult.mismatchCount,
          anomalies: orderBillingResult.anomalies
        },
        nursingTimeDeviation: {
          anomalyCount: nursingDeviationResult.deviationCount,
          anomalies: nursingDeviationResult.anomalies
        }
      },
      totalAnomalies: allAnomalies.length,
      criticalAnomalies,
      warningAnomalies
    };
  }

  /**
   * 按类型分组获取异常
   * @param anomalies 异常列表
   * @returns 按类型分组的异常映射
   */
  getAnomaliesByType(anomalies: Anomaly[]): Record<AnomalyType, Anomaly[]> {
    const grouped: Record<AnomalyType, Anomaly[]> = {
      'time_reversal': [],
      'gap_overflow': [],
      'order_billing_mismatch': [],
      'nursing_time_deviation': [],
      'cost_overrun': [],
      'record_missing': [],
      'data_format_error': [],
      'other': []
    };

    for (const anomaly of anomalies) {
      if (grouped[anomaly.anomalyType]) {
        grouped[anomaly.anomalyType].push(anomaly);
      } else {
        grouped['other'].push(anomaly);
      }
    }

    return grouped;
  }

  /**
   * 获取关键异常（critical）
   * @param anomalies 异常列表
   * @returns 关键异常列表
   */
  getCriticalAnomalies(anomalies: Anomaly[]): Anomaly[] {
    return anomalies.filter(a => a.severity === 'critical');
  }

  /**
   * 获取警告异常（warning）
   * @param anomalies 异常列表
   * @returns 警告异常列表
   */
  getWarningAnomalies(anomalies: Anomaly[]): Anomaly[] {
    return anomalies.filter(a => a.severity === 'warning');
  }

  /**
   * 按患者ID分组获取异常
   * @param anomalies 异常列表
   * @returns 按患者ID分组的异常映射
   */
  getAnomaliesByPatient(anomalies: Anomaly[]): Record<string, Anomaly[]> {
    const grouped: Record<string, Anomaly[]> = {};

    for (const anomaly of anomalies) {
      const patientId = anomaly.patientId || 'unknown';
      if (!grouped[patientId]) {
        grouped[patientId] = [];
      }
      grouped[patientId].push(anomaly);
    }

    return grouped;
  }

  /**
   * 按住院号分组获取异常
   * @param anomalies 异常列表
   * @returns 按住院号分组的异常映射
   */
  getAnomaliesByInpatient(anomalies: Anomaly[]): Record<string, Anomaly[]> {
    const grouped: Record<string, Anomaly[]> = {};

    for (const anomaly of anomalies) {
      const inpatientId = anomaly.inpatientId || 'unknown';
      if (!grouped[inpatientId]) {
        grouped[inpatientId] = [];
      }
      grouped[inpatientId].push(anomaly);
    }

    return grouped;
  }

  /**
   * 获取异常摘要统计
   * @param anomalies 异常列表
   * @returns 统计信息
   */
  getAnomalyStatistics(anomalies: Anomaly[]) {
    const byType = this.getAnomaliesByType(anomalies);
    const byPatient = this.getAnomaliesByPatient(anomalies);
    const byInpatient = this.getAnomaliesByInpatient(anomalies);

    return {
      total: anomalies.length,
      critical: this.getCriticalAnomalies(anomalies).length,
      warning: this.getWarningAnomalies(anomalies).length,
      byType: Object.fromEntries(
        Object.entries(byType)
          .map(([type, items]) => [type, items.length])
          .filter(([, count]) => (count as number) > 0)
      ),
      affectedPatients: Object.keys(byPatient).length,
      affectedInpatients: Object.keys(byInpatient).length
    };
  }

  /**
   * 设置间隔阈值
   * @param hours 小时数
   */
  setGapThreshold(hours: number): void {
    this.gapThresholdHours = hours;
    this.gapOverflowDetector.setThreshold(hours);
  }

  /**
   * 设置停嘱宽限期
   * @param minutes 分钟数
   */
  setGracePeriod(minutes: number): void {
    this.gracePeriodMinutes = minutes;
    this.orderBillingMismatchDetector.setGracePeriod(minutes);
  }

  /**
   * 设置护理时间偏差阈值
   * @param minutes 分钟数
   */
  setNursingDeviationThreshold(minutes: number): void {
    this.nursingDeviationThresholdMinutes = minutes;
    this.nursingTimeDeviationDetector.setDeviationThreshold(minutes);
  }

  /**
   * 获取当前配置
   */
  getConfig() {
    return {
      gapThresholdHours: this.gapThresholdHours,
      gracePeriodMinutes: this.gracePeriodMinutes,
      nursingDeviationThresholdMinutes: this.nursingDeviationThresholdMinutes
    };
  }
}

/**
 * 检测器类型枚举
 */
export enum DetectorType {
  TIME_REVERSAL = 'time_reversal',
  GAP_OVERFLOW = 'gap_overflow',
  ORDER_BILLING_MISMATCH = 'order_billing_mismatch',
  NURSING_TIME_DEVIATION = 'nursing_time_deviation'
}

/**
 * 导出所有检测器
 */
export {
  TimeReversalDetector,
  GapOverflowDetector,
  OrderBillingMismatchDetector,
  NursingTimeDeviationDetector
};
