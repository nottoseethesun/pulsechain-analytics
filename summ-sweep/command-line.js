/**
 * The command line of the sweep of a wallet against Summ:
 * `npm run summ-sweep`.
 * @module summ-sweep/command-line
 *
 * What: sweeps one wallet over a range of days (`sweepWallet`, in
 * `summ-sweep/sweep.js`) against the pages of Summ's results Claude saved,
 * and writes two files: the csv of rows for Summ, through
 * crypto-price-fetchers' Summ csv utility, the one way such a file is
 * made, and a report, as json (`summ-sweep/report.js`), of the splits to
 * fix in Summ, the legs of V2 pools, farms and the calls the object of
 * farms and staking pools books that Summ books in the wrong category,
 * the errors, each call that paid the wallet what the object does not
 * book, the legs Summ lacks, the questions for the owner about the legs no
 * rule books, Summ's legs no leg matched, the tokens Summ prints by a
 * symbol the owner's `summSymbols` does not give them, the bridges from
 * Ethereum paired with Summ's Bridge rows, the rows entered by hand, the
 * rows with a missing price, the rows with a leg Summ holds as the wrong
 * one of the tokens it prints alike, those whose legs only
 * `inspect_transaction` can tell apart, and the problems found.
 *
 * How: each option is checked as it is parsed: the wallet is an address,
 * put in EIP-55's mixed case; each day is a real day, and the day of
 * Summ's newest sync, read in UTC, is no day after today; the time zone is
 * one named in full, such as America/Chicago, or UTC; each file of Summ's
 * pages
 * exists, and each of `--summ-token-results` comes after a token's
 * contract; the object of farms and staking pools, read from the file
 * `--farms-and-staking-pools` names, holds to its schema
 * (`summ-sweep/farms-and-staking-pools.js`); and each file the sweep
 * writes is no folder, in a folder that exists and takes a new file. Then the options are checked against each
 * other: `--out` and `--report` name two files, `--end-date` names
 * no day before `--start-date`'s, and `--summ-token-results` gives each
 * token's pages once, after its contract. A mistake there is
 * refused before anything is read, with the option named. The chain's
 * facts (endpoint, chain id, position manager, wrapped coin, the
 * mediator of the bridge from Ethereum and the hours a bridge may take,
 * span of a log search, spacing and size of requests) are in the top
 * `config-example.json`, which git keeps, with the user's `config.json`
 * laid over them; the user's own settings (the path of the Summ
 * template, the user's own wallets, spam and
 * income tokens, and each token's symbols in Summ and in a csv) are in
 * `summ-sweep/config.json`, which no repo holds, since the settings are
 * the user's own; `summ-sweep/config-example.json` shows its shape. The
 * user's two files are in the folder of the user's own files
 * (`lib/own-folder.js`). Both settings files are
 * checked against their JSON Schemas (`summ-sweep/settings.js`) before
 * the sweep takes a setting. `--start-date` and `--end-date` are days in
 * the time zone `--time-zone` names, else the top settings' `timeZone`,
 * else the zone the platform is set to (`lib/days-time-zone.js`): the
 * range runs from the start of its first day in that zone to the start of
 * the day after its last, read in the zone, since a day of a zone with
 * summer time lasts 23 or 25 hours when the clock changes, and the run
 * says the zone and the range's span in UTC, which the saved pages of
 * Summ's results must cover. The range runs from the first block of its
 * first day to the last block of its last, both found among the blocks up
 * to the chain's newest, read once before either is looked up: a range
 * whose first day begins after that block is refused, and one whose last
 * day ends after it is swept up to it, as the run warns. Before the chain
 * is asked
 * anything, the sweep checks that no csv and no report is in the way of a
 * run without `--replace`, reads the template's header, reads Summ's
 * pages, refusing pages that are copies of a set `npm run summ-pages`
 * holds locked, being copied or left by a copy stopped before it
 * finished, and pages replaced while it read them (`readSavedPages`,
 * `summ-sweep/page-sets.js`), and parses them, refusing a token's page
 * with a row the main pages lack (`rowsByToken`,
 * `summ-sweep/token-check.js`). So a mistake these checks find, in an
 * option, a setting or a page, writes neither file, and costs no time
 * reading the chain. The sweep can read the chain for hours, so it prints
 * a line on stderr as each step starts, and one of how far a long step
 * has come once a minute (`summ-sweep/progress.js`). As soon as it has
 * its rows, they are saved, in a folder of their own in the system's temp
 * folder, by the owner's decision of 2026-12-29, and checked by the csv
 * utility (`summ-sweep/saved-rows.js`). When the utility refuses a row,
 * the report is written, with each refused row among its problems, but no
 * csv, and the run prints the steps that write the csv from the saved
 * rows, each command whole, and ends with exit code 0, since the run has
 * kept its work and said how to finish it. A run with `--replace` that
 * writes no csv removes the csv already at `--out`, which would hold the
 * rows of the run before. Once the report is written, the run prints its
 * warnings on stderr, each line in LP Ranger's colors of a warning when
 * stderr is a terminal (`printWarning`, `lib/terminal-colors.js`), so none
 * is missed among the lines of its progress: that the range's last day
 * ends after the chain's newest block, each problem the report lists,
 * each error, each token Summ prints by a symbol `summSymbols` does not
 * give it, with the entry to list, and the steps after a refused row.
 *
 * Fit: `bin/end-user/summ-sweep.js` runs `runSummSweep`. The tests
 * give it a stand-in chain, a temp folder of their own for the saved
 * rows, and a clock.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { getAddress, isAddress } from "ethers";
import {
  readTemplateHeader,
  writeSummCsv,
} from "crypto-price-fetchers/summ-csv";
import { messageOf } from "crypto-price-fetchers/lib/message-of";
import { fileToWriteArgument } from "crypto-price-fetchers/lib/file-to-write";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { blockAtOrAfter } from "../wallet-history/blocks.js";
import { chainProvider } from "../wallet-history/chain-provider.js";
import { cacheFolderRefusal } from "../wallet-history/chain-cache.js";
import { parseSummResults } from "./summ-results.js";
import { readSavedPages } from "./page-sets.js";
import {
  savedPageArgument,
  tokenPagesArgument,
  tokenPagesProblem,
} from "./saved-page-argument.js";
import {
  errorLines,
  readFarmsAndStakingPools,
} from "./farms-and-staking-pools.js";
import { suggestionLines } from "./match.js";
import { ownerLists } from "./owner-lists.js";
import { progressLines } from "./progress.js";
import { reportText } from "./report.js";
import {
  finishSteps,
  refusalProblems,
  refusedRows,
  saveRows,
} from "./saved-rows.js";
import { sweepWallet } from "./sweep.js";
import { rowsByToken } from "./token-check.js";
import {
  dayStartSeconds,
  nextDayStartSeconds,
} from "crypto-price-fetchers/lib/calendar-day";
import {
  daysTimeZone,
  timeZoneHelp,
  timeZoneOptionParser,
} from "../lib/days-time-zone.js";
import { printWarning } from "../lib/terminal-colors.js";
import { readSweepSettings, readTopSettings } from "./settings.js";
import { timeText } from "./times.js";

/** The end of the help: the two files, the settings and the exit codes. */
const HELP_AFTER = `
Installed from npm, the command is pca-summ-sweep, typed in any folder in
place of npm run summ-sweep --.

The csv holds the rows for what Summ lacks, written by crypto-price-fetchers'
Summ csv utility; the report, as json, lists the splits to fix in Summ (a
leg holding a withdrawal's principal and fees together, its principal
alone not booked as Remove liquidity, or its fees alone not booked as
Income), the legs of deposits into V2 pools, withdrawals from them and
farms, and of calls --farms-and-staking-pools books, that Summ books in
the wrong category, each with the category to set, the errors, each call
that paid the wallet what --farms-and-staking-pools does not book, with
its transactions, for the owner's log journal to be read for, the legs
Summ lacks, the questions about the legs no rule books, Summ's legs no leg
matched, the tokens Summ prints by a symbol summ-sweep/config.json's
summSymbols does not give them, whose legs it holds under that symbol, the
tokens the bridge from Ethereum brought the wallet, each paired with
Summ's Bridge row of it, the rows entered by hand in Summ, each with the
transaction it stands for, whose legs the csv holds instead, the rows Summ
marks with a missing price, the rows with a leg Summ holds as the wrong
one of the tokens it prints alike, the rows whose legs of such tokens only
Summ's inspect_transaction can tell apart, and the problems found. A file
already at --out or --report is refused before the chain is read, unless
--replace is given, and a run with --replace that writes no csv removes
the csv already at --out, which would hold rows of the run before.

--farms-and-staking-pools names a json file of the object Claude builds
from the owner's log journal: each contract, each of its calls by the
selector of its function, 0x and 8 hex digits, and income or
createdProperty, such as {"0x…": {"0xe2bbb158": "createdProperty"}}, as
the shipped summ-sweep/farms-and-staking-pools-example.json shows. A
token the wallet received in a call the object books is booked so, as
Income, or as Created Property, a Staking Withdrawal, and a token sent in
it is a Staking Deposit; so is the PLS sent and received in such a call,
which the run matches with Summ's PLS of the transaction. Of what a call
booked as Income paid the wallet from the contract called, the part that
hands back what your wallets put into that contract comes back first, as
a Staking Withdrawal, and only the rest is Income: the tokens that the
wallet and the ownWallets of summ-sweep/config.json put in, and the PLS
the wallet put in, each counted from the block that made the contract. A
token received in any other call the wallet sent, that no other rule
books, is a question, and the call an error, printed as a warning. {}
books no call. Without the option, or with a file that fails its check,
the sweep stops before it reads the chain.

--cache names a folder in which the run keeps what it reads of blocks at
least 1000 below the chain's newest, which can no longer change: the
transactions the wallet sent, the PLS each moved, and, for each contract
whose call --farms-and-staking-pools books as Income, the block that made
it and its token transfers with your wallets. A later run reads from the
chain only what the folder lacks of them, sparing the requests and
traces of the first; it still reads the wallet's token transfers and its
PLS from elsewhere. The folder is made when the first file is
kept, and only you can read it. Without --cache, the run keeps nothing
past its end. The examples keep it in the folder of your own cached
files, ~/.cache/pulsechain-analytics/summ-sweep: the files hold your
wallets' history, so keep them out of any repo.

As soon as the sweep has made its rows, it saves them, as rows.json, in a
folder of its own in the system's temp folder, /tmp on Linux, which you
alone can read, and says where: the file the csv utility's own command
reads with --rows, so the csv can be written again without a new sweep.
The folder stays until the computer clears its temp folder. When the csv
utility refuses a row, as only a bug in the sweep or in the utility can
make it, the run writes the report and no csv, names each refused row
among the problems, and prints the steps that write the csv from the
saved rows, each command complete with your paths: correct each refused
row in the file, or remove it and add its transaction to Summ by hand,
then run the first command; after a fix to the utility in
crypto-price-fetchers, run the second, in that repo's folder.

Once the report is written, the run prints its warnings on stderr, each
line in bold Black on Road Sign Yellow, LP Ranger's colors of a warning,
when stderr is a terminal: that the range's last day ends after the
chain's newest block; each problem, a line of its own, among them a
token the bridge from Ethereum brought the wallet that no Bridge row of
Summ's pairs with, which the csv books as Bridge In, and a Bridge row
with no such token in the window after it; and the steps after a refused
row. While it reads the chain, which can
take hours, the run prints on stderr a line as each step starts, and,
in the long steps, a line of how far it has come once a minute has
passed, each line led by the time since the run began.

--summ-token-results is given once for each token that shares its symbol in
Summ with another, by summ-sweep/config.json's summSymbols, as PulseChain's
HEX and the HEX bridged from Ethereum share HEX: the token's contract, then
the saved pages of the query of --summ-results, filtered for the token's
currency. Each of their rows must be a row of --summ-results, with the same
Transaction IDs. Without them, the legs of such tokens are checked by symbol
alone, and the report names that as a problem.

--start-date and --end-date are days in the time zone of --time-zone, named
in full, such as America/Chicago, or UTC: the zone a tax year runs by,
that of your legal residence. Without --time-zone, it is the timeZone of
your config.json, or, when that is null, as it ships, the zone this
computer is set to. The run says the zone, and the span of the days in
UTC, the time zone Summ must be set to: America/Chicago's October 2026
runs from 2026-10-01 05:00:00 UTC to 2026-11-01 04:59:59 UTC. The saved
pages of Summ's results must hold the rows of that span and no others,
so work it out before saving them: a transaction of the span they lack
is written in the csv as one Summ lacks, which, imported, puts it in
Summ twice, and a row from outside it is reported as matching no leg,
or, one entered by hand, as standing for no transaction.

--summ-synced-to is the day of Summ's newest sync of the wallet, from the
list of syncs of Summ's connector. A date says no more, so the run takes
the start of that day, 00:00:00 UTC, as the point the sync is sure to
have read up to: the rows of a transaction after it carry no gas, and
one that moved no token gets no row, for Summ's sync to bring. A range read
in a zone behind UTC ends in the next UTC day, so America/Chicago's
October 2026 counts as read in full only with a sync of 2026-11-02 or
later. A day after today is refused, as is a range whose
first day begins after the chain's newest block; a range whose last day
ends after that block is swept up to it, and the run warns of it as it
ends.

The chain's facts and the time zone come from the shipped
config-example.json, with your config.json laid over them, and your
settings for the sweep from
summ-sweep/config.json, whose shape the shipped
summ-sweep/config-example.json shows. Your two files are at those paths
in the folder of your own files: pulsechain-analytics/ in the folder
XDG_CONFIG_HOME names, or in ~/.config.

Pages that are copies of a set npm run summ-pages is copying, or whose
copy was stopped before it finished, are refused until it is done, and
so is a page replaced while the sweep reads it.

The examples keep the saved pages of Summ's results in summ-sweep/input/,
the csv in summ-sweep/output/csv/ and the report in summ-sweep/output/json/:
the files hold the owner's own data, and the repo is public, so git keeps
nothing in those folders but the folders.

Examples:
  Sweep a wallet's October 2026 against two saved pages of Summ's results:
    $ npm run summ-sweep -- --wallet <address> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json
  Sweep it with the saved pages of Summ's results filtered for each HEX:
    $ npm run summ-sweep -- --wallet <address> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json --summ-token-results 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 summ-sweep/input/summ-results-phex-1.json --summ-token-results 0x57fde0a71132198BBeC939B98976993d8D89D225 summ-sweep/input/summ-results-ehex-1.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json
  Sweep the same October with its days read in America/Chicago, whatever
  zone this computer is set to:
    $ npm run summ-sweep -- --wallet <address> --start-date 2026-10-01 --end-date 2026-10-31 --time-zone America/Chicago --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json
  Run it again after fixing a leg in Summ and saving Summ's results again,
  writing over the last run's files:
    $ npm run summ-sweep -- --wallet <address> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json --replace

Exit codes: 0 when the report was written, and with it the csv, when
there were rows, or, when the csv utility refused a row, the steps that
write the csv from the saved rows; 1 when the report was not written.
`;

