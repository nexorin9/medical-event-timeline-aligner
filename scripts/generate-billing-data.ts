/**
 * 生成模拟计费数据
 * 生成 30 天住院周期的计费数据，每日 10-20 条计费记录
 */

import { faker } from '@faker-js/faker';
import * as fs from 'fs';
import * as path from 'path';

// 计费项目类别
const BILLING_CATEGORIES = {
  medication: {
    items: [
      { name: '注射用头孢呋辛钠', code: 'YPG001', unit: '支', priceRange: [15, 30] },
      { name: '氯化钠注射液(0.9%)', code: 'YPG002', unit: '瓶', priceRange: [3, 8] },
      { name: '乳酸钠林格注射液', code: 'YPG003', unit: '瓶', priceRange: [8, 15] },
      { name: '甲钴胺片', code: 'YPG004', unit: '盒', priceRange: [20, 40] },
      { name: '阿司匹林肠溶片', code: 'YPG005', unit: '盒', priceRange: [15, 25] },
      { name: '氨溴索注射液', code: 'YPG006', unit: '支', priceRange: [12, 25] },
      { name: '奥美拉唑肠溶胶囊', code: 'YPG007', unit: '盒', priceRange: [30, 50] },
      { name: '复方氨酚烷胺片', code: 'YPG008', unit: '盒', priceRange: [8, 15] },
      { name: '泮托拉唑钠肠溶片', code: 'YPG009', unit: '盒', priceRange: [25, 45] },
      { name: '左氧氟沙星注射液', code: 'YPG010', unit: '支', priceRange: [20, 40] }
    ],
    departments: ['PCCM', 'CARDIO', 'NEURO', 'GI', 'ICU']
  },
  examination: {
    items: [
      { name: '心电图检查', code: 'JCB001', unit: '次', priceRange: [30, 60] },
      { name: '腹部彩超', code: 'JCB002', unit: '次', priceRange: [80, 150] },
      { name: '胸部X线片', code: 'JCB003', unit: '张', priceRange: [50, 100] },
      { name: '心脏彩超', code: 'JCB004', unit: '次', priceRange: [150, 280] },
      { name: 'CT增强扫描', code: 'JCB005', unit: '次', priceRange: [400, 800] },
      { name: 'MRI平扫', code: 'JCB006', unit: '次', priceRange: [500, 900] },
      { name: '动态心电图', code: 'JCB007', unit: '次', priceRange: [200, 350] },
      { name: '肺功能检查', code: 'JCB008', unit: '次', priceRange: [80, 150] },
      { name: '电子胃镜', code: 'JCB009', unit: '次', priceRange: [300, 500] },
      { name: '电子肠镜', code: 'JCB010', unit: '次', priceRange: [350, 600] }
    ],
    departments: ['CARDIO', 'NEURO', 'GI', 'PCCM']
  },
  lab: {
    items: [
      { name: '血常规', code: 'LAB001', unit: '次', priceRange: [20, 40] },
      { name: '尿常规', code: 'LAB002', unit: '次', priceRange: [15, 30] },
      { name: '生化全套', code: 'LAB003', unit: '次', priceRange: [150, 300] },
      { name: '凝血功能', code: 'LAB004', unit: '次', priceRange: [80, 150] },
      { name: '血脂分析', code: 'LAB005', unit: '次', priceRange: [60, 120] },
      { name: '血糖检测', code: 'LAB006', unit: '次', priceRange: [10, 25] },
      { name: '肝功能检查', code: 'LAB007', unit: '次', priceRange: [50, 100] },
      { name: '肾功能检查', code: 'LAB008', unit: '次', priceRange: [40, 80] },
      { name: '心肌标志物', code: 'LAB009', unit: '次', priceRange: [100, 200] },
      { name: 'BNP检测', code: 'LAB010', unit: '次', priceRange: [150, 280] }
    ],
    departments: ['PCCM', 'CARDIO', 'NEURO', 'GI', 'ICU', 'SURG']
  },
  nursing: {
    items: [
      { name: '特级护理', code: 'NUR001', unit: '日', priceRange: [80, 120] },
      { name: '一级护理', code: 'NUR002', unit: '日', priceRange: [50, 80] },
      { name: '二级护理', code: 'NUR003', unit: '日', priceRange: [30, 50] },
      { name: '三级护理', code: 'NUR004', unit: '日', priceRange: [15, 30] },
      { name: '持续心电监护', code: 'NUR005', unit: '小时', priceRange: [8, 15] },
      { name: '氧气吸入', code: 'NUR006', unit: '小时', priceRange: [5, 10] },
      { name: '雾化吸入', code: 'NUR007', unit: '次', priceRange: [15, 30] },
      { name: '静脉输液', code: 'NUR008', unit: '次', priceRange: [10, 25] },
      { name: '肌肉注射', code: 'NUR009', unit: '次', priceRange: [5, 15] },
      { name: '换药', code: 'NUR010', unit: '次', priceRange: [20, 50] }
    ],
    departments: ['PCCM', 'CARDIO', 'NEURO', 'GI', 'ICU', 'SURG', 'ORTHO']
  },
  treatment: {
    items: [
      { name: '换药', code: 'TRT001', unit: '次', priceRange: [20, 50] },
      { name: '拆线', code: 'TRT002', unit: '次', priceRange: [15, 40] },
      { name: '导尿管更换', code: 'TRT003', unit: '次', priceRange: [30, 60] },
      { name: '胃管置入', code: 'TRT004', unit: '次', priceRange: [40, 80] },
      { name: '腹腔穿刺', code: 'TRT005', unit: '次', priceRange: [150, 300] },
      { name: '胸腔穿刺', code: 'TRT006', unit: '次', priceRange: [150, 300] },
      { name: '深静脉穿刺', code: 'TRT007', unit: '次', priceRange: [200, 400] },
      { name: '血液透析', code: 'TRT008', unit: '次', priceRange: [400, 800] },
      { name: '持续性肾脏替代治疗', code: 'TRT009', unit: '日', priceRange: [1500, 3000] },
      { name: '呼吸机辅助通气', code: 'TRT010', unit: '小时', priceRange: [50, 100] }
    ],
    departments: ['ICU', 'PCCM', 'SURG', 'NEURO']
  },
  material: {
    items: [
      { name: '一次性注射器', code: 'MAT001', unit: '支', priceRange: [1, 3] },
      { name: '一次性输液器', code: 'MAT002', unit: '套', priceRange: [3, 8] },
      { name: '一次性吸痰管', code: 'MAT003', unit: '根', priceRange: [2, 5] },
      { name: '一次性导尿包', code: 'MAT004', unit: '包', priceRange: [15, 30] },
      { name: '一次性胃管', code: 'MAT005', unit: '根', priceRange: [8, 20] },
      { name: '一次性心电电极', code: 'MAT006', unit: '片', priceRange: [3, 8] },
      { name: '纱布块', code: 'MAT007', unit: '块', priceRange: [1, 3] },
      { name: '酒精', code: 'MAT008', unit: '瓶', priceRange: [5, 12] },
      { name: '碘伏', code: 'MAT009', unit: '瓶', priceRange: [8, 15] },
      { name: '棉签', code: 'MAT010', unit: '包', priceRange: [2, 5] }
    ],
    departments: ['PCCM', 'CARDIO', 'NEURO', 'GI', 'ICU', 'SURG', 'ORTHO', 'URO']
  },
  room: {
    items: [
      { name: '普通病房床位费', code: 'ROM001', unit: '日', priceRange: [50, 100] },
      { name: 'VIP病房床位费', code: 'ROM002', unit: '日', priceRange: [200, 400] },
      { name: 'ICU病房床位费', code: 'ROM003', unit: '日', priceRange: [300, 600] },
      { name: '抢救费', code: 'ROM004', unit: '次', priceRange: [100, 300] },
      { name: '急诊观察费', code: 'ROM005', unit: '日', priceRange: [30, 80] },
      { name: '婴儿床位费', code: 'ROM006', unit: '日', priceRange: [30, 60] }
    ],
    departments: ['PCCM', 'CARDIO', 'NEURO', 'GI', 'ICU', 'SURG', 'ORTHO']
  }
};

