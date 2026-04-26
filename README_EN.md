# Medical Event Timeline Alignment and Breakpoint Detection System

## Project Overview

Cross-system medical event timeline alignment and breakpoint detection system - automatically aligns timelines of the same inpatient event across orders, billing, and nursing records, marking suspicious breakpoints for manual review and generating traceability reports.

## Core Features

- **Multi-format Data Loading**: Supports CSV, JSON, and Excel formats for orders, billing, and nursing records
- **Timeline Alignment Engine**: Uses admission time as the baseline to automatically align multi-system data
- **Breakpoint Detection**: Detects anomalies such as time reversals, excessively long intervals, and order-billing inconsistencies
- **HTML Report Generation**: Visualized timeline and anomalous breakpoints

## Tech Stack

- Node.js / TypeScript
- CSV Parsing: csv-parse / csv-stringify
- Excel Parsing: xlsx
- Faker: Generate mock test data
- Commander: CLI interaction tool

## Project Structure

```
medical-event-timeline-aligner/
├── src/
│   ├── loaders/        # Data loaders
│   ├── engine/         # Timeline alignment engine
│   ├── detector/       # Breakpoint detector
│   ├── report/         # Report generator
│   ├── cli/            # CLI interaction tool
│   └── types/          # Type definitions
├── templates/           # HTML report templates
├── data/                # Test data
└── scripts/            # Data generation scripts
```

## Installation

```bash
# Install dependencies
npm install

# Compile TypeScript
npm run build
```

## Usage

```bash
# Basic usage
npm start -- --orders <orders_data_path> --billing <billing_data_path> --nursing <nursing_record_path> --output <output_report_path>

# Specify admission baseline time
npm start -- --orders data/sample-orders.json --billing data/sample-billing.json --nursing data/sample-nursing.json --output reports/report.html --baseline "2024-01-15T10:00:00"

# Use sample data
npm start -- --orders data/sample-orders.json --billing data/sample-billing.json --nursing data/sample-nursing.json --output reports/report.html
```

## CLI Parameters

| Parameter | Description | Required |
|-----------|-------------|----------|
| --orders | Orders data file path | Yes |
| --billing | Billing data file path | Yes |
| --nursing | Nursing record file path | Yes |
| --output | Output report path | Yes |
| --baseline | Admission baseline time (ISO format) | No |

## Output Report

The generated HTML report includes:

- **Timeline View**: All events displayed in chronological order
- **Anomaly Markers**: Detected breakpoints highlighted
- **Statistics Summary**: Total event count, event counts by type, anomaly count, etc.
- **Anomaly Details**: Type, location, and description of each anomaly

## Detected Anomaly Types

1. **Time Reversal**: A later record's time is earlier than the previous record
2. **Excessively Long Interval**: No records for a specified duration (e.g., 4 hours)
3. **Order-Billing Inconsistency**: Order was stopped but billing continues
4. **Nursing Execution Time Deviation**: Nursing execution time does not match order requirement time

## Generate Test Data

```bash
# Generate mock orders data
npx ts-node scripts/generate-order-data.ts

# Generate mock billing data
npx ts-node scripts/generate-billing-data.ts

# Generate mock nursing records
npx ts-node scripts/generate-nursing-data.ts

# Generate test data with anomalies
npx ts-node scripts/generate-anomaly-data.ts
```

## Development

```bash
# Development mode (run TypeScript directly)
npm run dev

# Build
npm run build

# Clean build artifacts
npm run clean
```

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
