/**
 * 生成带有异常断点的测试数据
 * 在模拟数据中植入 5-10 个断点异常：
 * - 时间倒流异常 2 个
 * - 间隔过长异常 3 个
 * - 医嘱计费不一致异常 2 个
 * - 护理时间偏差异常 2 个
 */

import { faker } from '@faker-js/faker';
import * as fs from 'fs';
import * as path from 'path';

// ============ 常量定义 ============

const patientId = 'P001';
const inpatientId = 'INP202604250001';
const admissionDate = new Date('2026-03-27'); // 30天前入院

// 医嘱类别
const ORDER_CATEGORIES = ['medication', 'examination', 'lab', 'surgery', 'nursing', 'other'] as const;
const CATEGORY_LABELS: Record<string, string[]> = {
  medication: ['注射用头孢呋辛钠', '氯化钠注射液', '乳酸钠林格注射液', '甲钴胺片', '阿司匹林肠溶片', '氨溴索注射液', '奥美拉唑肠溶胶囊', '复方氨酚烷胺片'],
  examination: ['心电图检查', '腹部彩超', '胸部X线片', '心脏彩超', 'CT增强扫描', 'MRI平扫', '动态心电图', '肺功能检查'],
  lab: ['血常规', '尿常规', '生化全套', '凝血功能', '血脂分析', '血糖检测', '肝功能检查', '肾功能检查'],
  surgery: ['换药', '拆线', '导尿管更换', '胃管置入', '腹腔穿刺', '胸腔穿刺', '骨髓穿刺', '深静脉穿刺'],
  nursing: ['特级护理', '一级护理', '二级护理', '三级护理', '持续心电监护', '氧气吸入', '雾化吸入', '翻身拍背'],
  other: ['会诊', '营养评估', '康复评定', '心理评估', '健康宣教', '出院指导', '病历复印', '预约挂号']
};

// 计费项目类别
const BILLING_ITEMS = [
  { name: '注射用头孢呋辛钠', code: 'YPG001', unit: '支', price: 22.5 },
  { name: '氯化钠注射液(0.9%)', code: 'YPG002', unit: '瓶', price: 5.5 },
  { name: '血常规', code: 'LAB001', unit: '次', price: 30 },
  { name: '尿常规', code: 'LAB002', unit: '次', price: 20 },
  { name: '生化全套', code: 'LAB003', unit: '次', price: 225 },
  { name: '特级护理', code: 'NUR001', unit: '日', price: 100 },
  { name: '一级护理', code: 'NUR002', unit: '日', price: 65 },
  { name: '心电图检查', code: 'JCB001', unit: '次', price: 45 },
  { name: '腹部彩超', code: 'JCB002', unit: '次', price: 120 },
  { name: '普通病房床位费', code: 'ROM001', unit: '日', price: 75 }
];

// 护理事件类型
const NURSING_EVENT_TYPES = [
  'vital_signs',
  'medication_administration',
  'nursing_intervention',
  'patient_assessment',
  'nutrition',
  'elimination',
  'activity',
  'education',
  'other'
] as const;

// 科室
const DEPARTMENTS = [
  { code: 'PCCM', name: '呼吸与危重症医学科' },
  { code: 'CARDIO', name: '心血管内科' },
  { code: 'NEURO', name: '神经内科' },
  { code: 'GI', name: '消化内科' },
  { code: 'ICU', name: '重症医学科' }
];

// 工号前缀
const DOCTOR_PREFIXES = ['D100', 'D200', 'D300'];
const NURSE_PREFIXES = ['N100', 'N200', 'N300'];

// ============ 辅助函数 ============

function generateChineseName(): string {
  const surnames = ['张', '王', '李', '赵', '刘', '陈', '杨', '黄', '周', '吴', '徐', '孙', '朱', '马', '胡', '郭', '林', '何', '高', '梁'];
  const givenNames = ['伟', '芳', '娜', '敏', '静', '丽', '强', '磊', '洋', '艳', '勇', '军', '杰', '娟', '涛', '明', '超', '秀英', '华', '鑫'];
  return faker.helpers.arrayElement(surnames) + faker.helpers.arrayElement(givenNames);
}

// ============ 数据生成函数 ============

