/**
 * Tests for the command line of the Summ sweep
 * (`summ-sweep/command-line.js`) on the days it is given: the day of
 * Summ's newest sync of the wallet, and a range past the chain's newest
 * block. `summ-sweep-command.test.js` tests its options, its settings, the
 * two files it writes and its help.
 * @module test/summ-sweep-command-range.test
 *
 * The command line runs on a repo top in a temp folder of its own, with
 * the stand-in chain of `helpers/summ-sweep-case.js` and Summ's page
 * written by `helpers/summ-pages.js` (`helpers/summ-sweep-command-run.js`).
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { argsFor, repo, runOn } from "./helpers/summ-sweep-command-run.js";
import { removeTempFolders, sweepChain } from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/**
 * The case's chain, which makes a block once its newest has been read, as
 * PulseChain makes one every 10 seconds while a sweep looks up its blocks.
 *
 * @returns {Object} The chain's provider
 */
function growingChain() {
  const chain = sweepChain();
  const newest = chain.getBlockNumber.bind(chain);
  let reads = 0;
  chain.getBlockNumber = async () => {
    reads += 1;
    return (await newest()) + (reads > 1 ? 1 : 0);
  };
  return chain;
}

describe("the Summ sweep's command line, on a range past the chain's newest block, and on the day of Summ's newest sync", () => {
  it("refuses a range that begins after the chain's newest block, writing nothing", async () => {
    const top = repo();
    const run = await runOn(
      top,
      argsFor(top, {
        "--start-date": "2026-11-01",
        "--end-date": "2026-11-02",
      }),
    );
    assert.equal(run.code, 1, run.err);
    assert.match(
      run.err,
      /--start-date's day, 2026-11-01, begins after the chain's newest block, 1000, made at /,
    );
    assert.equal(fs.existsSync(path.join(top, "report.json")), false);
    assert.equal(fs.existsSync(path.join(top, "rows.csv")), false);
  });

  it("refuses a --summ-synced-to after today, asking the chain nothing", async () => {
    const top = repo();
    const run = await runOn(
      top,
      argsFor(top, { "--summ-synced-to": "2999-01-01" }),
    );
    assert.equal(run.code, 1, run.err);
    assert.match(run.err, /"2999-01-01" is after today/);
    assert.equal(run.chainMade, false);
  });

  it("takes a --summ-synced-to up to today as the start of its day, in UTC", async () => {
    const onTheDay = repo();
    const run = await runOn(
      onTheDay,
      argsFor(onTheDay, { "--summ-synced-to": "2023-11-14" }),
    );
    assert.equal(run.code, 0, run.err);
    const report = JSON.parse(
      fs.readFileSync(path.join(onTheDay, "report.json"), "utf8"),
    );
    assert.equal(report.summSyncedTo, 1_699_920_000);
    assert.match(
      fs.readFileSync(path.join(onTheDay, "rows.csv"), "utf8"),
      / It is later than 2023-11-14 00:00:00 UTC, the start of the day this run was given for Summ's newest sync of the wallet, so its gas is left off, for Summ's sync to bring\./,
    );

    const today = new Date().toISOString().slice(0, 10);
    const onToday = repo();
    const todayRun = await runOn(
      onToday,
      argsFor(onToday, { "--summ-synced-to": today }),
    );
    assert.equal(todayRun.code, 0, todayRun.err);
    const todayReport = JSON.parse(
      fs.readFileSync(path.join(onToday, "report.json"), "utf8"),
    );
    assert.equal(
      todayReport.summSyncedTo,
      Date.parse(`${today}T00:00:00Z`) / 1000,
    );
  });

  it("says so when the range's last day ends after the chain's newest block, sweeping up to it", async () => {
    const top = repo();
    const run = await runOn(top, argsFor(top, { "--end-date": "2026-11-30" }));
    assert.equal(run.code, 0, run.err);
    assert.match(
      run.out,
      /--end-date's day, 2026-11-30, ends after the chain's newest block, 1000, made at .* UTC: the sweep stops at that block/,
    );
    assert.match(run.out, /Blocks 0 to 1000: /);
  });

  it("says the range's last day ends after the chain's newest block, sweeping up to the block it read first", async () => {
    const top = repo();
    const run = await runOn(top, argsFor(top, { "--end-date": "2026-11-30" }), {
      makeChain: growingChain,
    });
    assert.equal(run.code, 0, run.err);
    assert.match(
      run.out,
      /--end-date's day, 2026-11-30, ends after the chain's newest block, 1000, made at .* UTC: the sweep stops at that block/,
    );
    assert.match(run.out, /Blocks 0 to 1000: /);
  });
});
