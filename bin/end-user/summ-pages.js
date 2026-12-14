#!/usr/bin/env node
/**
 * The entry point of the tool for the saved pages of Summ's results,
 * `npm run summ-pages`.
 * @module bin/end-user/summ-pages
 *
 * What: checks, sums up, and copies into the Summ sweep's input folder,
 * the pages of Summ's results that Claude saved; `--help` gives the rest.
 *
 * How: the command line is `summ-pages/pages-command.js`'s, run in the
 * folder npm runs a script in, the repo's top, whose `summ-sweep/input/`
 * it copies into.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runSummPages } from "../../summ-pages/pages-command.js";

endQuietlyWhenOutputCloses();

process.exitCode = runSummPages(process.argv);
