/**
 * NotebookLM Workflows
 *
 * @scan     — Iterate all notebooks, count existing artifacts, write gen_scan_report.xlsx
 * @generate — Scan & generate missing artifacts for all non-Hindi notebooks.
 *             Audio & Video need 2 each (English + Hindi). Others need 1.
 *             If exactly 1 audio/video exists, flags notebook in action_needed.xlsx.
 */
const { test, expect } = require("@playwright/test");
const { NotebookLMPage } = require("../pages/notebooklm.page");
const { logAction } = require("../utils/sheet");
const { writeGenScanReport, ARTIFACT_KEYS } = require("../utils/gen_scan_report");
const { writeActionNeededReport } = require("../utils/action_needed_report");
const { ARTIFACT_META, GENERATE } = require("../config/generation.config");
require("dotenv").config();

// Artifact types that need exactly 1
const SINGLE_ARTIFACTS = ["slideDeck", "flashcards", "mindMap", "quiz", "infographic"];
// Artifact types that need 2 (English + Hindi)
const DUAL_ARTIFACTS = ["audio", "video"];

test.describe("NotebookLM Workflow", () => {
  test.setTimeout(900_000); // 15 min

  // ────────────────────────────────────────────────
  // 1. SCAN ONLY — reads all notebooks & writes report
  // ────────────────────────────────────────────────
  test("scan all notebooks @scan", async ({ page }) => {
    const nlm = new NotebookLMPage(page);
    const scanRows = [];

    await nlm.goto();
    await expect(page).toHaveURL(/notebooklm/);
    await nlm.screenshot("scan_home_page");
    logAction({ notebook: "-", action: "open_home", status: "success" });

    let titles;
    try {
      titles = await nlm.listNotebooks();
    } catch (err) {
      logAction({ notebook: "-", action: "list_notebooks", status: "error", detail: err.message });
      await nlm.screenshot("list_error");
      throw err;
    }

    console.log(`Found ${titles.length} notebooks:`);
    titles.forEach((t, i) => console.log(`  [${i}] ${t}`));
    logAction({ notebook: "-", action: "list_notebooks", status: "success", detail: `Found ${titles.length}` });

    for (let i = 0; i < titles.length; i++) {
      const title = titles[i];
      console.log(`\n${"=".repeat(60)}`);
      console.log(`[${i + 1}/${titles.length}] Scanning: "${title}"`);

      const row = { title, link: "" };
      for (const key of ARTIFACT_KEYS) {
        row[key] = 0;
      }

      try {
        await nlm.openNotebookByIndex(i);
        logAction({ notebook: title, action: "open_notebook", status: "success" });

        // Get shareable link
        try {
          row.link = await nlm.getNotebookLink();
          console.log(`  Link: ${row.link}`);
        } catch (err) {
          console.warn(`  ⚠ Could not get link: ${err.message}`);
        }

        const counts = await nlm.getArtifactCounts();
        for (const key of ARTIFACT_KEYS) {
          row[key] = counts[key] || 0;
        }

        const summary = ARTIFACT_KEYS.filter((k) => row[k] > 0)
          .map((k) => `${ARTIFACT_META[k].label}: ${row[k]}`)
          .join(", ");
        console.log(`  Artifacts: ${summary || "none"}`);
        logAction({ notebook: title, action: "scan", status: "success", detail: summary || "none" });
      } catch (err) {
        console.error(`  Error scanning "${title}":`, err.message);
        logAction({ notebook: title, action: "scan", status: "error", detail: err.message });
      }

      scanRows.push(row);
      await nlm.goBack();
      await page.waitForSelector(NotebookLMPage.SELECTORS.projectButton, { timeout: 15_000 });
    }

    const scanReportPath = writeGenScanReport(scanRows);
    console.log(`\n${"=".repeat(60)}`);
    console.log("✓ Scan complete. Results:");
    console.table(scanRows);
    console.log(`Saved to ${scanReportPath}`);

    logAction({
      notebook: "-",
      action: "scan_complete",
      status: "success",
      detail: `Scanned ${titles.length} notebooks`,
    });
  });

  // ────────────────────────────────────────────────
  // 2. GENERATE — scan & generate missing artifacts
  // ────────────────────────────────────────────────
  test("scan and generate artifacts @generate", async ({ page }) => {
    const nlm = new NotebookLMPage(page);
    const actionNeededRows = [];
    const scanRows = [];

    // ── Open home page ──
    await nlm.goto();
    await expect(page).toHaveURL(/notebooklm/);
    await nlm.screenshot("gen_home_page");
    logAction({ notebook: "-", action: "open_home", status: "success" });

    // ── Collect all notebook titles ──
    let titles;
    try {
      titles = await nlm.listNotebooks();
    } catch (err) {
      logAction({ notebook: "-", action: "list_notebooks", status: "error", detail: err.message });
      await nlm.screenshot("list_error");
      throw err;
    }

    console.log(`Found ${titles.length} notebooks:`);
    titles.forEach((t, i) => console.log(`  [${i}] ${t}`));

    // ── Iterate through each notebook ──
    for (let i = 0; i < titles.length; i++) {
      const title = titles[i];
      console.log(`\n${"=".repeat(60)}`);
      console.log(`[${i + 1}/${titles.length}] Processing: "${title}"`);

      // ── Skip Hindi notebooks ──
      if (title.toLowerCase().includes("hindi")) {
        console.log("  ⊘ Skipping — Hindi notebook (separate workflow)");
        logAction({ notebook: title, action: "skip", status: "success", detail: "Hindi notebook" });
        continue;
      }

      // Track what we generate for logging
      const newlyGenerated = [];
      const failedGenerations = [];
      let actionNeeded = { title, audio: "No", video: "No" };
      let hasActionNeeded = false;

      try {
        await nlm.openNotebookByIndex(i);
        logAction({ notebook: title, action: "open_notebook", status: "success" });

        // ── Scan existing artifact counts ──
        const counts = await nlm.getArtifactCounts();
        const summary = ARTIFACT_KEYS.filter((k) => counts[k] > 0)
          .map((k) => `${ARTIFACT_META[k].label}: ${counts[k]}`)
          .join(", ");
        console.log(`  Existing: ${summary || "none"}`);

        // Get shareable link
        let link = "";
        try {
          link = await nlm.getNotebookLink();
          console.log(`  Link: ${link}`);
        } catch (err) {
          console.warn(`  ⚠ Could not get link: ${err.message}`);
        }

        // Save scan data
        const row = { title, link };
        for (const key of ARTIFACT_KEYS) row[key] = counts[key] || 0;
        scanRows.push(row);

        // ── DUAL ARTIFACTS: audio & video (need 2 each) ──
        for (const key of DUAL_ARTIFACTS) {
          const count = counts[key] || 0;
          const label = ARTIFACT_META[key].label;

          if (count >= 2) {
            console.log(`  ⊘ ${label}: ${count} found — skipping`);
            continue;
          }

          if (count === 1) {
            // Can't determine which language — flag for manual review
            console.log(`  ⚠ ${label}: 1 found — can't determine language, flagging for review`);
            actionNeeded[key] = "Yes";
            hasActionNeeded = true;
            logAction({
              notebook: title,
              action: `review_${key}`,
              status: "warning",
              detail: `1 ${label} found — language unknown`,
            });
            continue;
          }

          // count === 0 → generate both English and Hindi
          console.log(`  → Generating: ${label} (English)...`);
          try {
            await nlm.generateArtifactWithOptions(key, { language: "English" });
            console.log(`    ✓ ${label} (English) triggered`);
            newlyGenerated.push(`${label} (EN)`);
            logAction({
              notebook: title,
              action: `generate_${key}_en`,
              status: "success",
            });
          } catch (err) {
            console.error(`    ✗ ${label} (English) failed: ${err.message}`);
            failedGenerations.push(`${label} (EN)`);
            await nlm.screenshot(`fail_${key}_en_${i}`);
            logAction({ notebook: title, action: `generate_${key}_en`, status: "error", detail: err.message });
            await nlm.closeDialogIfOpen();
          }

          await page.waitForTimeout(2000);

          console.log(`  → Generating: ${label} (हिन्दी)...`);
          try {
            await nlm.generateArtifactWithOptions(key, { language: "हिन्दी" });
            console.log(`    ✓ ${label} (हिन्दी) triggered`);
            newlyGenerated.push(`${label} (HI)`);
            logAction({
              notebook: title,
              action: `generate_${key}_hi`,
              status: "success",
            });
          } catch (err) {
            console.error(`    ✗ ${label} (हिन्दी) failed: ${err.message}`);
            failedGenerations.push(`${label} (HI)`);
            await nlm.screenshot(`fail_${key}_hi_${i}`);
            logAction({ notebook: title, action: `generate_${key}_hi`, status: "error", detail: err.message });
            await nlm.closeDialogIfOpen();
          }

          await page.waitForTimeout(2000);
        }

        // ── SINGLE ARTIFACTS: slideDeck, flashcards, mindMap, quiz, infographic ──
        for (const key of SINGLE_ARTIFACTS) {
          const count = counts[key] || 0;
          const label = ARTIFACT_META[key].label;

          if (count >= 1) {
            console.log(`  ⊘ ${label}: ${count} found — skipping`);
            continue;
          }

          console.log(`  → Generating: ${label}...`);
          try {
            await nlm.generateArtifact(key);
            console.log(`    ✓ ${label} triggered`);
            newlyGenerated.push(label);
            logAction({
              notebook: title,
              action: `generate_${key}`,
              status: "success",
              detail: `Triggered ${label}`,
            });
          } catch (err) {
            console.error(`    ✗ ${label} failed: ${err.message}`);
            failedGenerations.push(label);
            await nlm.screenshot(`fail_${key}_${i}`);
            logAction({
              notebook: title,
              action: `generate_${key}`,
              status: "error",
              detail: err.message,
            });
            await nlm.closeDialogIfOpen();
          }

          await page.waitForTimeout(2000);
        }

        // Track action-needed rows
        if (hasActionNeeded) {
          actionNeededRows.push(actionNeeded);
        }

        if (failedGenerations.length > 0) {
          console.error(`  ⚠ Failed: ${failedGenerations.join(", ")}`);
        }

        logAction({
          notebook: title,
          action: "notebook_done",
          status: failedGenerations.length > 0 ? "partial" : "success",
          detail: `Generated: ${newlyGenerated.join(", ") || "none"}${failedGenerations.length ? ` | Failed: ${failedGenerations.join(", ")}` : ""}`,
        });
      } catch (err) {
        console.error(`  Error on "${title}":`, err.message);
        logAction({ notebook: title, action: "notebook_done", status: "error", detail: err.message });
      }

      // Go back to home page for the next notebook
      await nlm.goBack();
      await page.waitForSelector(NotebookLMPage.SELECTORS.projectButton, { timeout: 15_000 });
    }

    // ── Write reports ──
    const genReportPath = writeGenScanReport(scanRows);
    console.log(`\nSaved scan results to ${genReportPath}`);

    if (actionNeededRows.length > 0) {
      writeActionNeededReport(actionNeededRows);
      console.log(`\n⚠ ${actionNeededRows.length} notebook(s) need manual audio/video review.`);
      console.table(actionNeededRows);
      console.log("Saved to output/action_needed.xlsx");
    } else {
      console.log("\n✓ No action needed — all audio/video either generated or already complete.");
    }

    logAction({
      notebook: "-",
      action: "generate_complete",
      status: "success",
      detail: `Processed ${titles.length} notebooks, ${actionNeededRows.length} need review`,
    });
  });

  // ────────────────────────────────────────────────
  // 3. GENERATE HINDI — set output language to Hindi, generate all artifacts once
  // ────────────────────────────────────────────────
  test("scan and generate artifacts (Hindi) @generate_hindi", async ({ page }) => {
    const nlm = new NotebookLMPage(page);
    const scanRows = [];

    // All artifact types — each generated once
    const ALL_ARTIFACTS = [...DUAL_ARTIFACTS, ...SINGLE_ARTIFACTS];

    // ── Open home page ──
    await nlm.goto();
    await expect(page).toHaveURL(/notebooklm/);
    await nlm.screenshot("gen_hindi_home_page");
    logAction({ notebook: "-", action: "open_home", status: "success" });

    // ── Collect all notebook titles ──
    let titles;
    try {
      titles = await nlm.listNotebooks();
    } catch (err) {
      logAction({ notebook: "-", action: "list_notebooks", status: "error", detail: err.message });
      await nlm.screenshot("list_error");
      throw err;
    }

    console.log(`Found ${titles.length} notebooks:`);
    titles.forEach((t, i) => console.log(`  [${i}] ${t}`));

    // ── Iterate through each notebook ──
    for (let i = 0; i < titles.length; i++) {
      const title = titles[i];
      console.log(`\n${"=".repeat(60)}`);
      console.log(`[${i + 1}/${titles.length}] Processing (Hindi): "${title}"`);

      const newlyGenerated = [];
      const failedGenerations = [];

      try {
        await nlm.openNotebookByIndex(i);
        logAction({ notebook: title, action: "open_notebook", status: "success" });

        // ── Set output language to Hindi via Settings ──
        try {
          await nlm.setOutputLanguage("हिन्दी");
          console.log("  ✓ Output language set to हिन्दी");
          logAction({ notebook: title, action: "set_language_hindi", status: "success" });
        } catch (err) {
          console.error(`  ✗ Failed to set output language: ${err.message}`);
          logAction({ notebook: title, action: "set_language_hindi", status: "error", detail: err.message });
          await nlm.screenshot(`fail_set_lang_hindi_${i}`);
          // Continue anyway — some artifacts may still work
        }

        // ── Scan existing artifact counts ──
        const counts = await nlm.getArtifactCounts();
        const summary = ARTIFACT_KEYS.filter((k) => counts[k] > 0)
          .map((k) => `${ARTIFACT_META[k].label}: ${counts[k]}`)
          .join(", ");
        console.log(`  Existing: ${summary || "none"}`);

        // Get shareable link
        let link = "";
        try {
          link = await nlm.getNotebookLink();
          console.log(`  Link: ${link}`);
        } catch (err) {
          console.warn(`  ⚠ Could not get link: ${err.message}`);
        }

        // Save scan data
        const row = { title, link };
        for (const key of ARTIFACT_KEYS) row[key] = counts[key] || 0;
        scanRows.push(row);

        // ── Generate all artifact types once ──
        for (const key of ALL_ARTIFACTS) {
          if (!GENERATE[key]) continue; // skip if disabled in config

          const count = counts[key] || 0;
          const label = ARTIFACT_META[key].label;

          if (count >= 1) {
            console.log(`  ⊘ ${label}: ${count} found — skipping`);
            continue;
          }

          console.log(`  → Generating: ${label}...`);
          try {
            await nlm.generateArtifact(key);
            console.log(`    ✓ ${label} triggered`);
            newlyGenerated.push(label);
            logAction({
              notebook: title,
              action: `generate_${key}_hindi`,
              status: "success",
              detail: `Triggered ${label}`,
            });
          } catch (err) {
            console.error(`    ✗ ${label} failed: ${err.message}`);
            failedGenerations.push(label);
            await nlm.screenshot(`fail_${key}_hindi_${i}`);
            logAction({
              notebook: title,
              action: `generate_${key}_hindi`,
              status: "error",
              detail: err.message,
            });
            await nlm.closeDialogIfOpen();
          }

          await page.waitForTimeout(2000);
        }

        if (failedGenerations.length > 0) {
          console.error(`  ⚠ Failed: ${failedGenerations.join(", ")}`);
        }

        logAction({
          notebook: title,
          action: "notebook_done",
          status: failedGenerations.length > 0 ? "partial" : "success",
          detail: `Generated (Hindi): ${newlyGenerated.join(", ") || "none"}${failedGenerations.length ? ` | Failed: ${failedGenerations.join(", ")}` : ""}`,
        });
      } catch (err) {
        console.error(`  Error on "${title}":`, err.message);
        logAction({ notebook: title, action: "notebook_done", status: "error", detail: err.message });
      }

      // Go back to home page for the next notebook
      await nlm.goBack();
      await page.waitForSelector(NotebookLMPage.SELECTORS.projectButton, { timeout: 15_000 });
    }

    // ── Write report ──
    const genReportPath = writeGenScanReport(scanRows);
    console.log(`\nSaved scan results to ${genReportPath}`);

    logAction({
      notebook: "-",
      action: "generate_hindi_complete",
      status: "success",
      detail: `Processed ${titles.length} notebooks (Hindi)`,
    });
  });
});
