/**
 * The report of a sweep of a wallet against Summ, as json.
 * @module summ-sweep/report
 *
 * What: the report lists what a sweep found, for Claude to act on: the
 * splits to fix in Summ, the legs and parts Summ lacks, the questions for
 * the owner, Summ's legs no chain leg matched, the rows Summ marks with a
 * missing price, the rows with a leg Summ holds as the wrong one of two
 * tokens it prints alike, the rows whose legs of such tokens only Summ's
 * `inspect_transaction` can tell apart, and the problems, after the
 * wallet, its blocks and the start of the day of Summ's newest sync of
 * the wallet.
 *
 * How: a Summ leg is written as its row's ids and category, with its
 * amount and symbol as Summ prints them. A BigInt is written as decimal
 * text, json having no BigInt, a Map as an object and a Set as a list.
 *
 * Fit: `summ-sweep/command-line.js` writes the text `reportText` gives,
 * from what `sweepWallet` (`summ-sweep/sweep.js`) gave, at `--report`.
 */

/**
 * A value of a report as json writes it: a BigInt as decimal text, a Map
 * as an object, a Set as a list.
 *
 * @param {string} _key - The key, unused
 * @param {*} value - The value
 * @returns {*} What json writes
 */
function jsonValue(_key, value) {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Map) return Object.fromEntries(value);
  if (value instanceof Set) return [...value];
  return value;
}

/**
 * The report of a sweep.
 *
 * @param {object} result - What `sweepWallet` gave
 * @param {object} range - The wallet, its blocks, and the start of the day
 *   of Summ's newest sync of the wallet, in seconds since 1970
 * @returns {object} The report
 */
function reportOf(result, range) {
  const summ = (leg) => ({
    actionId: leg.row.actionId,
    transactionIds: leg.row.transactionIds,
    category: leg.row.category,
    amount: leg.amount,
    symbol: leg.symbol,
  });
  return {
    ...range,
    fixes: result.fixes.map(({ summLeg, ...fix }) => ({
      ...fix,
      summ: summ(summLeg),
    })),
    unmatched: result.unmatched.map(({ split: _split, ...leg }) => leg),
    questions: result.questions,
    summUnmatched: result.summUnmatched.map((leg) => ({
      hash: leg.hash,
      direction: leg.direction,
      ...summ(leg),
    })),
    missingPrices: result.missingPrices,
    tokenFixes: result.tokenFixes,
    tokenUnsettled: result.tokenUnsettled,
    problems: result.problems,
  };
}

/**
 * The text of a sweep's report.
 *
 * @param {object} result - What `sweepWallet` gave
 * @param {object} range - The wallet, its blocks, and the start of the day
 *   of Summ's newest sync of the wallet, in seconds since 1970
 * @returns {string} The report, as json, ending with a newline
 */
export function reportText(result, range) {
  return `${JSON.stringify(reportOf(result, range), jsonValue, 2)}\n`;
}
