#!/usr/bin/env node
/**
 * The entry point of the link tool, `npm run summ-link` in a clone, and
 * the command `pca-summ-link` installed from npm.
 * @module bin/end-user/summ-link
 *
 * What: reads a link to Summ's transactions page into the query it shows,
 * or writes the link of a query; `--help` gives the rest.
 *
 * How: it sets the run to end with its exit code, and no stack trace,
 * when the program reading its output closes the pipe, and stops while
 * the clone still holds one of the user's files
 * (`tools/migration/stop.js`). The command line is
 * `summ-link/link-command.js`'s, which reads its shipped defaults beside
 * its own files, in `summ-link/`, and the user's `config.json` in the
 * folder of the user's own files.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runSummLink } from "../../summ-link/link-command.js";
import { stoppedForFilesLeftInClone } from "../../tools/migration/stop.js";

endQuietlyWhenOutputCloses();
process.exitCode = stoppedForFilesLeftInClone(process.argv)
  ? 1
  : runSummLink(process.argv);