/**
 * Reads the object of farms and staking pools from the file its option
 * names, once it holds to its schema.
 *
 * @param {string} value - The option's text: the file
 * @returns {{file: string, object: Object}} The file, and the object
 * @throws {InvalidArgumentError} When the file is missing, cannot be read,
 *   is not JSON, or has a problem the schema finds, every problem listed
 */
function farmsAndStakingPoolsArgument(value) {
  try {
    return { file: value, object: readFarmsAndStakingPools(value) };
  } catch (thrown) {
    throw new InvalidArgumentError(messageOf(thrown));
  }
}

/**
 * Reads the option of the cache's folder, once `cacheFolderRefusal`
 * (`wallet-history/chain-cache.js`) finds no reason to refuse it.
 *
 * @param {string} value - The option's text
 * @returns {string} The folder, as given
 * @throws {InvalidArgumentError} When the folder cannot hold the cache
 */
function cacheFolderArgument(value) {
  const refusal = cacheFolderRefusal(value);
  if (refusal !== null) throw new InvalidArgumentError(refusal);
  return value;
}

/**
 * Reads the wallet's option: an address, in any case that ethers accepts.
 *
 * @param {string} value - The option's text
 * @returns {string} The address, in EIP-55's mixed case
 * @throws {InvalidArgumentError} When it is no address
 */
