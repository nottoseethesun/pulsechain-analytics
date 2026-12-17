/**
 * The command line of the tool for the saved pages of Summ's results:
 * `npm run summ-pages`.
 * @module summ-pages/pages-command
 *
 * What: three jobs on a set of pages Claude saved from Summ's connector,
 * each asked for by an option of its own, alone or with the others:
 * `--check` checks that the set is whole, `--summarize` sums up its rows,
 * and `--prepare-for-sweep` copies its files into the Summ sweep's input
 * folder, `summ-sweep/input/`, named for the set (`--name`) and their
 * pages (`summ-pages/pages.js`).
 *
 * How: commander declares the options, and checks that each file given
 * is a file (`savedPageArgument`, the sweep's check of its own pages'
 * files) and that the name is one a file name can hold (`isSetName`). A
 * run that asks for no
 * job, a `--prepare-for-sweep` without `--name`, and a `--name` or a
 * `--replace` without `--prepare-for-sweep`, are refused before a page is
 * read. The files are read once, for every job, by the sweep's own
 * reading of its pages (`readSavedPages`), which refuses copies of a set
 * that is locked and files replaced while it read them, so the check, the
 * summary and the copy are of the same bytes. The jobs run in the order
 * check, summary, copy. Each needs a whole set, so a set the check
 * refuses stops the run before a summary or a copy. The input folder is
 * taken from the folder the command runs in, the repo's top, where npm
 * runs it.
 *
 * Fit: `bin/end-user/summ-pages.js` runs `runSummPages`.
 */

import path from "node:path";
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { messageOf } from "crypto-price-fetchers/lib/message-of";
import { savedPageArgument } from "../summ-sweep/saved-page-argument.js";
import { pageCountsOf } from "../summ-sweep/summ-results.js";
import { timeText } from "../summ-sweep/times.js";
import { isSetName, readSavedPages } from "../summ-sweep/page-sets.js";
import { checkPages, prepareForSweep, summaryOf } from "./pages.js";

/** The Summ sweep's input folder, from the repo's top. */
const SWEEP_INPUT = path.join("summ-sweep", "input");

/** The end of the help: the three jobs, examples and exit codes. */
const HELP_AFTER = `
Installed from npm, the command is pca-summ-pages, typed in any folder in
place of npm run summ-pages --.

Claude saves each page of Summ's answer to a query of a wallet's
transactions as a file of its own, and the Summ sweep reads those files.
Each option above does one job on such a set, and they can be given
together; the jobs run in the order check, summary, copy.

--check checks that the set is whole: every page from the first to the
last there once, each holding the rows it says it returned, every page
agreeing on how many pages there are and on Summ's total, and the rows
adding up to that total. The other two jobs need a whole set, and do
nothing with a set the check refuses.

--summarize gives the number of rows, of the transactions on the chain
they belong to, and of the rows entered by hand, the earliest and latest
of the rows' times, in UTC, and the count of each tag Summ writes after a
row's category, such as IGNORED, and of each category.

--prepare-for-sweep copies each file, unchanged, into summ-sweep/input/
in the folder it runs in, which must hold that folder, as the repo's top
folder does, as summ-results-<name>-page-<n>.txt, readable and writable by its owner
alone, since the pages hold the owner's books, and lists the copies as
the sweep's --summ-results takes them. Without --replace, a copy of the
set already there stops it, and it leaves none of its own copies behind;
with --replace, it also removes the set's copies past its last page.
While it copies, it holds the set's lock, a hidden file beside the
copies: another run of the set is refused, and so is the sweep, for a
set whose copy was stopped before it finished, until a run with
--replace copies it again. Each run first removes the hidden folders
that stopped runs left there.

Each file is read once, for every job, and refused as the sweep refuses
its pages: a copy of a set that is locked, or a file replaced while it
was read.

Examples:
  Check that the pages saved of one query are whole:
    $ npm run summ-pages -- --check page-a.txt page-b.txt page-c.txt
  Sum up their rows:
    $ npm run summ-pages -- --summarize page-a.txt page-b.txt page-c.txt
  Check them, sum them up, and copy them for the sweep as
  summ-results-my-wallet-2026-page-<n>.txt:
    $ npm run summ-pages -- --check --summarize --prepare-for-sweep --name my-wallet-2026 page-a.txt page-b.txt page-c.txt
  Copy them again, over the copies of an earlier run:
    $ npm run summ-pages -- --prepare-for-sweep --name my-wallet-2026 --replace page-a.txt page-b.txt page-c.txt

Exit codes: 0 when every job asked for was done; 1 when one was not.
`;

/**
 * Reads the option of the set's name.
 *
 * @param {string} value - The option's text
 * @returns {string} The name
 * @throws {InvalidArgumentError} When a file name cannot hold it
 */
function nameArgument(value) {
  if (!isSetName(value))
    throw new InvalidArgumentError(
      "Use letters, digits, '.', '-' and '_', starting with a letter or a digit: the name goes into each copy's file name.",
    );
  return value;
}

/**
 * The lines of a set's summary.
 *
 * @param {object} summary - What `summaryOf` gave
 * @returns {string[]} The lines
 */
