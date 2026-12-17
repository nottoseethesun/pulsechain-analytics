#!/usr/bin/env node
/**
 * The start file of the balance checker, which prints a PulseChain
 * wallet's balances of tokens at a block or at the start of a day:
 * `node bin/end-user/check-token-balance.js` in a clone, and the command
 * `pca-check-token-balance` installed from npm.
 * @module bin/end-user/check-token-balance
 *
 * What: runs the balance checker's command line, whose code is in
 * `check-token-balance/`; `--help` gives its options, examples and exit
 * codes.
 *
 * How: this file is the program's one entry point. It sets the run to end
 * with its exit code, and no stack trace, when the program reading its
 * output closes the pipe; stops, while the clone still holds one of the
 * user's files (`tools/migration/stop.js`); and otherwise runs the command
 * line on this process's arguments (`runBalanceChecker`), which reads the
 * user's `config.json` in the folder of the user's own files.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runBalanceChecker } from "../../check-token-balance/index.js";
import { stoppedForFilesLeftInClone } from "../../tools/migration/stop.js";

endQuietlyWhenOutputCloses();
if (stoppedForFilesLeftInClone(process.argv)) process.exitCode = 1;
else await runBalanceChecker(process.argv);
