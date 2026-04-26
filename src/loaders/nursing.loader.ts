/**
 * 护理记录数据加载器
 * Nursing Record Data Loader - 支持 CSV/JSON/Excel 格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import { stringify } from 'csv-stringify';
import * as XLSX from 'xlsx';
import { NursingRecord } from '../types';

/**
 * 从 CSV 文件加载护理记录数据
 */
export async function loadNursingFromCSV(filePath: string): Promise<NursingRecord[]> {
  return new Promise((resolve, reject) => {
    const records: NursingRecord[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true
      }))
      .on('data', (row: Record<string, string>) => {
        records.push(parseNursingRow(row));
      })
      .on('end', () => resolve(records))
      .on('error', reject);
  });
}

/**
 * 从 JSON 文件加载护理记录数据
 */
export async function loadNursingFromJSON(filePath: string): Promise<NursingRecord[]> {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (Array.isArray(data)) {
    return data.map((item: Record<string, unknown>) => parseNursingObject(item));
  }

  // 支持 { nursing: [...] } 或 { data: [...] } 或 { records: [...] } 格式
  if (data.nursing && Array.isArray(data.nursing)) {
    return data.nursing.map((item: Record<string, unknown>) => parseNursingObject(item));
  }
  if (data.data && Array.isArray(data.data)) {
    return data.data.map((item: Record<string, unknown>) => parseNursingObject(item));
  }
  if (data.records && Array.isArray(data.records)) {
    return data.records.map((item: Record<string, unknown>) => parseNursingObject(item));
  }

  throw new Error('JSON 格式不支持：未找到数组字段');
}

/**
 * 从 Excel 文件加载护理记录数据
 */
export async function loadNursingFromExcel(filePath: string): Promise<NursingRecord[]> {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

  return data.map((row) => parseNursingObject(row));
}

/**
 * 统一的数据加载入口，自动识别文件格式
 */
export async function loadNursing(filePath: string): Promise<NursingRecord[]> {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.csv':
      return loadNursingFromCSV(filePath);
    case '.json':
      return loadNursingFromJSON(filePath);
    case '.xlsx':
    case '.xls':
      return loadNursingFromExcel(filePath);
    default:
      throw new Error(`不支持的文件格式: ${ext}，支持的格式：.csv, .json, .xlsx, .xls`);
  }
}

/**
 * 解析 CSV 行数据
 */
function parseNursingRow(row: Record<string, string>): NursingRecord {
  return parseNursingObject(row as unknown as Record<string, unknown>);
}

/**
 * 解析护理记录对象，统一日期格式处理
 */
function parseNursingObject(obj: Record<string, unknown>): NursingRecord {
  return {
    id: String(obj.id || ''),
    patientId: String(obj.patientId || ''),
    inpatientId: String(obj.inpatientId || ''),
    departmentCode: String(obj.departmentCode || ''),
    departmentName: String(obj.departmentName || ''),
    recordTime: parseDate(obj.recordTime),
    eventType: (obj.eventType as NursingRecord['eventType']) || 'other',
    eventSubType: obj.eventSubType ? String(obj.eventSubType) : undefined,
    description: String(obj.description || ''),
    relatedOrderId: obj.relatedOrderId ? String(obj.relatedOrderId) : undefined,
    relatedBillingId: obj.relatedBillingId ? String(obj.relatedBillingId) : undefined,
    recordedBy: String(obj.recordedBy || ''),
    recordedByName: String(obj.recordedByName || ''),
    shiftType: obj.shiftType ? (obj.shiftType as 'day' | 'night') : undefined,
    temperature: obj.temperature ? parseFloat(String(obj.temperature)) : undefined,
    pulse: obj.pulse ? parseInt(String(obj.pulse), 10) : undefined,
    respiration: obj.respiration ? parseInt(String(obj.respiration), 10) : undefined,
    bpSystolic: obj.bpSystolic ? parseInt(String(obj.bpSystolic), 10) : undefined,
    bpDiastolic: obj.bpDiastolic ? parseInt(String(obj.bpDiastolic), 10) : undefined,
    spo2: obj.spo2 ? parseFloat(String(obj.spo2)) : undefined,
    painScore: obj.painScore ? parseInt(String(obj.painScore), 10) : undefined,
    remark: obj.remark ? String(obj.remark) : undefined
  };
}

/**
 * 解析日期，支持多种格式
 */
function parseDate(value: unknown): Date {
  if (!value) return new Date();

  if (value instanceof Date) return value;

  if (typeof value === 'number') {
    // Excel 日期序列号
    return XLSX.SSF.parse_date_code(value);
  }

  const str = String(value);

  // ISO 格式
  let date = new Date(str);
  if (!isNaN(date.getTime())) return date;

  // 中文日期格式：YYYY-MM-DD HH:mm:ss 或 YYYY/MM/DD HH:mm:ss
  date = new Date(str.replace(/\//g, '-'));
  if (!isNaN(date.getTime())) return date;

  // 时间戳（毫秒）
  const timestamp = parseInt(str, 10);
  if (!isNaN(timestamp) && timestamp > 0) {
    return new Date(timestamp > 1e12 ? timestamp : timestamp * 1000);
  }

  return new Date();
}

/**
 * 将护理记录数据导出为 CSV
 */
export async function exportNursingToCSV(records: NursingRecord[], filePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const csvStringifier = stringify({
      header: true,
      columns: [
        'id', 'patientId', 'inpatientId', 'departmentCode', 'departmentName',
        'recordTime', 'eventType', 'eventSubType', 'description',
        'relatedOrderId', 'relatedBillingId', 'recordedBy', 'recordedByName',
        'shiftType', 'temperature', 'pulse', 'respiration',
        'bpSystolic', 'bpDiastolic', 'spo2', 'painScore', 'remark'
      ]
    });

    const writable = fs.createWriteStream(filePath);

    csvStringifier.pipe(writable);
    writable.on('finish', resolve);
    writable.on('error', reject);

    for (const record of records) {
      csvStringifier.write(record);
    }

    csvStringifier.end();
  });
}