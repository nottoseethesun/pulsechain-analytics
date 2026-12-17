/**
 * The command line of the link tool: `npm run summ-link`.
 * @module summ-link/link-command
 *
 * What: one of two jobs a run: `--decode` reads a link to Summ's
 * transactions page into the query it shows, and prints the filter, the
 * time of each of its date rules, in UTC, the link's order, page size and
 * page, and the query of Summ's connector that saves the link's rows for
 * the Summ sweep; `--encode` writes the link that shows a filter, with the
 * order, page size and page `--sort`, `--count` and `--page` give
 * (`summ-link/link.js`).
 *
 * How: commander declares the options and checks each as it parses it:
 * the link of `--decode` must be one the tool can read, all but the page
 * it is to (`linkProblem`), which waits for the settings; the filter of
 * `--encode` must be JSON that is a rule of Summ's filter
 * language, `--count` and `--page` whole numbers above 0, and `--sort` a
 * word of letters, as Summ's orders are. A run that asks for neither job
 * or for both, and a `--sort`, `--count` or `--page` without `--encode`,
 * are refused. The settings give the address of Summ's transactions page
 * (`summ-link/settings.js`): the shipped defaults are read before the
 * arguments, so refused ones stop every run, `--help` among them, and the
 * owner's `config.json` after them, so a refused one stops every run but
 * `--help`.
 *
 * Fit: `bin/end-user/summ-link.js` runs `runSummLink`.
 */

import { Command, CommanderError, InvalidArgumentError } from "commander";
import { messageOf } from "crypto-price-fetchers/lib/message-of";
import {
  WHOLE_ABOVE_0,
  connectorQueryOf,
  datesOf,
  decodeLink,
  encodeLink,
  isRule,
  linkProblem,
} from "./link.js";
import { linkSettingsFrom, readShippedLinkSettings } from "./settings.js";

/** The filter of the help's example of `--decode`: the rows from 2026 on. */
const EXAMPLE_FILTER = Object.freeze({
  type: "after",
  value: Date.UTC(2026, 0, 1),
});

/**
 * The end of the help: the two jobs, the settings, examples and exit
 * codes. The example of `--decode` is the link `--encode` writes of
 * `EXAMPLE_FILTER`, so the help holds a link the tool reads, written as
 * the tool writes one.
 *
 * @param {string} transactionsPage - The address of Summ's transactions
 *   page, from the shipped defaults
 * @returns {string} The text
 */
function helpAfter(transactionsPage) {
  const link = encodeLink(
    { filter: EXAMPLE_FILTER, sort: "oldestFirst", count: 250 },
    transactionsPage,
  );
  return `
Installed from npm, the command is pca-summ-link, typed in any folder in
place of npm run summ-link --.

Summ's web app shows the owner's transactions on its transactions page,
and a link to it holds the page's query: the filter that picks the rows,
in Summ's filter language, which Summ's connector takes too, compressed
into the link's text, and the order of the rows, how many a page shows,
and which page. --decode reads a link into its query; --encode writes the
link that shows a filter's rows in the app.

--decode prints the filter as JSON, the time of each of its date rules,
in UTC, the link's order, page size and page when it holds them, and the
query of Summ's connector that saves the link's rows for the Summ sweep,
hidden rows included.

The address of Summ's transactions page comes from the shipped
summ-link/config-example.json, with your summ-link/config.json laid over
it, in the folder of your own files: pulsechain-analytics/ in the folder
XDG_CONFIG_HOME names, or in ~/.config.

Examples:
  Read a link of the rows from 2026 on, oldest first, 250 to a page:
    $ npm run summ-link -- --decode '${link}'
  Write the link of the rows of one wallet from 2026 on, oldest first, 250
  to a page:
    $ npm run summ-link -- --encode '{"type":"and","rules":[{"type":"source","value":["<wallet>"]},{"type":"after","value":${EXAMPLE_FILTER.value}}]}' --sort oldestFirst --count 250

Exit codes: 0 when the link was read or written; 1 when it was not.
`;
}

/**
 * Reads the option of the link to decode: all of it that can be checked
 * before the address of Summ's transactions page is known
 * (`linkProblem`); the page it is to waits for the settings.
 *
 * @param {string} value - The option's text
 * @returns {string} The link
 * @throws {InvalidArgumentError} When it is no link, holds no filter, or
 *   holds one, or a `count` or `page`, that is refused
 */
function linkArgument(value) {
  const problem = linkProblem(value);
  if (problem !== null) throw new InvalidArgumentError(`${problem}.`);
  return value;
}

/**
 * Reads the option of the filter to encode.
 *
 * @param {string} value - The option's text
 * @returns {object} The filter
 * @throws {InvalidArgumentError} When it is not JSON, or is no rule of
 *   Summ's filter language
 */
function filterArgument(value) {
  let filter;
  try {
    filter = JSON.parse(value);
  } catch {
    throw new InvalidArgumentError("It is not JSON.");
  }
  if (!isRule(filter))
    throw new InvalidArgumentError(
      "It is no rule of Summ's filter language: an object with a type.",
    );
  return filter;
}

/**
 * Reads an option that takes a whole number above 0.
 *
 * @param {string} value - The option's text
 * @returns {number} The number
 * @throws {InvalidArgumentError} When it is no whole number above 0
 */
function wholeArgument(value) {
  if (!WHOLE_ABOVE_0.test(value))
    throw new InvalidArgumentError("It is not a whole number above 0.");
  return Number(value);
}

