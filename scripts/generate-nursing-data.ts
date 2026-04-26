/**
 * 生成模拟护理记录数据
 * 生成 30 天住院周期的护理记录，每小时 1-2 条护理事件
 */

import { faker } from '@faker-js/faker';
import * as fs from 'fs';
import * as path from 'path';

// 护理事件类型
const EVENT_TYPES = [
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

// 事件子类型映射
const EVENT_SUB_TYPES: Record<string, string[]> = {
  vital_signs: ['体温测量', '脉搏测量', '呼吸测量', '血压测量', '血氧测量', '疼痛评估', '意识评估'],
  medication_administration: ['口服给药', '静脉注射', '肌肉注射', '皮下注射', '雾化吸入', '外用给药', '输液巡视'],
  nursing_intervention: ['翻身拍背', '口腔护理', '会阴护理', '导尿管护理', '胃管护理', '引流管护理', '伤口护理', '压疮护理'],
  patient_assessment: ['入院评估', '跌倒风险评估', '压疮风险评估', '营养评估', '疼痛评估', '心理状态评估', '自理能力评估'],
  nutrition: ['饮食指导', '鼻饲护理', '营养状态记录', '出入量记录'],
  elimination: ['排尿记录', '排便记录', '导尿护理', '灌肠护理', '人工肛门护理'],
  activity: ['床上活动', '下床活动', '康复训练', '体位变换', '行走训练'],
  education: ['健康宣教', '用药指导', '饮食指导', '出院指导', '术前宣教', '术后宣教'],
  other: ['护理查房', '护理会诊', '护理记录', '交接班记录', '其他']
};

// 生命体征正常范围
const VITAL_SIGN_RANGES = {
  temperature: { min: 36.0, max: 37.5 },
  pulse: { min: 60, max: 100 },
  respiration: { min: 12, max: 20 },
  bpSystolic: { min: 90, max: 140 },
  bpDiastolic: { min: 60, max: 90 },
  spo2: { min: 95, max: 100 },
  painScore: { min: 0, max: 3 }
};

// 科室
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

// 生成护理记录
function generateNursingRecord(
  patientId: string,
  inpatientId: string,
  recordTime: Date,
  recordIndex: number,
  deptCode?: string
) {
  const eventType = faker.helpers.arrayElement(EVENT_TYPES) as typeof EVENT_TYPES[number];
  const subTypes = EVENT_SUB_TYPES[eventType];
  const eventSubType = faker.helpers.arrayElement(subTypes);

  // 科室
  const dept = deptCode && DEPARTMENTS[deptCode]
    ? DEPARTMENTS[deptCode]
    : faker.helpers.arrayElement(Object.values(DEPARTMENTS));

  // 值班类型 - 根据时间判断
  const hour = recordTime.getHours();
  const shiftType = (hour >= 7 && hour < 19) ? 'day' : 'night';

  // 生成记录
  const record: {
    id: string;
    patientId: string;
    inpatientId: string;
    departmentCode: string;
    departmentName: string;
    recordTime: Date;
    eventType: typeof EVENT_TYPES[number];
    eventSubType?: string;
    description: string;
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
  } = {
    id: `NUR${Date.now()}${recordIndex.toString().padStart(5, '0')}`,
    patientId,
    inpatientId,
    departmentCode: dept.code,
    departmentName: dept.name,
    recordTime: new Date(recordTime),
    eventType,
    eventSubType,
    description: generateDescription(eventType, eventSubType),
    recordedBy: `${NURSE_PREFIXES[faker.number.int({ min: 0, max: NURSE_PREFIXES.length - 1 })]}${faker.number.int({ min: 100, max: 999 })}`,
    recordedByName: generateChineseName(),
    shiftType
  };

  // 生命体征相关记录添加体征数据
  if (eventType === 'vital_signs' || faker.number.float({ min: 0, max: 1 }) > 0.6) {
    const vitalType = faker.helpers.arrayElement(['temperature', 'pulse', 'respiration', 'bp', 'spo2', 'pain']);

    switch (vitalType) {
      case 'temperature':
        record.temperature = faker.number.float({
          min: VITAL_SIGN_RANGES.temperature.min,
          max: VITAL_SIGN_RANGES.temperature.max,
          fractionDigits: 1
        });
        break;
      case 'pulse':
        record.pulse = faker.number.int({ min: VITAL_SIGN_RANGES.pulse.min, max: VITAL_SIGN_RANGES.pulse.max });
        break;
      case 'respiration':
        record.respiration = faker.number.int({ min: VITAL_SIGN_RANGES.respiration.min, max: VITAL_SIGN_RANGES.respiration.max });
        break;
      case 'bp':
        record.bpSystolic = faker.number.int({ min: VITAL_SIGN_RANGES.bpSystolic.min, max: VITAL_SIGN_RANGES.bpSystolic.max });
        record.bpDiastolic = faker.number.int({ min: VITAL_SIGN_RANGES.bpDiastolic.min, max: VITAL_SIGN_RANGES.bpDiastolic.max });
        break;
      case 'spo2':
        record.spo2 = faker.number.int({ min: VITAL_SIGN_RANGES.spo2.min, max: VITAL_SIGN_RANGES.spo2.max });
        break;
      case 'pain':
        record.painScore = faker.number.int({ min: VITAL_SIGN_RANGES.painScore.min, max: VITAL_SIGN_RANGES.painScore.max });
        break;
    }
  }

  // 备注 - 10%概率添加
  if (faker.number.float({ min: 0, max: 1 }) > 0.9) {
    record.remark = faker.lorem.sentence();
  }

  return record;
}

// 生成描述
function generateDescription(eventType: string, eventSubType: string): string {
  const descriptions: Record<string, string[]> = {
    vital_signs: [
      `患者生命体征平稳，${eventSubType}结果正常`,
      `按医嘱完成${eventSubType}，记录数据`,
      `${eventSubType}测量，患者配合良好`,
      `定时监测${eventSubType}，数据在正常范围`
    ],
    medication_administration: [
      `按时执行${eventSubType}，患者无不适主诉`,
      `完成${eventSubType}操作，患者依从性好`,
      `${eventSubType}顺利进行，观察无不良反应`,
      `遵医嘱进行${eventSubType}，患者配合`
    ],
    nursing_intervention: [
      `进行${eventSubType}，患者舒适度改善`,
      `完成${eventSubType}操作，局部状况良好`,
      `按护理计划执行${eventSubType}`,
      `${eventSubType}完成，患者反映良好`
    ],
    patient_assessment: [
      `完成${eventSubType}，评估结果已记录`,
      `进行${eventSubType}，患者/家属知情同意`,
      `按照评估标准完成${eventSubType}`,
      `${eventSubType}结果显示患者状态`
    ],
    nutrition: [
      `患者饮食医嘱执行中，${eventSubType}`,
      `进行${eventSubType}，记录出入量`,
      `评估患者营养状态，完成${eventSubType}`,
      `${eventSubType}，患者进食情况良好`
    ],
    elimination: [
      `患者排泄正常，${eventSubType}`,
      `记录${eventSubType}情况`,
      `完成${eventSubType}护理`,
      `患者${eventSubType}，已记录`
    ],
    activity: [
      `协助患者${eventSubType}，患者耐受良好`,
      `患者进行${eventSubType}，状态平稳`,
      `鼓励患者${eventSubType}，效果良好`,
      `根据患者情况安排${eventSubType}`
    ],
    education: [
      `对患者进行${eventSubType}，患者理解`,
      `完成${eventSubType}，患者及家属表示了解`,
      `进行${eventSubType}，患者配合良好`,
      `${eventSubType}已执行，患者反馈良好`
    ],
    other: [
      `本班次护理工作正常完成`,
      `进行日常护理巡查，患者状况良好`,
      `完成护理交接班，情况正常`,
      `按常规进行护理工作`
    ]
  };

  const options = descriptions[eventType] || descriptions.other;
  return faker.helpers.arrayElement(options);
}

// 主函数
function main() {
  const patientId = 'P001';
  const inpatientId = 'INP202604250001';
  const admissionDate = new Date('2026-03-27'); // 30天前入院

  const nursingRecords: ReturnType<typeof generateNursingRecord>[] = [];

  // 生成30天护理记录
  for (let day = 0; day < 30; day++) {
    const currentDate = new Date(admissionDate);
    currentDate.setDate(currentDate.getDate() + day);

    // 每小时生成 1-2 条记录 (24小时)
    for (let hour = 0; hour < 24; hour++) {
      const recordsThisHour = faker.number.int({ min: 1, max: 2 });

      for (let r = 0; r < recordsThisHour; r++) {
        const recordTime = new Date(currentDate);
        recordTime.setHours(hour, faker.number.int({ min: 0, max: 59 }), faker.number.int({ min: 0, max: 59 }), 0);

        const record = generateNursingRecord(patientId, inpatientId, recordTime, nursingRecords.length + 1);
        nursingRecords.push(record);
      }
    }
  }

  // 按时间排序
  nursingRecords.sort((a, b) => new Date(a.recordTime).getTime() - new Date(b.recordTime).getTime());

  // 输出到 data/sample-nursing.json
  const outputPath = path.join(__dirname, '..', 'data', 'sample-nursing.json');
  const outputDir = path.dirname(outputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(nursingRecords, null, 2), 'utf-8');

  console.log(`生成完成！共 ${nursingRecords.length} 条护理记录`);
  console.log(`输出文件: ${outputPath}`);

  // 统计信息
  const eventTypeStats: Record<string, number> = {};
  const deptStats: Record<string, number> = {};
  const shiftStats = { day: 0, night: 0 };

  for (const record of nursingRecords) {
    // 事件类型统计
    eventTypeStats[record.eventType] = (eventTypeStats[record.eventType] || 0) + 1;

    // 科室统计
    deptStats[record.departmentCode] = (deptStats[record.departmentCode] || 0) + 1;

    // 值班统计
    if (record.shiftType) {
      shiftStats[record.shiftType]++;
    }
  }

  console.log(`\n统计信息:`);
  console.log(`- 白班记录: ${shiftStats.day}`);
  console.log(`- 夜班记录: ${shiftStats.night}`);
  console.log(`\n按事件类型:`);
  for (const [type, count] of Object.entries(eventTypeStats)) {
    console.log(`  ${type}: ${count}`);
  }
  console.log(`\n按科室:`);
  for (const [dept, count] of Object.entries(deptStats)) {
    console.log(`  ${dept}: ${count}`);
  }
}

main();