interface OrderRecord {
  id: string;
  patientId: string;
  inpatientId: string;
  departmentCode: string;
  departmentName: string;
  orderType: 'long-term' | 'temporary';
  category: string;
  orderName: string;
  specification?: string;
  dosage?: string;
  unit?: string;
  route?: string;
  orderTime: Date;
  orderedBy: string;
  orderedByName: string;
  scheduledTime?: Date;
  executedTime?: Date;
  executedBy?: string;
  executedByName?: string;
  discontinuedTime?: Date;
  discontinuedBy?: string;
  discontinuedByName?: string;
  discontinueReason?: string;
  remark?: string;
}

interface BillingRecord {
  id: string;
  patientId: string;
  inpatientId: string;
  departmentCode: string;
  departmentName: string;
  billingTime: Date;
  itemCode: string;
  itemName: string;
  specification?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  billingType: 'auto' | 'manual';
  relatedOrderId?: string;
  executionTime?: Date;
  executedBy?: string;
  executedByName?: string;
  writeOffTime?: Date;
  writeOffBy?: string;
  writeOffReason?: string;
  remark?: string;
}

interface NursingRecord {
  id: string;
  patientId: string;
  inpatientId: string;
  departmentCode: string;
  departmentName: string;
  recordTime: Date;
  eventType: typeof NURSING_EVENT_TYPES[number];
  eventSubType?: string;
  description: string;
  relatedOrderId?: string;
  relatedBillingId?: string;
  recordedBy: string;
  recordedByName: string;
  shiftType?: 'day' | 'night';
  temperature?: number;
  pulse?: number;
  respiration?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
  spo2?: number;
  painScore?: number;
  remark?: string;
}

interface AnomalyData {
  patientId: string;
  inpatientId: string;
  admissionDate: Date;
  orders: OrderRecord[];
  billings: BillingRecord[];
  nursingRecords: NursingRecord[];
  anomalyMarkers: {
    type: string;
    description: string;
    involvedRecordIds: string[];
  }[];
}

// 生成医嘱记录
function generateOrder(
  orderDate: Date,
  orderIndex: number,
  orderType: 'long-term' | 'temporary' = 'long-term',
  options: Partial<{
    scheduledTime: Date;
    executedTime: Date;
    discontinuedTime: Date;
    orderName: string;
    category: string;
  }> = {}
): OrderRecord {
  const category = options.category || faker.helpers.arrayElement([...ORDER_CATEGORIES]);
  const dept = faker.helpers.arrayElement(DEPARTMENTS);
  const orderName = options.orderName || faker.helpers.arrayElement(CATEGORY_LABELS[category]);

  const orderTime = new Date(orderDate);
  orderTime.setHours(faker.number.int({ min: 8, max: 18 }), faker.number.int({ min: 0, max: 59 }), 0, 0);

  const record: OrderRecord = {
    id: `ORD${Date.now()}${orderIndex.toString().padStart(4, '0')}`,
    patientId,
    inpatientId,
    departmentCode: dept.code,
    departmentName: dept.name,
    orderType,
    category,
    orderName,
    orderTime,
    orderedBy: `${faker.helpers.arrayElement(DOCTOR_PREFIXES)}${faker.number.int({ min: 100, max: 999 })}`,
    orderedByName: generateChineseName()
  };

  if (options.scheduledTime) {
    record.scheduledTime = options.scheduledTime;
  }

  if (options.executedTime) {
    record.executedTime = options.executedTime;
    record.executedBy = `N${faker.number.int({ min: 100, max: 999 })}`;
    record.executedByName = generateChineseName();
  }

  if (options.discontinuedTime) {
    record.discontinuedTime = options.discontinuedTime;
    record.discontinuedBy = `${faker.helpers.arrayElement(DOCTOR_PREFIXES)}${faker.number.int({ min: 100, max: 999 })}`;
    record.discontinuedByName = generateChineseName();
    record.discontinueReason = faker.helpers.arrayElement(['患者出院', '医嘱调整', '患者转科', '完成既定疗程']);
  }

  if (category === 'medication') {
    record.dosage = faker.number.int({ min: 1, max: 500 }).toString();
    record.unit = faker.helpers.arrayElement(['mg', 'g', 'ml', '片', '支']);
    record.route = faker.helpers.arrayElement(['口服', '静脉注射', '静脉滴注', '肌内注射']);
  }

  return record;
}

