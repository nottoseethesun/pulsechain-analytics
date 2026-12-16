/**
 * How the ratio chart prints: the title, the chart with its axes' labels,
 * the last ten ratios and the current one, and the CSV.
 * @module chart-price-ratio/ratio-output
 *
 * The chart draws one column for each point, and spans at least
 * `MIN_CHART_COLUMNS` columns: its x-axis spaces four to ten dates under
 * its columns, or one under each point of a series of two or three, each
 * date ten characters wide, or sixteen with its hour, and fewer columns
 * leave the dates no room. A series of fewer points is drawn wider: each
 * point takes the same number of columns, and the columns between two
 * points step from the one's ratio to the other's, so the line joins them
 * straight. A single point prints no chart.
 */

import asciichart from "asciichart";
import fs from "fs";

/** The fewest columns the chart is drawn across. */
export const MIN_CHART_COLUMNS = 90;

/**
 * The days of daily candles GeckoTerminal's free api serves for a pool
 * older than that: 184, as it gave on 2026-11-21. A weekly chart from it
 * has at most this many days' worth of points.
 */
export const GECKOTERMINAL_FREE_DAYS = 184;

/** The least value written to fixed decimal places; a smaller one is written in exponent form. */
const LEAST_FIXED_VALUE = 1e-6;

/**
 * A price or a ratio as the csv and the printed lines write it: to 12
 * decimal places, which keep at least 7 digits from a millionth up, or,
 * for a smaller value, to 12 digits in exponent form, so a tiny price or
 * ratio is never written as 0.
 *
 * @param {number} value - The price or ratio, above 0
 * @returns {string} The value, as text
 */
export function priceText(value) {
  return value >= LEAST_FIXED_VALUE ? value.toFixed(12) : value.toPrecision(12);
}

/**
 * The columns the chart draws a series across: the points themselves, or,
 * for a series too short to span `MIN_CHART_COLUMNS`, each point widened to
 * the same number of columns, with the columns between two points stepping
 * from the one's ratio to the other's.
 *
 * @param {Array<number>} ratios - The ratios, oldest first, at least two
 * @returns {{columns: Array<number>, width: number}} The columns' values, and the columns from one point to the next
 */
export function chartColumns(ratios) {
  const width = Math.max(
    1,
    Math.ceil((MIN_CHART_COLUMNS - 1) / (ratios.length - 1)),
  );
  const columns = ratios.slice(0, -1).flatMap((ratio, i) => {
    const next = ratios[i + 1];
    return Array.from(
      { length: width },
      (_, step) => ratio + ((next - ratio) * step) / width,
    );
  });
  columns.push(ratios[ratios.length - 1]);
  return { columns, width };
}

/**
 * Builds the y-axis' label for a value, with the precision the chart's
 * range needs: 6, 8, 10 or 12 decimals, more for a narrower range, with
 * trailing zeros dropped; for a range under 0.00001, scientific notation
 * with as many digits as keep each row's value apart from the next, so no
 * two rows share a label, near 1 as near 0. A series whose ratios are all
 * the same has one row, labelled with the ratio, written in full.
 *
 * @param {number} min - The lowest ratio
 * @param {number} max - The highest ratio
 * @param {number} rows - The rows the chart is drawn in
 * @returns {function(number): string} The label for a value
 */
function yLabelFormat(min, max, rows) {
  const range = max - min;
  if (range === 0) return (value) => String(value);
  if (range < 0.00001) {
    // The digits that tell a value from the next row's, at the size of
    // the largest value
    const step = range / rows;
    const largest = Math.max(Math.abs(min), Math.abs(max));
    const digits = Math.ceil(Math.log10(largest / step)) + 1;
    return (value) => value.toExponential(Math.min(Math.max(4, digits), 100));
  }
  return (value) => {
    let precision = 6;
    if (range < 0.01) precision = 8;
    if (range < 0.001) precision = 10;
    if (range < 0.0001) precision = 12;
    let formatted = value.toFixed(precision);
    formatted = formatted.replace(/0+$/, "");
    if (formatted.endsWith(".")) formatted = formatted.slice(0, -1);
    return formatted;
  };
}

