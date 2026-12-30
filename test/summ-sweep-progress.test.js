/**
 * Tests for the lines a sweep prints on stderr as it goes
 * (`summ-sweep/progress.js`): a line as each step starts, and lines of a
 * long step's progress at most once a minute, each line led by the time
 * since the run began.
 * @module test/summ-sweep-progress.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { QUIET, progressLines } from "../summ-sweep/progress.js";

/**
 * Progress lines on a clock the test sets, and the lines they printed.
 *
 * @returns {{at: {ms: number}, lines: string[], progress: object}} The
 *   clock's time, in milliseconds since the run began, the lines, and
 *   the progress lines
 */
function onClock() {
  const at = { ms: 0 };
  const lines = [];
  const progress = progressLines(
    (line) => lines.push(line),
    () => at.ms,
  );
  return { at, lines, progress };
}

describe("progressLines", () => {
  it("prints each step as it starts, led by the time since the run began, in hours, minutes and seconds", () => {
    const { at, lines, progress } = onClock();

    progress.step("Reading the receipts of the transactions.");
    at.ms = 3_725_999;
    progress.step("Matching the legs with Summ's rows.");

    assert.deepEqual(lines, [
      "0:00:00 Reading the receipts of the transactions.",
      "1:02:05 Matching the legs with Summ's rows.",
    ]);
  });

  it("prints a search's progress once a minute has passed since the last line, with the block it reached, its share of the range and what it found", () => {
    const { at, lines, progress } = onClock();
    const searched = progress.blocks(
      "Searching for PLS from elsewhere",
      { fromBlock: 1001, toBlock: 2000 },
      "payments",
    );

    at.ms = 59_999;
    searched({ block: 1100, found: 3 });
    at.ms = 60_000;
    searched({ block: 1250, found: 7 });
    at.ms = 90_000;
    searched({ block: 1500, found: 9 });
    at.ms = 120_000;
    searched({ block: 2000, found: 12 });

    assert.deepEqual(lines, [
      "0:01:00 Searching for PLS from elsewhere: at block 1250, 25% of blocks 1001 to 2000, 7 payments found so far.",
      "0:02:00 Searching for PLS from elsewhere: at block 2000, 100% of blocks 1001 to 2000, 12 payments found so far.",
    ]);
  });

  it("prints a count's progress once a minute has passed since the last line, a step's among them", () => {
    const { at, lines, progress } = onClock();
    const traced = progress.count(
      "Tracing the PLS moved by the transactions the wallet sent",
      "transactions",
    );

    at.ms = 30_000;
    progress.step(
      "Tracing the PLS moved by the 3 transactions the wallet sent.",
    );
    at.ms = 89_999;
    traced({ done: 1, of: 3 });
    at.ms = 90_000;
    traced({ done: 2, of: 3 });

    assert.deepEqual(lines, [
      "0:00:30 Tracing the PLS moved by the 3 transactions the wallet sent.",
      "0:01:30 Tracing the PLS moved by the transactions the wallet sent: 2 of 3 transactions done.",
    ]);
  });
});

describe("QUIET", () => {
  it("prints nothing, for a sweep run without a command line", () => {
    const searched = QUIET.blocks(
      "Searching",
      { fromBlock: 1, toBlock: 2 },
      "payments",
    );
    const traced = QUIET.count("Tracing", "transactions");

    assert.equal(QUIET.step("Reading."), undefined);
    assert.equal(searched({ block: 1, found: 0 }), undefined);
    assert.equal(traced({ done: 1, of: 2 }), undefined);
  });
});