// 生成计费记录
function generateBilling(
  billingTime: Date,
  recordIndex: number,
  options: Partial<{
    itemCode: string;
    itemName: string;
    unit: string;
    unitPrice: number;
    relatedOrderId: string;
  }> = {}
): BillingRecord {
  const item = options.itemName
    ? { code: options.itemCode || 'ITEM001', name: options.itemName, price: options.unitPrice || 100, unit: options.unit || '次' }
    : faker.helpers.arrayElement(BILLING_ITEMS);
  const dept = faker.helpers.arrayElement(DEPARTMENTS);

  const quantity = faker.number.int({ min: 1, max: 10 });
  const unitPrice = options.unitPrice || item.price;
  const totalAmount = parseFloat((quantity * unitPrice).toFixed(2));

  return {
    id: `BIL${Date.now()}${recordIndex.toString().padStart(5, '0')}`,
    patientId,
    inpatientId,
    departmentCode: dept.code,
    departmentName: dept.name,
    billingTime: new Date(billingTime),
    itemCode: options.itemCode || item.code,
    itemName: options.itemName || item.name,
    quantity,
    unit: item.unit,
    unitPrice,
    totalAmount,
    billingType: faker.helpers.weightedArrayElement([
      { value: 'auto', weight: 0.85 },
      { value: 'manual', weight: 0.15 }
    ]) as 'auto' | 'manual',
    relatedOrderId: options.relatedOrderId,
    executionTime: new Date(billingTime.getTime() + faker.number.int({ min: 5, max: 60 }) * 60 * 1000),
    executedBy: `N${faker.number.int({ min: 100, max: 999 })}`,
    executedByName: generateChineseName()
  };
}

// 生成护理记录
function generateNursing(
  recordTime: Date,
  recordIndex: number,
  options: Partial<{
    eventType: typeof NURSING_EVENT_TYPES[number];
    relatedOrderId: string;
    description: string;
  }> = {}
): NursingRecord {
  const eventType = options.eventType || faker.helpers.arrayElement([...NURSING_EVENT_TYPES]);
  const dept = faker.helpers.arrayElement(DEPARTMENTS);
  const hour = recordTime.getHours();
  const shiftType = (hour >= 7 && hour < 19) ? 'day' : 'night';

  const subTypes: Record<string, string[]> = {
    vital_signs: ['体温测量', '脉搏测量', '呼吸测量', '血压测量', '血氧测量'],
    medication_administration: ['口服给药', '静脉注射', '肌肉注射', '雾化吸入'],
    nursing_intervention: ['翻身拍背', '口腔护理', '导尿管护理', '伤口护理'],
    patient_assessment: ['入院评估', '跌倒风险评估', '压疮风险评估'],
    nutrition: ['饮食指导', '鼻饲护理', '出入量记录'],
    elimination: ['排尿记录', '排便记录'],
    activity: ['床上活动', '下床活动', '行走训练'],
    education: ['健康宣教', '用药指导', '出院指导'],
    other: ['护理查房', '护理会诊', '交接班记录']
  };

  return {
    id: `NUR${Date.now()}${recordIndex.toString().padStart(5, '0')}`,
    patientId,
    inpatientId,
    departmentCode: dept.code,
    departmentName: dept.name,
    recordTime: new Date(recordTime),
    eventType,
    eventSubType: faker.helpers.arrayElement(subTypes[eventType] || subTypes.other),
    description: options.description || `完成${faker.helpers.arrayElement(subTypes[eventType] || subTypes.other)}`,
    relatedOrderId: options.relatedOrderId,
    recordedBy: `${faker.helpers.arrayElement(NURSE_PREFIXES)}${faker.number.int({ min: 100, max: 999 })}`,
    recordedByName: generateChineseName(),
    shiftType
  };
}

// ============ 主函数 ============

