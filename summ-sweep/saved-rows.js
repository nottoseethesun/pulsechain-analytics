/**
 * Keeps a sweep's rows for the csv utility, so a run's hours of reading
 * the chain are not lost to a row the utility refuses.
 * @module summ-sweep/saved-rows
 *
 * What: a sweep can read the chain for hours before it has its rows, and
 * crypto-price-fetchers' Summ csv utility writes no csv while any row
 * breaks one of Summ's rules, as only a bug in the sweep or in the
 * utility can make a row do. So, by the owner's decision of 2026-12-29,
 * `saveRows` saves the rows as soon as the sweep has made them: as
 * `rows.json`, in a folder of its own in the system's temp folder, `/tmp`
 * on Linux, which the user alone can read, in the form the utility's own
 * command reads with `--rows`. `refusedRows` checks the rows by the
 * utility's rules, and gives each row it refuses, by its number in the
 * file, with the utility's reason, which `refusalProblems` words as the
 * report's problems, by each row's transaction. When it refuses any, `finishSteps`
 * gives the steps that write the csv without a new sweep: correct each
 * refused row in the saved file, or remove it and add its transaction to
 * Summ by hand, then run the command it gives, every path filled in, which
 * runs the copy of the utility the sweep installs; or, when the utility
 * refused a row wrongly, fix the utility in crypto-price-fetchers and run
 * the command it gives for that repo's folder.
 *
 * How: the rows are written as json with each BigInt as decimal text
 * (`jsonValue`, `summ-sweep/report.js`), so an amount is `{raw, decimals}`
 * with `raw` as digits, as the utility reads it. The utility names each
 * row it refuses as `row N:`, its place in the rows from 1, which is its
 * place in the saved file. Each path in a command is absolute and in
 * single quotes, a quote in it written as `'\''`, so the shell takes it
 * whole from any folder.
 *
 * Fit: `summ-sweep/command-line.js` saves the rows of every run that makes
 * rows, checks them before it writes the csv, and prints the steps when
 * the utility refuses any.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { summCsvText } from "crypto-price-fetchers/summ-csv";
import { decimalText } from "./amounts.js";
import { jsonValue } from "./report.js";

/**
 * The command file of the csv utility, in the copy of crypto-price-fetchers
 * the sweep installs.
 */
const SUMM_CSV = fileURLToPath(
  new URL(
    "../bin/summ-csv.js",
    import.meta.resolve("crypto-price-fetchers/summ-csv"),
  ),
);

/** A problem the csv utility names by its row: `row N: what is wrong`. */
const ROW_PROBLEM = /^row (\d+): ([\s\S]*)$/;

/**
 * Saves a sweep's rows for the csv utility.
 *
 * @param {object[]} rows - The rows, as the sweep made them
 * @param {string} tmpdir - The system's temp folder, `os.tmpdir()`
 * @returns {string} The file, `rows.json` in a new folder of its own,
 *   `summ-sweep-` and six letters and digits, that the user alone can
 *   read
 */
export function saveRows(rows, tmpdir) {
  const folder = fs.mkdtempSync(path.join(tmpdir, "summ-sweep-"));
  const file = path.join(folder, "rows.json");
  fs.writeFileSync(file, `${JSON.stringify(rows, jsonValue, 2)}\n`, {
    flag: "wx",
    mode: 0o600,
  });
  return file;
}

/**
 * The rows the csv utility refuses, each with its reason.
 *
 * @param {object[]} rows - The rows, at least one
 * @param {string} header - The template's header
 * @param {function(object[], string): string} [csvText] - The utility's
 *   check of the rows, `summCsvText`; a test gives another
 * @returns {Array<{number: number, row: object, problem: string}>} Each
 *   row it refuses, by its number from 1, with the utility's reason, once
 *   for each reason; none when every row passes
 * @throws {Error} The utility's error when it names no row, as for a
 *   header that is not Summ's
 */
export function refusedRows(rows, header, csvText = summCsvText) {
  try {
    csvText(rows, header);
    return [];
  } catch (thrown) {
    const named = (thrown.problems ?? []).map((text) => ROW_PROBLEM.exec(text));
    if (named.length === 0 || named.includes(null)) throw thrown;
    return named.map(([, number, problem]) => ({
      number: Number(number),
      row: rows[Number(number) - 1],
      problem,
    }));
  }
}

/**
 * A row's amount as text: its whole tokens, when it is `{raw, decimals}`
 * as the sweep makes it, else the value as it is, as a row of a bug may
 * hold.
 *
 * @param {*} amount - The amount
 * @returns {string} The text
 */
function amountText(amount) {
  return typeof amount?.raw === "bigint"
    ? decimalText(amount.raw, amount.decimals)
    : String(amount);
}

/**
 * The problems of the rows the csv utility refused, as the report lists
 * its problems: each by its transaction's hash.
 *
 * @param {Array<{number: number, row: object, problem: string}>} refused -
 *   The rows, from `refusedRows`
 * @param {?string} saved - The saved rows, from `saveRows`
 * @returns {Array<{hash: string, problem: string}>} The problems
 */
export function refusalProblems(refused, saved) {
  return refused.map(({ number, row, problem }) => ({
    hash: row.id,
    problem: `the csv utility refused row ${number} of ${saved}, ${row.type} of ${amountText(row.baseAmount)} ${row.baseCurrency}: ${problem}`,
  }));
}

/**
 * A word for the shell, whole: in single quotes, each quote in it written
 * as `'\''`.
 *
 * @param {string} text - The word
 * @returns {string} The word, quoted
 */
function shellWord(text) {
  return `'${text.replaceAll("'", "'\\''")}'`;
}

/**
 * The steps that write the csv from the saved rows, once the csv utility
 * has refused some of them.
 *
 * @param {object} found - What the run found
 * @param {string} found.saved - The saved rows, from `saveRows`
 * @param {number} found.refused - How many rows the utility refused
 * @param {number} found.total - How many rows the run made
 * @param {string} found.template - The owner's template
 * @param {string} found.out - The csv the run was to write, `--out`
 * @returns {{headline: string, lines: string[]}} The warning that says
 *   what happened, and the steps: what to do, the command that writes the
 *   csv with the copy of the utility the sweep installs, typed in any
 *   folder, and the one for crypto-price-fetchers' own folder, after a
 *   fix to the utility there
 */
export function finishSteps({ saved, refused, total, template, out }) {
  const options = [
    `--rows ${shellWord(path.resolve(saved))}`,
    `--template ${shellWord(path.resolve(template))}`,
    `--out ${shellWord(path.resolve(out))}`,
  ].join(" ");
  return {
    headline: `Warning: the csv utility refused ${refused} of the ${total} rows, so no csv was written. The report is written, and every row is saved in ${saved}.`,
    lines: [
      `To write the csv, correct each refused row in ${saved}, or remove it and add its transaction to Summ by hand, then run this command, in any folder:`,
      `node ${shellWord(SUMM_CSV)} ${options}`,
      "If the csv utility refused a row wrongly, fix the utility in crypto-price-fetchers, then run this command in that repo's folder:",
      `npm run summ-csv -- ${options}`,
    ],
  };
}
