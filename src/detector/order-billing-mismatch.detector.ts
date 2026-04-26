/**
 * 医嘱计费不一致检测器
 * Order-Billing Mismatch Detector
 * 检测医嘱已停但仍在计费的异常
 */

import { TimelineEvent, Anomaly, AnomalyType, OrderRecord, BillingRecord } from '../types';

/**
 * 医嘱计费不一致检测结果
 */
export interface OrderBillingMismatchDetectionResult {
  /** 检测到的异常列表 */
  anomalies: Anomaly[];
  /** 检测到的不一致数量 */
  mismatchCount: number;
  /** 医嘱记录列表 */
  orders: OrderRecord[];
  /** 计费记录列表 */
  billings: BillingRecord[];
}

/**
 * 医嘱计费不一致检测器
 * 检查已停医嘱是否仍在继续计费
 */
export class OrderBillingMismatchDetector {
  /** 检测器名称 */
  readonly name: string = '医嘱计费不一致检测器';

  /** 异常类型 */
  readonly anomalyType: AnomalyType = 'order_billing_mismatch';

  /** 停嘱后宽限期（毫秒），默认30分钟
   * 停嘱后30分钟内的计费视为正常（可能是计费延迟）
   */
  private readonly defaultGracePeriodMs: number = 30 * 60 * 1000;

  /** 可配置的宽限期（毫秒） */
  private gracePeriodMs: number;

  /**
   * 构造函数
   * @param gracePeriodMinutes 停嘱后宽限期（分钟），默认30分钟
   */
  constructor(gracePeriodMinutes: number = 30) {
    this.gracePeriodMs = gracePeriodMinutes * 60 * 1000;
  }

  /**
   * 设置宽限期
   * @param minutes 分钟数
   */
  setGracePeriod(minutes: number): void {
    this.gracePeriodMs = minutes * 60 * 1000;
  }

  /**
   * 获取当前宽限期（分钟）
   */
  getGracePeriodMinutes(): number {
    return this.gracePeriodMs / (60 * 1000);
  }

  /**
   * 检测医嘱计费不一致异常
   * @param orders 医嘱记录列表
   * @param billings 计费记录列表
   * @returns 检测结果
   */
  detect(orders: OrderRecord[], billings: BillingRecord[]): OrderBillingMismatchDetectionResult {
    const anomalies: Anomaly[] = [];

    if (orders.length === 0 || billings.length === 0) {
      return {
        anomalies,
        mismatchCount: 0,
        orders,
        billings
      };
    }

    // 构建医嘱映射：以医嘱ID为key
    const orderMap = new Map<string, OrderRecord>();
    for (const order of orders) {
      orderMap.set(order.id, order);
    }

    // 按患者和住院号分组，便于追踪
    const billingByInpatient = new Map<string, BillingRecord[]>();
    for (const billing of billings) {
      const key = `${billing.patientId}_${billing.inpatientId}`;
      if (!billingByInpatient.has(key)) {
        billingByInpatient.set(key, []);
      }
      billingByInpatient.get(key)!.push(billing);
    }

    // 遍历所有医嘱，检查是否有已停医嘱仍在计费
    for (const order of orders) {
      // 只检查有停嘱时间的长期医嘱
      if (!order.discontinuedTime) {
        continue;
      }

      // 检查该医嘱关联的计费记录
      const inpatientKey = `${order.patientId}_${order.inpatientId}`;
      const inpatientBillings = billingByInpatient.get(inpatientKey) || [];

      for (const billing of inpatientBillings) {
        // 检查计费是否与该医嘱关联
        if (billing.relatedOrderId !== order.id) {
          continue;
        }

        // 计算停嘱时间与计费时间差
        const discontinuedTime = order.discontinuedTime.getTime();
        const billingTime = billing.billingTime.getTime();
        const timeDiffMs = billingTime - discontinuedTime;

        // 如果计费时间在停嘱时间之后（超过宽限期），则为异常
        if (timeDiffMs > this.gracePeriodMs) {
          const anomaly = this.generateAnomaly(order, billing, timeDiffMs);
          anomalies.push(anomaly);
        }
      }
    }

    // 检查无关联计费的异常情况：医嘱已停但同类型计费仍在继续
    for (const order of orders) {
      if (!order.discontinuedTime) {
        continue;
      }

      const discontinuedTime = order.discontinuedTime.getTime();
      const inpatientKey = `${order.patientId}_${order.inpatientId}`;
      const inpatientBillings = billingByInpatient.get(inpatientKey) || [];

      // 查找该医嘱停止后，宽限期外的同项目计费（无明确关联）
      for (const billing of inpatientBillings) {
        // 已有明确关联的跳過
        if (billing.relatedOrderId === order.id) {
          continue;
        }

        const billingTime = billing.billingTime.getTime();
        const timeDiffMs = billingTime - discontinuedTime;

        // 停嘱后宽限期外计费，且计费项目与医嘱名称相关
        if (timeDiffMs > this.gracePeriodMs) {
          if (this.isRelatedBilling(order, billing)) {
            const anomaly = this.generateAnomaly(order, billing, timeDiffMs);
            anomalies.push(anomaly);
          }
        }
      }
    }

    return {
      anomalies,
      mismatchCount: anomalies.length,
      orders,
      billings
    };
  }

