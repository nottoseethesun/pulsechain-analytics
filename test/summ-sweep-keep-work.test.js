/**
 * Tests for how the Summ sweep's command line keeps a long run's work
 * (`summ-sweep/command-line.js`, with `summ-sweep/saved-rows.js` and
 * `summ-sweep/progress.js`): the rows it saves for the csv utility on
 * every run that makes rows; a run whose rows the utility refuses, which
 * writes the report and no csv, ends with exit code 0, and prints the
 * steps that write the csv from the saved rows; a csv already at `--out`
 * refused before the chain is asked anything; and a line on stderr as
 * each of its steps starts.
 * @module test/summ-sweep-keep-work.test
 *
 * The runs are those of `helpers/summ-sweep-command-run.js`, whose repo
 * top stands in for the system's temp folder. Its stand-in for the csv
 * utility with a bug, `buggyCsvText`, refuses a row the rules pass, and
 * the real utility, as if fixed, then writes the csv from the saved rows:
 * the owner's case for keeping them.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  argsFor,
  buggyCsvText,
  repo,
  runOn,
} from "./helpers/summ-sweep-command-run.js";
import { removeTempFolders } from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/**
 * The file a run says it saved its rows to.
 *
 * @param {string} out - What the run printed on stdout
 * @returns {string} The file
 */
function savedOf(out) {
  const [, saved] = /^Saved the rows to (.+rows\.json), /m.exec(out);
  return saved;
}

/**
 * Runs a command the run printed, `node <file> <arguments>`, each word
 * in single quotes, with the node that runs the tests.
 *
 * @param {string} command - The command
 * @returns {string} What it printed
 */
function runPrinted(command) {
  const words = [...command.matchAll(/'((?:[^']|'\\'')*)'|(\S+)/g)].map(
    ([, quoted, bare]) =>
      quoted === undefined ? bare : quoted.replaceAll("'\\''", "'"),
  );
  assert.equal(words[0], "node");
  return execFileSync(process.execPath, words.slice(1), { encoding: "utf8" });
}

describe("the work of a long run, kept", () => {
  it("saves the rows on every run that makes rows, says where, and the csv utility's command writes from them the csv the run wrote", async () => {
    const top = repo();
    const run = await runOn(top, argsFor(top));
    const saved = savedOf(run.out);
    const again = path.join(top, "again.csv");

    execFileSync(process.execPath, [
      path.join(
        import.meta.dirname,
        "..",
        "node_modules",
        "crypto-price-fetchers",
        "bin",
        "summ-csv.js",
      ),
      "--rows",
      saved,
      "--template",
      path.join(top, "template.csv"),
      "--out",
      again,
    ]);

    assert.equal(run.code, 0, run.err);
    assert.equal(path.dirname(path.dirname(saved)), top);
    assert.equal(
      fs.readFileSync(again, "utf8"),
      fs.readFileSync(path.join(top, "rows.csv"), "utf8"),
    );
  });

  it("writes the report and no csv when the csv utility refuses a row, ends with exit code 0, and prints the steps that write the csv from the saved rows", async () => {
    const top = repo();
    const normal = repo();
    await runOn(normal, argsFor(normal));

    const run = await runOn(top, argsFor(top), { csvText: buggyCsvText });

    const saved = savedOf(run.out);
    const csv = path.join(top, "rows.csv");
    const report = JSON.parse(
      fs.readFileSync(path.join(top, "report.json"), "utf8"),
    );
    const refused = report.problems.filter((one) =>
      one.problem.startsWith("the csv utility refused"),
    );
    const savedRows = JSON.parse(fs.readFileSync(saved, "utf8"));
    assert.equal(run.code, 0, run.err);
    assert.equal(fs.existsSync(csv), false);
    assert.match(
      run.out,
      /^Wrote no csv: the csv utility refused 1 of the 4 rows\.$/m,
    );
    assert.equal(refused.length, 1);
    assert.equal(refused[0].hash, savedRows[1].id);
    assert.match(
      refused[0].problem,
      /^the csv utility refused row 2 of .+rows\.json, remove-liquidity of 4 TKN: Base Amount .*raw above zero/,
    );
    const lines = run.err.trimEnd().split("\n");
    assert.equal(
      lines.at(-6),
      `Warning: ${refused[0].hash}: ${refused[0].problem}`,
    );
    assert.equal(
      lines.at(-5),
      `Warning: the csv utility refused 1 of the 4 rows, so no csv was written. The report is written, and every row is saved in ${saved}.`,
    );
    assert.match(lines.at(-4), /^To write the csv, correct each refused row /);
    assert.match(lines.at(-2), /^If the csv utility refused a row wrongly, /);
    assert.match(lines.at(-1), /^npm run summ-csv -- --rows '/);

    runPrinted(lines.at(-3));

    assert.equal(
      fs.readFileSync(csv, "utf8"),
      fs.readFileSync(path.join(normal, "rows.csv"), "utf8"),
    );
  });

  it("removes, with --replace, the last run's csv when the csv utility refuses a row, saying so", async () => {
    const top = repo();
    const csv = path.join(top, "rows.csv");
    fs.writeFileSync(csv, "the last run's rows\n");

    const run = await runOn(top, [...argsFor(top), "--replace"], {
      csvText: buggyCsvText,
    });

    assert.equal(run.code, 0, run.err);
    assert.equal(fs.existsSync(csv), false);
    assert.match(
      run.out,
      /^Wrote no csv: the csv utility refused 1 of the 4 rows, and the last run's csv at \S+rows\.csv was removed\.$/m,
    );
  });

  it("refuses a csv already at --out without --replace before it asks the chain anything, though the run would have no rows, writing neither file", async () => {
    const top = repo();
    const csv = path.join(top, "rows.csv");
    fs.writeFileSync(csv, "kept");

    const run = await runOn(
      top,
      argsFor(top, {
        "--start-date": "2023-11-13",
        "--end-date": "2023-11-13",
      }),
    );

    assert.equal(run.code, 1);
    assert.match(run.err, /rows\.csv is already there: pass --replace/);
    assert.equal(run.chainMade, false);
    assert.equal(fs.readFileSync(csv, "utf8"), "kept");
    assert.equal(fs.existsSync(path.join(top, "report.json")), false);
  });

  it("prints on stderr a line as each step starts, led by the time since the run began", async () => {
    const top = repo();

    const run = await runOn(top, argsFor(top));

    assert.equal(run.code, 0, run.err);
    assert.deepEqual(run.progress, [
      "0:00:00 Finding the first and last blocks of the days.",
      "0:00:00 Reading the logs of the wallet's token transfers in blocks 0 to 639.",
      "0:00:00 Finding the transactions the wallet sent.",
      "0:00:00 Reading the receipts of the transactions.",
      "0:00:00 Tracing the PLS moved by the 3 transactions the wallet sent.",
      "0:00:00 Searching blocks 0 to 639 for PLS from elsewhere, such as validator withdrawals.",
      "0:00:00 Reading the decimals and symbols of the tokens.",
      "0:00:00 Reading the times of the blocks.",
      "0:00:00 Matching the legs with Summ's rows.",
      "0:00:00 Reading what the positions were owed as the range began.",
    ]);
  });
});
