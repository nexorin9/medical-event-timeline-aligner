/**
 * 医疗事件时间线对齐系统 - 全局类型定义
 * Medical Event Timeline Aligner - Global Type Definitions
 */

/**
 * 医嘱记录类型
 * 包含医嘱从开立到执行/停止的完整生命周期
 */
export interface OrderRecord {
  /** 医嘱唯一标识 */
  id: string;
  /** 患者唯一标识 */
  patientId: string;
  /** 住院号 */
  inpatientId: string;
  /** 科室代码 */
  departmentCode: string;
  /** 科室名称 */
  departmentName: string;
  /** 医嘱类型：长期/临时 */
  orderType: 'long-term' | 'temporary';
  /** 医嘱类别：药品/检查/检验/手术/护理/其他 */
  category: 'medication' | 'examination' | 'lab' | 'surgery' | 'nursing' | 'other';
  /** 医嘱名称 */
  orderName: string;
  /** 规格/剂量 */
  specification?: string;
  /** 剂量 */
  dosage?: string;
  /** 单位 */
  unit?: string;
  /** 用药途径 */
  route?: string;
  /** 开嘱时间 */
  orderTime: Date;
  /** 开嘱医生工号 */
  orderedBy: string;
  /** 开嘱医生姓名 */
  orderedByName: string;
  /** 计划执行时间 */
  scheduledTime?: Date;
  /** 实际执行时间 */
  executedTime?: Date;
  /** 执行护士工号 */
  executedBy?: string;
  /** 执行护士姓名 */
  executedByName?: string;
  /** 停嘱时间 */
  discontinuedTime?: Date;
  /** 停嘱医生工号 */
  discontinuedBy?: string;
  /** 停嘱医生姓名 */
  discontinuedByName?: string;
  /** 停嘱原因 */
  discontinueReason?: string;
  /** 备注 */
  remark?: string;
}

/**
 * 计费记录类型
 * 包含每一次计费的详细信息
 */
export interface BillingRecord {
  /** 计费记录唯一标识 */
  id: string;
  /** 患者唯一标识 */
  patientId: string;
  /** 住院号 */
  inpatientId: string;
  /** 科室代码 */
  departmentCode: string;
  /** 科室名称 */
  departmentName: string;
  /** 计费时间 */
  billingTime: Date;
  /** 收费项目代码 */
  itemCode: string;
  /** 收费项目名称 */
  itemName: string;
  /** 规格 */
  specification?: string;
  /** 数量 */
  quantity: number;
  /** 单位 */
  unit: string;
  /** 单价 */
  unitPrice: number;
  /** 总金额 */
  totalAmount: number;
  /** 计费类型：自动/手动 */
  billingType: 'auto' | 'manual';
  /** 关联医嘱ID */
  relatedOrderId?: string;
  /** 执行时间 */
  executionTime?: Date;
  /** 执行人工号 */
  executedBy?: string;
  /** 执行人姓名 */
  executedByName?: string;
  /** 核销时间 */
  writeOffTime?: Date;
  /** 核销人 */
  writeOffBy?: string;
  /** 核销原因 */
  writeOffReason?: string;
  /** 备注 */
  remark?: string;
}

/**
 * 护理记录类型
 * 包含护理评估、干预和观察记录
 */
export interface NursingRecord {
  /** 护理记录唯一标识 */
  id: string;
  /** 患者唯一标识 */
  patientId: string;
  /** 住院号 */
  inpatientId: string;
  /** 科室代码 */
  departmentCode: string;
  /** 科室名称 */
  departmentName: string;
  /** 记录时间 */
  recordTime: Date;
  /** 事件类型 */
  eventType: 'vital_signs' | 'medication_administration' | 'nursing_intervention' |
             'patient_assessment' | 'nutrition' | 'elimination' | 'activity' | 'education' | 'other';
  /** 事件子类型 */
  eventSubType?: string;
  /** 事件描述 */
  description: string;
  /** 关联医嘱ID */
  relatedOrderId?: string;
  /** 关联计费ID */
  relatedBillingId?: string;
  /** 记录护士工号 */
  recordedBy: string;
  /** 记录护士姓名 */
  recordedByName: string;
  /** 值班类型：白班/夜班 */
  shiftType?: 'day' | 'night';
  /** 体温 */
  temperature?: number;
  /** 脉搏 */
  pulse?: number;
  /** 呼吸 */
  respiration?: number;
  /** 血压-收缩压 */
  bpSystolic?: number;
  /** 血压-舒张压 */
  bpDiastolic?: number;
  /** 血氧饱和度 */
  spo2?: number;
  /** 疼痛评分 */
  painScore?: number;
  /** 备注 */
  remark?: string;
}

/**
 * 时间线事件类型
 * 统一三种数据源后的事件结构
 */