  /**
   * 检测时间线事件中的医嘱计费不一致
   * @param events 已按时间排序的事件列表
   * @returns 检测结果
   */
  detectFromTimeline(events: TimelineEvent[]): OrderBillingMismatchDetectionResult {
    // 从时间线事件中提取医嘱和计费事件
    const orders: OrderRecord[] = [];
    const billings: BillingRecord[] = [];

    for (const event of events) {
      if (event.eventType === 'order' && event.metadata) {
        const order = event.metadata as unknown as OrderRecord;
        if (order && order.orderTime) {
          orders.push(order);
        }
      } else if (event.eventType === 'billing' && event.metadata) {
        const billing = event.metadata as unknown as BillingRecord;
        if (billing && billing.billingTime) {
          billings.push(billing);
        }
      }
    }

    return this.detect(orders, billings);
  }

  /**
   * 判断计费是否与医嘱相关
   */
  private isRelatedBilling(order: OrderRecord, billing: BillingRecord): boolean {
    // 通过项目名称判断是否相关
    const orderName = order.orderName.toLowerCase();
    const billingItemName = billing.itemName.toLowerCase();

    // 完全匹配
    if (billingItemName.includes(orderName) || orderName.includes(billingItemName)) {
      return true;
    }

    // 检查规格
    if (order.specification && billing.specification) {
      const orderSpec = order.specification.toLowerCase();
      const billingSpec = billing.specification.toLowerCase();
      if (billingSpec.includes(orderSpec) || orderSpec.includes(billingSpec)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 生成异常报告
   * @param order 医嘱记录
   * @param billing 计费记录
   * @param timeDiffMs 时间差（毫秒）
   * @returns 异常对象
   */
  private generateAnomaly(order: OrderRecord, billing: BillingRecord, timeDiffMs: number): Anomaly {
    const gracePeriodMinutes = this.getGracePeriodMinutes();
    const timeDiffHours = Math.round(timeDiffMs / (1000 * 60 * 60) * 100) / 100;
    const timeDiffMinutes = Math.round(timeDiffMs / (1000 * 60));

    // 生成异常描述
    const description = this.buildDescription(order, billing, timeDiffHours, timeDiffMinutes, gracePeriodMinutes);

    // 生成建议处理方式
    const suggestedAction = this.buildSuggestedAction(order, billing, timeDiffHours);

    // 确定严重程度：超过24小时为 critical，否则为 warning
    const severity: 'warning' | 'critical' = timeDiffMs > 24 * 60 * 60 * 1000 ? 'critical' : 'warning';

    const anomaly: Anomaly = {
      id: `anomaly_order_billing_mismatch_${order.id}_${billing.id}_${Date.now()}`,
      anomalyType: this.anomalyType,
      severity,
      title: `医嘱计费不一致：${order.orderName}`,
      description,
      detectedAt: new Date(),
      relatedEventIds: [],
      involvedRecordIds: [order.id, billing.id],
      patientId: order.patientId,
      inpatientId: order.inpatientId,
      suggestedAction,
      reviewed: false
    };

    return anomaly;
  }

  /**
   * 构建异常描述
   */
  private buildDescription(
    order: OrderRecord,
    billing: BillingRecord,
    timeDiffHours: number,
    timeDiffMinutes: number,
    gracePeriodMinutes: number
  ): string {
    const discontinuedTimeStr = this.formatTime(order.discontinuedTime!);
    const billingTimeStr = this.formatTime(billing.billingTime);
    const timeDiffStr = timeDiffHours >= 1
      ? `${timeDiffHours} 小时`
      : `${timeDiffMinutes} 分钟`;

    return `检测到医嘱计费不一致：第 ${order.inpatientId} 住院患者的长期医嘱「${order.orderName}」已于 ${discontinuedTimeStr} 停嘱，但在 ${billingTimeStr} 仍在计费（${billing.itemName}，金额 ${billing.totalAmount} 元）。停嘱后 ${timeDiffStr}（宽限期 ${gracePeriodMinutes} 分钟）仍发生计费，可能存在已停医嘱未及时停止计费、系统计费规则未联动或人为补计等情况。`;
  }

  /**
   * 构建建议处理方式
   */
  private buildSuggestedAction(
    order: OrderRecord,
    billing: BillingRecord,
    timeDiffHours: number
  ): string {
    const actions: string[] = [];

    // 基本建议
    actions.push('1. 核实停嘱时间：检查医嘱系统中的停嘱操作记录，确认停嘱时间是否正确录入');

    // 如果时间差较长
    if (timeDiffHours >= 1) {
      actions.push('2. 检查计费规则：确认该项目的计费规则是否与医嘱状态联动，是否存在滞后扣费');
      actions.push('3. 核实计费来源：确认该笔计费是系统自动生成还是人工补录，是否有有效依据');
    }

    // 关联医嘱信息
    actions.push(`4. 如为系统联动问题，联系信息科检查计费规则配置，必要时退费处理`);
    actions.push(`5. 如为补录计费，需补充相关医嘱变更说明和审批记录`);
    actions.push(`6. 在系统中备注说明，必要时发起退费或冲正流程`);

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
}
