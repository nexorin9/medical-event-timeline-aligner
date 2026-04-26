/**
 * 主程序入口
 * Main Program Entry Point
 * 整合数据加载、时序对齐、断点检测、报告生成
 */

import * as path from 'path';
import { DataLoader } from './loaders';
import { TimelineEngine } from './engine/timeline.engine';
import { AnomalyDetector } from './detector';
import { TimelineReportGenerator } from './report/timeline.generator';
import { SummaryGenerator } from './report/summary.generator';
import { parseCLIArgs, validateCLIOptions, createCLIConfig } from './cli';
import {
  TimelineEvent,
  TimelineAnalysisResult,
  ReportConfig,
  CLIConfig
} from './types';

/**
 * 进度回调函数类型
 */
export type ProgressCallback = (stage: string, progress: number, message: string) => void;

/**
 * 默认进度回调
 */
function defaultProgressCallback(stage: string, progress: number, message: string): void {
  console.log(`[${stage}] ${Math.round(progress * 100)}% - ${message}`);
}

/**
 * 主程序配置
 */
export interface MainProgramConfig {
  /** CLI 配置 */
  cliConfig: CLIConfig;
  /** 进度回调 */
  progressCallback?: ProgressCallback;
  /** 是否详细输出 */
  verbose?: boolean;
}

/**
 * 主程序类
 * 整合所有模块，提供统一入口
 */
export class MainProgram {
  private dataLoader: DataLoader;
  private engine: TimelineEngine;
  private detector: AnomalyDetector;
  private reportGenerator: TimelineReportGenerator;
  private summaryGenerator: SummaryGenerator;
  private config: CLIConfig;
  private progressCallback: ProgressCallback;
  private verbose: boolean;

  /**
   * 构造函数
   * @param config 主程序配置
   */
  constructor(config: MainProgramConfig) {
    this.config = config.cliConfig;
    this.progressCallback = config.progressCallback || defaultProgressCallback;
    this.verbose = config.verbose || false;

    // 初始化数据加载器
    this.dataLoader = new DataLoader();

    // 初始化时序对齐引擎（基准时间稍后设置）
    const baselineTime = this.config.baselineTime || new Date();
    this.engine = new TimelineEngine(baselineTime);

    // 初始化检测器（使用默认阈值）
    this.detector = new AnomalyDetector();

    // 初始化报告生成器
    const reportConfig: ReportConfig = {
      title: '医疗事件时间线分析报告',
      format: 'html',
      outputPath: this.config.outputPath || 'reports/timeline-report.html',
      includeStatistics: true,
      includeAnomalyDetails: true,
      generateVisualTimeline: true,
      baselineTime: baselineTime,
      gapThresholdHours: 4
    };
    this.reportGenerator = new TimelineReportGenerator(reportConfig);
    this.summaryGenerator = new SummaryGenerator([], []);
  }