export interface TimelineEvent {
  /** 事件唯一标识 */
  id: string;
  /** 患者唯一标识 */
  patientId: string;
  /** 住院号 */
  inpatientId: string;
  /** 事件时间 */
  eventTime: Date;
  /** 事件类型 */
  eventType: 'order' | 'billing' | 'nursing';
  /** 事件子类型 */
  eventSubType: string;
  /** 事件名称 */
  eventName: string;
  /** 事件描述 */
  description: string;
  /** 关联的原始记录ID */
  sourceId: string;
  /** 来源类型 */
  sourceType: 'order' | 'billing' | 'nursing';
  /** 科室代码 */
  departmentCode: string;
  /** 科室名称 */
  departmentName: string;
  /** 关联的其他事件ID列表 */
  relatedEventIds?: string[];
  /** 元数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 异常/断点类型
 */
export interface Anomaly {
  /** 异常唯一标识 */
  id: string;
  /** 异常类型 */
  anomalyType: AnomalyType;
  /** 异常级别：warning/critical */
  severity: 'warning' | 'critical';
  /** 异常标题 */
  title: string;
  /** 异常描述 */
  description: string;
  /** 发现时间 */
  detectedAt: Date;
  /** 关联的事件ID列表 */
  relatedEventIds: string[];
  /** 涉及的记录ID列表 */
  involvedRecordIds: string[];
  /** 患者ID */
  patientId?: string;
  /** 住院号 */
  inpatientId?: string;
  /** 建议处理方式 */
  suggestedAction?: string;
  /** 是否已复核 */
  reviewed: boolean;
  /** 复核时间 */
  reviewedAt?: Date;
  /** 复核人 */
  reviewedBy?: string;
  /** 复核结论 */
  reviewConclusion?: string;
  /** 备注 */
  remark?: string;
}

/**
 * 异常类型枚举
 */
export type AnomalyType =
  /** 时间倒流：后一条记录时间早于前一条 */
  | 'time_reversal'
  /** 间隔过长：超过指定时间无任何记录 */
  | 'gap_overflow'
  /** 医嘱计费不一致：医嘱已停但仍在计费 */
  | 'order_billing_mismatch'
  /** 护理执行时间偏差：护理执行时间与医嘱要求时间不匹配 */
  | 'nursing_time_deviation'
  /** 费用超限：超出预期费用范围 */
  | 'cost_overrun'
  /** 记录缺失：必需记录缺失 */
  | 'record_missing'
  /** 数据格式错误 */
  | 'data_format_error'
  /** 其他异常 */
  | 'other';

/**
 * 时间线分析结果
 */
export interface TimelineAnalysisResult {
  /** 患者ID */
  patientId: string;
  /** 住院号 */
  inpatientId: string;
  /** 入院时间 */
  admissionTime: Date;
  /** 出院时间（如有） */
  dischargeTime?: Date;
  /** 时间线事件列表 */
  events: TimelineEvent[];
  /** 检测到的异常列表 */
  anomalies: Anomaly[];
  /** 统计摘要 */
  statistics: TimelineStatistics;
  /** 分析时间 */
  analyzedAt: Date;
}

/**
 * 时间线统计摘要
 */
export interface TimelineStatistics {
  /** 总事件数 */
  totalEvents: number;
  /** 医嘱事件数 */
  orderEvents: number;
  /** 计费事件数 */
  billingEvents: number;
  /** 护理事件数 */
  nursingEvents: number;
  /** 异常总数 */
  totalAnomalies: number;
  /** 关键异常数 */
  criticalAnomalies: number;
  /** 警告异常数 */
  warningAnomalies: number;
  /** 时间线跨度（小时） */
  timelineSpanHours: number;
  /** 事件密度（事件数/天） */
  eventDensityPerDay: number;
}

/**
 * 报告配置
 */
export interface ReportConfig {
  /** 报告标题 */
  title: string;
  /** 输出格式 */
  format: 'html' | 'json' | 'csv';
  /** 输出路径 */
  outputPath: string;
  /** 是否包含统计摘要 */
  includeStatistics: boolean;
  /** 是否包含异常详情 */
  includeAnomalyDetails: boolean;
  /** 是否生成可视化时间线 */
  generateVisualTimeline: boolean;
  /** 基准时间（通常为入院时间） */
  baselineTime: Date;
  /** 时间间隔阈值（小时），超过此值视为间隔过长 */
  gapThresholdHours: number;
}

/**
 * CLI 配置
 */
export interface CLIConfig {
  /** 医嘱数据路径 */
  ordersPath?: string;
  /** 计费数据路径 */
  billingPath?: string;
  /** 护理记录路径 */
  nursingPath?: string;
  /** 输出报告路径 */
  outputPath?: string;
  /** 基准时间 */
  baselineTime?: Date;
  /** 异常数据路径 */
  anomalyDataPath?: string;
}
