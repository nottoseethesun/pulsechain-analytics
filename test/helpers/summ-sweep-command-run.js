/**
 * Runs the Summ sweep's command line (`summ-sweep/command-line.js`) as
 * its tests do: on a repo top in a temp folder of its own, which stands in
 * both for the folder of the shipped defaults and for the folder of the
 * user's own files, since each of the user's files there has the path its
 * shipped defaults have in the repo, with the stand-in chain of
 * `summ-sweep-case.js` and Summ's page written by `summ-pages.js`;
 * `buggyCsvText`, a stand-in for the csv utility with a bug, which refuses
 * a row the rules pass; and `runPrinted`, which runs a command the sweep
 * prints, with the node that runs the tests.
 * @module test/helpers/summ-sweep-command-run
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { summCsvText } from "crypto-price-fetchers/summ-csv";
import { runSummSweep } from "../../summ-sweep/command-line.js";
import { summPage } from "./summ-pages.js";
import {
  CHAIN,
  TEMPLATE_HEADER,
  WALLET,
  summRows,
  sweepChain,
  tempFolder,
} from "./summ-sweep-case.js";

/**
 * Runs a command the sweep prints, `node <file> <arguments>`, with the
 * node that runs the tests. Its words are read as the shell reads them:
 * each in single quotes, with a quote in one written as `'\''`, or bare.
 *
 * @param {string} command - The command
 * @returns {string} What it printed
 */
export function runPrinted(command) {
  const words = [...command.matchAll(/'((?:[^']|'\\'')*)'|(\S+)/g)].map(
    ([, quoted, bare]) =>
      typeof quoted === "string" ? quoted.replaceAll("'\\''", "'") : bare,
  );
  assert.equal(words[0], "node");
  return execFileSync(process.execPath, words.slice(1), { encoding: "utf8" });
}

/**
 * A repo top in a temp folder, with the chain's facts in its shipped
 * defaults, `config-example.json`, and its time zone, UTC, so a run reads
 * its days in UTC on any computer, and no `config.json` of the owner's
 * over them, a template, Summ's page and, unless left out, the owner's
 * settings, `summ-sweep/config.json`.
 *
 * @param {boolean} [owner] - Whether to write the owner's settings
 * @returns {string} The repo top
 */
export function repo(owner = true) {
  const top = tempFolder("summ-sweep-cli-");
  fs.mkdirSync(path.join(top, "summ-sweep"));
  fs.writeFileSync(
    path.join(top, "config-example.json"),
    JSON.stringify({
      apiKeys: [],
      timeZone: "UTC",
      pulsechain: {
        ...CHAIN,
        chainId: 369,
        rpcEndpoint: "https://rpc.example",
        requestSpacingMs: 0,
      },
    }),
  );
  fs.writeFileSync(path.join(top, "template.csv"), `${TEMPLATE_HEADER}\n`);
  if (owner)
    fs.writeFileSync(
      path.join(top, "summ-sweep", "config.json"),
      JSON.stringify({
        templatePath: path.join(top, "template.csv"),
        summSymbols: {},
        csvSymbols: {},
      }),
    );
  fs.writeFileSync(
    path.join(top, "page-1.txt"),
    summPage({ page: 1, pages: 1, rows: summRows() }),
  );
  fs.writeFileSync(path.join(top, "farms-and-staking-pools.json"), "{}");
  return top;
}

/**
 * The folders a run on a repo top reads its settings from: the repo top,
 * for the shipped defaults and the user's own files alike.
 *
 * @param {string} top - The repo top
 * @returns {{shippedTop: string, own: string}} The folders (`SettingsFolders`, `summ-sweep/settings.js`)
 */
export function foldersOf(top) {
  return { shippedTop: top, own: top };
}

/**
 * The csv utility with a bug: it refuses the second row, which the rules
 * pass, as the utility refuses a row of no amount.
 *
 * @param {object[]} rows - The rows
 * @param {string} header - The template's header
 * @returns {string} The csv's text, which it never gives
 */
export function buggyCsvText(rows, header) {
  return summCsvText(
    rows.map((row, at) =>
      at === 1 ? { ...row, baseAmount: { raw: 0n, decimals: 8 } } : row,
    ),
    header,
  );
}

/**
 * A line of a run's progress, which the run leads with the time since it
 * began (`summ-sweep/progress.js`).
 */
const PROGRESS_LINE = /^\d+:\d\d:\d\d /;

/**
 * Runs the command line on a repo top, with the stand-ins: the rows it
 * saves for the csv utility go to the repo top, which stands in for the
 * system's temp folder, and its clock stands still, so each line of its
 * progress begins `0:00:00`.
 *
 * @param {string} top - The repo top
 * @param {string[]} args - The command line's arguments
 * @param {object} [stand] - The stand-ins a test gives
 * @param {function(): Object} [stand.makeChain] - What makes the chain's
 *   provider: the case's chain, unless a test gives another
 * @param {function(object[], string): string} [stand.csvText] - The csv
 *   utility's check of the rows, `summCsvText`, unless a test gives
 *   another
 * @param {boolean} [stand.terminal] - Whether its stderr stands in for a
 *   terminal (`isTTY`), where its warnings show in their colors
 * @returns {Promise<{code: number, out: string, err: string,
 *   progress: string[], chainMade: boolean}>} What it returned; what it
 *   printed on stdout, and on stderr, less the lines of its progress,
 *   which `progress` holds; and whether it went as far as making the
 *   chain's provider
 */
export async function runOn(
  top,
  args,
  { makeChain = sweepChain, csvText, terminal = false } = {},
) {
  const output = { out: "", err: "", chainMade: false };
  const code = await runSummSweep(
    ["node", "bin/end-user/summ-sweep.js", ...args],
    {
      settingsFolders: foldersOf(top),
      stdout: { write: (text) => (output.out += text) },
      stderr: { write: (text) => (output.err += text), isTTY: terminal },
      makeProvider: () => {
        output.chainMade = true;
        return makeChain();
      },
      tmpdir: top,
      now: () => 0,
      csvText,
    },
  );
  const lines = output.err.split(/(?<=\n)/);
  return {
    code,
    out: output.out,
    err: lines.filter((line) => !PROGRESS_LINE.test(line)).join(""),
    progress: lines
      .filter((line) => PROGRESS_LINE.test(line))
      .map((line) => line.trimEnd()),
    chainMade: output.chainMade,
  };
}

/**
 * The arguments of a run, with any of them changed.
 *
 * @param {string} top - The repo top
 * @param {object} [changes] - The options to change, by name
 * @returns {string[]} The arguments
 */
export function argsFor(top, changes = {}) {
  const options = {
    "--wallet": WALLET,
    "--start-date": "2023-11-14",
    "--end-date": "2023-11-14",
    "--summ-synced-to": "2023-11-15",
    "--summ-results": path.join(top, "page-1.txt"),
    "--farms-and-staking-pools": path.join(top, "farms-and-staking-pools.json"),
    "--out": path.join(top, "rows.csv"),
    "--report": path.join(top, "report.json"),
    ...changes,
  };
  return Object.entries(options).flat();
}