const CATEGORY_KEYS = Object.keys(BILLING_CATEGORIES) as (keyof typeof BILLING_CATEGORIES)[];

// 科室映射
const DEPARTMENTS: Record<string, { code: string; name: string }> = {
  PCCM: { code: 'PCCM', name: '呼吸与危重症医学科' },
  CARDIO: { code: 'CARDIO', name: '心血管内科' },
  NEURO: { code: 'NEURO', name: '神经内科' },
  GI: { code: 'GI', name: '消化内科' },
  ICU: { code: 'ICU', name: '重症医学科' },
  SURG: { code: 'SURG', name: '普通外科' },
  ORTHO: { code: 'ORTHO', name: '骨科' },
  URO: { code: 'URO', name: '泌尿外科' }
};

// 护士工号前缀
const NURSE_PREFIXES = ['N100', 'N200', 'N300', 'N400', 'N500'];

// 生成随机中文姓名
function generateChineseName(): string {
  const surnames = ['张', '王', '李', '赵', '刘', '陈', '杨', '黄', '周', '吴', '徐', '孙', '朱', '马', '胡', '郭', '林', '何', '高', '梁'];
  const givenNames = ['伟', '芳', '娜', '敏', '静', '丽', '强', '磊', '洋', '艳', '勇', '军', '杰', '娟', '涛', '明', '超', '秀英', '华', '鑫'];
  return faker.helpers.arrayElement(surnames) + faker.helpers.arrayElement(givenNames);
}

