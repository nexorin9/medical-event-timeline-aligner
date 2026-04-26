/**
 * 医嘱数据加载器
 * Order Data Loader - 支持 CSV/JSON/Excel 格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import { stringify } from 'csv-stringify';
import * as XLSX from 'xlsx';
import { OrderRecord } from '../types';

/**
 * 从 CSV 文件加载医嘱数据
 */
export async function loadOrderFromCSV(filePath: string): Promise<OrderRecord[]> {
  return new Promise((resolve, reject) => {
    const records: OrderRecord[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true
      }))
      .on('data', (row: Record<string, string>) => {
        records.push(parseOrderRow(row));
      })
      .on('end', () => resolve(records))
      .on('error', reject);
  });
}

/**
 * 从 JSON 文件加载医嘱数据
 */
export async function loadOrderFromJSON(filePath: string): Promise<OrderRecord[]> {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (Array.isArray(data)) {
    return data.map((item: Record<string, unknown>) => parseOrderObject(item));
  }

  // 支持 { orders: [...] } 或 { data: [...] } 格式
  if (data.orders && Array.isArray(data.orders)) {
    return data.orders.map((item: Record<string, unknown>) => parseOrderObject(item));
  }
  if (data.data && Array.isArray(data.data)) {
    return data.data.map((item: Record<string, unknown>) => parseOrderObject(item));
  }

  throw new Error('JSON 格式不支持：未找到数组字段');
}

/**
 * 从 Excel 文件加载医嘱数据
 */
export async function loadOrderFromExcel(filePath: string): Promise<OrderRecord[]> {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

  return data.map((row) => parseOrderObject(row));
}

/**
 * 统一的数据加载入口，自动识别文件格式
 */
export async function loadOrder(filePath: string): Promise<OrderRecord[]> {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.csv':
      return loadOrderFromCSV(filePath);
    case '.json':
      return loadOrderFromJSON(filePath);
    case '.xlsx':
    case '.xls':
      return loadOrderFromExcel(filePath);
    default:
      throw new Error(`不支持的文件格式: ${ext}，支持的格式：.csv, .json, .xlsx, .xls`);
  }
}

/**
 * 解析 CSV 行数据
 */
function parseOrderRow(row: Record<string, string>): OrderRecord {
  return parseOrderObject(row as unknown as Record<string, unknown>);
}

/**
 * 解析医嘱对象，统一日期格式处理
 */
function parseOrderObject(obj: Record<string, unknown>): OrderRecord {
  return {
    id: String(obj.id || ''),
    patientId: String(obj.patientId || ''),
    inpatientId: String(obj.inpatientId || ''),
    departmentCode: String(obj.departmentCode || ''),
    departmentName: String(obj.departmentName || ''),
    orderType: (obj.orderType as 'long-term' | 'temporary') || 'temporary',
    category: (obj.category as OrderRecord['category']) || 'other',
    orderName: String(obj.orderName || ''),
    specification: obj.specification ? String(obj.specification) : undefined,
    dosage: obj.dosage ? String(obj.dosage) : undefined,
    unit: obj.unit ? String(obj.unit) : undefined,
    route: obj.route ? String(obj.route) : undefined,
    orderTime: parseDate(obj.orderTime),
    orderedBy: String(obj.orderedBy || ''),
    orderedByName: String(obj.orderedByName || ''),
    scheduledTime: obj.scheduledTime ? parseDate(obj.scheduledTime) : undefined,
    executedTime: obj.executedTime ? parseDate(obj.executedTime) : undefined,
    executedBy: obj.executedBy ? String(obj.executedBy) : undefined,
    executedByName: obj.executedByName ? String(obj.executedByName) : undefined,
    discontinuedTime: obj.discontinuedTime ? parseDate(obj.discontinuedTime) : undefined,
    discontinuedBy: obj.discontinuedBy ? String(obj.discontinuedBy) : undefined,
    discontinuedByName: obj.discontinuedByName ? String(obj.discontinuedByName) : undefined,
    discontinueReason: obj.discontinueReason ? String(obj.discontinueReason) : undefined,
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
 * 将医嘱数据导出为 CSV
 */
export async function exportOrderToCSV(records: OrderRecord[], filePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const csvStringifier = stringify({
      header: true,
      columns: [
        'id', 'patientId', 'inpatientId', 'departmentCode', 'departmentName',
        'orderType', 'category', 'orderName', 'specification', 'dosage',
        'unit', 'route', 'orderTime', 'orderedBy', 'orderedByName',
        'scheduledTime', 'executedTime', 'executedBy', 'executedByName',
        'discontinuedTime', 'discontinuedBy', 'discontinuedByName',
        'discontinueReason', 'remark'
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
