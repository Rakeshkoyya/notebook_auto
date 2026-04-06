/**
 * Shared helpers available to every spec.
 */

/**
 * Wait helper — pauses for a given ms (use sparingly; prefer Playwright locators).
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { sleep };
