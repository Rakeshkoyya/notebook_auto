/**
 * Page object for interacting with NotebookLM.
 *
 * SELECTORS: If the UI changes, update the static SELECTORS object below.
 */
const { ARTIFACT_META, OPTIONS } = require("../config/generation.config");

class NotebookLMPage {
  // ── Centralised selectors ──
  static SELECTORS = {
    // Home page
    projectGrid: 'project-grid',
    projectButton: 'project-grid > div > project-button',
    projectTitle: '.project-button-title',

    // Inside notebook — artifact library
    studioPanel: 'section.studio-panel studio-panel',
    artifactContainer: '.artifact-library-container',
    artifactNote: 'artifact-library-note',
    artifactItem: 'artifact-library-item',
    artifactTitle: '.artifact-title',
    artifactIcon: 'mat-icon.artifact-icon',

    // Create/generate buttons
    createButtonsContainer: '.create-artifact-buttons-container',
    createButton: 'basic-create-artifact-button div.create-artifact-button-container',
    createLabel: '.create-label-container',

    // Dialog selectors
    dialogContainer: '.dialog-container',
    dialogTitle: '.dialog-title-text, .dialog-title span',
    // Tile radio options (Audio format, Slide Deck format)
    tileRadio: '.tile-radio-button',
    tileLabel: '.tile-label',
    // Button toggle options (Length toggles)
    buttonToggle: '.mat-button-toggle',
    buttonToggleLabel: '.button-toggle-label',
    // Flashcard-style select buttons
    formSelectButtons: '.form-select-buttons',
    // Carousel radio options (Video visual style)
    carouselRadio: '.carousel-radio-button',
    carouselLabel: '.carousel-label-container span',
    // Generate button inside dialog
    dialogGenerate: 'mat-dialog-actions button',
    // Textarea inside dialog
    dialogTextarea: 'mat-dialog-content textarea',
    // Language dropdown (mat-select inside dialog)
    languageDropdown: 'mat-dialog-content mat-select',
    languageOption: 'mat-option',

    // Settings / Output Language dialog
    settingsButton: 'title-bar-settings button[aria-label="Settings"]',
    settingsMenuItem: '.mat-mdc-menu-item-text',
    settingsDialog: 'configure-user-settings',
    settingsLanguageDropdown: 'configure-user-settings mat-select',
    settingsSaveButton: 'configure-user-settings button.submit-button',
    settingsCloseButton: 'configure-user-settings button[aria-label="Close user settings"]',

    // Share dialog
    shareButton: 'share-button button[aria-label="Share notebook"]',
    shareDialog: 'sharing-dialog',
    shareAccessDropdown: 'mat-select.general-access-select-dropdown',
    shareCopyLinkBtn: 'button.copy-button-leading',
    shareCloseBtn: 'sharing-dialog button[aria-label="Close"]',
  };

  // Maps aria-description on artifact buttons → config key
  static ARIA_DESC_TO_KEY = {
    'Audio Overview': 'audio',
    'Slides': 'slideDeck',
    'Video Overview': 'video',
    'Video': 'video',
  };

  // Maps mat-icon text content → config key
  // Primary detection method for completed artifacts (aria-description can be generic like "Artifact")
  static ICON_TO_KEY = {
    'audio_magic_eraser': 'audio',
    'slides_add_on': 'slideDeck',
    'slideshow': 'slideDeck',
    'subscriptions': 'video',
    'smart_display': 'video',
    'cards_star': 'flashcards',
    'flowchart': 'mindMap',
    'hub': 'mindMap',
    'quiz': 'quiz',
    'stacked_bar_chart': 'infographic',
    'bar_chart': 'infographic',
  };

  /**
   * @param {import('playwright').Page} page
   */
  constructor(page) {
    this.page = page;
    this.baseURL = process.env.NOTEBOOKLM_URL || "https://notebooklm.google.com/";
  }

  /** Navigate to NotebookLM home */
  async goto() {
    await this.page.goto(this.baseURL, { waitUntil: "networkidle" });
  }

