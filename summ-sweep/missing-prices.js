/**
 * The rows Summ marks with a missing price, each with the leg Summ most
 * likely has no price for.
 * @module summ-sweep/missing-prices
 *
 * What: Summ marks a row with the warning `missingPrice` when it knows no
 * price for one of the row's legs, and values that leg at zero. The
 * sweep's match compares amounts alone, so such a row passes it.
 * `missingPrices` lists each such row, for Claude to price the leg with
 * crypto-price-fetchers and edit it in Summ, with the owner's yes, by the
 * owner's procedures.
 *
 * How: Summ's pages print a row's amounts in and out, each side with its
 * value in USD, and never print the row's fee. So a side valued at 0
 * names the unpriced legs: its amounts. When every side printed has a
 * value, the unpriced leg is the fee, and the row's entry gives the gas of
 * its transaction when the wallet sent it, from the flows of the wallet's
 * own transactions. A side printed with no value leaves the leg unknown.
 * The rows are listed by their time.
 *
 * Fit: `summ-sweep/sweep.js` runs it on Summ's rows, as
 * `summ-sweep/summ-results.js` reads them, with the flows
 * `wallet-history/coin-flows.js` gives; the report lists what it gives
 * under `missingPrices`.
 */

import { decimalText } from "./amounts.js";
import { PLS, PLS_DECIMALS } from "./rows.js";

/** Summ's code for the warning of a missing price. */
const MISSING_PRICE = "missingPrice";

/**
 * The leg of a row Summ most likely has no price for.
 *
 * @param {object} row - The row, as `summ-sweep/summ-results.js` reads it
 * @param {Map<string, bigint>} gasOf - The gas of each transaction the
 *   wallet sent, in wei, by hash in lower case
 * @returns {object} `unpriced`: `legs`, with `legs`, the amounts of each
 *   side valued at 0, each with its `direction`; `fee`, with `gas`, the
 *   transaction's gas as text in PLS, `null` when the wallet did not send
 *   it; or `unknown`
 */
function unpricedOf(row, gasOf) {
  const sides = [
    { direction: "in", items: row.incoming, value: row.incomingValue },
    { direction: "out", items: row.outgoing, value: row.outgoingValue },
  ].filter((side) => side.items.length > 0);
  const zero = sides.filter((side) => side.value === 0);
  if (zero.length > 0)
    return {
      unpriced: "legs",
      legs: zero.flatMap((side) =>
        side.items.map((item) => ({
          direction: side.direction,
          amount: item.amount,
          symbol: item.symbol,
        })),
      ),
    };
  if (sides.some((side) => side.value === null)) return { unpriced: "unknown" };
  const gas = gasOf.get(row.hash);
  return {
    unpriced: "fee",
    gas:
      typeof gas === "bigint"
        ? `${decimalText(gas, PLS_DECIMALS)} ${PLS}`
        : null,
  };
}

/**
 * The rows Summ marks with a missing price.
 *
 * @param {object[]} summRows - Summ's rows, as
 *   `summ-sweep/summ-results.js` reads them
 * @param {Array<{hash: string, gasPaid: bigint}>} own - The flows of the
 *   wallet's own transactions, each with its gas
 * @returns {object[]} Each row's `hash`, `timestamp`, `category`,
 *   `actionId` and `transactionIds`, with its unpriced leg
 *   (`unpricedOf`), by time
 */
export function missingPrices(summRows, own) {
  const gasOf = new Map(
    own.map((flow) => [flow.hash.toLowerCase(), flow.gasPaid]),
  );
  return summRows
    .filter((row) => row.warnings.includes(MISSING_PRICE))
    .map((row) => ({
      hash: row.hash,
      timestamp: row.timestamp,
      category: row.category,
      actionId: row.actionId,
      transactionIds: row.transactionIds,
      ...unpricedOf(row, gasOf),
    }))
    .sort((a, b) => a.timestamp - b.timestamp);
}
