/**
 * Action-needed report — flags notebooks where audio/video has exactly 1 artifact
 * and we can't determine which language was generated.
 *
 * Columns: title, audio, video  (values: "Yes" = needs manual check, "No" = OK)
 */
const XLSX = require("xlsx");
const path = require("path");
const fs = require("fs");

const REPORT_PATH = path.resolve("./output/action_needed.xlsx");
const SHEET_NAME = "ActionNeeded";

function ensureDir() {
  const dir = path.dirname(REPORT_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Write the action-needed report (overwrites previous content).
 * @param {{ title: string, audio: string, video: string }[]} rows
 */
function writeActionNeededReport(rows) {
  ensureDir();
  try {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    ws["!cols"] = [{ wch: 55 }, { wch: 12 }, { wch: 12 }];

    XLSX.utils.book_append_sheet(wb, ws, SHEET_NAME);
    XLSX.writeFile(wb, REPORT_PATH);
  } catch (err) {
    console.warn(`[action_needed] Could not write to ${REPORT_PATH}: ${err.message}`);
  }
}

module.exports = { writeActionNeededReport, REPORT_PATH };