  /**
   * 执行主程序
   * @returns 分析结果
   */
  async run(): Promise<TimelineAnalysisResult> {
    try {
      this.progressCallback('INIT', 0.05, '开始执行医疗事件时间线分析...');

      // 阶段1: 加载数据
      this.progressCallback('LOAD', 0.1, '正在加载数据源...');
      const loadResult = await this.loadData();

      if (this.verbose && loadResult.errors.length > 0) {
        console.warn('数据加载警告:');
        for (const error of loadResult.errors) {
          console.warn(`  [${error.source}] ${error.message}`);
        }
      }

      const { orders, billing, nursing } = loadResult;

      if (orders.length === 0 && billing.length === 0 && nursing.length === 0) {
        throw new Error('未能加载任何有效数据，请检查数据文件路径');
      }

      this.progressCallback('LOAD', 0.25, `数据加载完成: 医嘱 ${orders.length} 条, 计费 ${billing.length} 条, 护理 ${nursing.length} 条`);

      // 阶段2: 校验数据
      this.progressCallback('VALIDATE', 0.3, '正在校验数据完整性...');
      const validationResult = this.dataLoader.validateRecords();

      if (this.verbose && validationResult.warnings.length > 0) {
        console.warn('数据校验警告:');
        for (const warning of validationResult.warnings) {
          console.warn(`  [${warning.source}] ${warning.recordId}: ${warning.message}`);
        }
      }

      if (!validationResult.valid) {
        console.warn('数据校验失败，但继续处理...');
      }

      this.progressCallback('VALIDATE', 0.35, '数据校验完成');

      // 阶段3: 构建时间线
      this.progressCallback('ALIGN', 0.4, '正在构建时间线...');
      this.engine.addFromRecords(orders, billing, nursing);
      const alignedEvents = this.engine.getAllEvents();

      if (alignedEvents.length === 0) {
        throw new Error('时间线为空，未能构建有效的事件序列');
      }

      this.progressCallback('ALIGN', 0.5, `时间线构建完成: ${alignedEvents.length} 个事件`);

      // 阶段4: 检测异常
      this.progressCallback('DETECT', 0.55, '正在检测异常断点...');
      const detectionResult = this.detector.detectAll(alignedEvents);

      this.progressCallback('DETECT', 0.65, `异常检测完成: 发现 ${detectionResult.totalAnomalies} 个异常`);

      if (this.verbose) {
        console.log('异常检测结果:');
        console.log(`  时间倒流: ${detectionResult.detectionResults.timeReversal.anomalyCount}`);
        console.log(`  间隔过长: ${detectionResult.detectionResults.gapOverflow.anomalyCount}`);
        console.log(`  医嘱计费不一致: ${detectionResult.detectionResults.orderBillingMismatch.anomalyCount}`);
        console.log(`  护理时间偏差: ${detectionResult.detectionResults.nursingTimeDeviation.anomalyCount}`);
      }

      // 阶段5: 生成统计摘要
      this.progressCallback('STATS', 0.7, '正在生成统计摘要...');
      this.summaryGenerator = new SummaryGenerator(alignedEvents, detectionResult.anomalies, this.engine);
      const statistics = this.summaryGenerator.generateStats();

      this.progressCallback('STATS', 0.75, '统计摘要生成完成');

      // 阶段6: 生成分析结果
      this.progressCallback('ANALYZE', 0.8, '正在生成分析结果...');

      // 获取第一个事件的患者和住院信息
      const firstEvent = alignedEvents[0];
      const patientId = firstEvent?.patientId || 'UNKNOWN';
      const inpatientId = firstEvent?.inpatientId || 'UNKNOWN';
      const admissionTime = this.engine.getBaselineTime();

      const result: TimelineAnalysisResult = {
        patientId,
        inpatientId,
        admissionTime,
        events: alignedEvents,
        anomalies: detectionResult.anomalies,
        statistics,
        analyzedAt: new Date()
      };

      this.progressCallback('ANALYZE', 0.85, '分析结果生成完成');

      // 阶段7: 生成报告
      this.progressCallback('REPORT', 0.9, '正在生成报告...');
      await this.generateReport(result);

      this.progressCallback('REPORT', 0.95, '报告生成完成');

      // 完成
      this.progressCallback('DONE', 1.0, '分析完成!');

      return result;

    } catch (error) {
      this.progressCallback('ERROR', 0, `执行出错: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  }

  /**
   * 解析日期，支持多种格式
   */
  private parseDate(value: unknown): Date {
    if (!value) return new Date();
    if (value instanceof Date) return value;
    if (typeof value === 'number') {
      // Excel 日期序列号
      const XLSX = require('xlsx');
      return XLSX.SSF.parse_date_code(value);
    }
    const str = String(value);
    const parsed = new Date(str);
    if (isNaN(parsed.getTime())) {
      return new Date();
    }
    return parsed;
  }

  /**
   * 加载数据
   */
  private async loadData() {
    // 如果提供了异常数据路径，从合并的异常数据文件加载
    if (this.config.anomalyDataPath) {
      const fs = require('fs');
      try {
        const dataContent = fs.readFileSync(this.config.anomalyDataPath, 'utf-8');
        const anomalyData = JSON.parse(dataContent);

        // 从合并文件中提取各类型数据，并转换日期
        // 注意：generate-anomaly-data.ts 输出的是 billings 和 nursingRecords
        const orders = (anomalyData.orders || []).map((item: Record<string, unknown>) => ({
          ...item,
          orderTime: this.parseDate(item.orderTime),
          scheduledTime: item.scheduledTime ? this.parseDate(item.scheduledTime) : undefined,
          executedTime: item.executedTime ? this.parseDate(item.executedTime) : undefined,
          discontinuedTime: item.discontinuedTime ? this.parseDate(item.discontinuedTime) : undefined,
        }));

        const billing = (anomalyData.billings || []).map((item: Record<string, unknown>) => ({
          ...item,
          billingTime: this.parseDate(item.billingTime),
          executionTime: item.executionTime ? this.parseDate(item.executionTime) : undefined,
        }));

        const nursing = (anomalyData.nursingRecords || []).map((item: Record<string, unknown>) => ({
          ...item,
          recordTime: this.parseDate(item.recordTime),
        }));

        // 直接设置到 dataLoader 以便后续使用
        (this.dataLoader as any).orders = orders;
        (this.dataLoader as any).billing = billing;
        (this.dataLoader as any).nursing = nursing;
        (this.dataLoader as any).errors = [];

        return { orders, billing, nursing, errors: [] };
      } catch (error) {
        throw new Error(`加载异常数据文件失败: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return await this.dataLoader.loadAll(
      this.config.ordersPath,
      this.config.billingPath,
      this.config.nursingPath
    );
  }

  /**
   * 生成报告
   */
  private async generateReport(result: TimelineAnalysisResult): Promise<void> {
    const html = this.reportGenerator.render(result);
    const outputPath = this.config.outputPath || 'reports/timeline-report.html';

    // 确保输出目录存在
    const outputDir = path.dirname(outputPath);
    const fs = require('fs');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    this.reportGenerator.writeReport(html, outputPath);

    if (this.verbose) {
      console.log(`报告已生成: ${outputPath}`);
    }
  }

  /**
   * 获取数据加载器
   */
  getDataLoader(): DataLoader {
    return this.dataLoader;
  }

  /**
   * 获取时间线引擎
   */
  getEngine(): TimelineEngine {
    return this.engine;
  }

  /**
   * 获取检测器
   */
  getDetector(): AnomalyDetector {
    return this.detector;
  }
}

/**
 * 主函数
 */
export async function main(): Promise<void> {
  // 解析命令行参数
  const cliOptions = parseCLIArgs();

  // 验证参数
  const validation = validateCLIOptions(cliOptions);
  if (!validation.valid) {
    console.error('参数验证失败:');
    for (const error of validation.errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  // 创建 CLI 配置
  const cliConfig = createCLIConfig(cliOptions);

  // 创建主程序
  const program = new MainProgram({
    cliConfig,
    verbose: cliOptions.verbose || false,
    progressCallback: cliOptions.verbose ? (stage, progress, message) => {
      defaultProgressCallback(stage, progress, message);
    } : defaultProgressCallback
  });

  // 运行
  try {
    const result = await program.run();

    // 输出摘要
    console.log('\n========== 分析摘要 ==========');
    console.log(`患者ID: ${result.patientId}`);
    console.log(`住院号: ${result.inpatientId}`);
    console.log(`总事件数: ${result.statistics.totalEvents}`);
    console.log(`  - 医嘱事件: ${result.statistics.orderEvents}`);
    console.log(`  - 计费事件: ${result.statistics.billingEvents}`);
    console.log(`  - 护理事件: ${result.statistics.nursingEvents}`);
    console.log(`异常总数: ${result.statistics.totalAnomalies}`);
    console.log(`  - 关键异常: ${result.statistics.criticalAnomalies}`);
    console.log(`  - 警告异常: ${result.statistics.warningAnomalies}`);
    console.log(`时间跨度: ${result.statistics.timelineSpanHours.toFixed(1)} 小时`);
    console.log(`事件密度: ${result.statistics.eventDensityPerDay.toFixed(1)} 事件/天`);
    console.log('================================\n');

    console.log(`报告已生成: ${cliConfig.outputPath || 'reports/timeline-report.html'}`);

  } catch (error) {
    console.error('程序执行失败:', error instanceof Error ? error.message : String(error));
    if (cliOptions.verbose) {
      console.error(error);
    }
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main();
}

export default main;