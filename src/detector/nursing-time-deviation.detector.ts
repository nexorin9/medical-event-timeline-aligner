/**
 * 护理执行时间偏差检测器
 * Nursing Time Deviation Detector
 * 检测护理执行时间与医嘱要求时间不匹配的异常
 */

import { TimelineEvent, Anomaly, AnomalyType, NursingRecord, OrderRecord } from '../types';

/**
 * 护理执行时间偏差检测结果
 */
export interface NursingTimeDeviationDetectionResult {
  /** 检测到的异常列表 */
  anomalies: Anomaly[];
  /** 检测到的偏差数量 */
  deviationCount: number;
  /** 护理记录列表 */
  nursingRecords: NursingRecord[];
  /** 医嘱记录列表 */
  orders: OrderRecord[];
}

/**
 * 护理执行时间偏差检测器
 * 检查护理执行时间是否与医嘱要求时间存在显著偏差
 */
export class NursingTimeDeviationDetector {
  /** 检测器名称 */
  readonly name: string = '护理执行时间偏差检测器';

  /** 异常类型 */
  readonly anomalyType: AnomalyType = 'nursing_time_deviation';

  /** 默认偏差阈值（分钟），超过此值视为偏差 */
  private readonly defaultDeviationThresholdMinutes: number = 30;

  /** 可配置的偏差阈值（分钟） */
  private deviationThresholdMinutes: number;

  /**
   * 构造函数
   * @param deviationThresholdMinutes 偏差阈值（分钟），默认30分钟
   */
  constructor(deviationThresholdMinutes: number = 30) {
    this.deviationThresholdMinutes = deviationThresholdMinutes;
  }

  /**
   * 设置偏差阈值
   * @param minutes 分钟数
   */
  setDeviationThreshold(minutes: number): void {
    this.deviationThresholdMinutes = minutes;
  }

  /**
   * 获取当前偏差阈值（分钟）
   */
  getDeviationThresholdMinutes(): number {
    return this.deviationThresholdMinutes;
  }

  /**
   * 检测护理执行时间偏差异常
   * @param nursingRecords 护理记录列表
   * @param orders 医嘱记录列表
   * @returns 检测结果
   */
  detect(nursingRecords: NursingRecord[], orders: OrderRecord[]): NursingTimeDeviationDetectionResult {
    const anomalies: Anomaly[] = [];

    if (nursingRecords.length === 0 || orders.length === 0) {
      return {
        anomalies,
        deviationCount: 0,
        nursingRecords,
        orders
      };
    }

    // 构建医嘱映射：以医嘱ID为key
    const orderMap = new Map<string, OrderRecord>();
    for (const order of orders) {
      orderMap.set(order.id, order);
    }

    // 按患者和住院号分组护理记录
    const nursingByInpatient = new Map<string, NursingRecord[]>();
    for (const nursing of nursingRecords) {
      const key = `${nursing.patientId}_${nursing.inpatientId}`;
      if (!nursingByInpatient.has(key)) {
        nursingByInpatient.set(key, []);
      }
      nursingByInpatient.get(key)!.push(nursing);
    }

    // 遍历所有护理记录，检查是否有关联医嘱的时间偏差
    for (const nursing of nursingRecords) {
      // 只检查有关联医嘱的记录
      if (!nursing.relatedOrderId) {
        continue;
      }

      const order = orderMap.get(nursing.relatedOrderId);
      if (!order) {
        continue;
      }

      // 计算时间偏差
      const deviationMs = this.calculateDeviation(nursing, order);
      const deviationMinutes = Math.abs(deviationMs) / (1000 * 60);

      // 如果超过阈值，则为异常
      if (deviationMinutes > this.deviationThresholdMinutes) {
        const anomaly = this.generateAnomaly(nursing, order, deviationMs, deviationMinutes);
        anomalies.push(anomaly);
      }
    }

    return {
      anomalies,
      deviationCount: anomalies.length,
      nursingRecords,
      orders
    };
  }

  /**
   * 从时间线事件中检测护理时间偏差
   * @param events 已按时间排序的事件列表
   * @returns 检测结果
   */
  detectFromTimeline(events: TimelineEvent[]): NursingTimeDeviationDetectionResult {
    const nursingRecords: NursingRecord[] = [];
    const orders: OrderRecord[] = [];

    for (const event of events) {
      if (event.eventType === 'nursing' && event.metadata) {
        const nursing = event.metadata as unknown as NursingRecord;
        if (nursing && nursing.recordTime) {
          nursingRecords.push(nursing);
        }
      } else if (event.eventType === 'order' && event.metadata) {
        const order = event.metadata as unknown as OrderRecord;
        if (order && order.orderTime) {
          orders.push(order);
        }
      }
    }

    return this.detect(nursingRecords, orders);
  }

