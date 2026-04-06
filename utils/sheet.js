/**
 * Spreadsheet logger — records every workflow action with timestamps.
 * Uses the `xlsx` package to read/write .xlsx files.
 */
const XLSX = require("xlsx");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const SHEET_PATH = path.resolve(
  process.env.SHEET_OUTPUT_PATH || "./output/workflow_log.xlsx"
);
const SHEET_NAME = "WorkflowLog";

/**
 * Ensure the output directory exists.
 */
function ensureDir() {
  const dir = path.dirname(SHEET_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Append a row to the workflow log spreadsheet.
 * Creates the file + headers if it doesn't exist yet.
 *
 * @param {object} entry
 * @param {string} entry.notebook   - Notebook name
 * @param {string} entry.action     - Action performed (e.g. "click_generate")
 * @param {string} entry.status     - Result status ("success" | "skipped" | "error")
 * @param {string} [entry.detail]   - Optional extra detail / error message
 */
function logAction({ notebook, action, status, detail = "" }) {
  ensureDir();

  const row = {
    timestamp: new Date().toISOString(),
    notebook,
    action,
    status,
    detail,
  };

  try {
    let wb;
    if (fs.existsSync(SHEET_PATH)) {
      wb = XLSX.readFile(SHEET_PATH);
    } else {
      wb = XLSX.utils.book_new();
    }

    let ws;
    if (wb.SheetNames.includes(SHEET_NAME)) {
      ws = wb.Sheets[SHEET_NAME];
      const existing = XLSX.utils.sheet_to_json(ws);
      existing.push(row);
      ws = XLSX.utils.json_to_sheet(existing);
      wb.Sheets[SHEET_NAME] = ws;
    } else {
      ws = XLSX.utils.json_to_sheet([row]);
      XLSX.utils.book_append_sheet(wb, ws, SHEET_NAME);
    }

    XLSX.writeFile(wb, SHEET_PATH);
  } catch (err) {
    // File may be locked (open in Excel). Log to console and continue.
    console.warn(`[sheet] Could not write to ${SHEET_PATH}: ${err.message}`);
  }
}

/**
 * Read all logged actions from the spreadsheet.
 * @returns {object[]}
 */
function readLog() {
  if (!fs.existsSync(SHEET_PATH)) return [];
  const wb = XLSX.readFile(SHEET_PATH);
  if (!wb.SheetNames.includes(SHEET_NAME)) return [];
  return XLSX.utils.sheet_to_json(wb.Sheets[SHEET_NAME]);
}

module.exports = { logAction, readLog };
