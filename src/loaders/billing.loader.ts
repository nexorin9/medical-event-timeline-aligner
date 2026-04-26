/**
 * 计费数据加载器
 * Billing Data Loader - 支持 CSV/JSON/Excel 格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import { stringify } from 'csv-stringify';
import * as XLSX from 'xlsx';
import { BillingRecord } from '../types';

/**
 * 从 CSV 文件加载计费数据
 */
export async function loadBillingFromCSV(filePath: string): Promise<BillingRecord[]> {
  return new Promise((resolve, reject) => {
    const records: BillingRecord[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true
      }))
      .on('data', (row: Record<string, string>) => {
        records.push(parseBillingRow(row));
      })
      .on('end', () => resolve(records))
      .on('error', reject);
  });
}

/**
 * 从 JSON 文件加载计费数据
 */
export async function loadBillingFromJSON(filePath: string): Promise<BillingRecord[]> {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (Array.isArray(data)) {
    return data.map((item: Record<string, unknown>) => parseBillingObject(item));
  }

  // 支持 { billing: [...] } 或 { data: [...] } 格式
  if (data.billing && Array.isArray(data.billing)) {
    return data.billing.map((item: Record<string, unknown>) => parseBillingObject(item));
  }
  if (data.data && Array.isArray(data.data)) {
    return data.data.map((item: Record<string, unknown>) => parseBillingObject(item));
  }
  if (data.records && Array.isArray(data.records)) {
    return data.records.map((item: Record<string, unknown>) => parseBillingObject(item));
  }

  throw new Error('JSON 格式不支持：未找到数组字段');
}

/**
 * 从 Excel 文件加载计费数据
 */
export async function loadBillingFromExcel(filePath: string): Promise<BillingRecord[]> {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

  return data.map((row) => parseBillingObject(row));
}

/**
 * 统一的数据加载入口，自动识别文件格式
 */
export async function loadBilling(filePath: string): Promise<BillingRecord[]> {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.csv':
      return loadBillingFromCSV(filePath);
    case '.json':
      return loadBillingFromJSON(filePath);
    case '.xlsx':
    case '.xls':
      return loadBillingFromExcel(filePath);
    default:
      throw new Error(`不支持的文件格式: ${ext}，支持的格式：.csv, .json, .xlsx, .xls`);
  }
}

/**
 * 解析 CSV 行数据
 */
function parseBillingRow(row: Record<string, string>): BillingRecord {
  return parseBillingObject(row as unknown as Record<string, unknown>);
}

/**
 * 解析计费对象，统一日期格式处理
 */
function parseBillingObject(obj: Record<string, unknown>): BillingRecord {
  return {
    id: String(obj.id || ''),
    patientId: String(obj.patientId || ''),
    inpatientId: String(obj.inpatientId || ''),
    departmentCode: String(obj.departmentCode || ''),
    departmentName: String(obj.departmentName || ''),
    billingTime: parseDate(obj.billingTime),
    itemCode: String(obj.itemCode || ''),
    itemName: String(obj.itemName || ''),
    specification: obj.specification ? String(obj.specification) : undefined,
    quantity: parseFloat(String(obj.quantity || '0')),
    unit: String(obj.unit || ''),
    unitPrice: parseFloat(String(obj.unitPrice || '0')),
    totalAmount: parseFloat(String(obj.totalAmount || '0')),
    billingType: (obj.billingType as 'auto' | 'manual') || 'auto',
    relatedOrderId: obj.relatedOrderId ? String(obj.relatedOrderId) : undefined,
    executionTime: obj.executionTime ? parseDate(obj.executionTime) : undefined,
    executedBy: obj.executedBy ? String(obj.executedBy) : undefined,
    executedByName: obj.executedByName ? String(obj.executedByName) : undefined,
    writeOffTime: obj.writeOffTime ? parseDate(obj.writeOffTime) : undefined,
    writeOffBy: obj.writeOffBy ? String(obj.writeOffBy) : undefined,
    writeOffReason: obj.writeOffReason ? String(obj.writeOffReason) : undefined,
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
 * 将计费数据导出为 CSV
 */
export async function exportBillingToCSV(records: BillingRecord[], filePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const csvStringifier = stringify({
      header: true,
      columns: [
        'id', 'patientId', 'inpatientId', 'departmentCode', 'departmentName',
        'billingTime', 'itemCode', 'itemName', 'specification', 'quantity',
        'unit', 'unitPrice', 'totalAmount', 'billingType', 'relatedOrderId',
        'executionTime', 'executedBy', 'executedByName',
        'writeOffTime', 'writeOffBy', 'writeOffReason', 'remark'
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