/**
 * A time as the chart and its rows name it: its day, as YYYY-MM-DD in UTC,
 * and, for an hourly run, its hour too, as YYYY-MM-DD HH:MM.
 *
 * @param {number} timestamp - The time, in milliseconds since 1970
 * @param {string} interval - The run's interval: hourly names the hour
 * @returns {string} The time's name
 */
export function timeLabel(timestamp, interval) {
  const iso = new Date(timestamp).toISOString();
  return interval === "hourly"
    ? iso.replace("T", " ").slice(0, 16)
    : iso.split("T")[0];
}

/**
 * Builds the x-axis' line: sparse dates, or dates and hours, each under the
 * column of the point it names.
 *
 * @param {string} interval - The interval: hourly labels carry the hour
 * @param {Array<number>} chronologicalTimestamps - The points' times, oldest first
 * @param {number} width - The columns from one point to the next (`chartColumns`)
 * @returns {string} The labels, spaced to their columns
 */
function xAxisLine(interval, chronologicalTimestamps, width) {
  const points = chronologicalTimestamps.length;
  const columns = (points - 1) * width + 1;
  const labelCount = Math.min(points, 10, Math.max(4, Math.ceil(columns / 30)));
  const step = Math.floor((points - 1) / (labelCount - 1));

  const labels = [];
  for (let i = 0; i < labelCount - 1; i++) {
    labels.push({
      idx: i * step * width,
      ts: chronologicalTimestamps[i * step],
    });
  }
  labels.push({
    idx: (points - 1) * width,
    ts: chronologicalTimestamps[points - 1],
  });

  const labelTexts = labels.map((l) => timeLabel(l.ts, interval));

  let xAxis = "";
  let prevEnd = 0;
  for (let i = 0; i < labels.length; i++) {
    const { idx } = labels[i];
    const text = labelTexts[i];
    // A label that would run into the one before it is left out
    if (idx < prevEnd + 1 && i > 0) continue;
    xAxis += " ".repeat(idx - prevEnd) + text;
    prevEnd = idx + text.length;
  }
  return xAxis;
}

/**
 * The height asciichart is given. It draws one row more, 31, from the
 * highest ratio's row to the lowest's; a series whose ratios are all the
 * same, one row.
 */
const CHART_HEIGHT = 30;

/**
 * The values asciichart labels the chart's rows with, as it works them
 * out: the highest ratio on the top row, the lowest on the bottom one, and
 * evenly spaced values between them, one a row.
 *
 * @param {number} min - The lowest ratio
 * @param {number} max - The highest ratio
 * @param {number} height - The height asciichart is given, in rows; it
 *   draws one row more
 * @returns {Array<number>} Each row's value, top first
 */
function drawnLabelValues(min, max, height) {
  const range = Math.abs(max - min);
  const ratio = range !== 0 ? height / range : 1;
  const min2 = Math.round(min * ratio);
  const max2 = Math.round(max * ratio);
  const rows = Math.abs(max2 - min2);
  const values = [];
  for (let y = min2; y <= max2; ++y)
    values.push(rows > 0 ? max - ((y - min2) * range) / rows : y);
  return values;
}

/**
 * Prints the chart of the ratios, oldest left, newest right.
 *
 * @param {string} interval - The interval
 * @param {Array<number>} chronologicalRatios - The ratios, oldest first
 * @param {Array<number>} chronologicalTimestamps - Their times, oldest first
 * @param {function(string): void} print - Prints a line
 */