// 生成计费记录
function generateBillingRecord(
  patientId: string,
  inpatientId: string,
  billingDate: Date,
  recordIndex: number,
  relatedOrderId?: string
) {
  const category = faker.helpers.arrayElement(CATEGORY_KEYS);
  const categoryData = BILLING_CATEGORIES[category];
  const item = faker.helpers.arrayElement(categoryData.items);

  // 计费时间 - 在指定日期内随机
  const billingTime = new Date(billingDate);
  billingTime.setHours(faker.number.int({ min: 6, max: 22 }), faker.number.int({ min: 0, max: 59 }), 0, 0);

  // 数量和价格
  let quantity: number;
  let unitPrice: number;
  let specification: string | undefined;

  switch (category) {
    case 'medication':
      quantity = faker.number.int({ min: 1, max: 10 });
      unitPrice = faker.number.float({ min: item.priceRange[0], max: item.priceRange[1], fractionDigits: 2 });
      break;
    case 'examination':
    case 'lab':
    case 'treatment':
      quantity = 1;
      unitPrice = faker.number.float({ min: item.priceRange[0], max: item.priceRange[1], fractionDigits: 2 });
      break;
    case 'nursing':
      quantity = faker.number.int({ min: 1, max: 24 });
      unitPrice = faker.number.float({ min: item.priceRange[0], max: item.priceRange[1], fractionDigits: 2 });
      break;
    case 'material':
      quantity = faker.number.int({ min: 1, max: 50 });
      unitPrice = faker.number.float({ min: item.priceRange[0], max: item.priceRange[1], fractionDigits: 2 });
      break;
    case 'room':
      quantity = 1;
      unitPrice = faker.number.float({ min: item.priceRange[0], max: item.priceRange[1], fractionDigits: 2 });
      break;
    default:
      quantity = 1;
      unitPrice = faker.number.float({ min: item.priceRange[0], max: item.priceRange[1], fractionDigits: 2 });
  }

  // 规格
  if (category === 'medication' && faker.number.float({ min: 0, max: 1 }) > 0.3) {
    specification = `${faker.number.int({ min: 50, max: 500 })}${faker.helpers.arrayElement(['mg', 'ml', 'g'])}`;
  }

  // 总金额
  const totalAmount = parseFloat((quantity * unitPrice).toFixed(2));

  // 执行时间和执行人
  const executionTime = new Date(billingTime);
  executionTime.setMinutes(executionTime.getMinutes() + faker.number.int({ min: 5, max: 60 }));

  const executedBy = `N${faker.number.int({ min: 100, max: 999 })}`;
  const executedByName = generateChineseName();

  // 计费类型 - 大部分自动计费
  const billingType = faker.helpers.weightedArrayElement([
    { value: 'auto', weight: 0.85 },
    { value: 'manual', weight: 0.15 }
  ]) as 'auto' | 'manual';

  // 科室
  const deptCode = faker.helpers.arrayElement(categoryData.departments);
  const dept = DEPARTMENTS[deptCode];

  return {
    id: `BIL${Date.now()}${recordIndex.toString().padStart(5, '0')}`,
    patientId,
    inpatientId,
    departmentCode: dept.code,
    departmentName: dept.name,
    billingTime,
    itemCode: item.code,
    itemName: item.name,
    specification,
    quantity,
    unit: item.unit,
    unitPrice,
    totalAmount,
    billingType,
    relatedOrderId: relatedOrderId || undefined,
    executionTime,
    executedBy,
    executedByName,
    writeOffTime: undefined,
    writeOffBy: undefined,
    writeOffReason: undefined,
    remark: faker.number.float({ min: 0, max: 1 }) > 0.9 ? faker.lorem.sentence() : undefined
  };
}

