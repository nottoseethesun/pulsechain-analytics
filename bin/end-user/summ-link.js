#!/usr/bin/env node
/**
 * The entry point of the link tool, `npm run summ-link`.
 * @module bin/end-user/summ-link
 *
 * What: reads a link to Summ's transactions page into the query it shows,
 * or writes the link of a query; `--help` gives the rest.
 *
 * How: the command line is `summ-link/link-command.js`'s, which reads its
 * settings beside its own files, in `summ-link/`.
 *
 * Fit: in `bin/end-user/`, the folder of the programs only an end user runs.
 */

import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { runSummLink } from "../../summ-link/link-command.js";

endQuietlyWhenOutputCloses();

process.exitCode = runSummLink(process.argv);
