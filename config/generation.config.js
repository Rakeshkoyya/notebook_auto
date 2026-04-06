/**
 * Generation configuration — global preferences for each artifact type.
 *
 * Toggle generation ON/OFF per type and set customization options.
 * The automation will use these values when opening customize dialogs.
 */

// ── Which artifact types to generate ──
// Set to true to generate, false to skip
const GENERATE = {
  audio: true,
  slideDeck: true,
  video: true,
  mindMap: true,
  flashcards: true,
  quiz: true,
  infographic: true,
  reports: false,
  dataTable: false,
};

// ── Customization options per artifact type ──
// These map to the dialog UI controls

const OPTIONS = {
  audio: {
    format: "Deep Dive",    // "Deep Dive" | "Brief" | "Critique" | "Debate"
    language: "English",    // Language dropdown value
    length: "Default",      // "Short" | "Default" | "Long"
    focus: "",              // Custom focus prompt (leave empty for none)
  },

  slideDeck: {
    format: "Detailed Deck", // "Detailed Deck" | "Presenter Slides"
    language: "English",
    length: "Default",       // "Short" | "Default"
    description: "",         // Custom description (leave empty for none)
  },

  flashcards: {
    numberOfCards: "More",                // "Fewer" | "Standard (Default)" | "More"
    difficulty: "Medium (Default)",      // "Easy" | "Medium (Default)" | "Hard"
    topic: "",                           // Custom topic (leave empty for none)
  },

  video: {
    format: "Explainer",     // "Explainer" | "Brief"
    visualStyle: "Anime",   // "Auto-select" | "Custom" | "Classic" | "Whiteboard" | "Kawaii" | "Anime" | "Watercolor" | "Retro print" | "Heritage" | "Paper-craft"
    focus: "",               // Custom focus prompt (leave empty for none)
  },

  // mindMap has no customize dialog — generates directly
  mindMap: {},

  quiz: {
    numberOfQuestions: "More",               // "Fewer" | "Standard (Default)" | "More"
    difficulty: "Medium (Default)",           // "Easy" | "Medium (Default)" | "Hard"
    topic: "",                                // Custom topic (leave empty for none)
  },

  infographic: {
    orientation: "Landscape",     // "Landscape" | "Portrait" | "Square"
    visualStyle: "Auto-select",  // "Auto-select" | "Sketch Note" | "Kawaii" | "Professional" | "Scientific" | "Anime" | "Clay" | "Editorial" | "Instructional" | "Bento Grid" | "Bricks"
    detail: "Detailed",          // "Concise" | "Standard" | "Detailed"
    description: "",             // Custom description (leave empty for none)
  },
  reports: {},
  dataTable: {},
};

// ── Artifact type metadata ──
// Maps our config keys to the UI aria-labels and customize button selectors
const ARTIFACT_META = {
  audio: {
    label: "Audio Overview",
    hasDialog: true,
  },
  slideDeck: {
    label: "Slide Deck",
    hasDialog: true,
  },
  video: {
    label: "Video Overview",
    hasDialog: true,
  },
  mindMap: {
    label: "Mind Map",
    hasDialog: false,
  },
  flashcards: {
    label: "Flashcards",
    hasDialog: true,
  },
  quiz: {
    label: "Quiz",
    hasDialog: true,
  },
  infographic: {
    label: "Infographic",
    hasDialog: true,
  },
  reports: {
    label: "Reports",
    hasDialog: false,
  },
  dataTable: {
    label: "Data Table",
    hasDialog: true,
  },
};

module.exports = { GENERATE, OPTIONS, ARTIFACT_META };