function walletArgument(value) {
  if (!isAddress(value))
    throw new InvalidArgumentError(
      "It is not an address, or its mixed case does not match its checksum.",
    );
  return getAddress(value);
}

/**
 * Reads a day's option. A day of the range is read in its time zone once
 * the run knows the zone, which a settings file may give.
 *
 * @param {string} value - The option's text
 * @returns {string} The day, written YYYY-MM-DD
 * @throws {InvalidArgumentError} When it is no real day written so
 */
function dayArgument(value) {
  if (dayStartSeconds(value) === null)
    throw new InvalidArgumentError(
      `"${value}" is not a day written as YYYY-MM-DD.`,
    );
  return value;
}

/**
 * Reads the option of the day of Summ's newest sync: its start, up to
 * which the run takes the sync to have read the wallet's transactions.
 *
 * @param {string} value - The option's text
 * @returns {number} The seconds since 1970 of the day's start, in UTC
 * @throws {InvalidArgumentError} When it is no real day, or a day after
 *   today
 */
function syncDayArgument(value) {
  const seconds = dayStartSeconds(dayArgument(value));
  if (seconds * 1000 > Date.now())
    throw new InvalidArgumentError(
      `"${value}" is after today: Summ's sync cannot have run on a day still to come.`,
    );
  return seconds;
}

