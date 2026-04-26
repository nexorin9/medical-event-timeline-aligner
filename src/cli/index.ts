/**
 * CLI 交互工具
 * Command Line Interface
 * 提供命令行界面用于时间线对齐和异常检测
 */

import { Command } from 'commander';
import { CLIConfig } from '../types';

/**
 * CLI 选项
 */
export interface CLIOptions {
  orders?: string;
  billing?: string;
  nursing?: string;
  output?: string;
  baseline?: string;
  anomalyData?: string;
  format?: 'html' | 'json' | 'csv';
  includeStatistics?: boolean;
  includeAnomalyDetails?: boolean;
  generateVisualTimeline?: boolean;
  gapThresholdHours?: number;
  gracePeriodMinutes?: number;
  nursingDeviationThresholdMinutes?: number;
  verbose?: boolean;
}

/**
 * 解析命令行选项
 * @returns 解析后的配置对象
 */
export function parseCLIArgs(): CLIOptions {
  const program = new Command();

  program
    .name('medical-timeline-aligner')
    .description('跨系统医疗事件时间线对齐与断点检测系统')
    .version('1.0.0')
    .option('-o, --orders <path>', '医嘱数据文件路径 (CSV/JSON/Excel)')
    .option('-b, --billing <path>', '计费数据文件路径 (CSV/JSON/Excel)')
    .option('-n, --nursing <path>', '护理记录文件路径 (CSV/JSON/Excel)')
    .option('-u, --output <path>', '输出报告路径', 'reports/timeline-report.html')
    .option('-t, --baseline <datetime>', '基准时间（入院时间），格式: YYYY-MM-DD HH:mm:ss')
    .option('-a, --anomaly-data <path>', '包含异常的测试数据路径')
    .option('-f, --format <format>', '输出格式: html|json|csv', 'html')
    .option('--[no-]include-statistics', '包含统计摘要', true)
    .option('--[no-]include-anomaly-details', '包含异常详情', true)
    .option('--[no-]generate-visual-timeline', '生成可视化时间线', true)
    .option('--gap-threshold <hours>', '间隔过长阈值（小时）', '4')
    .option('--grace-period <minutes>', '停嘱宽限期（分钟）', '30')
    .option('--nursing-deviation <minutes>', '护理时间偏差阈值（分钟）', '30')
    .option('-v, --verbose', '详细输出模式')
    .option('-h, --help', '显示帮助信息');

  // 解析命令行参数 - Commander 会自动处理 --help 和 --version
  program.parse(process.argv);

  // 获取解析后的选项
  const opts = program.opts();

  // 如果请求了帮助，则显示帮助并退出
  if (opts.help) {
    program.help();
    process.exit(0);
  }

  return {
    orders: opts.orders,
    billing: opts.billing,
    nursing: opts.nursing,
    output: opts.output,
    baseline: opts.baseline,
    anomalyData: opts.anomalyData,
    format: opts.format,
    includeStatistics: opts.includeStatistics,
    includeAnomalyDetails: opts.includeAnomalyDetails,
    generateVisualTimeline: opts.generateVisualTimeline,
    gapThresholdHours: parseInt(opts.gapThreshold || '4', 10),
    gracePeriodMinutes: parseInt(opts.gracePeriod || '30', 10),
    nursingDeviationThresholdMinutes: parseInt(opts.nursingDeviation || '30', 10),
    verbose: opts.verbose
  };
}

/**
 * 验证 CLI 选项
 * @param options CLI 选项
 * @returns 验证结果和错误信息
 */
