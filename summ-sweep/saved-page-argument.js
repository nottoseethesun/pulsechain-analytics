/**
 * The command-line argument of the saved pages of Summ's results, which
 * the Summ sweep's `--summ-results` and the page tool's files take.
 * @module summ-sweep/saved-page-argument
 *
 * What: each file named must be a file that exists, so a mistake is
 * refused as commander parses the arguments, naming the option or
 * argument, before any page is read.
 *
 * How: commander calls `savedPageArgument` once for each file a variadic
 * option or argument names, with the files named before it, and each is
 * checked by crypto-price-fetchers' `fileToReadArgument`
 * (`crypto-price-fetchers/lib/file-to-read`).
 *
 * Fit: `summ-sweep/command-line.js` and `summ-pages/pages-command.js`
 * declare their saved pages with it.
 */

import { fileToReadArgument } from "crypto-price-fetchers/lib/file-to-read";

/**
 * Reads one file of the saved pages: a file that exists.
 *
 * @param {string} value - The file's path
 * @param {string[]|undefined} previous - The files named before it
 * @returns {string[]} The files so far, this one last
 * @throws {InvalidArgumentError} When it is empty, or no file is at the
 *   path
 */
export function savedPageArgument(value, previous) {
  return [...(previous ?? []), fileToReadArgument(value)];
}