  /**
   * Get list of visible notebook titles on the home page.
   * @returns {Promise<string[]>}
   */
  async listNotebooks() {
    const sel = NotebookLMPage.SELECTORS;
    await this.page.waitForSelector(sel.projectButton, { timeout: 15_000 });

    const buttons = this.page.locator(sel.projectButton);
    const count = await buttons.count();

    const titles = [];
    for (let i = 0; i < count; i++) {
      const titleEl = buttons.nth(i).locator(sel.projectTitle).first();
      let text;
      if ((await titleEl.count()) > 0) {
        text = (await titleEl.textContent())?.trim();
      } else {
        text = (await buttons.nth(i).textContent())?.trim();
      }
      if (text) titles.push(text);
    }
    return titles;
  }

  /**
   * Open an existing notebook by its title.
   * @param {string} name - notebook title text
   */
  /**
   * Open a notebook by its index (0-based).
   * @param {number} index
   */
  async openNotebookByIndex(index) {
    const sel = NotebookLMPage.SELECTORS;
    const btn = this.page.locator(sel.projectButton).nth(index);
    await btn.click();
    await this.page.waitForLoadState("networkidle");
  }

  /**
   * Open an existing notebook by its title.
   * @param {string} name - notebook title text
   */
  async openNotebook(name) {
    const sel = NotebookLMPage.SELECTORS;
    const card = this.page
      .locator(sel.projectButton)
      .filter({ hasText: name })
      .first();

    await card.click();
    await this.page.waitForLoadState("networkidle");
  }

  /**
   * Check whether content has already been generated inside the current notebook.
   * Waits for the studio panel to load, then looks for artifact items.
   * @returns {Promise<{ generated: boolean, items: string[] }>}
   */
  async checkContentGenerated() {
    const sel = NotebookLMPage.SELECTORS;

    // Wait for the studio panel / artifact container to appear
    try {
      await this.page.waitForSelector(sel.artifactContainer, { timeout: 10_000 });
    } catch {
      return { generated: false, items: [] };
    }

    // Extra wait for content to render inside the container
    await this.page.waitForTimeout(3000);

    // If the container has the "empty" class, no content was generated
    const emptyContainer = this.page.locator('.artifact-library-container-empty');
    if ((await emptyContainer.count()) > 0) {
      return { generated: false, items: [] };
    }

    // Collect titles from notes and items
    const notes = this.page.locator(sel.artifactNote);
    const items = this.page.locator(sel.artifactItem);
    const allArtifacts = this.page.locator(`${sel.artifactNote}, ${sel.artifactItem}`);
    const count = await allArtifacts.count();

    const titles = [];
    for (let i = 0; i < count; i++) {
      const titleEl = allArtifacts.nth(i).locator(sel.artifactTitle).first();
      if ((await titleEl.count()) > 0) {
        const text = (await titleEl.textContent())?.trim();
        if (text) titles.push(text);
      }
    }

    return { generated: count > 0, items: titles };
  }

