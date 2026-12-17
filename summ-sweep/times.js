/**
 * Times as the Summ sweep and the page tool write them: in UTC.
 * @module summ-sweep/times
 *
 * What: the sweep's messages, the rows' notes and the page tool's summary
 * write times as `YYYY-MM-DD HH:MM:SS`, in UTC, the time zone Summ must be
 * set to. `timeText` writes seconds since 1970 as such a time.
 *
 * How: it cuts the ISO text of `Date`, in UTC, to the second.
 *
 * Fit: `summ-sweep/command-line.js` names the times of its messages with
 * it, the span of the range's days in UTC among them, `summ-sweep/gaps.js`
 * writes the time in a row's note, and the page tool's command line,
 * `summ-pages/pages-command.js`, writes the times of the earliest and
 * latest rows of its summary.
 */

/**
 * A time as the rows' notes write it.
 *
 * @param {number} seconds - Seconds since 1970
 * @returns {string} Such as `2026-11-04 19:22:55`, in UTC
 */
export function timeText(seconds) {
  return new Date(seconds * 1000).toISOString().slice(0, 19).replace("T", " ");
}
