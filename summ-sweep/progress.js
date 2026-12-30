/**
 * The lines a sweep prints on stderr as it goes, so a run of hours shows
 * what it is doing.
 * @module summ-sweep/progress
 *
 * What: a sweep spends almost all its time reading the chain, in steps,
 * and one of them, the search for PLS from elsewhere, took hours over a
 * validator's year. `progressLines` gives `step`, which prints a line as
 * each step starts, and two makers of the callbacks through which
 * `wallet-history/` tells its progress: `blocks`, for a search that works
 * through a range of blocks from its first, and `count`, for items read
 * one by one. Such a callback prints a line once a minute has passed
 * since the last line, with how far the step has come: the block a
 * search has reached, its share of the range and what it has found, or
 * how many items of how many are done. So a long step shows it is moving,
 * without a line for each of its thousands of requests. Each line begins
 * with the time since the run began, in hours, minutes and seconds.
 *
 * How: the clock is a function the caller gives, `Date.now` for a run, so
 * the tests set the time themselves.
 *
 * Fit: `summ-sweep/command-line.js` makes the lines, for stderr, so
 * stdout keeps the summary of what the sweep found, and
 * `summ-sweep/sweep.js` prints them as it reads the chain. `QUIET` prints
 * nothing, for a sweep run without the command line, as most tests run
 * it.
 */

/** The least time between two lines of a step's progress, in milliseconds. */
const MINUTE_MS = 60_000;

/**
 * A time since the run began, as hours, minutes and seconds.
 *
 * @param {number} ms - The time, in milliseconds
 * @returns {string} Such as `1:02:05`
 */
function clockText(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60) % 60;
  const hours = Math.floor(seconds / 3600);
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * The share of a range of blocks a search has come through, in whole
 * hundredths.
 *
 * @param {number} block - The last block searched
 * @param {{fromBlock: number, toBlock: number}} range - The range
 * @returns {number} The share, from 0 to 100
 */
function shareDone(block, { fromBlock, toBlock }) {
  const width = toBlock - fromBlock + 1;
  if (width <= 0) return 100;
  return Math.floor(((block - fromBlock + 1) * 100) / width);
}

/**
 * The lines of a sweep's progress.
 *
 * @param {function(string): void} write - Prints a line, without its
 *   newline
 * @param {function(): number} now - The time, in milliseconds
 * @returns {{step: function(string): void,
 *   blocks: function(string, {fromBlock: number, toBlock: number}, string):
 *   function({block: number, found: number}): void,
 *   count: function(string, string):
 *   function({done: number, of: number}): void}} `step`, which prints a
 *   step's line; `blocks`, which makes the callback of a search of a
 *   range of blocks from what it does, the range and the noun of what it
 *   finds; and `count`, which makes the callback of items read one by one
 *   from what it does and the noun of its items
 */
export function progressLines(write, now) {
  const began = now();
  const last = { at: began };
  const say = (text) => {
    last.at = now();
    write(`${clockText(last.at - began)} ${text}`);
  };
  const due = () => now() - last.at >= MINUTE_MS;
  return {
    step: say,
    blocks:
      (text, range, noun) =>
      ({ block, found }) => {
        if (!due()) return;
        say(
          `${text}: at block ${block}, ${shareDone(block, range)}% of blocks ${range.fromBlock} to ${range.toBlock}, ${found} ${noun} found so far.`,
        );
      },
    count:
      (text, noun) =>
      ({ done, of }) => {
        if (!due()) return;
        say(`${text}: ${done} of ${of} ${noun} done.`);
      },
  };
}

/** Progress lines that print nothing. */
export const QUIET = Object.freeze({
  step: () => undefined,
  blocks: () => () => undefined,
  count: () => () => undefined,
});