  /**
   * Get per-type artifact statuses: which types are already generated or currently generating.
   * Reads the artifact library and classifies each item by type and state.
   *
   * @returns {Promise<Record<string, 'generated' | 'generating'>>}
   *   e.g. { audio: 'generated', slideDeck: 'generating', flashcards: 'generated' }
   */
  async getArtifactStatuses() {
    const sel = NotebookLMPage.SELECTORS;
    const statuses = {};

    try {
      await this.page.waitForSelector(sel.artifactContainer, { timeout: 10_000 });
    } catch {
      return statuses;
    }
    await this.page.waitForTimeout(2000);

    // Empty container → nothing generated
    const emptyContainer = this.page.locator('.artifact-library-container-empty');
    if ((await emptyContainer.count()) > 0) return statuses;

    // ── Process artifact-library-item elements ──
    const items = this.page.locator(sel.artifactItem);
    const itemCount = await items.count();

    for (let i = 0; i < itemCount; i++) {
      const item = items.nth(i);

      // Detect shimmer class → currently generating
      const itemButton = item.locator('.artifact-item-button').first();
      const isGenerating = await itemButton.evaluate((el) =>
        [...el.classList].some((c) => c.startsWith('shimmer-'))
      );

      // Read identifiers
      const ariaDesc = (await item.locator('button.artifact-stretched-button').getAttribute('aria-description')) || '';
      const iconText = (await item.locator(sel.artifactIcon).first().textContent()) || '';
      const titleText = (await item.locator(sel.artifactTitle).first().textContent()) || '';

      let key = null;

      if (isGenerating) {
        // Title is like "Generating Audio Overview..." or "Generating Slide Deck..."
        // Match against known labels from ARTIFACT_META
        for (const [k, meta] of Object.entries(ARTIFACT_META)) {
          if (titleText.includes(meta.label)) {
            key = k;
            break;
          }
        }
        // Fallback: also check "Slide" for slideDeck since title says "Slide Deck"
        if (!key && titleText.includes('Slide')) key = 'slideDeck';
      } else {
        // For completed items: prefer icon (most reliable), then aria-description
        key = NotebookLMPage.ICON_TO_KEY[iconText.trim()];
        if (!key) key = NotebookLMPage.ARIA_DESC_TO_KEY[ariaDesc.trim()];
      }

      if (key && !statuses[key]) {
        // Don't overwrite 'generated' with 'generating' if we already found a completed one
        statuses[key] = isGenerating ? 'generating' : 'generated';
      }
    }

    // ── Process artifact-library-note elements (mind maps, etc.) ──
    const notes = this.page.locator(sel.artifactNote);
    const noteCount = await notes.count();

    for (let i = 0; i < noteCount; i++) {
      const note = notes.nth(i);
      const iconText = (await note.locator(sel.artifactIcon).first().textContent()) || '';
      const key = NotebookLMPage.ICON_TO_KEY[iconText.trim()];
      if (key && !statuses[key]) {
        statuses[key] = 'generated';
      }
    }

    return statuses;
  }

  /**
   * Count the number of generated artifacts per type in the current notebook.
   * Unlike getArtifactStatuses (which stores only first occurrence), this counts all.
   * @returns {Promise<Record<string, number>>}
   *   e.g. { audio: 1, slideDeck: 2, video: 0, mindMap: 1, flashcards: 0, quiz: 0 }
   */
  async getArtifactCounts() {
    const sel = NotebookLMPage.SELECTORS;
    // Initialise all known types to 0
    const counts = {};
    for (const key of Object.keys(ARTIFACT_META)) {
      counts[key] = 0;
    }

    try {
      await this.page.waitForSelector(sel.artifactContainer, { timeout: 10_000 });
    } catch {
      return counts;
    }
    await this.page.waitForTimeout(2000);

    const emptyContainer = this.page.locator('.artifact-library-container-empty');
    if ((await emptyContainer.count()) > 0) return counts;

    // Count artifact-library-item elements
    const items = this.page.locator(sel.artifactItem);
    const itemCount = await items.count();

    for (let i = 0; i < itemCount; i++) {
      const item = items.nth(i);
      const ariaDesc = (await item.locator('button.artifact-stretched-button').getAttribute('aria-description')) || '';
      const iconText = (await item.locator(sel.artifactIcon).first().textContent()) || '';

      let key = NotebookLMPage.ICON_TO_KEY[iconText.trim()];
      if (!key) key = NotebookLMPage.ARIA_DESC_TO_KEY[ariaDesc.trim()];
      if (key) counts[key] = (counts[key] || 0) + 1;
    }

    // Count artifact-library-note elements (mind maps, etc.)
    const notes = this.page.locator(sel.artifactNote);
    const noteCount = await notes.count();

    for (let i = 0; i < noteCount; i++) {
      const note = notes.nth(i);
      const iconText = (await note.locator(sel.artifactIcon).first().textContent()) || '';
      const key = NotebookLMPage.ICON_TO_KEY[iconText.trim()];
      if (key) counts[key] = (counts[key] || 0) + 1;
    }

    return counts;
  }

