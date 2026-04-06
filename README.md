# NotebookLM Automation

Playwright-based automation for [Google NotebookLM](https://notebooklm.google.com/) — automatically scans all your notebooks, generates missing artifacts (audio, video, slides, flashcards, mind maps, quizzes, infographics), and logs everything to Excel spreadsheets.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation (Fresh Windows Setup)](#installation-fresh-windows-setup)
3. [Project Configuration](#project-configuration)
4. [Authentication (One-Time)](#authentication-one-time)
5. [Running the Automation](#running-the-automation)
6. [Available Commands](#available-commands)
7. [Generation Config](#generation-config)
8. [Project Structure](#project-structure)
9. [Output Files](#output-files)
10. [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Tool       | Version  | Purpose                                |
|------------|----------|----------------------------------------|
| **Node.js** | >= 18.x  | JavaScript runtime                     |
| **npm**     | >= 9.x   | Package manager (comes with Node.js)   |
| **Git**     | >= 2.x   | Version control                        |
| **Google Chrome** | Latest | Playwright uses your Chrome installation |

> **Note:** You need a Google account that has access to [NotebookLM](https://notebooklm.google.com/) with existing notebooks.

---

## Installation (Fresh Windows Setup)

### Step 1: Install Node.js

1. Download the **LTS** installer from [https://nodejs.org/](https://nodejs.org/)
2. Run the installer — accept all defaults (this also installs npm)
3. Verify installation by opening a **new** PowerShell/Command Prompt:
   ```powershell
   node --version
   # Should show v18.x or higher
   
   npm --version
   # Should show 9.x or higher
   ```

### Step 2: Install Git (if not already installed)

1. Download from [https://git-scm.com/download/win](https://git-scm.com/download/win)
2. Run the installer — accept all defaults
3. Verify:
   ```powershell
   git --version
   ```

### Step 3: Clone the Repository

```powershell
git clone https://github.com/<your-username>/notebooklm_auto.git
cd notebooklm_auto
```

### Step 4: Install Dependencies

```powershell
npm install
```

This installs:
- `@playwright/test` — browser automation framework
- `playwright` — browser binaries
- `xlsx` — Excel file reading/writing
- `dotenv` — environment variable loading

### Step 5: Install Playwright Browsers

```powershell
npx playwright install chromium
```

> This downloads the Chromium browser binary that Playwright uses. It only needs to be done once.

### Step 6: Create Environment File

Create a `.env` file in the project root:

```powershell
# PowerShell
New-Item -Path .env -ItemType File
```

Add this content to `.env`:

```env
NOTEBOOKLM_URL=https://notebooklm.google.com/
HEADLESS=false
```

| Variable          | Default                              | Description                          |
|-------------------|--------------------------------------|--------------------------------------|
| `NOTEBOOKLM_URL`  | `https://notebooklm.google.com/`     | NotebookLM home URL                  |
| `HEADLESS`         | `false`                              | Set to `true` to run without browser UI |

---

## Authentication (One-Time)

The automation needs your Google login session. This step opens a real browser where you log in manually, then saves the session cookies.

```powershell
npm run auth
```

**What happens:**
1. A Chrome window opens and navigates to NotebookLM
2. **Log in to your Google account manually** in that browser window
3. Wait until you see the NotebookLM home page with your notebooks
4. In the **Playwright Inspector** popup window, click the **"Resume"** button (▶)
5. The session is saved to `auth/session.json`

> **Re-run `npm run auth`** whenever your session expires (you'll see login redirects or errors).

---

## Running the Automation

### Scan All Notebooks (read-only)

Scans every notebook and counts existing artifacts. No generation happens.

```powershell
npm run scan
```

### Generate Missing Artifacts

Scans all notebooks, then generates any missing artifacts based on your config:

```powershell
npm run generate
```

**Generation logic:**
- **Audio & Video**: Needs 2 per notebook (English + Hindi). If 0 exist, generates both. If 1 exists, flags it for manual review.
- **Slides, Flashcards, Mind Map, Quiz, Infographic**: Needs 1 per notebook. Generates if missing.
- **Hindi notebooks** (title contains "hindi") are skipped.

### Run Everything

```powershell
npm run start
```

---

## Available Commands

| Command                 | Description                                           |
|-------------------------|-------------------------------------------------------|
| `npm run auth`          | Open browser to log in & save Google session           |
| `npm run scan`          | Scan all notebooks, write artifact counts to Excel     |
| `npm run generate`      | Scan + generate missing artifacts for all notebooks    |
| `npm run generate_hindi`| Generate artifacts for Hindi notebooks only            |
| `npm run start`         | Run full workflow (headed browser)                     |
| `npm run start:debug`   | Run with Playwright Inspector open for debugging       |
| `npm run test`          | Run workflow headless (no visible browser)              |

---

## Generation Config

Edit [`config/generation.config.js`](config/generation.config.js) to control which artifact types to generate and their options.

### Toggle Artifact Types

```js
const GENERATE = {
  audio: true,        // Audio Overview
  slideDeck: true,    // Slide Deck
  video: true,        // Video Overview
  mindMap: true,      // Mind Map
  flashcards: true,   // Flashcards
  quiz: true,         // Quiz
  infographic: true,  // Infographic
  reports: false,     // Reports (disabled)
  dataTable: false,   // Data Table (disabled)
};
```

### Customize Options

Each artifact type has customizable options — format, language, length, visual style, etc. See the `OPTIONS` object in the config file for all available values.

---

## Project Structure

```
notebooklm_auto/
├── config/
│   └── generation.config.js   # What to generate & customization options
├── pages/
│   └── notebooklm.page.js     # Page Object Model — all UI interactions
├── tests/
│   ├── auth.setup.js           # One-time Google auth setup
│   └── workflow.spec.js        # Main scan & generate workflows
├── utils/
│   ├── action_needed_report.js # Flags notebooks needing manual review
│   ├── gen_scan_report.js      # Timestamped scan report writer
│   ├── helpers.js              # Shared utility functions
│   ├── scan_reports.js         # Scan report read/write
│   └── sheet.js                # Workflow action logger (xlsx)
├── auth/                       # Session data (git-ignored)
│   ├── session.json            # Saved login cookies
│   └── chrome-profile/         # Persistent Chrome profile
├── output/                     # Generated reports (git-ignored)
│   ├── workflow_log.xlsx       # Action-by-action log
│   ├── gen_scan_report_*.xlsx  # Artifact count snapshots
│   └── action_needed.xlsx      # Notebooks flagged for review
├── .env                        # Environment variables (git-ignored)
├── .gitignore
├── package.json
├── playwright.config.js
└── README.md
```

---

## Output Files

All output files are written to the `output/` directory:

| File                          | Description                                              |
|-------------------------------|----------------------------------------------------------|
| `workflow_log.xlsx`           | Every action logged with timestamp, notebook, status     |
| `gen_scan_report_<timestamp>.xlsx` | Per-notebook artifact counts (new file each run)   |
| `action_needed.xlsx`          | Notebooks where audio/video has exactly 1 (needs review) |

---

## Troubleshooting

### "Session expired" / Login redirects

```powershell
npm run auth
```
Re-authenticate by logging in again.

### "Browser not found" / Chromium errors

```powershell
npx playwright install chromium
```

### "Cannot find module" errors

```powershell
npm install
```

### Playwright times out

- Increase timeouts in `playwright.config.js` (`timeout`, `actionTimeout`, `navigationTimeout`)
- Check your internet connection
- Try running in headed mode (`HEADLESS=false` in `.env`)

### Google blocks sign-in

The auth setup uses a persistent Chrome profile with `--disable-blink-features=AutomationControlled` to avoid detection. If Google still blocks:
1. Delete the `auth/chrome-profile/` folder
2. Run `npm run auth` again
3. Complete any CAPTCHA / verification Google shows

### NotebookLM UI changed

If buttons or dialogs have changed, update the selectors in [`pages/notebooklm.page.js`](pages/notebooklm.page.js) — all selectors are centralized in the `static SELECTORS` object at the top of the file.

---

## License

ISC
  },

  // mindMap has no customize dialog — generates directly
  mindMap: {},

  // TODO: add once HTML is provided
  quiz: {
-more 
-medium
  },

  infographic: {
    -english
    orien - landsacpe
    visul- auto
    level - detailed
  },
};
