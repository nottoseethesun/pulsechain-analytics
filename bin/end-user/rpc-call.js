#!/usr/bin/env node
/**
 * The start file of the rpc call, which sends one request to the chain's
 * rpc endpoint, of a method that only reads, and prints the endpoint's
 * answer: `npm run rpc-call --` in a clone, and the command `pca-rpc-call`
 * installed from npm.
 * @module bin/end-user/rpc-call
 *
 * What: runs the rpc call's command line, whose code is in `rpc-call/`;
 * `--help` gives its arguments, options, examples and exit codes.
 *
 * How: this file is the program's one entry point. It sets the run to end
 * with its exit code, and no stack trace, when the program reading its
 * output closes the pipe; stops, while the clone still holds one of the
 * user's files (`tools/migration/stop.js`); and otherwise runs the command
 * line on this process's arguments (`runRpcCall`), which reads the user's
 * top `config.json` in the folder of the user's own files.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runRpcCall } from "../../rpc-call/rpc-command.js";
import { stoppedForFilesLeftInClone } from "../../tools/migration/stop.js";

endQuietlyWhenOutputCloses();
if (stoppedForFilesLeftInClone(process.argv)) process.exitCode = 1;
else await runRpcCall(process.argv);