/**
 * Reads the option of the order of the rows.
 *
 * @param {string} value - The option's text
 * @returns {string} The order
 * @throws {InvalidArgumentError} When it is no word of letters
 */
function sortArgument(value) {
  if (!/^[A-Za-z]+$/.test(value))
    throw new InvalidArgumentError(
      "It is not one of Summ's orders, a word of letters such as oldestFirst.",
    );
  return value;
}

/**
 * The time of a date rule, in UTC, to the millisecond, as a date rule
 * holds it.
 *
 * @param {number} time - Milliseconds since 1970
 * @returns {string} Such as `2026-03-20 00:00:00.000 UTC`, or the number
 *   itself when no date has it
 */
function dateRuleText(time) {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return `${time}`;
  return `${date.toISOString().replace("T", " ").replace("Z", "")} UTC`;
}

/**
 * The lines of a decoded link.
 *
 * @param {object} query - What `decodeLink` gave
 * @returns {string[]} The lines
 */
function decodedLines(query) {
  const dates = datesOf(query.filter);
  const settings = [
    ["Sort", query.sort],
    ["Rows a page", query.count],
    ["Page", query.page],
  ].filter(([, value]) => value !== undefined && value !== null);
  return [
    "Filter:",
    JSON.stringify(query.filter, null, 2),
    dates.length === 0
      ? "Dates: none."
      : `Dates: ${dates.map(({ type, time }) => `${type} ${dateRuleText(time)}`).join("; ")}.`,
    ...(settings.length === 0
      ? []
      : [
          `${settings.map(([name, value]) => `${name}: ${value}`).join(". ")}.`,
        ]),
    "The query of Summ's connector that saves these rows for the Summ sweep, hidden rows included:",
    JSON.stringify(connectorQueryOf(query)),
  ];
}

/**
 * The command, its options declared once, from which commander reads the
 * arguments and writes the help.
 *
 * @param {object} stdout - Where the help goes
 * @param {object} stderr - Where a mistake in the arguments goes
 * @param {string} transactionsPage - The address of Summ's transactions
 *   page, from the shipped defaults, for the help's examples
 * @returns {Command} The command
 */
function linkCommand(stdout, stderr, transactionsPage) {
  return new Command()
    .name("summ-link")
    .description(
      "Reads a link to Summ's transactions page into the query it shows, or writes the link of a query.",
    )
    .option(
      "--decode <link>",
      "read a link to Summ's transactions page",
      linkArgument,
    )
    .option(
      "--encode <filter>",
      "write the link of a filter, given as JSON in Summ's filter language",
      filterArgument,
    )
    .option(
      "--sort <order>",
      "the order of the rows, such as oldestFirst, with --encode",
      sortArgument,
    )
    .option(
      "--count <rows>",
      "how many rows a page shows, with --encode",
      wholeArgument,
    )
    .option("--page <page>", "which page, with --encode", wholeArgument)
    .addHelpText("after", helpAfter(transactionsPage))
    .exitOverride()
    .configureOutput({
      writeOut: (text) => stdout.write(text),
      writeErr: (text) => stderr.write(text),
    });
}

/**
 * Refuses a run that asks for neither job or for both, and an option of
 * `--encode` given without it.
 *
 * @param {Command} program - The command, which reports a mistake
 * @param {object} options - The parsed options
 * @throws {CommanderError} When the run is refused
 */
function checkJob(program, options) {
  const decoding = typeof options.decode === "string";
  const encoding = isRule(options.encode);
  if (decoding === encoding)
    program.error(
      "error: give --decode or --encode: a run does one of the two.",
    );
  for (const option of ["sort", "count", "page"])
    if (!encoding && options[option] !== undefined && options[option] !== null)
      program.error(
        `error: --${option} goes into the link --encode writes, and only with it.`,
      );
}

/**
 * Runs the command line.
 *
 * @param {string[]} argv - The arguments, as `process.argv` holds them
 * @param {object} [deps] - Stand-ins for the tests: `stdout`, `stderr`,
 *   and `settingsFiles`, `{shipped, own}`, the shipped defaults and the
 *   user's `config.json` read in place of the real ones
 * @returns {number} The exit code: 0 when the link was read or written; 1
 *   when it was not
 */
export function runSummLink(argv, deps = {}) {
  const stdout = deps.stdout ?? process.stdout;
  const stderr = deps.stderr ?? process.stderr;
  const say = (line) => stdout.write(`${line}\n`);
  try {
    const shipped = readShippedLinkSettings(deps.settingsFiles?.shipped);
    const program = linkCommand(stdout, stderr, shipped.transactionsPage);
    program.parse(argv);
    const options = program.opts();
    checkJob(program, options);
    const { transactionsPage } = linkSettingsFrom(
      shipped,
      deps.settingsFiles?.own,
    );
    if (typeof options.decode === "string")
      for (const line of decodedLines(
        decodeLink(options.decode, transactionsPage),
      ))
        say(line);
    else
      say(
        encodeLink(
          {
            filter: options.encode,
            sort: options.sort,
            count: options.count,
            page: options.page,
          },
          transactionsPage,
        ),
      );
  } catch (thrown) {
    if (thrown instanceof CommanderError) return thrown.exitCode;
    stderr.write(`${messageOf(thrown)}\n`);
    return 1;
  }
  return 0;
}
