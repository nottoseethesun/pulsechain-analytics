#!/usr/bin/env node
/**
 * The entry point of the tool for the saved pages of Summ's results,
 * `npm run summ-pages` in a clone, and the command `pca-summ-pages`
 * installed from npm.
 * @module bin/end-user/summ-pages
 *
 * What: checks, sums up, and copies into the Summ sweep's input folder,
 * the pages of Summ's results that Claude saved; `--help` gives the rest.
 *
 * How: the command line is `summ-pages/pages-command.js`'s, run in the
 * folder it is typed in, whose `summ-sweep/input/` it copies into: the
 * repo's top folder, where npm runs a script. It reads no file of the
 * user's settings or keys, so it does not stop while the clone holds one.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runSummPages } from "../../summ-pages/pages-command.js";

endQuietlyWhenOutputCloses();

process.exitCode = runSummPages(process.argv);