/**
 * Summ's rows from a set of saved pages, which `readSavedPages` reads.
 *
 * @param {string[]} files - The files of the pages
 * @returns {object[]} The rows, from `parseSummResults`
 */
function rowsOfPages(files) {
  return parseSummResults(
    readSavedPages(files).map((page) => page.toString("utf8")),
  );
}

/**
 * Summ's rows from each token's pages, which `--summ-token-results` names.
 *
 * @param {Array<{token: string, files: string[]}>} tokens - The tokens,
 *   each with the files of its pages
 * @returns {Map<string, object[]>} Each token's rows, by contract
 * @throws {Error} When a token's pages are refused, naming the token
 */
function tokenRowsOf(tokens) {
  return new Map(
    tokens.map(({ token, files }) => {
      try {
        return [token, rowsOfPages(files)];
      } catch (thrown) {
        throw new Error(
          `The pages --summ-token-results gives for ${token}: ${messageOf(thrown)}`,
          { cause: thrown },
        );
      }
    }),
  );
}

/**
 * Checks, before the chain is asked anything, what it can check without
 * it: that no csv and no report is in the way of a run without
 * `--replace`, that the template's header can be read, that no page is a
 * copy of a locked set nor was replaced while it was read, and Summ's
 * pages, which it parses, each token's pages among them, whose rows must
 * be rows of the main pages (`rowsByToken`). A csv at `--out` is refused
 * even for a run that turns out to have no rows, which only the sweep can
 * tell, so that no file in the way is found after hours of reading.
 *
 * @param {object} options - The parsed options
 * @param {object} owner - The owner's settings: `templatePath` and
 *   `summSymbols`
 * @param {string} ownerFile - The file the owner's settings were read
 *   from, which a problem with them names
 * @returns {{summRows: object[], byToken: Map<string, Set<string>>}}
 *   Summ's rows, from the main pages, and the rows each token's pages
 *   hold
 * @throws {Error} When the csv or the report is in the way, the template
 *   names no file, a page is a copy of a set that is locked or was replaced while
 *   it was read (`readSavedPages`), a page is refused, or a token's pages
 *   are (`rowsByToken`)
 */
