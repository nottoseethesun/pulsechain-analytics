#!/usr/bin/env node
/**
 * The entry point of the sweep of a wallet against Summ,
 * `npm run summ-sweep` in a clone, and the command `pca-summ-sweep`
 * installed from npm.
 * @module bin/end-user/summ-sweep
 *
 * What: sweeps a wallet's history on PulseChain against the pages of
 * Summ's results Claude saved, and writes the rows Summ lacks and a report
 * of what to fix; `--help` gives the rest.
 *
 * How: it sets the run to end with its exit code, and no stack trace,
 * when the program reading its output closes the pipe, and stops while
 * the clone still holds one of the user's files
 * (`tools/migration/stop.js`). The command line is
 * `summ-sweep/command-line.js`'s, which reads the shipped defaults from
 * the repo's top folder, or that of the package installed from npm, and
 * the user's settings from the folder of the user's own files, and each
 * path it is given from the folder it runs in.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runSummSweep } from "../../summ-sweep/command-line.js";
import { stoppedForFilesLeftInClone } from "../../tools/migration/stop.js";

endQuietlyWhenOutputCloses();
process.exitCode = stoppedForFilesLeftInClone(process.argv)
  ? 1
  : await runSummSweep(process.argv);
