/**
 * 生成模拟医嘱数据
 * 生成 30 天住院周期的医嘱数据，每日 3-8 条医嘱
 */

import { faker } from '@faker-js/faker';
import * as fs from 'fs';
import * as path from 'path';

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

// 剂量单位
const DOSAGE_UNITS = ['mg', 'g', 'ml', '片', '支', '瓶', '袋', '单位'];
const ROUTES = ['口服', '静脉注射', '静脉滴注', '肌内注射', '皮下注射', '外用', '雾化吸入', '含服'];

// 科室
const DEPARTMENTS = [
  { code: 'PCCM', name: '呼吸与危重症医学科' },
  { code: 'CARDIO', name: '心血管内科' },
  { code: 'NEURO', name: '神经内科' },
  { code: 'GI', name: '消化内科' },
  { code: 'ICU', name: '重症医学科' },
  { code: 'SURG', name: '普通外科' },
  { code: 'ORTHO', name: '骨科' },
  { code: 'URO', name: '泌尿外科' }
];

// 医生工号前缀
const DOCTOR_PREFIXES = ['D100', 'D200', 'D300', 'D400', 'D500'];

// 生成随机中文姓名
function generateChineseName(): string {
  const surnames = ['张', '王', '李', '赵', '刘', '陈', '杨', '黄', '周', '吴', '徐', '孙', '朱', '马', '胡', '郭', '林', '何', '高', '梁'];
  const givenNames = ['伟', '芳', '娜', '敏', '静', '丽', '强', '磊', '洋', '艳', '勇', '军', '杰', '娟', '涛', '明', '超', '秀英', '华', '鑫'];
  return faker.helpers.arrayElement(surnames) + faker.helpers.arrayElement(givenNames);
}

// 生成医嘱记录
function generateOrderRecord(
  patientId: string,
  inpatientId: string,
  orderDate: Date,
  orderIndex: number
) {
  const category = faker.helpers.arrayElement([...ORDER_CATEGORIES]);
  const orderType = faker.helpers.weightedArrayElement([
    { value: 'long-term', weight: 0.7 },
    { value: 'temporary', weight: 0.3 }
  ]) as 'long-term' | 'temporary';

  const department = faker.helpers.arrayElement(DEPARTMENTS);
  const orderItems = CATEGORY_LABELS[category];
  const orderName = faker.helpers.arrayElement(orderItems);

  // 开嘱时间
  const orderTime = new Date(orderDate);
  orderTime.setHours(faker.number.int({ min: 8, max: 18 }), faker.number.int({ min: 0, max: 59 }), 0, 0);

  // 计划执行时间（如果是长期医嘱，可能有）
  let scheduledTime: Date | undefined;
  let executedTime: Date | undefined;
  let executedBy: string | undefined;
  let executedByName: string | undefined;
  let discontinuedTime: Date | undefined;
  let discontinuedBy: string | undefined;
  let discontinuedByName: string | undefined;
  let discontinueReason: string | undefined;

  if (orderType === 'long-term') {
    // 长期医嘱：通常有执行时间和停嘱时间
    scheduledTime = new Date(orderTime);
    scheduledTime.setHours(scheduledTime.getHours() + faker.number.int({ min: 1, max: 4 }));

    // 大部分长期医嘱会被执行
    if (faker.number.float({ min: 0, max: 1 }) > 0.1) {
      executedTime = new Date(scheduledTime);
      executedTime.setMinutes(executedTime.getMinutes() + faker.number.int({ min: -15, max: 30 }));
      executedBy = `N${faker.number.int({ min: 100, max: 999 })}`;
      executedByName = generateChineseName();
    }

    // 约50%的长期医嘱会有停嘱时间
    if (faker.number.float({ min: 0, max: 1 }) > 0.5) {
      discontinuedTime = new Date(executedTime || orderTime);
      discontinuedTime.setDate(discontinuedTime.getDate() + faker.number.int({ min: 1, max: 7 }));
      discontinuedTime.setHours(faker.number.int({ min: 8, max: 16 }), 0, 0, 0);
      const docIndex = faker.number.int({ min: 0, max: DOCTOR_PREFIXES.length - 1 });
      discontinuedBy = `${DOCTOR_PREFIXES[docIndex]}${faker.number.int({ min: 100, max: 999 })}`;
      discontinuedByName = generateChineseName();
      discontinueReason = faker.helpers.arrayElement([
        '患者出院',
        '医嘱调整',
        '患者转科',
        '患者要求停止',
        '完成既定疗程',
        '出现不良反应'
      ]);
    }
  } else {
    // 临时医嘱：通常立即执行或不执行
    if (faker.number.float({ min: 0, max: 1 }) > 0.2) {
      executedTime = new Date(orderTime);
      executedTime.setMinutes(executedTime.getMinutes() + faker.number.int({ min: 5, max: 120 }));
      executedBy = `N${faker.number.int({ min: 100, max: 999 })}`;
      executedByName = generateChineseName();
    }
  }

  // 剂量和规格
  let dosage: string | undefined;
  let unit: string | undefined;
  let specification: string | undefined;

  if (category === 'medication') {
    dosage = faker.number.int({ min: 1, max: 500 }).toString();
    unit = faker.helpers.arrayElement(DOSAGE_UNITS);
    if (faker.number.float({ min: 0, max: 1 }) > 0.3) {
      specification = `${faker.number.int({ min: 50, max: 500 })}${faker.helpers.arrayElement(['mg', 'ml', 'g'])}`;
    }
  }

  return {
    id: `ORD${Date.now()}${orderIndex.toString().padStart(4, '0')}`,
    patientId,
    inpatientId,
    departmentCode: department.code,
    departmentName: department.name,
    orderType,
    category,
    orderName,
    specification,
    dosage,
    unit,
    route: category === 'medication' ? faker.helpers.arrayElement(ROUTES) : undefined,
    orderTime,
    orderedBy: `${DOCTOR_PREFIXES[faker.number.int({ min: 0, max: DOCTOR_PREFIXES.length - 1 })]}${faker.number.int({ min: 100, max: 999 })}`,
    orderedByName: generateChineseName(),
    scheduledTime,
    executedTime,
    executedBy,
    executedByName,
    discontinuedTime,
    discontinuedBy,
    discontinuedByName,
    discontinueReason,
    remark: faker.number.float({ min: 0, max: 1 }) > 0.8 ? faker.lorem.sentence() : undefined
  };
}