// 主函数
function main() {
  const patientId = 'P001';
  const inpatientId = 'INP202604250001';
  const admissionDate = new Date('2026-03-27'); // 30天前入院

  const billings: ReturnType<typeof generateBillingRecord>[] = [];

  // 生成30天计费数据
  for (let day = 0; day < 30; day++) {
    const currentDate = new Date(admissionDate);
    currentDate.setDate(currentDate.getDate() + day);

    // 每天10-20条计费记录
    const billingsPerDay = faker.number.int({ min: 10, max: 20 });

    for (let i = 0; i < billingsPerDay; i++) {
      const billing = generateBillingRecord(patientId, inpatientId, currentDate, billings.length + 1);
      billings.push(billing);
    }
  }

  // 按时间排序
  billings.sort((a, b) => new Date(a.billingTime).getTime() - new Date(b.billingTime).getTime());

  // 输出到 data/sample-billing.json
  const outputPath = path.join(__dirname, '..', 'data', 'sample-billing.json');
  const outputDir = path.dirname(outputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(billings, null, 2), 'utf-8');

  console.log(`生成完成！共 ${billings.length} 条计费记录`);
  console.log(`输出文件: ${outputPath}`);

  // 统计信息
  const categoryStats: Record<string, number> = {};
  const deptStats: Record<string, number> = {};
  let totalAmount = 0;
  let autoBillings = 0;
  let manualBillings = 0;

  for (const billing of billings) {
    // 类别统计
    const category = Object.entries(BILLING_CATEGORIES).find(([key, data]) =>
      data.items.some(item => item.name === billing.itemName)
    )?.[0] || 'other';
    categoryStats[category] = (categoryStats[category] || 0) + 1;

    // 科室统计
    deptStats[billing.departmentCode] = (deptStats[billing.departmentCode] || 0) + 1;

    // 总金额
    totalAmount += billing.totalAmount;

    // 计费类型
    if (billing.billingType === 'auto') {
      autoBillings++;
    } else {
      manualBillings++;
    }
  }

  console.log(`\n统计信息:`);
  console.log(`- 总金额: ¥${totalAmount.toFixed(2)}`);
  console.log(`- 自动计费: ${autoBillings}`);
  console.log(`- 手动计费: ${manualBillings}`);
  console.log(`\n按类别:`);
  for (const [cat, count] of Object.entries(categoryStats)) {
    console.log(`  ${cat}: ${count}`);
  }
  console.log(`\n按科室:`);
  for (const [dept, count] of Object.entries(deptStats)) {
    console.log(`  ${dept}: ${count}`);
  }
}

main();