function printChart(
  interval,
  chronologicalRatios,
  chronologicalTimestamps,
  print,
) {
  const { columns, width } = chartColumns(chronologicalRatios);
  const minRatio = Math.min(...chronologicalRatios);
  const maxRatio = Math.max(...chronologicalRatios);
  const formatYRaw = yLabelFormat(minRatio, maxRatio, CHART_HEIGHT);

  // asciichart draws a series whose ratios are all the same in one row,
  // which it labels with its own number for the row, the ratio rounded to
  // a whole number, so that row is labelled with the ratio itself
  const flat = maxRatio === minRatio;
  const labelValues = flat
    ? [minRatio]
    : drawnLabelValues(minRatio, maxRatio, CHART_HEIGHT);

  // Every label is padded to the longest asciichart draws, so the axis
  // stands in one column
  const rawLabels = labelValues.map(formatYRaw);
  const maxLabelLength = Math.max(...rawLabels.map((l) => l.length), 1);

  const formatY = (value) => {
    const raw = formatYRaw(flat ? minRatio : value);
    return raw.padEnd(maxLabelLength, " ");
  };

  const chartConfig = {
    height: CHART_HEIGHT,
    min: minRatio,
    max: maxRatio,
    format: formatY,
  };

  const chartLines = asciichart.plot(columns, chartConfig).split("\n");
  chartLines.forEach((line) => print(line));

  const yTickWidth = maxLabelLength + 2;
  const xAxis = xAxisLine(interval, chronologicalTimestamps, width);
  print(" ".repeat(yTickWidth) + xAxis);
}

/**
 * Prints the ratios: the title, for a weekly chart from GeckoTerminal the
 * most points it can have, the chart or a note that there is one point, the
 * last ten and the current one, and writes the CSV when asked.
 *
 * @param {Object} run - The run's settings
 * @param {Array<string>} names - Token A's name and token B's
 * @param {string} source - Where the prices came from
 * @param {{rows: Array<Object>, ratios: Array<number>, timestamps: Array<number>}} series - The ratios
 * @param {function(string): void} [print] - Prints a line: the console's log, unless a test reads the lines
 */
export function printRatios(
  run,
  names,
  source,
  { rows, ratios, timestamps },
  print = (line) => console.log(line),
) {
  const [tokenAName, tokenBName] = names;
  const pointsText =
    ratios.length === 1 ? "current only" : `${ratios.length} points`;
  const intervalText = run.useDexToolsOnly ? "current" : run.interval;

  print(
    `\n${tokenAName} / ${tokenBName} ratio (${intervalText}, ${pointsText}) - Source: ${source}`,
  );
  print(`C.A.: ${run.tokenA} / ${run.tokenB}\n`);
  if (run.interval === "weekly" && source.startsWith("GeckoTerminal")) {
    const most = Math.ceil(GECKOTERMINAL_FREE_DAYS / run.weeklyResampleDays);
    print(
      `GeckoTerminal's free api serves about the last ${GECKOTERMINAL_FREE_DAYS} days of candles, so the weekly chart shows at most ${most} points.\n`,
    );
  }

  if (ratios.length > 1) {
    printChart(run.interval, ratios, timestamps, print);
  } else {
    print("(Single data point - no historical chart available)");
    if (!run.useDexToolsOnly) {
      print(
        "Note: This often occurs with new or low-volume pools. Try a shorter interval.\n",
      );
    }
  }

  print("\nRecent ratios (last 10):");
  rows.slice(-10).forEach((r) => print(`${r.date}: ${r.ratio}`));
  print(`\nCurrent ratio: ${priceText(ratios[ratios.length - 1])}`);

  if (run.saveCsv) {
    const csv =
      "date,price_tokenA,price_tokenB,ratio\n" +
      rows
        .map((r) => `${r.date},${r.priceA},${r.priceB},${r.ratio}`)
        .join("\n");
    fs.writeFileSync(run.csvFilename, csv);
    print(`\nCSV saved as ${run.csvFilename}`);
  }
}