// 主函数
function main() {
  const patientId = 'P001';
  const inpatientId = 'INP202604250001';
  const admissionDate = new Date('2026-03-27'); // 30天前入院

  const orders: ReturnType<typeof generateOrderRecord>[] = [];

  // 生成30天医嘱
  for (let day = 0; day < 30; day++) {
    const currentDate = new Date(admissionDate);
    currentDate.setDate(currentDate.getDate() + day);

    // 每天3-8条医嘱
    const ordersPerDay = faker.number.int({ min: 3, max: 8 });

    for (let i = 0; i < ordersPerDay; i++) {
      const order = generateOrderRecord(patientId, inpatientId, currentDate, orders.length + 1);
      orders.push(order);
    }
  }

  // 按时间排序
  orders.sort((a, b) => new Date(a.orderTime).getTime() - new Date(b.orderTime).getTime());

  // 输出到 data/sample-orders.json
  const outputPath = path.join(__dirname, '..', 'data', 'sample-orders.json');
  const outputDir = path.dirname(outputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(orders, null, 2), 'utf-8');

  console.log(`生成完成！共 ${orders.length} 条医嘱记录`);
  console.log(`输出文件: ${outputPath}`);

  // 统计信息
  const longTermOrders = orders.filter(o => o.orderType === 'long-term').length;
  const temporaryOrders = orders.filter(o => o.orderType === 'temporary').length;
  const executedOrders = orders.filter(o => o.executedTime).length;
  const discontinuedOrders = orders.filter(o => o.discontinuedTime).length;

  console.log(`\n统计信息:`);
  console.log(`- 长期医嘱: ${longTermOrders}`);
  console.log(`- 临时医嘱: ${temporaryOrders}`);
  console.log(`- 已执行医嘱: ${executedOrders}`);
  console.log(`- 已停医嘱: ${discontinuedOrders}`);
}

main();