export function validateCLIOptions(options: CLIOptions): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 至少需要提供一种数据源
  if (!options.orders && !options.billing && !options.nursing) {
    errors.push('至少需要提供一种数据源：--orders, --billing, 或 --nursing');
  }

  // 如果提供了 baseline，验证其格式
  if (options.baseline) {
    const date = new Date(options.baseline);
    if (isNaN(date.getTime())) {
      errors.push(`基准时间格式无效：${options.baseline}，期望格式：YYYY-MM-DD HH:mm:ss`);
    }
  }

  // 验证输出格式
  if (options.format && !['html', 'json', 'csv'].includes(options.format)) {
    errors.push(`不支持的输出格式：${options.format}，支持的格式：html, json, csv`);
  }

  // 验证阈值参数
  if (options.gapThresholdHours !== undefined && (isNaN(options.gapThresholdHours) || options.gapThresholdHours <= 0)) {
    errors.push(`间隔阈值必须为正数：${options.gapThresholdHours}`);
  }

  if (options.gracePeriodMinutes !== undefined && (isNaN(options.gracePeriodMinutes) || options.gracePeriodMinutes < 0)) {
    errors.push(`宽限期必须为非负数：${options.gracePeriodMinutes}`);
  }

  if (options.nursingDeviationThresholdMinutes !== undefined && (isNaN(options.nursingDeviationThresholdMinutes) || options.nursingDeviationThresholdMinutes < 0)) {
    errors.push(`偏差阈值必须为非负数：${options.nursingDeviationThresholdMinutes}`);
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 打印 CLI 帮助信息
 */
export function printHelp(): void {
  console.log(`
医疗事件时间线对齐与断点检测系统 v1.0.0

用法:
  medical-timeline-aligner [options]

数据源选项:
  -o, --orders <path>      医嘱数据文件路径 (CSV/JSON/Excel)
  -b, --billing <path>      计费数据文件路径 (CSV/JSON/Excel)
  -n, --nursing <path>      护理记录文件路径 (CSV/JSON/Excel)
  -a, --anomaly-data <path> 包含异常的测试数据路径

输出选项:
  --output <path>           输出报告路径 (默认: reports/timeline-report.html)
  -f, --format <format>     输出格式: html|json|csv (默认: html)

分析选项:
  -bl, --baseline <datetime> 基准时间（入院时间），格式: YYYY-MM-DD HH:mm:ss
  --gap-threshold <hours>    间隔过长阈值（小时）(默认: 4)
  --grace-period <minutes>  停嘱宽限期（分钟）(默认: 30)
  --nursing-deviation <min> 护理时间偏差阈值（分钟）(默认: 30)

报告选项:
  --[no-]include-statistics      包含统计摘要 (默认: true)
  --[no-]include-anomaly-details 包含异常详情 (默认: true)
  --[no-]generate-visual-timeline 生成可视化时间线 (默认: true)

其他选项:
  -v, --verbose           详细输出模式
  -h, --help              显示帮助信息
  --version               显示版本信息

示例:
  # 使用完整数据生成报告
  medical-timeline-aligner --orders data/orders.csv --billing data/billing.json --nursing data/nursing.xlsx --output report.html

  # 使用 JSON 数据生成 JSON 格式输出
  medical-timeline-aligner --orders data/orders.json --billing data/billing.json --nursing data/nursing.json --format json --output result.json

  # 指定基准时间
  medical-timeline-aligner --orders data/orders.csv --baseline "2024-01-15 08:00:00"
  `);
}

/**
 * 打印版本信息
 */
export function printVersion(): void {
  console.log('medical-timeline-aligner v1.0.0');
}

/**
 * 创建 CLI 配置对象
 * @param options CLI 选项
 * @returns CLI 配置对象
 */
export function createCLIConfig(options: CLIOptions): CLIConfig {
  return {
    ordersPath: options.orders,
    billingPath: options.billing,
    nursingPath: options.nursing,
    outputPath: options.output,
    baselineTime: options.baseline ? new Date(options.baseline) : undefined,
    anomalyDataPath: options.anomalyData
  };
}

export default {
  parseCLIArgs,
  validateCLIOptions,
  printHelp,
  printVersion,
  createCLIConfig
};