  /**
   * Get the list of available generation buttons in the current notebook.
   * @returns {Promise<string[]>} array of aria-label values
   */
  async listAvailableGenerations() {
    const sel = NotebookLMPage.SELECTORS;
    try {
      await this.page.waitForSelector(sel.createButtonsContainer, { timeout: 10_000 });
    } catch {
      return [];
    }
    const buttons = this.page.locator(sel.createButton);
    const count = await buttons.count();
    const labels = [];
    for (let i = 0; i < count; i++) {
      const label = await buttons.nth(i).getAttribute("aria-label");
      if (label) labels.push(label.trim());
    }
    return labels;
  }

  // ── Generation methods ──

  /**
   * Ensure the create-artifact buttons area is visible and scrolled into view.
   * Must be called before clicking any customize/edit button.
   */
  async _ensureCreateButtonsVisible() {
    const sel = NotebookLMPage.SELECTORS;
    await this.page.waitForSelector(sel.createButtonsContainer, { timeout: 15_000 });
    await this.page.locator(sel.createButtonsContainer).scrollIntoViewIfNeeded();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Click the customize (edit/pencil) button for an artifact type.
   * Scrolls the parent create-button into view and hovers to reveal the edit icon.
   * @param {object} meta - ARTIFACT_META entry
   */
  async _openCustomizeDialog(meta) {
    await this._ensureCreateButtonsVisible();

    const sel = NotebookLMPage.SELECTORS;

    // Click the main create button — it opens the dialog directly
    let btn = this.page
      .locator(`${sel.createButton}[aria-label="${meta.label}"]`);

    if ((await btn.count()) === 0) {
      // Fallback: find by label text inside the button
      btn = this.page
        .locator(sel.createButton)
        .filter({ has: this.page.locator(sel.createLabel, { hasText: meta.label }) })
        .first();
    }

    await btn.scrollIntoViewIfNeeded();
    await btn.click();

    // Wait for dialog to appear
    await this.page.waitForSelector(NotebookLMPage.SELECTORS.dialogContainer, {
      timeout: 10_000,
    });
    await this.page.waitForTimeout(1000);
  }

  /**
   * Click the main create button for a no-dialog artifact type (e.g. mindMap).
   * @param {object} meta - ARTIFACT_META entry
   */
  async _clickCreateButton(meta) {
    await this._ensureCreateButtonsVisible();

    const sel = NotebookLMPage.SELECTORS;
    // Try matching by aria-label on the container div
    let btn = this.page
      .locator(`${sel.createButton}[aria-label="${meta.label}"]`);

    if ((await btn.count()) === 0) {
      // Fallback: find the create button by its label text
      btn = this.page
        .locator(sel.createButton)
        .filter({ has: this.page.locator(sel.createLabel, { hasText: meta.label }) })
        .first();
    }

    await btn.scrollIntoViewIfNeeded();
    await btn.click();
  }

  /**
   * Generate an artifact by config key (e.g. "audio", "slideDeck", "mindMap").
   * For types with a customize dialog, opens the dialog, applies options, clicks Generate.
   * For types without a dialog, clicks the main button directly.
   *
   * @param {string} artifactKey - key from ARTIFACT_META (e.g. "audio", "video")
   */
  async generateArtifact(artifactKey) {
    const meta = ARTIFACT_META[artifactKey];
    if (!meta) throw new Error(`Unknown artifact key: ${artifactKey}`);

    if (meta.hasDialog) {
      await this._openCustomizeDialog(meta);

      // Apply options from config
      await this._applyDialogOptions(artifactKey);

      // Click the Generate button inside the dialog
      const genBtn = this.page
        .locator(NotebookLMPage.SELECTORS.dialogGenerate)
        .filter({ hasText: "Generate" });
      await genBtn.waitFor({ state: 'visible', timeout: 5_000 });
      await genBtn.click();
    } else {
      await this._clickCreateButton(meta);
    }

    // Wait for generation to start
    await this.page.waitForTimeout(3000);
  }

  /**
   * Generate an artifact with custom option overrides.
   * Merges overrides on top of the default OPTIONS for that artifact type.
   *
   * @param {string} artifactKey - key from ARTIFACT_META
   * @param {Record<string, string>} overrides - option overrides (e.g. { language: "हिन्दी" })
   */
  async generateArtifactWithOptions(artifactKey, overrides = {}) {
    const meta = ARTIFACT_META[artifactKey];
    if (!meta) throw new Error(`Unknown artifact key: ${artifactKey}`);

    if (meta.hasDialog) {
      await this._openCustomizeDialog(meta);

      // Merge default options with overrides
      const mergedOpts = { ...(OPTIONS[artifactKey] || {}), ...overrides };
      await this._applyDialogOptionsFromObj(artifactKey, mergedOpts);

      const genBtn = this.page
        .locator(NotebookLMPage.SELECTORS.dialogGenerate)
        .filter({ hasText: "Generate" });
      await genBtn.waitFor({ state: 'visible', timeout: 5_000 });
      await genBtn.click();
    } else {
      await this._clickCreateButton(meta);
    }

    await this.page.waitForTimeout(3000);
  }

  /**
   * Apply customization options inside an open dialog based on config.
   * @param {string} artifactKey
   */
  async _applyDialogOptions(artifactKey) {
    const opts = OPTIONS[artifactKey];
    if (!opts) return;
    await this._applyDialogOptionsFromObj(artifactKey, opts);
  }

  /**
   * Apply customization options from a provided options object.
   * @param {string} artifactKey
   * @param {Record<string, string>} opts
   */
  async _applyDialogOptionsFromObj(artifactKey, opts) {
    if (!opts) return;

    switch (artifactKey) {
      case "audio":
        await this._selectTileRadio(opts.format);
        if (opts.language) await this._selectLanguage(opts.language);
        await this._selectButtonToggle(opts.length);
        if (opts.focus) await this._fillDialogTextarea(opts.focus);
        break;

      case "slideDeck":
        await this._selectTileRadio(opts.format);
        if (opts.language) await this._selectLanguage(opts.language);
        await this._selectButtonToggle(opts.length);
        if (opts.description) await this._fillDialogTextarea(opts.description);
        break;

      case "video":
        await this._selectTileRadio(opts.format);
        await this._selectCarouselRadio(opts.visualStyle);
        if (opts.language) await this._selectLanguage(opts.language);
        if (opts.focus) await this._fillDialogTextarea(opts.focus);
        break;

      case "flashcards":
        await this._selectFlashcardOption("Number of Cards", opts.numberOfCards);
        await this._selectFlashcardOption("Level of Difficulty", opts.difficulty);
        if (opts.topic) await this._fillDialogTextarea(opts.topic);
        break;

      case "quiz":
        await this._selectFlashcardOption("Number of Questions", opts.numberOfQuestions);
        await this._selectFlashcardOption("Level of Difficulty", opts.difficulty);
        if (opts.topic) await this._fillDialogTextarea(opts.topic);
        break;

      case "infographic":
        await this._selectButtonToggle(opts.orientation);
        await this._selectCarouselRadio(opts.visualStyle);
        await this._selectButtonToggle(opts.detail);
        if (opts.description) await this._fillDialogTextarea(opts.description);
        break;

      default:
        break;
    }
  }

  /**
   * Select a tile-style radio option by its label text.
   * Used by Audio Overview (format) and Slide Deck (format).
   */
  async _selectTileRadio(labelText) {
    if (!labelText) return;
    const sel = NotebookLMPage.SELECTORS;
    const tile = this.page
      .locator(sel.tileRadio)
      .filter({ has: this.page.locator(sel.tileLabel, { hasText: labelText }) })
      .first();
    if ((await tile.count()) > 0) {
      // Only click if not already selected
      const isChecked = await tile.evaluate((el) =>
        el.classList.contains("mat-mdc-radio-checked")
      );
      if (!isChecked) await tile.click();
    }
  }

  /**
   * Select a carousel-style radio option by its label text.
   * Used by Video Overview (visual style: "Auto-select", "Classic", "Whiteboard", etc.).
   */
  async _selectCarouselRadio(labelText) {
    if (!labelText) return;
    const sel = NotebookLMPage.SELECTORS;
    const item = this.page
      .locator(sel.carouselRadio)
      .filter({ has: this.page.locator(sel.carouselLabel, { hasText: labelText }) })
      .first();
    if ((await item.count()) > 0) {
      const isChecked = await item.evaluate((el) =>
        el.classList.contains("mat-mdc-radio-checked")
      );
      if (!isChecked) await item.click();
    }
  }

  /**
   * Select a button-toggle option by its label text (e.g. "Short", "Default", "Long").
   * Used by Audio Overview (length) and Slide Deck (length).
   */
  async _selectButtonToggle(labelText) {
    if (!labelText) return;
    const sel = NotebookLMPage.SELECTORS;
    const toggle = this.page
      .locator(sel.buttonToggle)
      .filter({ has: this.page.locator(sel.buttonToggleLabel, { hasText: labelText }) })
      .first();
    if ((await toggle.count()) > 0) {
      const isChecked = await toggle.evaluate((el) =>
        el.classList.contains("mat-button-toggle-checked")
      );
      if (!isChecked) await toggle.locator("button").click();
    }
  }

  /**
   * Select a flashcard-style button option by section heading and option label.
   * Flashcard dialogs use stroked (unselected) and flat (selected) buttons.
   * @param {string} sectionHeading - e.g. "Number of Cards"
   * @param {string} optionLabel - e.g. "Standard (Default)"
   */
  async _selectFlashcardOption(sectionHeading, optionLabel) {
    if (!optionLabel) return;
    // Find the column with the matching heading
    const column = this.page
      .locator(".column")
      .filter({ has: this.page.locator("h2", { hasText: sectionHeading }) })
      .first();

    if ((await column.count()) === 0) return;

    // Check if desired option is already selected (mat-flat-button with aria-pressed="true")
    const selectedBtn = column.locator('button[aria-pressed="true"]');
    if ((await selectedBtn.count()) > 0) {
      const selectedText = (await selectedBtn.textContent())?.trim();
      if (selectedText && selectedText.includes(optionLabel)) return; // already selected
    }

    // Click the unselected button matching our option
    const targetBtn = column
      .locator("button")
      .filter({ hasText: optionLabel })
      .first();
    if ((await targetBtn.count()) > 0) {
      await targetBtn.click();
    }
  }

  /**
   * Select a language from the dropdown inside an open dialog.
   * Opens the mat-select, waits for the overlay, then clicks the matching option.
   * @param {string} language - e.g. "English", "हिन्दी"
   */
  async _selectLanguage(language) {
    if (!language) return;
    const sel = NotebookLMPage.SELECTORS;

    const dropdown = this.page.locator(sel.languageDropdown).first();
    if ((await dropdown.count()) === 0) return;

    // Open the dropdown
    await dropdown.click();
    await this.page.waitForTimeout(500);

    // Select the option from the overlay panel
    const option = this.page
      .locator(sel.languageOption)
      .filter({ hasText: language })
      .first();
    if ((await option.count()) > 0) {
      await option.click();
    }
    await this.page.waitForTimeout(300);
  }

  /**
   * Fill the first textarea in the open dialog with text.
   */
  async _fillDialogTextarea(text) {
    if (!text) return;
    const textarea = this.page.locator(NotebookLMPage.SELECTORS.dialogTextarea).first();
    if ((await textarea.count()) > 0) {
      await textarea.fill(text);
    }
  }

  /**
   * Open the Share dialog, set access to "Anyone with the link",
   * click "Copy link", read clipboard, close dialog.
   * @returns {Promise<string>} the copied notebook link
   */
  async getNotebookLink() {
    const sel = NotebookLMPage.SELECTORS;

    // Click the share button
    const shareBtn = this.page.locator(sel.shareButton);
    await shareBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await shareBtn.click();

    // Wait for sharing dialog
    await this.page.waitForSelector(sel.shareDialog, { timeout: 10_000 });
    await this.page.waitForTimeout(1000);

    // Change Notebook Access to "Anyone with a link" if not already set
    const accessDropdown = this.page.locator(sel.shareAccessDropdown);
    if ((await accessDropdown.count()) > 0) {
      const currentValue = (await accessDropdown.textContent())?.trim();
      if (!currentValue?.includes('Anyone with a link')) {
        await accessDropdown.click();
        await this.page.waitForTimeout(500);
        const anyoneOption = this.page
          .locator('mat-option .mdc-list-item__primary-text')
          .filter({ hasText: 'Anyone with a link' })
          .first();
        if ((await anyoneOption.count()) > 0) {
          await anyoneOption.click();
          await this.page.waitForTimeout(1000);
        }
      }
    }

    // Dismiss any lingering overlay by pressing Escape
    await this.page.keyboard.press('Escape');
    await this.page.waitForTimeout(500);

    // Re-open share dialog if Escape closed it
    const dialogStillOpen = this.page.locator(sel.shareDialog);
    if ((await dialogStillOpen.count()) === 0) {
      await shareBtn.click();
      await this.page.waitForSelector(sel.shareDialog, { timeout: 10_000 });
      await this.page.waitForTimeout(1000);
    }

    // Grant clipboard permission and click "Copy link"
    await this.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const copyBtn = this.page.locator(sel.shareCopyLinkBtn);
    await copyBtn.waitFor({ state: 'visible', timeout: 5_000 });
    await copyBtn.click();
    await this.page.waitForTimeout(500);

    // Read link from clipboard
    const link = await this.page.evaluate(() => navigator.clipboard.readText());

    // Close the share dialog
    const closeBtn = this.page.locator(sel.shareCloseBtn);
    if ((await closeBtn.count()) > 0) {
      await closeBtn.click();
      await this.page.waitForTimeout(500);
    }

    return link || '';
  }

  /**
   * Set the notebook output language via Settings → Output Language.
   * Clicks the settings gear, selects "Output Language", picks the language
   * from the dropdown, and clicks Save.
   * @param {string} language - e.g. "हिन्दी", "English"
   */
  async setOutputLanguage(language) {
    const sel = NotebookLMPage.SELECTORS;

    // Click the settings button
    const settingsBtn = this.page.locator(sel.settingsButton);
    await settingsBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await settingsBtn.click();
    await this.page.waitForTimeout(500);

    // Click "Output Language" menu item
    const menuItem = this.page
      .locator(sel.settingsMenuItem)
      .filter({ hasText: 'Output Language' })
      .first();
    await menuItem.waitFor({ state: 'visible', timeout: 5_000 });
    await menuItem.click();

    // Wait for configure-user-settings dialog
    await this.page.waitForSelector(sel.settingsDialog, { timeout: 10_000 });
    await this.page.waitForTimeout(1000);

    // Open the language dropdown
    const dropdown = this.page.locator(sel.settingsLanguageDropdown).first();
    await dropdown.click();
    await this.page.waitForTimeout(500);

    // Select the desired language from the overlay
    const option = this.page
      .locator('mat-option')
      .filter({ hasText: language })
      .first();
    await option.waitFor({ state: 'visible', timeout: 5_000 });
    await option.click();
    await this.page.waitForTimeout(300);

    // Click Save
    const saveBtn = this.page.locator(sel.settingsSaveButton);
    await saveBtn.waitFor({ state: 'visible', timeout: 5_000 });
    await saveBtn.click();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Check if a dialog is currently open and close it.
   */
  async closeDialogIfOpen() {
    const closeBtn = this.page.locator(
      'button[aria-label="Close dialog"], button[mat-dialog-close]'
    ).first();
    if ((await closeBtn.count()) > 0) {
      await closeBtn.click();
      await this.page.waitForTimeout(500);
    }
  }

  /** Navigate back to the home / notebooks list */
  async goBack() {
    await this.page.goto(this.baseURL, { waitUntil: "networkidle" });
  }

  /** Take a timestamped screenshot and return the path */
  async screenshot(label = "screenshot") {
    const fs = require("fs");
    const dir = "./output";
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const filePath = `${dir}/${label}_${ts}.png`;
    await this.page.screenshot({ path: filePath, fullPage: true });
    return filePath;
  }
}

module.exports = { NotebookLMPage };
