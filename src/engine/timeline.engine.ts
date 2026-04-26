/**
 * 时序对齐引擎
 * Timeline Alignment Engine
 * 基于时间戳将医嘱、计费、护理事件自动对齐，构建统一时间线
 */

import { TimelineEvent, OrderRecord, BillingRecord, NursingRecord } from '../types';

/**
 * 时间线事件排序后的分组
 */
export interface TimelineGroup {
  /** 住院号 */
  inpatientId: string;
  /** 患者ID */
  patientId: string;
  /** 事件列表（已按时间排序） */
  events: TimelineEvent[];
  /** 事件数量 */
  eventCount: number;
  /** 时间跨度（毫秒） */
  timeSpanMs: number;
}

/**
 * 时间范围
 */
export interface TimeRange {
  /** 最早时间 */
  earliest: Date;
  /** 最晚时间 */
  latest: Date;
  /** 跨度（小时） */
  spanHours: number;
}

/**
 * 事件类型统计
 */
export interface EventTypeStats {
  orderEvents: number;
  billingEvents: number;
  nursingEvents: number;
  total: number;
}

/**
 * 时序对齐引擎
 * 将来自不同系统的医疗事件按时间轴对齐
 */
export class TimelineEngine {
  /** 基准时间（通常为入院时间） */
  private baselineTime: Date;

  /** 所有事件列表 */
  private events: TimelineEvent[] = [];

  /** 按住院号分组的事件 */
  private groups: Map<string, TimelineGroup> = new Map();

  /** 时间范围缓存 */
  private timeRangeCache: Map<string, TimeRange> = new Map();

  /**
   * 构造函数
   * @param baselineTime 基准时间（入院时间）
   */
  constructor(baselineTime: Date) {
    this.baselineTime = new Date(baselineTime);
  }

  /**
   * 获取基准时间
   */
  getBaselineTime(): Date {
    return new Date(this.baselineTime);
  }

  /**
   * 设置基准时间
   * @param baselineTime 新的基准时间
   */
  setBaselineTime(baselineTime: Date): void {
    this.baselineTime = new Date(baselineTime);
    // 清除分组缓存，重新计算
    this.groups.clear();
    this.timeRangeCache.clear();
  }

  /**
   * 添加单个事件
   * @param event 时间线事件
   */
  addEvent(event: TimelineEvent): void {
    this.events.push(event);
    // 清除分组缓存
    this.groups.clear();
    this.timeRangeCache.clear();
  }

  /**
   * 批量添加事件
   * @param events 事件数组
   */
  addEvents(events: TimelineEvent[]): void {
    this.events.push(...events);
    // 清除分组缓存
    this.groups.clear();
    this.timeRangeCache.clear();
  }