function main() {
  const orders: OrderRecord[] = [];
  const billings: BillingRecord[] = [];
  const nursingRecords: NursingRecord[] = [];
  const anomalyMarkers: AnomalyData['anomalyMarkers'] = [];

  let recordIndex = 1;

  // ========== 第1天：正常数据 ==========
  const day1 = new Date(admissionDate);

  // 医嘱：上午9点长期医嘱
  const order1 = generateOrder(day1, recordIndex++, 'long-term', {
    scheduledTime: new Date(day1.getTime() + 2 * 60 * 60 * 1000), // 11:00执行
    executedTime: new Date(day1.getTime() + 2 * 60 * 60 * 1000 + 10 * 60 * 1000) // 11:10执行
  });
  orders.push(order1);

  // 关联计费
  billings.push(generateBilling(new Date(day1.getTime() + 2 * 60 * 60 * 1000 + 15 * 60 * 1000), recordIndex++, {
    itemName: order1.orderName,
    relatedOrderId: order1.id
  }));

  // 护理记录
  for (let h = 8; h <= 18; h++) {
    const time = new Date(day1);
    time.setHours(h, 30, 0, 0);
    nursingRecords.push(generateNursing(time, recordIndex++));
  }

  // ========== 第2天 ==========
  const day2 = new Date(admissionDate);
  day2.setDate(day2.getDate() + 1);

  const order2 = generateOrder(day2, recordIndex++, 'long-term', {
    scheduledTime: new Date(day2.getTime() + 3 * 60 * 60 * 1000),
    executedTime: new Date(day2.getTime() + 3 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order2);

  billings.push(generateBilling(new Date(day2.getTime() + 3 * 60 * 60 * 1000 + 10 * 60 * 1000), recordIndex++, {
    itemName: order2.orderName,
    relatedOrderId: order2.id
  }));

  for (let h = 8; h <= 18; h++) {
    const time = new Date(day2);
    time.setHours(h, 30, 0, 0);
    nursingRecords.push(generateNursing(time, recordIndex++));
  }

  // ========== 第3天：异常1 - 时间倒流（计费记录） ==========
  const day3 = new Date(admissionDate);
  day3.setDate(day3.getDate() + 2);

  const order3 = generateOrder(day3, recordIndex++, 'long-term', {
    scheduledTime: new Date(day3.getTime() + 4 * 60 * 60 * 1000),
    executedTime: new Date(day3.getTime() + 4 * 60 * 60 * 1000 + 8 * 60 * 1000)
  });
  orders.push(order3);

  // 正常计费
  billings.push(generateBilling(new Date(day3.getTime() + 4 * 60 * 60 * 1000 + 12 * 60 * 1000), recordIndex++, {
    itemName: order3.orderName,
    relatedOrderId: order3.id
  }));

  // ========== 第4天 ==========
  const day4 = new Date(admissionDate);
  day4.setDate(day4.getDate() + 3);

  for (let h = 8; h <= 16; h++) {
    const time = new Date(day4);
    time.setHours(h, 30, 0, 0);
    nursingRecords.push(generateNursing(time, recordIndex++));
  }

  // ========== 第5天：异常2 - 间隔过长（护理记录之间超4小时空白） ==========
  // 第4天16:30 -> 第5天8:30，中间有16小时空白
  const day5 = new Date(admissionDate);
  day5.setDate(day5.getDate() + 4);

  // 第5天早上8:30继续护理记录（与第4天16:30相差16小时）
  const day5Morning = new Date(day5);
  day5Morning.setHours(8, 30, 0, 0);
  nursingRecords.push(generateNursing(day5Morning, recordIndex++));

  anomalyMarkers.push({
    type: 'gap_overflow',
    description: `间隔过长异常：第4天16:30至第5天08:30存在约16小时空白期（超过4小时阈值）`,
    involvedRecordIds: [nursingRecords[nursingRecords.length - 2]?.id || '', nursingRecords[nursingRecords.length - 1]?.id || '']
  });

  // 继续第5天其他记录
  for (let h = 9; h <= 18; h++) {
    const time = new Date(day5);
    time.setHours(h, 30, 0, 0);
    nursingRecords.push(generateNursing(time, recordIndex++));
  }

  // ========== 第6天 ==========
  const day6 = new Date(admissionDate);
  day6.setDate(day6.getDate() + 5);

  const order6 = generateOrder(day6, recordIndex++, 'long-term', {
    scheduledTime: new Date(day6.getTime() + 2 * 60 * 60 * 1000),
    executedTime: new Date(day6.getTime() + 2 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order6);

  for (let h = 8; h <= 18; h++) {
    const time = new Date(day6);
    time.setHours(h, 30, 0, 0);
    nursingRecords.push(generateNursing(time, recordIndex++));
  }

  // ========== 第7天 ==========
  const day7 = new Date(admissionDate);
  day7.setDate(day7.getDate() + 6);

  const order7 = generateOrder(day7, recordIndex++, 'long-term', {
    scheduledTime: new Date(day7.getTime() + 3 * 60 * 60 * 1000),
    executedTime: new Date(day7.getTime() + 3 * 60 * 60 * 1000 + 10 * 60 * 1000)
  });
  orders.push(order7);

  billings.push(generateBilling(new Date(day7.getTime() + 3 * 60 * 60 * 1000 + 15 * 60 * 1000), recordIndex++, {
    itemName: order7.orderName,
    relatedOrderId: order7.id
  }));

  // ========== 第8天：异常3 - 医嘱计费不一致 ==========
  const day8 = new Date(admissionDate);
  day8.setDate(day8.getDate() + 7);

  const order8 = generateOrder(day8, recordIndex++, 'long-term', {
    scheduledTime: new Date(day8.getTime() + 2 * 60 * 60 * 1000),
    executedTime: new Date(day8.getTime() + 2 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order8);

  // 停嘱时间：当天14:00
  const discontinuedTime8 = new Date(day8);
  discontinuedTime8.setHours(14, 0, 0, 0);
  order8.discontinuedTime = discontinuedTime8;
  order8.discontinuedBy = `${faker.helpers.arrayElement(DOCTOR_PREFIXES)}${faker.number.int({ min: 100, max: 999 })}`;
  order8.discontinuedByName = generateChineseName();
  order8.discontinueReason = '医嘱调整';

  // 正常计费（停嘱前）
  billings.push(generateBilling(new Date(day8.getTime() + 2 * 60 * 60 * 1000 + 10 * 60 * 1000), recordIndex++, {
    itemName: order8.orderName,
    relatedOrderId: order8.id
  }));

  // 异常计费：停嘱后2小时仍在计费（超过30分钟宽限期）
  const anomalyBilling8Time = new Date(discontinuedTime8.getTime() + 2 * 60 * 60 * 1000); // 16:00
  billings.push(generateBilling(anomalyBilling8Time, recordIndex++, {
    itemName: order8.orderName,
    itemCode: 'YPG001',
    unitPrice: 22.5,
    relatedOrderId: order8.id
  }));

  anomalyMarkers.push({
    type: 'order_billing_mismatch',
    description: `医嘱计费不一致异常：医嘱「${order8.orderName}」于14:00停嘱，但16:00仍在计费（超2小时，超过30分钟宽限期）`,
    involvedRecordIds: [order8.id, billings[billings.length - 1].id]
  });

  // ========== 第9天 ==========
  const day9 = new Date(admissionDate);
  day9.setDate(day9.getDate() + 8);

  for (let h = 8; h <= 18; h++) {
    const time = new Date(day9);
    time.setHours(h, 30, 0, 0);
    nursingRecords.push(generateNursing(time, recordIndex++));
  }

  // ========== 第10天：异常4 - 护理时间偏差 ==========
  const day10 = new Date(admissionDate);
  day10.setDate(day10.getDate() + 9);

  const order10 = generateOrder(day10, recordIndex++, 'long-term', {
    orderName: '注射用头孢呋辛钠',
    category: 'medication',
    scheduledTime: new Date(day10.getTime() + 9 * 60 * 60 * 1000), // 计划9:00执行
    executedTime: new Date(day10.getTime() + 9 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order10);

  // 正常护理执行（9:00执行）
  const nursing10normal = generateNursing(new Date(day10.getTime() + 9 * 60 * 60 * 1000 + 5 * 60 * 1000), recordIndex++, {
    eventType: 'medication_administration',
    relatedOrderId: order10.id,
    description: '按时执行注射用头孢呋辛钠'
  });
  nursingRecords.push(nursing10normal);

  // 异常护理记录：偏差超过2小时（实际12:00执行，但记录为9:00）
  const nursing10deviation = generateNursing(new Date(day10.getTime() + 12 * 60 * 60 * 1000), recordIndex++, {
    eventType: 'medication_administration',
    relatedOrderId: order10.id,
    description: '执行注射用头孢呋辛钠（时间偏差超过3小时）'
  });
  nursingRecords.push(nursing10deviation);

  anomalyMarkers.push({
    type: 'nursing_time_deviation',
    description: `护理执行时间偏差异常：医嘱「${order10.orderName}」计划9:00执行，护理记录显示12:00才执行，偏差超过3小时（阈值30分钟）`,
    involvedRecordIds: [order10.id, nursing10deviation.id]
  });

  // ========== 第11天：异常5 - 时间倒流（第二条计费记录时间早于第一条） ==========
  const day11 = new Date(admissionDate);
  day11.setDate(day11.getDate() + 10);

  const order11 = generateOrder(day11, recordIndex++, 'long-term', {
    scheduledTime: new Date(day11.getTime() + 10 * 60 * 60 * 1000), // 10:00
    executedTime: new Date(day11.getTime() + 10 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order11);

  // 第一条计费：10:30
  const billing11_1 = generateBilling(new Date(day11.getTime() + 10 * 60 * 60 * 1000 + 30 * 60 * 1000), recordIndex++, {
    itemName: order11.orderName,
    relatedOrderId: order11.id
  });
  billings.push(billing11_1);

  // 第二条计费（时间倒流）：9:45（早于10:30）
  const billing11_2 = generateBilling(new Date(day11.getTime() + 9 * 60 * 60 * 1000 + 45 * 60 * 1000), recordIndex++, {
    itemName: order11.orderName,
    itemCode: 'YPG001',
    unitPrice: 22.5,
    relatedOrderId: order11.id
  });
  billings.push(billing11_2);

  anomalyMarkers.push({
    type: 'time_reversal',
    description: `时间倒流异常：计费记录「${billing11_1.itemName}」第二条记录(9:45)早于第一条记录(10:30)，倒流45分钟`,
    involvedRecordIds: [billing11_1.id, billing11_2.id]
  });

  // ========== 第12天：异常6 - 间隔过长（计费与护理之间） ==========
  const day12 = new Date(admissionDate);
  day12.setDate(day12.getDate() + 11);

  const order12 = generateOrder(day12, recordIndex++, 'long-term', {
    scheduledTime: new Date(day12.getTime() + 8 * 60 * 60 * 1000),
    executedTime: new Date(day12.getTime() + 8 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order12);

  // 计费在8:00
  billings.push(generateBilling(new Date(day12.getTime() + 8 * 60 * 60 * 1000 + 10 * 60 * 1000), recordIndex++, {
    itemName: order12.orderName,
    relatedOrderId: order12.id
  }));

  // 下一条护理记录在14:00（6小时间隙）
  const nursing12gap = generateNursing(new Date(day12.getTime() + 14 * 60 * 60 * 1000), recordIndex++, {
    eventType: 'vital_signs'
  });
  nursingRecords.push(nursing12gap);

  anomalyMarkers.push({
    type: 'gap_overflow',
    description: `间隔过长异常：第12天08:10计费记录后，下一条护理记录在14:00，中间存在约6小时空白期（超过4小时阈值）`,
    involvedRecordIds: [billings[billings.length - 1].id, nursing12gap.id]
  });

  // ========== 第13天：异常7 - 医嘱计费不一致（无关联但同名） ==========
  const day13 = new Date(admissionDate);
  day13.setDate(day13.getDate() + 12);

  const order13 = generateOrder(day13, recordIndex++, 'long-term', {
    orderName: '氯化钠注射液(0.9%)',
    category: 'medication',
    scheduledTime: new Date(day13.getTime() + 11 * 60 * 60 * 1000),
    executedTime: new Date(day13.getTime() + 11 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order13);

  // 停嘱：13:00
  const discontinuedTime13 = new Date(day13);
  discontinuedTime13.setHours(13, 0, 0, 0);
  order13.discontinuedTime = discontinuedTime13;
  order13.discontinuedBy = `${faker.helpers.arrayElement(DOCTOR_PREFIXES)}${faker.number.int({ min: 100, max: 999 })}`;
  order13.discontinuedByName = generateChineseName();
  order13.discontinueReason = '患者出院';

  // 停嘱后3小时计费（无明确关联但同名）
  const anomalyBilling13Time = new Date(discontinuedTime13.getTime() + 3 * 60 * 60 * 1000); // 16:00
  billings.push(generateBilling(anomalyBilling13Time, recordIndex++, {
    itemName: '氯化钠注射液(0.9%)',
    itemCode: 'YPG002',
    unitPrice: 5.5
    // 不设置 relatedOrderId
  }));

  anomalyMarkers.push({
    type: 'order_billing_mismatch',
    description: `医嘱计费不一致异常：医嘱「${order13.orderName}」于13:00停嘱（患者出院），但16:00仍有同名项目计费（超3小时）`,
    involvedRecordIds: [order13.id, billings[billings.length - 1].id]
  });

  // ========== 第14天：异常8 - 护理时间偏差（给药时间偏差） ==========
  const day14 = new Date(admissionDate);
  day14.setDate(day14.getDate() + 13);

  const order14 = generateOrder(day14, recordIndex++, 'long-term', {
    orderName: '氨溴索注射液',
    category: 'medication',
    scheduledTime: new Date(day14.getTime() + 14 * 60 * 60 * 1000), // 计划14:00执行
    executedTime: new Date(day14.getTime() + 14 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order14);

  // 正常执行
  nursingRecords.push(generateNursing(new Date(day14.getTime() + 14 * 60 * 60 * 1000 + 5 * 60 * 1000), recordIndex++, {
    eventType: 'medication_administration',
    relatedOrderId: order14.id,
    description: '按时执行氨溴索注射液'
  }));

  // 异常：记录时间比计划早2小时（17:00记录为15:00）
  const nursing14deviation = generateNursing(new Date(day14.getTime() + 17 * 60 * 60 * 1000), recordIndex++, {
    eventType: 'medication_administration',
    relatedOrderId: order14.id,
    description: '执行氨溴索注射液'
  });
  // 修改记录时间为较早（模拟时间录入错误）
  nursing14deviation.recordTime = new Date(day14.getTime() + 15 * 60 * 60 * 1000); // 15:00
  nursingRecords.push(nursing14deviation);

  anomalyMarkers.push({
    type: 'nursing_time_deviation',
    description: `护理执行时间偏差异常：医嘱「${order14.orderName}」计划14:00执行，但护理记录显示15:00执行（实际17:00才执行，偏差超过3小时）`,
    involvedRecordIds: [order14.id, nursing14deviation.id]
  });

  // ========== 第15天：异常9 - 时间倒流（护理记录时间倒流） ==========
  const day15 = new Date(admissionDate);
  day15.setDate(day15.getDate() + 14);

  const order15 = generateOrder(day15, recordIndex++, 'long-term', {
    scheduledTime: new Date(day15.getTime() + 10 * 60 * 60 * 1000),
    executedTime: new Date(day15.getTime() + 10 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order15);

  // 正常护理记录 10:30
  const nursing15normal = generateNursing(new Date(day15.getTime() + 10 * 60 * 60 * 1000 + 30 * 60 * 1000), recordIndex++, {
    eventType: 'vital_signs',
    description: '测量生命体征'
  });
  nursingRecords.push(nursing15normal);

  // 异常护理记录：时间倒流（11:00却记录为9:45）
  const nursing15reversal = generateNursing(new Date(day15.getTime() + 11 * 60 * 60 * 1000), recordIndex++, {
    eventType: 'vital_signs',
    description: '测量生命体征'
  });
  // 模拟录入错误，记录时间早于实际
  nursing15reversal.recordTime = new Date(day15.getTime() + 9 * 60 * 60 * 1000 + 45 * 60 * 1000); // 9:45
  nursingRecords.push(nursing15reversal);

  anomalyMarkers.push({
    type: 'time_reversal',
    description: `时间倒流异常：护理记录「${nursing15normal.description}」第二条记录(9:45)早于第一条记录(10:30)，倒流45分钟`,
    involvedRecordIds: [nursing15normal.id, nursing15reversal.id]
  });

  // ========== 第16-20天：正常数据填充 ==========
  for (let d = 15; d < 20; d++) {
    const day = new Date(admissionDate);
    day.setDate(day.getDate() + d);

    const order = generateOrder(day, recordIndex++, 'long-term', {
      scheduledTime: new Date(day.getTime() + 9 * 60 * 60 * 1000),
      executedTime: new Date(day.getTime() + 9 * 60 * 60 * 1000 + 10 * 60 * 1000)
    });
    orders.push(order);

    billings.push(generateBilling(new Date(day.getTime() + 9 * 60 * 60 * 1000 + 15 * 60 * 1000), recordIndex++, {
      itemName: order.orderName,
      relatedOrderId: order.id
    }));

    for (let h = 8; h <= 18; h++) {
      const time = new Date(day);
      time.setHours(h, 30, 0, 0);
      nursingRecords.push(generateNursing(time, recordIndex++));
    }
  }

  // ========== 第21天：异常10 - 间隔过长（医嘱与护理之间8小时空白） ==========
  const day21 = new Date(admissionDate);
  day21.setDate(day21.getDate() + 20);

  const order21 = generateOrder(day21, recordIndex++, 'long-term', {
    scheduledTime: new Date(day21.getTime() + 7 * 60 * 60 * 1000),
    executedTime: new Date(day21.getTime() + 7 * 60 * 60 * 1000 + 5 * 60 * 1000)
  });
  orders.push(order21);

  billings.push(generateBilling(new Date(day21.getTime() + 7 * 60 * 60 * 1000 + 10 * 60 * 1000), recordIndex++, {
    itemName: order21.orderName,
    relatedOrderId: order21.id
  }));

  // 下一条护理记录在15:00（与7:15相差近8小时）
  const nursing21gap = generateNursing(new Date(day21.getTime() + 15 * 60 * 60 * 1000), recordIndex++, {
    eventType: 'nursing_intervention'
  });
  nursingRecords.push(nursing21gap);

  anomalyMarkers.push({
    type: 'gap_overflow',
    description: `间隔过长异常：第21天07:15计费记录后，下一条护理记录在15:00，中间存在约8小时空白期（超过4小时阈值）`,
    involvedRecordIds: [billings[billings.length - 1].id, nursing21gap.id]
  });

  // ========== 第22-30天：正常数据填充 ==========
  for (let d = 21; d < 30; d++) {
    const day = new Date(admissionDate);
    day.setDate(day.getDate() + d);

    const order = generateOrder(day, recordIndex++, 'long-term', {
      scheduledTime: new Date(day.getTime() + 9 * 60 * 60 * 1000),
      executedTime: new Date(day.getTime() + 9 * 60 * 60 * 1000 + 10 * 60 * 1000)
    });
    orders.push(order);

    billings.push(generateBilling(new Date(day.getTime() + 9 * 60 * 60 * 1000 + 15 * 60 * 1000), recordIndex++, {
      itemName: order.orderName,
      relatedOrderId: order.id
    }));

    for (let h = 8; h <= 18; h++) {
      const time = new Date(day);
      time.setHours(h, 30, 0, 0);
      nursingRecords.push(generateNursing(time, recordIndex++));
    }
  }

  // ========== 按时间排序所有记录 ==========
  orders.sort((a, b) => new Date(a.orderTime).getTime() - new Date(b.orderTime).getTime());
  billings.sort((a, b) => new Date(a.billingTime).getTime() - new Date(b.billingTime).getTime());
  nursingRecords.sort((a, b) => new Date(a.recordTime).getTime() - new Date(b.recordTime).getTime());

  // ========== 输出结果 ==========
  const result: AnomalyData = {
    patientId,
    inpatientId,
    admissionDate,
    orders,
    billings,
    nursingRecords,
    anomalyMarkers
  };

  const outputPath = path.join(__dirname, '..', 'data', 'sample-with-anomalies.json');
  const outputDir = path.dirname(outputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf-8');

  console.log(`生成完成！`);
  console.log(`- 医嘱记录: ${orders.length} 条`);
  console.log(`- 计费记录: ${billings.length} 条`);
  console.log(`- 护理记录: ${nursingRecords.length} 条`);
  console.log(`- 植入异常: ${anomalyMarkers.length} 个`);
  console.log(`\n异常清单:`);
  for (const marker of anomalyMarkers) {
    console.log(`  [${marker.type}] ${marker.description}`);
  }
  console.log(`\n输出文件: ${outputPath}`);
}

main();