function checkBeforeReading(options, owner, ownerFile) {
  for (const file of [options.out, options.report])
    if (options.replace !== true && fs.existsSync(file))
      throw new Error(
        `${file} is already there: pass --replace to write over it`,
      );
  if (!fs.existsSync(owner.templatePath))
    throw new Error(
      `${ownerFile} → templatePath names no file: ${owner.templatePath}`,
    );
  readTemplateHeader(owner.templatePath);
  const summRows = rowsOfPages(options.summResults);
  const byToken = rowsByToken(
    tokenRowsOf(options.summTokenResults ?? []),
    summRows,
    ownerLists(owner).summSymbols,
  );
  return { summRows, byToken };
}

/**
 * Saves the rows a sweep made for the csv utility, and checks them by its
 * rules, before the csv is written.
 *
 * @param {object[]} rows - The rows
 * @param {object} context - `owner`, the owner's settings, whose
 *   `templatePath` names the template; `tmpdir`, the system's temp
 *   folder; and `csvText`, the utility's check, unless a test gives none
 * @returns {{saved: ?string, refused: object[]}} The file of the saved
 *   rows, or null when there are none, and the rows the utility refuses,
 *   from `refusedRows`
 */
function savedAndChecked(rows, { owner, tmpdir, csvText }) {
  if (rows.length === 0) return { saved: null, refused: [] };
  const saved = saveRows(rows, tmpdir);
  const header = readTemplateHeader(owner.templatePath);
  return { saved, refused: refusedRows(rows, header, csvText) };
}

