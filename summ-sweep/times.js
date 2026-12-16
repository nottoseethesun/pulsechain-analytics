/**
 * Times as the Summ sweep and the page tool write them: days and times in
 * UTC.
 * @module summ-sweep/times
 *
 * What: the sweep's command line takes days as `YYYY-MM-DD`, in UTC, read
 * by crypto-price-fetchers' `dayStartSeconds`
 * (`crypto-price-fetchers/lib/calendar-day`), and its messages, the rows'
 * notes and the page tool's summary write times as
 * `YYYY-MM-DD HH:MM:SS`. `timeText` writes
 * seconds since 1970 as a time, and `dayText` a day's start as a day.
 *
 * How: both cut the ISO text of `Date`, in UTC, to the second or to the
 * day.
 *
 * Fit: `summ-sweep/command-line.js` names the days and times of its
 * messages with it, `summ-sweep/gaps.js` writes the time in a row's note,
 * and the page tool's command line, `summ-pages/pages-command.js`, writes
 * the times of the earliest and latest rows of its summary.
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

/**
 * A day as the command line takes it.
 *
 * @param {number} seconds - The seconds since 1970 of the day's start
 * @returns {string} Such as `2026-11-04`, in UTC
 */
export function dayText(seconds) {
  return timeText(seconds).slice(0, 10);
}
