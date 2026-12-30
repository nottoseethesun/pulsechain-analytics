/**
 * Tests for the rows a sweep keeps for the csv utility
 * (`summ-sweep/saved-rows.js`): the rows saved in a folder of their own
 * in the temp folder, readable by the user alone, in the form the
 * utility's own command reads with `--rows`; the rows the utility
 * refuses, each by its number with the utility's reason; and the steps
 * that write the csv from the saved rows, each command complete, with
 * every path quoted for the shell. The commands are run as the user would
 * run them, with the utility's command file that the sweep installs.
 * @module test/summ-sweep-saved-rows.test
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  readTemplateHeader,
  summCsvText,
} from "crypto-price-fetchers/summ-csv";
import { legRow } from "../summ-sweep/rows.js";
import {
  finishSteps,
  refusedRows,
  saveRows,
} from "../summ-sweep/saved-rows.js";
import {
  HEX,
  ONE,
  POOL,
  TEMPLATE_HEADER,
  WALLET,
  hashOf,
  removeTempFolders,
  tempFolder,
} from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/**
 * A row of HEX the wallet earned, as the sweep makes one.
 *
 * @param {number} n - Its transaction's number
 * @param {bigint} amount - Its amount, in HEX's smallest units
 * @returns {object} The row
 */
function incomeRow(n, amount) {
  return legRow(
    { timestamp: 1_700_000_000 + n, hash: hashOf(n), token: HEX, decimals: 8 },
    {
      type: "income",
      symbol: "HEX",
      amount,
      from: POOL,
      to: WALLET,
      description: `Income ${n}.`,
    },
  );
}

/**
 * A folder of the test's own, whose name holds a space and a quote, as
 * the shell must be given them, and a template in it.
 *
 * @returns {{top: string, template: string}} The folder, and the template
 */
function folderWithTemplate() {
  const top = tempFolder("summ sweep's rows-");
  const template = path.join(top, "summ template.csv");
  fs.writeFileSync(template, `${TEMPLATE_HEADER}\n`);
  return { top, template };
}

/**
 * The words of a command, as the shell reads them: each in single
 * quotes, with a quote in one written as `'\''`, or bare.
 *
 * @param {string} command - The command
 * @returns {string[]} Its words
 */
function wordsOf(command) {
  return [...command.matchAll(/'((?:[^']|'\\'')*)'|(\S+)/g)].map(
    ([, quoted, bare]) =>
      quoted === undefined ? bare : quoted.replaceAll("'\\''", "'"),
  );
}

/**
 * Runs a command that `finishSteps` gives as `node <file> <arguments>`,
 * with the node that runs the tests.
 *
 * @param {string} command - The command
 * @returns {string} What it printed
 */
function runNodeCommand(command) {
  const [node, ...rest] = wordsOf(command);
  assert.equal(node, "node");
  return execFileSync(process.execPath, rest, { encoding: "utf8" });
}

describe("saveRows", () => {
  it("saves the rows in a folder of their own in the temp folder, readable by the user alone, in the form the csv utility's command reads", () => {
    const { top, template } = folderWithTemplate();
    const rows = [incomeRow(1, ONE), incomeRow(2, 2n * ONE)];
    const out = path.join(top, "rows.csv");

    const saved = saveRows(rows, top);
    const steps = finishSteps({ saved, refused: 0, total: 2, template, out });
    const printed = runNodeCommand(steps.lines[1]);

    assert.equal(path.dirname(path.dirname(saved)), top);
    assert.match(path.basename(path.dirname(saved)), /^summ-sweep-/);
    assert.equal(path.basename(saved), "rows.json");
    assert.equal(fs.statSync(path.dirname(saved)).mode & 0o777, 0o700);
    assert.equal(fs.statSync(saved).mode & 0o777, 0o600);
    assert.match(printed, /2 rows/);
    assert.equal(
      fs.readFileSync(out, "utf8"),
      summCsvText(rows, readTemplateHeader(template)),
    );
  });

  it("saves each run's rows in a folder of its own", () => {
    const { top } = folderWithTemplate();

    const first = saveRows([incomeRow(1, ONE)], top);
    const second = saveRows([incomeRow(1, ONE)], top);

    assert.notEqual(path.dirname(first), path.dirname(second));
  });
});

describe("refusedRows", () => {
  it("gives each row the csv utility refuses, by its number, with the utility's reason, and none when every row passes", () => {
    const { template } = folderWithTemplate();
    const header = readTemplateHeader(template);
    const rows = [incomeRow(1, ONE), incomeRow(2, 0n), incomeRow(3, ONE)];

    const none = refusedRows([rows[0], rows[2]], header);
    const refused = refusedRows(rows, header);

    assert.deepEqual(none, []);
    assert.equal(refused.length, 1);
    assert.equal(refused[0].number, 2);
    assert.equal(refused[0].row, rows[1]);
    assert.match(refused[0].problem, /raw above zero/);
    assert.doesNotMatch(refused[0].problem, /^row 2:/);
  });

  it("passes on an error that names no row, such as one of a header that is not Summ's", () => {
    const rows = [incomeRow(1, ONE)];

    assert.throws(
      () => refusedRows(rows, "Not,Summ's", summCsvText),
      (thrown) => !Array.isArray(thrown.problems),
    );
  });
});

describe("finishSteps", () => {
  it("gives the steps that write the csv from the saved rows: each command complete, every path quoted for the shell", () => {
    const { top, template } = folderWithTemplate();
    const rows = [incomeRow(1, ONE), incomeRow(2, 0n), incomeRow(3, ONE)];
    const saved = saveRows(rows, top);
    const out = path.join(top, "missing rows.csv");

    const steps = finishSteps({ saved, refused: 1, total: 3, template, out });

    const quoted = (file) => `'${file.replaceAll("'", "'\\''")}'`;
    const options = `--rows ${quoted(saved)} --template ${quoted(template)} --out ${quoted(out)}`;
    assert.equal(
      steps.headline,
      `Warning: the csv utility refused 1 of the 3 rows, so no csv was written. The report is written, and every row is saved in ${saved}.`,
    );
    assert.equal(
      steps.lines[0],
      `To write the csv, correct each refused row in ${saved}, or remove it and add its transaction to Summ by hand, then run this command, in any folder:`,
    );
    assert.match(
      steps.lines[1],
      /^node '\/.+\/crypto-price-fetchers\/bin\/summ-csv\.js' --rows /,
    );
    assert.ok(steps.lines[1].endsWith(` ${options}`), steps.lines[1]);
    assert.equal(
      steps.lines[2],
      "If the csv utility refused a row wrongly, fix the utility in crypto-price-fetchers, then run this command in that repo's folder:",
    );
    assert.equal(steps.lines[3], `npm run summ-csv -- ${options}`);
    assert.equal(steps.lines.length, 4);
  });

  it("gives a command that writes the csv once the refused row is removed from the saved rows", () => {
    const { top, template } = folderWithTemplate();
    const rows = [incomeRow(1, ONE), incomeRow(2, 0n), incomeRow(3, ONE)];
    const saved = saveRows(rows, top);
    const out = path.join(top, "rows.csv");
    const steps = finishSteps({ saved, refused: 1, total: 3, template, out });

    const kept = JSON.parse(fs.readFileSync(saved, "utf8"));
    fs.writeFileSync(saved, JSON.stringify([kept[0], kept[2]]));
    runNodeCommand(steps.lines[1]);

    assert.equal(
      fs.readFileSync(out, "utf8"),
      summCsvText([rows[0], rows[2]], readTemplateHeader(template)),
    );
  });
});