function summaryLines(summary) {
  const counted = (counts) =>
    counts.length === 0
      ? "none"
      : counts.map(([value, count]) => `${value} ${count}`).join(", ");
  return [
    `${summary.rows} rows: ${summary.onChain} of ${summary.transactions} transactions on the chain, and ${summary.byHand} entered by hand.`,
    summary.earliest === null
      ? "No row has a time."
      : `Earliest row: ${timeText(summary.earliest)} UTC. Latest row: ${timeText(summary.latest)} UTC.`,
    `Tags after the category: ${counted(summary.tags)}.`,
    `Categories: ${counted(summary.categories)}.`,
  ];
}

/**
 * The command, its options declared once, from which commander reads the
 * arguments and writes the help.
 *
 * @param {object} stdout - Where the help goes
 * @param {object} stderr - Where a mistake in the arguments goes
 * @returns {Command} The command
 */
function pagesCommand(stdout, stderr) {
  return new Command()
    .name("summ-pages")
    .description(
      "Checks, sums up, and copies for the Summ sweep, the pages of Summ's results that Claude saved.",
    )
    .argument(
      "<files...>",
      "the saved pages of one query, in any order",
      savedPageArgument,
    )
    .option("--check", "check that the set of pages is whole")
    .option("--summarize", "sum up the set's rows")
    .option(
      "--prepare-for-sweep",
      "copy the pages into summ-sweep/input/ for the sweep, named for the set (--name) and their pages",
    )
    .option(
      "--name <name>",
      "the set's name in each copy's file name, with --prepare-for-sweep",
      nameArgument,
    )
    .option(
      "--replace",
      "write over copies already there, with --prepare-for-sweep",
    )
    .addHelpText("after", HELP_AFTER)
    .exitOverride()
    .configureOutput({
      writeOut: (text) => stdout.write(text),
      writeErr: (text) => stderr.write(text),
    });
}

/**
 * Refuses a run that asks for no job, and an option given without the
 * job it belongs to.
 *
 * @param {Command} program - The command, which reports a mistake
 * @param {object} options - The parsed options
 * @throws {CommanderError} When the run is refused
 */
function checkJobs(program, options) {
  const preparing = options.prepareForSweep === true;
  if (options.check !== true && options.summarize !== true && !preparing)
    program.error(
      "error: give --check, --summarize or --prepare-for-sweep: each does one job, and they can be given together.",
    );
  const named = typeof options.name === "string";
  if (preparing && !named)
    program.error(
      "error: --prepare-for-sweep needs --name, the set's name in each copy's file name.",
    );
  if (!preparing && named)
    program.error(
      "error: --name names the copies --prepare-for-sweep writes, and goes only with it.",
    );
  if (!preparing && options.replace === true)
    program.error(
      "error: --replace writes over the copies --prepare-for-sweep writes, and goes only with it.",
    );
}

/**
 * Runs the jobs the options ask for, in the order check, summary, copy.
 *
 * @param {string[]} files - The saved pages
 * @param {object} options - The parsed options
 * @param {object} context - `repoTop`, the folder whose
 *   `summ-sweep/input/` the copies go into, and `say`, which prints a line
 * @throws {Error} When a file is refused as the sweep refuses its pages
 *   (`readSavedPages`), the set is refused, or a copy cannot be written
 */
function runJobs(files, options, { repoTop, say }) {
  const pages = readSavedPages(files);
  const texts = pages.map((content) => content.toString("utf8"));
  const rows = checkPages(texts);
  if (options.check === true) {
    const { pages, total } = pageCountsOf(texts[0]);
    say(
      `The ${pages} pages are whole: each is here once, every one says Summ holds ${total} rows, and together they hold all ${rows.length}.`,
    );
  }
  if (options.summarize === true)
    for (const line of summaryLines(summaryOf(rows))) say(line);
  if (options.prepareForSweep === true) {
    const copies = prepareForSweep({
      pages,
      name: options.name,
      folder: path.join(repoTop, SWEEP_INPUT),
      replace: options.replace === true,
    }).map((copy) => path.relative(repoTop, copy));
    say(
      `Copied the ${copies.length} pages into ${SWEEP_INPUT}/, readable and writable by their owner alone:`,
    );
    for (const copy of copies) say(`  ${copy}`);
    say(`For the sweep: --summ-results ${copies.join(" ")}`);
  }
}

/**
 * Runs the command line.
 *
 * @param {string[]} argv - The arguments, as `process.argv` holds them
 * @param {object} [deps] - Stand-ins for the tests: `stdout`, `stderr`,
 *   and `repoTop`, the folder whose `summ-sweep/input/` the copies go into
 * @returns {number} The exit code: 0 when every job asked for was done;
 *   1 when one was not
 */
export function runSummPages(argv, deps = {}) {
  const stdout = deps.stdout ?? process.stdout;
  const stderr = deps.stderr ?? process.stderr;
  const program = pagesCommand(stdout, stderr);
  try {
    program.parse(argv);
    const options = program.opts();
    checkJobs(program, options);
    runJobs(program.processedArgs[0], options, {
      repoTop: deps.repoTop ?? process.cwd(),
      say: (line) => stdout.write(`${line}\n`),
    });
  } catch (thrown) {
    if (thrown instanceof CommanderError) return thrown.exitCode;
    stderr.write(`${messageOf(thrown)}\n`);
    return 1;
  }
  return 0;
}