/**
 * What the run says of its csv.
 *
 * @param {object} kept - What happened to the rows
 * @param {number} kept.total - How many rows the run made
 * @param {number} kept.refused - How many the csv utility refused
 * @param {boolean} kept.removed - Whether the last run's csv was removed
 * @param {string} out - The csv, `--out`
 * @returns {string} The line
 */
function csvLine({ total, refused, removed }, out) {
  const gone = removed ? `, and the last run's csv at ${out} was removed` : "";
  if (total === 0) return `No rows to write, so no csv was written${gone}.`;
  if (refused > 0)
    return `Wrote no csv: the csv utility refused ${refused} of the ${total} rows${gone}.`;
  return `Wrote ${total} rows to ${out}.`;
}

/**
 * Names a block with the time it was made.
 *
 * @param {{ask: function}} paced - The paced provider
 * @param {number} number - The block's number
 * @returns {Promise<string>} Such as `1000, made at 2023-11-14 22:18:20 UTC`
 */
async function madeAt(paced, number) {
  const block = await paced.ask("getBlock", number);
  return `${number}, made at ${timeText(block.timestamp)} UTC`;
}

/**
 * Writes the csv, unless the csv utility refused a row, and the report,
 * and says what was written.
 *
 * @param {object} result - What `sweepWallet` gave
 * @param {object} options - The parsed options
 * @param {object} context - What `sweepWith` takes
 * @param {object} found - What the run found besides: `range`, the
 *   wallet, its blocks and the start of the day of Summ's newest sync, for
 *   the report, and `cutShort`, the warning that the range's last day ends
 *   after the chain's newest block, or null
 * @returns {void}
 */
function writeFiles(result, options, context, { range, cutShort }) {
  const { owner, say, warn } = context;
  const { saved, refused } = savedAndChecked(result.rows, context);
  const replace = options.replace === true;
  const writing = saved !== null && refused.length === 0;
  if (writing)
    writeSummCsv({
      rows: result.rows,
      templatePath: owner.templatePath,
      outPath: options.out,
      replace,
    });
  // A csv a run with --replace leaves in place would hold the rows of the
  // run before, maybe imported into Summ already, so a run that writes no
  // csv removes it
  const removed = !writing && replace && fs.existsSync(options.out);
  if (removed) fs.rmSync(options.out);
  const problems = [...result.problems, ...refusalProblems(refused, saved)];
  fs.writeFileSync(options.report, reportText({ ...result, problems }, range), {
    flag: replace ? "w" : "wx",
  });
  say(
    `Blocks ${range.fromBlock} to ${range.toBlock}: ${result.history.legs.length} legs, ${result.unmatched.length} legs and parts Summ lacks, ${result.fixes.length} splits to fix in Summ, ${result.categoryFixes.length} legs of pools and farms Summ books in the wrong category, ${result.errors.length} calls not in farms-and-staking-pools, ${result.questions.length} questions, ${result.symbolSuggestions.length} tokens Summ prints by a symbol summSymbols does not list, ${result.bridges.length} bridges from Ethereum paired with Summ's Bridge rows, ${result.missingPrices.length} rows with a missing price, ${result.tokenFixes.length} rows holding a leg as the wrong token, ${result.tokenUnsettled.length} rows to check with inspect_transaction, ${problems.length} problems.`,
  );
  const kept = {
    total: result.rows.length,
    refused: new Set(refused.map((one) => one.number)).size,
    removed,
  };
  say(csvLine(kept, options.out));
  say(`Wrote the report to ${options.report}.`);
  if (saved !== null)
    say(
      `Saved the rows to ${saved}, which the csv utility reads with --rows, so the csv can be written again without a new sweep.`,
    );
  if (cutShort !== null) warn(cutShort);
  for (const one of problems)
    warn(`Warning: ${one.hash ?? one.symbol}: ${one.problem}`);
  for (const one of result.errors)
    for (const line of errorLines(one)) warn(line);
  for (const one of result.symbolSuggestions)
    for (const line of suggestionLines(one)) warn(line);
  if (kept.refused === 0) return;
  const steps = finishSteps({
    saved,
    refused: kept.refused,
    total: kept.total,
    template: owner.templatePath,
    out: options.out,
  });
  for (const line of [steps.headline, ...steps.lines]) warn(line);
}