  /**
   * 计算护理记录与医嘱的时间偏差
   * @param nursing 护理记录
   * @param order 医嘱记录
   * @returns 偏差时间（毫秒），正值表示护理执行晚于医嘱要求，负值表示早于
   */
  private calculateDeviation(nursing: NursingRecord, order: OrderRecord): number {
    // 优先使用医嘱的计划执行时间，其次使用开嘱时间
    const orderReferenceTime = order.scheduledTime || order.orderTime;
    const nursingTime = nursing.recordTime.getTime();
    const orderTime = orderReferenceTime.getTime();

    return nursingTime - orderTime;
  }

  /**
   * 生成异常报告
   * @param nursing 护理记录
   * @param order 医嘱记录
   * @param deviationMs 偏差时间（毫秒）
   * @param deviationMinutes 偏差时间（分钟）
   * @returns 异常对象
   */
  private generateAnomaly(
    nursing: NursingRecord,
    order: OrderRecord,
    deviationMs: number,
    deviationMinutes: number
  ): Anomaly {
    // 生成异常描述
    const description = this.buildDescription(nursing, order, deviationMinutes);

    // 生成建议处理方式
    const suggestedAction = this.buildSuggestedAction(nursing, order, deviationMinutes);

    // 确定严重程度：超过2小时为 critical，否则为 warning
    const severity: 'warning' | 'critical' = Math.abs(deviationMinutes) > 120 ? 'critical' : 'warning';

    const anomaly: Anomaly = {
      id: `anomaly_nursing_time_deviation_${nursing.id}_${order.id}_${Date.now()}`,
      anomalyType: this.anomalyType,
      severity,
      title: `护理执行时间偏差：${order.orderName}`,
      description,
      detectedAt: new Date(),
      relatedEventIds: [],
      involvedRecordIds: [nursing.id, order.id],
      patientId: nursing.patientId,
      inpatientId: nursing.inpatientId,
      suggestedAction,
      reviewed: false
    };

    return anomaly;
  }

  /**
   * 构建异常描述
   */
  private buildDescription(
    nursing: NursingRecord,
    order: OrderRecord,
    deviationMinutes: number
  ): string {
    const nursingTimeStr = this.formatTime(nursing.recordTime);
    const orderTimeStr = this.formatTime(order.scheduledTime || order.orderTime);
    const deviationType = deviationMinutes > 0 ? '晚于' : '早于';
    const absDeviationMinutes = Math.abs(deviationMinutes);
    const deviationStr = absDeviationMinutes >= 60
      ? `${Math.round(absDeviationMinutes / 60 * 100) / 100} 小时`
      : `${absDeviationMinutes} 分钟`;
    const eventTypeLabel = this.getNursingEventTypeLabel(nursing.eventType);

    return `检测到护理执行时间偏差：第 ${nursing.inpatientId} 住院患者的 ${eventTypeLabel}事件「${nursing.description}」（关联医嘱「${order.orderName}」）的执行时间为 ${nursingTimeStr}，${deviationType}医嘱要求时间 ${orderTimeStr} ${deviationStr}，超过设定阈值（${this.deviationThresholdMinutes}分钟）。这可能是护理执行未按时、医嘱变更未同步或记录时间录入错误导致。`;
  }

  /**
   * 构建建议处理方式
   */
  private buildSuggestedAction(
    nursing: NursingRecord,
    order: OrderRecord,
    deviationMinutes: number
  ): string {
    const actions: string[] = [];

    // 基本建议
    actions.push('1. 核实护理执行时间：检查护理记录的实际执行时间是否录入正确');

    // 如果偏差较大
    if (Math.abs(deviationMinutes) >= 60) {
      actions.push('2. 核实医嘱变更：检查该时段是否有临时医嘱变更、停止或修改，导致执行时间调整');
      actions.push('3. 确认患者状态：核实该时段患者是否有特殊情况进行过调整');
    }

    // 针对不同护理事件类型
    if (nursing.eventType === 'medication_administration') {
      actions.push('4. 如为给药偏差，需评估是否影响药效或患者安全，必要时与医师沟通调整给药方案');
    } else if (nursing.eventType === 'vital_signs') {
      actions.push('4. 如为生命体征测量偏差，需评估对病情监测的影响，必要时补充测量');
    } else if (nursing.eventType === 'nursing_intervention') {
      actions.push('4. 如为护理操作偏差，需评估操作效果和患者获益，必要时重新执行或补充记录');
    }

    actions.push(`5. 如为记录错误，需按规范修正记录并备注说明`);
    actions.push(`6. 在系统中备注说明，必要时通知主管医师`);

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
   * 获取护理事件类型标签
   */
  private getNursingEventTypeLabel(eventType: string): string {
    const labels: Record<string, string> = {
      'vital_signs': '生命体征测量',
      'medication_administration': '给药',
      'nursing_intervention': '护理操作',
      'patient_assessment': '患者评估',
      'nutrition': '营养',
      'elimination': '排泄',
      'activity': '活动',
      'education': '健康教育',
      'other': '其他'
    };
    return labels[eventType] || eventType;
  }
}