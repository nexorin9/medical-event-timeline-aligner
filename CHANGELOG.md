# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/lang/zh-CN/).

## [1.0.0] - 2026-04-25

### Added

- 多格式数据加载器：支持 CSV、JSON、Excel 格式的医嘱、计费、护理记录
- 时序对齐引擎：以入院时间为基准点，自动对齐多系统数据
- 断点检测器：
  - 时间倒流检测：检测后一条记录时间早于前一条的情况
  - 间隔过长检测：检测超过指定时间（如4小时）无任何记录的异常
  - 医嘱计费不一致检测：检测医嘱已停但仍在计费的异常
  - 护理执行时间偏差检测：检测护理执行时间与医嘱要求时间不匹配
- HTML 报告生成器：可视化时间线和异常断点
- 统计摘要生成器：生成时间线统计数据
- CLI 交互工具：支持命令行参数配置
- 模拟数据生成脚本：生成脱敏测试数据（含异常数据生成器）

### Features

- 跨系统医疗事件时间线自动对齐
- 可疑断点标记供人工复核
- 生成可读性强的 HTML 追溯报告