/**
 * Runs the sweep the options describe.
 *
 * @param {object} options - The parsed options
 * @param {object} context - The settings, the time zone the range's days
 *   are read in, and the output: `say` for a line of stdout, `warn` for a
 *   line of a warning on stderr, and `progress`, the lines of the run's
 *   progress; `tmpdir`, where
 *   the rows are saved; `csvText`, the csv utility's check, unless a test
 *   gives none; and what makes the chain's provider
 * @returns {Promise<void>} Settles once the report is written, with the
 *   csv unless the csv utility refused a row, and every warning is printed
 */
async function sweepWith(options, context) {
  const { chain, zone, owner, ownerFile, say, progress, makeProvider } =
    context;
  const { summRows, byToken } = checkBeforeReading(options, owner, ownerFile);
  const start = dayStartSeconds(options.startDate, zone);
  const end = nextDayStartSeconds(options.endDate, zone);
  say(
    `The days ${options.startDate} to ${options.endDate}, in ${zone}, run from ${timeText(start)} UTC to ${timeText(end - 1)} UTC.`,
  );
  const { file, object } = options.farmsAndStakingPools;
  const calls = Object.values(object).reduce(
    (sum, one) => sum + Object.keys(one).length,
    0,
  );
  say(
    `What each call paid the wallet is booked by ${file}: ${calls} calls of ${Object.keys(object).length} contracts.`,
  );
  const paced = pacedProvider(makeProvider(chain), {
    spacingMs: chain.requestSpacingMs,
  });
  progress.step("Finding the first and last blocks of the days.");
  const newest = await paced.ask("getBlockNumber");
  const fromBlock = await blockAtOrAfter(paced, start, newest);
  if (fromBlock > newest)
    throw new Error(
      `--start-date's day, ${options.startDate}, begins after the chain's newest block, ${await madeAt(paced, newest)}: the chain holds none of the range yet.`,
    );
  const toBlock = (await blockAtOrAfter(paced, end, newest)) - 1;
  // Said among the warnings as the run ends, where the hours of progress
  // lines cannot scroll it away
  const cutShort =
    toBlock === newest
      ? `Warning: --end-date's day, ${options.endDate}, ends after the chain's newest block, ${await madeAt(paced, newest)}: the sweep stops at that block, and a run once the day has ended sweeps the rest.`
      : null;
  const result = await sweepWallet(paced, {
    wallet: options.wallet,
    fromBlock,
    toBlock,
    chain,
    owner,
    summRows,
    byToken,
    syncedTo: options.summSyncedTo,
    farmsAndStakingPools: object,
    progress,
    cache: options.cache,
  });
  const range = {
    wallet: options.wallet,
    fromBlock,
    toBlock,
    summSyncedTo: options.summSyncedTo,
  };
  writeFiles(result, options, context, { range, cutShort });
}

/**
 * The command, its options declared once, from which commander reads the
 * arguments and writes the help.
 *
 * @param {object} stdout - Where the help goes
 * @param {object} stderr - Where a mistake in the arguments goes
 * @param {function(): ?string} readZoneSetting - Reads the top settings' `timeZone`, for the zone the help names beside `--time-zone` (`timeZoneHelp`), only when it shows the help
 * @returns {Command} The command
 */
