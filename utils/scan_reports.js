/**
 * Scan reports spreadsheet — saves notebook scan results to scan_reports.xlsx
 * Columns: title, content_generated
 */
const XLSX = require("xlsx");
const path = require("path");
const fs = require("fs");

const REPORT_PATH = path.resolve("./output/scan_reports.xlsx");
const SHEET_NAME = "ScanReport";

function ensureDir() {
  const dir = path.dirname(REPORT_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Write the full scan report (overwrites previous content).
 * @param {{ title: string, content_generated: string }[]} rows
 */
function writeScanReport(rows) {
  ensureDir();
  try {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // Set column widths for readability
    ws["!cols"] = [{ wch: 55 }, { wch: 20 }, { wch: 60 }, { wch: 60 }];

    XLSX.utils.book_append_sheet(wb, ws, SHEET_NAME);
    XLSX.writeFile(wb, REPORT_PATH);
  } catch (err) {
    console.warn(`[scan_reports] Could not write to ${REPORT_PATH}: ${err.message}`);
  }
}

/**
 * Read the existing scan report.
 * @returns {{ title: string, content_generated: string }[]}
 */
function readScanReport() {
  if (!fs.existsSync(REPORT_PATH)) return [];
  const wb = XLSX.readFile(REPORT_PATH);
  if (!wb.SheetNames.includes(SHEET_NAME)) return [];
  return XLSX.utils.sheet_to_json(wb.Sheets[SHEET_NAME]);
}

module.exports = { writeScanReport, readScanReport, REPORT_PATH };
