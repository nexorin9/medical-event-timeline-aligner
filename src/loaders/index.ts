/**
 * 统一数据加载器入口
 * Unified Data Loader Entry Point
 * 整合医嘱、计费、护理记录三种数据源的加载与校验
 */

import { loadOrder } from './order.loader';
import { loadBilling } from './billing.loader';
import { loadNursing } from './nursing.loader';
import { TimelineEvent, OrderRecord, BillingRecord, NursingRecord } from '../types';

export { OrderRecord, BillingRecord, NursingRecord };

/**
 * 数据加载结果
 */
export interface LoadResult {
  orders: OrderRecord[];
  billing: BillingRecord[];
  nursing: NursingRecord[];
  errors: LoadError[];
}

/**
 * 数据加载错误
 */
export interface LoadError {
  source: 'order' | 'billing' | 'nursing';
  message: string;
  recordId?: string;
}

/**
 * 数据完整性校验结果
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

/**
 * 校验错误
 */
export interface ValidationError {
  source: 'order' | 'billing' | 'nursing';
  recordId: string;
  field: string;
  message: string;
}

/**
 * 校验警告
 */
export interface ValidationWarning {
  source: 'order' | 'billing' | 'nursing';
  recordId: string;
  message: string;
}

/**
 * 统一数据加载器类
 */
export class DataLoader {
  private orders: OrderRecord[] = [];
  private billing: BillingRecord[] = [];
  private nursing: NursingRecord[] = [];
  private errors: LoadError[] = [];

  /**
   * 加载所有数据源
   */
  async loadAll(
    orderPath?: string,
    billingPath?: string,
    nursingPath?: string
  ): Promise<LoadResult> {
    this.orders = [];
    this.billing = [];
    this.nursing = [];
    this.errors = [];

    // 并行加载所有数据源
    const promises: Promise<void>[] = [];

    if (orderPath) {
      promises.push(this.loadOrdersSafe(orderPath));
    }

    if (billingPath) {
      promises.push(this.loadBillingSafe(billingPath));
    }

    if (nursingPath) {
      promises.push(this.loadNursingSafe(nursingPath));
    }

    await Promise.allSettled(promises);

    return {
      orders: this.orders,
      billing: this.billing,
      nursing: this.nursing,
      errors: this.errors
    };
  }

  /**
   * 安全加载医嘱数据
   */
  private async loadOrdersSafe(filePath: string): Promise<void> {
    try {
      this.orders = await loadOrder(filePath);
    } catch (error) {
      this.errors.push({
        source: 'order',
        message: `加载医嘱数据失败: ${error instanceof Error ? error.message : String(error)}`
      });
    }
  }

  /**
   * 安全加载计费数据
   */
  private async loadBillingSafe(filePath: string): Promise<void> {
    try {
      this.billing = await loadBilling(filePath);
    } catch (error) {
      this.errors.push({
        source: 'billing',
        message: `加载计费数据失败: ${error instanceof Error ? error.message : String(error)}`
      });
    }
  }

  /**
   * 安全加载护理记录
   */
  private async loadNursingSafe(filePath: string): Promise<void> {
    try {
      this.nursing = await loadNursing(filePath);
    } catch (error) {
      this.errors.push({
        source: 'nursing',
        message: `加载护理记录失败: ${error instanceof Error ? error.message : String(error)}`
      });
    }
  }

  /**
   * 获取已加载的医嘱数据
   */
  getOrders(): OrderRecord[] {
    return this.orders;
  }

  /**
   * 获取已加载的计费数据
   */
  getBilling(): BillingRecord[] {
    return this.billing;
  }

  /**
   * 获取已加载的护理记录
   */
  getNursing(): NursingRecord[] {
    return this.nursing;
  }

  /**
   * 获取加载错误列表
   */
  getErrors(): LoadError[] {
    return this.errors;
  }

  /**
   * 校验数据完整性
   */
  validateRecords(): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // 校验医嘱数据
    for (const order of this.orders) {
      if (!order.id) {
        errors.push({
          source: 'order',
          recordId: order.id || 'unknown',
          field: 'id',
          message: '医嘱记录缺少唯一标识'
        });
      }
      if (!order.orderTime) {
        errors.push({
          source: 'order',
          recordId: order.id,
          field: 'orderTime',
          message: '医嘱记录缺少开嘱时间'
        });
      }
      if (!order.orderName) {
        warnings.push({
          source: 'order',
          recordId: order.id,
          message: `医嘱记录 ${order.id} 缺少医嘱名称`
        });
      }
    }

    // 校验计费数据
    for (const billing of this.billing) {
      if (!billing.id) {
        errors.push({
          source: 'billing',
          recordId: billing.id || 'unknown',
          field: 'id',
          message: '计费记录缺少唯一标识'
        });
      }
      if (!billing.billingTime) {
        errors.push({
          source: 'billing',
          recordId: billing.id,
          field: 'billingTime',
          message: '计费记录缺少计费时间'
        });
      }
      if (billing.totalAmount < 0) {
        warnings.push({
          source: 'billing',
          recordId: billing.id,
          message: `计费记录 ${billing.id} 金额为负数`
        });
      }
    }

    // 校验护理记录
    for (const nursing of this.nursing) {
      if (!nursing.id) {
        errors.push({
          source: 'nursing',
          recordId: nursing.id || 'unknown',
          field: 'id',
          message: '护理记录缺少唯一标识'
        });
      }
      if (!nursing.recordTime) {
        errors.push({
          source: 'nursing',
          recordId: nursing.id,
          field: 'recordTime',
          message: '护理记录缺少记录时间'
        });
      }
    }