function sweepCommand(stdout, stderr, readZoneSetting) {
  return new Command()
    .name("summ-sweep")
    .description(
      "Sweeps a wallet's history on PulseChain against Summ's rows, and writes the rows Summ lacks and a report of what to fix.",
    )
    .requiredOption(
      "--wallet <address>",
      "the wallet (required)",
      walletArgument,
    )
    .requiredOption(
      "--start-date <day>",
      "the first day, as YYYY-MM-DD, in the time zone of --time-zone (required)",
      dayArgument,
    )
    .requiredOption(
      "--end-date <day>",
      "the last day, as YYYY-MM-DD, in the time zone of --time-zone (required)",
      dayArgument,
    )
    .option(
      "--time-zone <zone>",
      "the time zone --start-date and --end-date are read in, named in full, such as America/Chicago, or UTC: the timeZone of your config.json when not given, or the zone this computer is set to when that is null",
      timeZoneOptionParser(),
    )
    .requiredOption(
      "--summ-synced-to <day>",
      "the day of Summ's newest sync of the wallet, as YYYY-MM-DD, in UTC: the run takes the sync to have read up to its start (required)",
      syncDayArgument,
    )
    .requiredOption(
      "--summ-results <files...>",
      "the saved pages of Summ's results (required)",
      savedPageArgument,
    )
    .option(
      "--summ-token-results <contract-and-pages...>",
      "a token Summ prints alike with another: its contract, then the saved pages of Summ's results filtered for it; given once for each such token",
      tokenPagesArgument,
    )
    .requiredOption(
      "--farms-and-staking-pools <file>",
      "the object, as json, that books what each call of a staking pool, a farm or a mint paid the wallet, income or createdProperty, by contract, then by selector, built from the owner's log journal; {} books none (required)",
      farmsAndStakingPoolsArgument,
    )
    .requiredOption(
      "--out <file>",
      "the csv to write (required)",
      fileToWriteArgument,
    )
    .requiredOption(
      "--report <file>",
      "the report to write, as json (required)",
      fileToWriteArgument,
    )
    .option(
      "--cache <folder>",
      "the folder in which the run keeps what it reads of blocks that can no longer change, for a later run to read in place of the chain; made when the first file is kept; without it, the run keeps nothing past its end",
      cacheFolderArgument,
    )
    .option(
      "--replace",
      "write over files already there, and remove the csv at --out when there are no rows",
    )
    .configureHelp(timeZoneHelp(readZoneSetting))
    .addHelpText("after", HELP_AFTER)
    .exitOverride()
    .configureOutput({
      writeOut: (text) => stdout.write(text),
      writeErr: (text) => stderr.write(text),
    });
}

/**
 * Runs the command line.
 *
 * @param {string[]} argv - The arguments, as `process.argv` holds them
 * @param {object} [deps] - Stand-ins for the tests: `stdout`, `stderr`,
 *   `settingsFolders`, the folders the settings are read from in place of
 *   the real ones (`SettingsFolders`, `settings.js`), `makeProvider`,
 *   which makes the chain's provider, `tmpdir`, the folder the rows are
 *   saved in in place of the system's temp folder, `now`, the clock of
 *   the progress lines, and `csvText`, the csv utility's check of the
 *   rows, in place of `summCsvText`
 * @returns {Promise<number>} The exit code: 0 when the report was
 *   written, and with it the csv, when there were rows, or, when the csv
 *   utility refused a row, the steps that write the csv from the saved
 *   rows; 1 when the report was not written
 */
export async function runSummSweep(argv, deps = {}) {
  const stdout = deps.stdout ?? process.stdout;
  const stderr = deps.stderr ?? process.stderr;
  const program = sweepCommand(
    stdout,
    stderr,
    () => readTopSettings(deps.settingsFolders).timeZone,
  );
  try {
    program.parse(argv);
    const options = program.opts();
    if (options.endDate < options.startDate)
      program.error(
        `error: option '--end-date <day>' argument '${options.endDate}' is invalid. It is before the day of --start-date, ${options.startDate}.`,
      );
    if (path.resolve(options.out) === path.resolve(options.report))
      program.error(
        `error: option '--report <file>' argument '${options.report}' is invalid. It names the file --out names; the csv and the report need two.`,
      );
    const tokenPages = tokenPagesProblem(options.summTokenResults ?? []);
    if (tokenPages !== null)
      program.error(
        `error: option '--summ-token-results <contract-and-pages...>' ${tokenPages}`,
      );
    const { chain, timeZone, owner, ownerFile } = readSweepSettings(
      deps.settingsFolders,
    );
    await sweepWith(options, {
      chain,
      zone: daysTimeZone(options.timeZone, timeZone),
      owner,
      ownerFile,
      say: (line) => stdout.write(`${line}\n`),
      warn: (line) => printWarning(line, stderr),
      progress: progressLines(
        (line) => stderr.write(`${line}\n`),
        deps.now ?? Date.now,
      ),
      tmpdir: deps.tmpdir ?? os.tmpdir(),
      csvText: deps.csvText,
      makeProvider: deps.makeProvider ?? chainProvider,
    });
  } catch (thrown) {
    if (thrown instanceof CommanderError) return thrown.exitCode;
    stderr.write(`${messageOf(thrown)}\n`);
    return 1;
  }
  return 0;
}
