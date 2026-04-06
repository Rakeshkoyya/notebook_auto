/**
 * Generation scan report — saves per-notebook artifact counts to gen_scan_report_<timestamp>.xlsx
 * Columns: title, link, audio, slideDeck, video, mindMap, flashcards, quiz, infographic, reports, dataTable
 */
const XLSX = require("xlsx");
const path = require("path");
const fs = require("fs");
const { ARTIFACT_META } = require("../config/generation.config");

const OUTPUT_DIR = path.resolve("./output");
const SHEET_NAME = "GenScanReport";

function ensureDir() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }
}

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
}

// Column keys in the order they appear in the sheet
const ARTIFACT_KEYS = Object.keys(ARTIFACT_META);

/**
 * Write the full generation scan report (timestamped filename).
 * @param {{ title: string, link?: string, [artifactKey: string]: string|number }[]} rows
 * @returns {string} the file path written to
 */
function writeGenScanReport(rows) {
  ensureDir();
  const filePath = path.join(OUTPUT_DIR, `gen_scan_report_${getTimestamp()}.xlsx`);
  try {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // Set column widths: title wide, link wide, artifact columns narrower
    ws["!cols"] = [
      { wch: 55 },
      { wch: 60 },
      ...ARTIFACT_KEYS.map(() => ({ wch: 15 })),
    ];

    XLSX.utils.book_append_sheet(wb, ws, SHEET_NAME);
    XLSX.writeFile(wb, filePath);
    console.log(`[gen_scan_report] Saved to ${filePath}`);
    return filePath;
  } catch (err) {
    console.warn(`[gen_scan_report] Could not write to ${filePath}: ${err.message}`);
    return "";
  }
}

module.exports = { writeGenScanReport, ARTIFACT_KEYS, OUTPUT_DIR };
