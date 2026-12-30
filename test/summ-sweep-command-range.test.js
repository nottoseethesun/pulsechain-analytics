/**
 * Tests for the command line of the Summ sweep
 * (`summ-sweep/command-line.js`) on the days it is given: the day of
 * Summ's newest sync of the wallet, a range past the chain's newest
 * block, and the time zone the range's days are read in.
 * `summ-sweep-command.test.js` tests its options, its settings, the two
 * files it writes and its help.
 * @module test/summ-sweep-command-range.test
 *
 * The command line runs on a repo top in a temp folder of its own, with
 * the stand-in chain of `helpers/summ-sweep-case.js` and Summ's page
 * written by `helpers/summ-pages.js` (`helpers/summ-sweep-command-run.js`),
 * whose shipped settings read the days in UTC, unless a test names
 * another zone. The chain's blocks run from 2023-11-14 22:13:20 UTC, block
 * 0's time, to 2023-11-15 01:00:00 UTC, block 1000's, 10 seconds apart,
 * so 2023-11-15 in UTC holds blocks 640 to 1000, block 640 made in its
 * first second, and in Asia/Tokyo, nine hours ahead of UTC, all of them.
 * One test moves block 639 to the last second of 2023-11-14 in UTC.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { argsFor, repo, runOn } from "./helpers/summ-sweep-command-run.js";
import { removeTempFolders, sweepChain } from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/**
 * Writes a repo top's shipped time zone, `timeZone` in its
 * `config-example.json`.
 *
 * @param {string} top - The repo top
 * @param {?string} zone - The zone, or null for the platform's own
 */
function shipZone(top, zone) {
  const file = path.join(top, "config-example.json");
  const shipped = JSON.parse(fs.readFileSync(file, "utf8"));
  fs.writeFileSync(file, JSON.stringify({ ...shipped, timeZone: zone }));
}

/**
 * Runs a function with the platform set to a time zone, as the
 * environment variable TZ sets it, which Node reads again each time it
 * changes, then sets the platform's zone back.
 *
 * @param {string} zone - The zone, such as Asia/Tokyo
 * @param {function(): Promise<*>} run - The function
 * @returns {Promise<*>} What the function gave
 */