    // 检查患者ID一致性
    const orderPatientIds = new Set(this.orders.map(o => o.patientId));
    const billingPatientIds = new Set(this.billing.map(b => b.patientId));
    const nursingPatientIds = new Set(this.nursing.map(n => n.patientId));

    const allPatientIds = new Set([
      ...orderPatientIds,
      ...billingPatientIds,
      ...nursingPatientIds
    ]);

    for (const patientId of allPatientIds) {
      const inOrders = orderPatientIds.has(patientId);
      const inBilling = billingPatientIds.has(patientId);
      const inNursing = nursingPatientIds.has(patientId);

      // 如果只在部分数据源中出现，给出警告
      if ((inOrders && !inBilling && !inNursing) ||
          (!inOrders && inBilling && !inNursing) ||
          (!inOrders && !inBilling && inNursing)) {
        warnings.push({
          source: 'order',
          recordId: patientId,
          message: `患者 ${patientId} 仅在部分数据源中存在`
        });
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 转换为统一时间线事件
   */
  toTimelineEvents(): TimelineEvent[] {
    const events: TimelineEvent[] = [];

    // 转换医嘱事件
    for (const order of this.orders) {
      events.push({
        id: `order_${order.id}`,
        patientId: order.patientId,
        inpatientId: order.inpatientId,
        eventTime: order.orderTime,
        eventType: 'order',
        eventSubType: order.category,
        eventName: order.orderName,
        description: `${order.orderType === 'long-term' ? '长期' : '临时'}医嘱：${order.orderName}${order.dosage ? ' ' + order.dosage + (order.unit || '') : ''}`,
        sourceId: order.id,
        sourceType: 'order',
        departmentCode: order.departmentCode,
        departmentName: order.departmentName,
        metadata: {
          orderType: order.orderType,
          route: order.route,
          executedTime: order.executedTime,
          discontinuedTime: order.discontinuedTime
        }
      });
    }

    // 转换计费事件
    for (const billing of this.billing) {
      events.push({
        id: `billing_${billing.id}`,
        patientId: billing.patientId,
        inpatientId: billing.inpatientId,
        eventTime: billing.billingTime,
        eventType: 'billing',
        eventSubType: billing.billingType,
        eventName: billing.itemName,
        description: `计费：${billing.itemName} × ${billing.quantity} ${billing.unit} = ¥${billing.totalAmount}`,
        sourceId: billing.id,
        sourceType: 'billing',
        departmentCode: billing.departmentCode,
        departmentName: billing.departmentName,
        relatedEventIds: billing.relatedOrderId ? [`order_${billing.relatedOrderId}`] : undefined,
        metadata: {
          itemCode: billing.itemCode,
          unitPrice: billing.unitPrice,
          billingType: billing.billingType
        }
      });
    }

    // 转换护理事件
    for (const nursing of this.nursing) {
      events.push({
        id: `nursing_${nursing.id}`,
        patientId: nursing.patientId,
        inpatientId: nursing.inpatientId,
        eventTime: nursing.recordTime,
        eventType: 'nursing',
        eventSubType: nursing.eventType,
        eventName: nursing.description.substring(0, 50),
        description: nursing.description,
        sourceId: nursing.id,
        sourceType: 'nursing',
        departmentCode: nursing.departmentCode,
        departmentName: nursing.departmentName,
        relatedEventIds: [
          nursing.relatedOrderId ? `order_${nursing.relatedOrderId}` : undefined,
          nursing.relatedBillingId ? `billing_${nursing.relatedBillingId}` : undefined
        ].filter((id): id is string => !!id),
        metadata: {
          eventType: nursing.eventType,
          vitalSigns: nursing.temperature || nursing.pulse || nursing.respiration ? {
            temperature: nursing.temperature,
            pulse: nursing.pulse,
            respiration: nursing.respiration,
            bpSystolic: nursing.bpSystolic,
            bpDiastolic: nursing.bpDiastolic,
            spo2: nursing.spo2
          } : undefined
        }
      });
    }

    // 按时间排序
    events.sort((a, b) => a.eventTime.getTime() - b.eventTime.getTime());

    return events;
  }

  /**
   * 获取统计摘要
   */
  getStatistics(): {
    orderCount: number;
    billingCount: number;
    nursingCount: number;
    totalEvents: number;
    patientIds: string[];
  } {
    const patientIds = new Set([
      ...this.orders.map(o => o.patientId),
      ...this.billing.map(b => b.patientId),
      ...this.nursing.map(n => n.patientId)
    ]);

    return {
      orderCount: this.orders.length,
      billingCount: this.billing.length,
      nursingCount: this.nursing.length,
      totalEvents: this.orders.length + this.billing.length + this.nursing.length,
      patientIds: Array.from(patientIds)
    };
  }
}

/**
 * 快速加载函数 - 加载单个数据源
 */
export async function quickLoad(
  type: 'order' | 'billing' | 'nursing',
  filePath: string
): Promise<OrderRecord[] | BillingRecord[] | NursingRecord[]> {
  switch (type) {
    case 'order':
      return loadOrder(filePath);
    case 'billing':
      return loadBilling(filePath);
    case 'nursing':
      return loadNursing(filePath);
  }
}