  /**
   * 从三种数据源添加事件
   * @param orders 医嘱记录
   * @param billing 计费记录
   * @param nursing 护理记录
   */
  addFromRecords(
    orders: OrderRecord[],
    billing: BillingRecord[],
    nursing: NursingRecord[]
  ): void {
    // 转换并添加医嘱事件
    for (const order of orders) {
      this.events.push({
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

    // 转换并添加计费事件
    for (const bill of billing) {
      this.events.push({
        id: `billing_${bill.id}`,
        patientId: bill.patientId,
        inpatientId: bill.inpatientId,
        eventTime: bill.billingTime,
        eventType: 'billing',
        eventSubType: bill.billingType,
        eventName: bill.itemName,
        description: `计费：${bill.itemName} × ${bill.quantity} ${bill.unit} = ¥${bill.totalAmount}`,
        sourceId: bill.id,
        sourceType: 'billing',
        departmentCode: bill.departmentCode,
        departmentName: bill.departmentName,
        relatedEventIds: bill.relatedOrderId ? [`order_${bill.relatedOrderId}`] : undefined,
        metadata: {
          itemCode: bill.itemCode,
          unitPrice: bill.unitPrice,
          billingType: bill.billingType
        }
      });
    }

    // 转换并添加护理事件
    for (const nur of nursing) {
      this.events.push({
        id: `nursing_${nur.id}`,
        patientId: nur.patientId,
        inpatientId: nur.inpatientId,
        eventTime: nur.recordTime,
        eventType: 'nursing',
        eventSubType: nur.eventType,
        eventName: nur.description.substring(0, 50),
        description: nur.description,
        sourceId: nur.id,
        sourceType: 'nursing',
        departmentCode: nur.departmentCode,
        departmentName: nur.departmentName,
        relatedEventIds: [
          nur.relatedOrderId ? `order_${nur.relatedOrderId}` : undefined,
          nur.relatedBillingId ? `billing_${nur.relatedBillingId}` : undefined
        ].filter((id): id is string => !!id),
        metadata: {
          eventType: nur.eventType,
          vitalSigns: nur.temperature || nur.pulse || nur.respiration ? {
            temperature: nur.temperature,
            pulse: nur.pulse,
            respiration: nur.respiration,
            bpSystolic: nur.bpSystolic,
            bpDiastolic: nur.bpDiastolic,
            spo2: nur.spo2
          } : undefined
        }
      });
    }

    // 清除分组缓存
    this.groups.clear();
    this.timeRangeCache.clear();
  }

  /**
   * 将事件按时间排序
   * @param events 可选，指定要排序的事件列表，默认使用所有事件
   * @returns 按时间升序排序的事件列表
   */
  alignEvents(events?: TimelineEvent[]): TimelineEvent[] {
    const targetEvents = events || this.events;

    // 按时间戳升序排序
    const sorted = [...targetEvents].sort((a, b) => {
      const timeA = a.eventTime.getTime();
      const timeB = b.eventTime.getTime();

      if (timeA !== timeB) {
        return timeA - timeB;
      }

      // 时间相同时，按事件类型排序：order > billing > nursing
      const typeOrder: Record<string, number> = { order: 1, billing: 2, nursing: 3 };
      return (typeOrder[a.sourceType] || 99) - (typeOrder[b.sourceType] || 99);
    });

    return sorted;
  }

  /**
   * 构建统一时间线
   * 按住院号分组，每组内按时间排序
   * @returns 分组后的时间线
   */
  buildTimeline(): TimelineGroup[] {
    // 按住院号分组
    const inpatientGroups = new Map<string, TimelineEvent[]>();

    for (const event of this.events) {
      const key = event.inpatientId;
      if (!inpatientGroups.has(key)) {
        inpatientGroups.set(key, []);
      }
      inpatientGroups.get(key)!.push(event);
    }

    // 对每组按时间排序，并构建 TimelineGroup
    const groups: TimelineGroup[] = [];

    for (const [inpatientId, events] of inpatientGroups) {
      const sortedEvents = this.alignEvents(events);

      // 获取患者ID（取第一个事件的患者ID）
      const patientId = sortedEvents[0]?.patientId || '';

      // 计算时间跨度
      let timeSpanMs = 0;
      if (sortedEvents.length > 0) {
        const firstTime = sortedEvents[0].eventTime.getTime();
        const lastTime = sortedEvents[sortedEvents.length - 1].eventTime.getTime();
        timeSpanMs = lastTime - firstTime;
      }

      const group: TimelineGroup = {
        inpatientId,
        patientId,
        events: sortedEvents,
        eventCount: sortedEvents.length,
        timeSpanMs
      };

      groups.push(group);
      this.groups.set(inpatientId, group);
    }

    // 按住院号排序
    groups.sort((a, b) => a.inpatientId.localeCompare(b.inpatientId));

    return groups;
  }

  /**
   * 获取特定住院号的时间线
   * @param inpatientId 住院号
   * @returns 时间线分组，未找到返回 undefined
   */
  getTimelineByInpatientId(inpatientId: string): TimelineGroup | undefined {
    if (this.groups.size === 0) {
      this.buildTimeline();
    }
    return this.groups.get(inpatientId);
  }

  /**
   * 获取所有住院号列表
   * @returns 住院号数组
   */
  getInpatientIds(): string[] {
    if (this.groups.size === 0) {
      this.buildTimeline();
    }
    return Array.from(this.groups.keys());
  }

  /**
   * 获取指定时间范围的事件
   * @param startTime 开始时间
   * @param endTime 结束时间
   * @param inpatientId 可选，限定住院号
   * @returns 在时间范围内的事件
   */
  getEventsInTimeRange(
    startTime: Date,
    endTime: Date,
    inpatientId?: string
  ): TimelineEvent[] {
    const start = startTime.getTime();
    const end = endTime.getTime();

    let filtered = this.events.filter(event => {
      const eventTime = event.eventTime.getTime();
      return eventTime >= start && eventTime <= end;
    });

    if (inpatientId) {
      filtered = filtered.filter(e => e.inpatientId === inpatientId);
    }

    return this.alignEvents(filtered);
  }

  /**
   * 获取时间范围
   * @param inpatientId 可选，指定住院号，不指定则返回所有事件的时间范围
   * @returns 时间范围
   */
  getTimeRange(inpatientId?: string): TimeRange | undefined {
    // 如果指定了住院号，尝试从缓存获取
    if (inpatientId) {
      if (this.timeRangeCache.has(inpatientId)) {
        return this.timeRangeCache.get(inpatientId);
      }
    }

    let targetEvents: TimelineEvent[];

    if (inpatientId) {
      const group = this.getTimelineByInpatientId(inpatientId);
      if (!group) {
        return undefined;
      }
      targetEvents = group.events;
    } else {
      targetEvents = this.events;
    }

    if (targetEvents.length === 0) {
      return undefined;
    }

    // 找到最早和最晚时间
    let earliestTime = targetEvents[0].eventTime.getTime();
    let latestTime = targetEvents[0].eventTime.getTime();

    for (const event of targetEvents) {
      const eventTime = event.eventTime.getTime();
      if (eventTime < earliestTime) {
        earliestTime = eventTime;
      }
      if (eventTime > latestTime) {
        latestTime = eventTime;
      }
    }

    const spanHours = (latestTime - earliestTime) / (1000 * 60 * 60);

    const timeRange: TimeRange = {
      earliest: new Date(earliestTime),
      latest: new Date(latestTime),
      spanHours
    };

    // 缓存结果
    if (inpatientId) {
      this.timeRangeCache.set(inpatientId, timeRange);
    }

    return timeRange;
  }

  /**
   * 获取事件类型统计
   * @param inpatientId 可选，指定住院号
   * @returns 各类型事件数量
   */
  getEventTypeStats(inpatientId?: string): EventTypeStats {
    let targetEvents: TimelineEvent[];

    if (inpatientId) {
      const group = this.getTimelineByInpatientId(inpatientId);
      targetEvents = group?.events || [];
    } else {
      targetEvents = this.events;
    }

    let orderEvents = 0;
    let billingEvents = 0;
    let nursingEvents = 0;

    for (const event of targetEvents) {
      switch (event.sourceType) {
        case 'order':
          orderEvents++;
          break;
        case 'billing':
          billingEvents++;
          break;
        case 'nursing':
          nursingEvents++;
          break;
      }
    }

    return {
      orderEvents,
      billingEvents,
      nursingEvents,
      total: targetEvents.length
    };
  }

  /**
   * 获取所有事件（已排序）
   * @returns 所有事件列表
   */
  getAllEvents(): TimelineEvent[] {
    return this.alignEvents();
  }

  /**
   * 获取事件总数
   * @returns 事件数量
   */
  getEventCount(): number {
    return this.events.length;
  }

  /**
   * 清除所有事件
   */
  clear(): void {
    this.events = [];
    this.groups.clear();
    this.timeRangeCache.clear();
  }

  /**
   * 从基准时间计算相对时间（小时）
   * @param eventTime 事件时间
   * @returns 相对基准时间的小时数
   */
  getRelativeHours(eventTime: Date): number {
    return (eventTime.getTime() - this.baselineTime.getTime()) / (1000 * 60 * 60);
  }

  /**
   * 获取时间线摘要
   * @returns 时间线摘要信息
   */
  getSummary(): {
    totalEvents: number;
    totalInpatients: number;
    baselineTime: Date;
    timeRange: TimeRange | undefined;
    eventTypeStats: EventTypeStats;
  } {
    const stats = this.getEventTypeStats();
    const inpatientIds = this.getInpatientIds();

    return {
      totalEvents: this.events.length,
      totalInpatients: inpatientIds.length,
      baselineTime: this.getBaselineTime(),
      timeRange: this.getTimeRange(),
      eventTypeStats: stats
    };
  }
}