async function withPlatformZone(zone, run) {
  const before = process.env.TZ;
  process.env.TZ = zone;
  try {
    return await run();
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
}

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

/** 2023-11-14 23:59:59 UTC, the last second of that day in UTC, in seconds since 1970. */
const LAST_SECOND_OF_14 = 1_700_006_399;

/**
 * The case's chain, with block 639 made at 2023-11-14 23:59:59 UTC, the
 * last second of that day, beside block 640, made at 2023-11-15
 * 00:00:00 UTC, the first second of the next, as in the case.
 *
 * @returns {Object} The chain's provider
 */
function lastSecondChain() {
  const chain = sweepChain();
  const blockOf = chain.getBlock.bind(chain);
  chain.getBlock = async (number, ...rest) => {
    const block = await blockOf(number, ...rest);
    return number === 639 ? { ...block, timestamp: LAST_SECOND_OF_14 } : block;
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

  it("warns as it ends when the range's last day ends after the chain's newest block, sweeping up to it", async () => {
    const top = repo();
    const run = await runOn(top, argsFor(top, { "--end-date": "2026-11-30" }));
    assert.equal(run.code, 0, run.err);
    assert.match(
      run.err,
      /^Warning: --end-date's day, 2026-11-30, ends after the chain's newest block, 1000, made at .* UTC: the sweep stops at that block, and a run once the day has ended sweeps the rest\.$/m,
    );
    assert.doesNotMatch(run.out, /--end-date's day/);
    assert.match(run.out, /Blocks 0 to 1000: /);
  });

  it("warns that the range's last day ends after the chain's newest block, sweeping up to the block it read first", async () => {
    const top = repo();
    const run = await runOn(top, argsFor(top, { "--end-date": "2026-11-30" }), {
      makeChain: growingChain,
    });
    assert.equal(run.code, 0, run.err);
    assert.match(
      run.err,
      /^Warning: --end-date's day, 2026-11-30, ends after the chain's newest block, 1000, made at .* UTC: the sweep stops at that block/m,
    );
    assert.match(run.out, /Blocks 0 to 1000: /);
  });
});

describe("the Summ sweep's command line, on the time zone of its days", () => {
  /** A range of one day, 2023-11-15. */
  const DAYS = { "--start-date": "2023-11-15", "--end-date": "2023-11-15" };

  /**
   * Asserts that a run read 2023-11-15 in Asia/Tokyo, and said so.
   *
   * @param {{code: number, out: string, err: string}} run - The run
   */
  function readInTokyo(run) {
    assert.equal(run.code, 0, run.err);
    assert.match(
      run.out,
      /^The days 2023-11-15 to 2023-11-15, in Asia\/Tokyo, run from 2023-11-14 15:00:00 UTC to 2023-11-15 14:59:59 UTC\.\n/,
    );
    assert.match(run.out, /Blocks 0 to 1000: /);
  }

  it("takes in the blocks made in the first and the last second of the range, and leaves out those made a second outside it", async () => {
    const fourteenth = repo();
    const ofFourteenth = await runOn(
      fourteenth,
      argsFor(fourteenth, {
        "--start-date": "2023-11-14",
        "--end-date": "2023-11-14",
      }),
      { makeChain: lastSecondChain },
    );
    assert.equal(ofFourteenth.code, 0, ofFourteenth.err);
    assert.match(
      ofFourteenth.out,
      /^The days 2023-11-14 to 2023-11-14, in UTC, run from 2023-11-14 00:00:00 UTC to 2023-11-14 23:59:59 UTC\.\n/,
    );
    assert.match(ofFourteenth.out, /Blocks 0 to 639: /);

    const fifteenth = repo();
    const ofFifteenth = await runOn(fifteenth, argsFor(fifteenth, DAYS), {
      makeChain: lastSecondChain,
    });
    assert.equal(ofFifteenth.code, 0, ofFifteenth.err);
    assert.match(ofFifteenth.out, /Blocks 640 to 1000: /);
  });

  it("reads --start-date and --end-date in --time-zone, else in the top config.json's timeZone, else in the zone the platform is set to, saying the zone and the days' span in UTC", async () => {
    const utc = repo();
    const inUtc = await runOn(utc, argsFor(utc, DAYS));
    assert.equal(inUtc.code, 0, inUtc.err);
    assert.match(
      inUtc.out,
      /^The days 2023-11-15 to 2023-11-15, in UTC, run from 2023-11-15 00:00:00 UTC to 2023-11-15 23:59:59 UTC\.\n/,
    );
    assert.match(inUtc.out, /Blocks 640 to 1000: /);

    const typed = repo();
    readInTokyo(
      await runOn(
        typed,
        argsFor(typed, { ...DAYS, "--time-zone": "Asia/Tokyo" }),
      ),
    );

    const set = repo();
    fs.writeFileSync(
      path.join(set, "config.json"),
      JSON.stringify({ timeZone: "Asia/Tokyo" }),
    );
    readInTokyo(await runOn(set, argsFor(set, DAYS)));

    const platform = repo();
    shipZone(platform, null);
    readInTokyo(
      await withPlatformZone("Asia/Tokyo", () =>
        runOn(platform, argsFor(platform, DAYS)),
      ),
    );
  });

  it("names, beside --time-zone in --help, the zone the days are read in when it is not typed: the top config.json's timeZone, as crypto-price-fetchers' list spells it, else the zone the platform is set to, else none, and unknown when the top settings are refused", async () => {
    const helpOf = async (top) => {
      const run = await runOn(top, ["--help"]);
      assert.equal(run.code, 0, run.err);
      return run.out.replace(/\s+/g, " ");
    };
    const assertNames = (help, words) =>
      assert.ok(help.includes(`(default: ${words}) --summ-synced-to`), help);
    const set = repo();
    fs.writeFileSync(
      path.join(set, "config.json"),
      JSON.stringify({ timeZone: "asia/tokyo" }),
    );
    assertNames(
      await helpOf(set),
      "Asia/Tokyo, the timeZone of your config.json",
    );
    const platform = repo();
    shipZone(platform, null);
    assertNames(
      await withPlatformZone("Asia/Tokyo", () => helpOf(platform)),
      "Asia/Tokyo, the zone this computer is set to",
    );
    assertNames(
      await withPlatformZone("EST5EDT", () => helpOf(platform)),
      "none, since this computer is set to no time zone named in full",
    );
    const refused = repo();
    fs.writeFileSync(
      path.join(refused, "config.json"),
      JSON.stringify({ timeZone: "CDT" }),
    );
    assertNames(
      await helpOf(refused),
      "unknown, since the settings that name it cannot be read",
    );
  });

  it("ends a range at the start of the day after its last, read in its time zone, so a last day of 25 hours, as America/Chicago's 2026-11-01, when its clocks go back, runs to 05:59:59 UTC on the day after", async () => {
    const top = repo();
    const run = await runOn(
      top,
      argsFor(top, {
        "--start-date": "2026-11-01",
        "--end-date": "2026-11-01",
        "--time-zone": "America/Chicago",
      }),
    );
    assert.equal(run.code, 1, run.err);
    assert.match(
      run.out,
      /^The days 2026-11-01 to 2026-11-01, in America\/Chicago, run from 2026-11-01 05:00:00 UTC to 2026-11-02 05:59:59 UTC\.\n/,
    );
  });

  it("refuses a run when nothing names its time zone and the platform is set to none named in full, naming --time-zone and timeZone, before it asks the chain anything, writing neither file", async () => {
    const top = repo();
    shipZone(top, null);
    const run = await withPlatformZone("EST5EDT", () =>
      runOn(top, argsFor(top)),
    );
    assert.equal(run.code, 1);
    assert.match(
      run.err,
      /give --time-zone, or name the zone in timeZone in your config\.json/,
    );
    assert.equal(run.chainMade, false);
    assert.equal(fs.existsSync(path.join(top, "report.json")), false);
    assert.equal(fs.existsSync(path.join(top, "rows.csv")), false);
  });

  it("refuses a --time-zone, and a timeZone in the top config.json, that is no time zone named in full, such as CDT, naming the option or the file, before it asks the chain anything", async () => {
    const typed = repo();
    const run = await runOn(typed, argsFor(typed, { "--time-zone": "CDT" }));
    assert.equal(run.code, 1);
    assert.ok(
      run.err.includes(
        "error: option '--time-zone <zone>' argument 'CDT' is invalid. Not a time zone named in full, such as America/Chicago, or UTC.",
      ),
      run.err,
    );
    assert.equal(run.chainMade, false);

    const set = repo();
    fs.writeFileSync(
      path.join(set, "config.json"),
      JSON.stringify({ timeZone: "CDT" }),
    );
    const setRun = await runOn(set, argsFor(set));
    assert.equal(setRun.code, 1);
    assert.ok(
      setRun.err.includes(
        `${path.join(set, "config.json")} → timeZone must be a time zone named in full, such as America/Chicago, or UTC, or null for the platform's own; it is "CDT"`,
      ),
      setRun.err,
    );
    assert.equal(setRun.chainMade, false);
  });
});
