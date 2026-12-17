#!/usr/bin/env node
/**
 * The start file of the ratio chart, which charts the ratio of two
 * PulseChain tokens' prices in the terminal: `npm run ratio` in the repo's
 * top folder, or `node bin/end-user/pulse-token-ratio.js`, in a clone, and
 * the command `pca-pulse-token-ratio` installed from npm.
 * @module bin/end-user/pulse-token-ratio
 *
 * What: runs the ratio chart's command line, whose code is in
 * `chart-price-ratio/`; `--help` gives its options, examples and exit
 * codes.
 *
 * How: this file is the program's one entry point. It sets the run to end
 * with its exit code, and no stack trace, when the program reading its
 * output closes the pipe; stops, while the clone still holds one of the
 * user's files (`tools/migration/stop.js`); and otherwise runs the command
 * line on this process's arguments (`runRatioChart`), which reads the
 * user's `config.json` and keys in the folder of the user's own files.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runRatioChart } from "../../chart-price-ratio/pulse-token-ratio.js";
import { stoppedForFilesLeftInClone } from "../../tools/migration/stop.js";

endQuietlyWhenOutputCloses();
if (stoppedForFilesLeftInClone(process.argv)) process.exitCode = 1;
else await runRatioChart(process.argv);
