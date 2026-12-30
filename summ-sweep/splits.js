/**
 * Reconciles the legs of each withdrawal from a 9mm V3 position with
 * Summ, where Summ holds its principal and fees together, and of each
 * payment of a call booked as Income that is part deposit handed back.
 * @module summ-sweep/splits
 *
 * What: a collect pays the wallet a position's principal and its fees in
 * one transfer per coin, and Summ's sync records each transfer as one
 * leg, since nothing in a Transfer log tells principal from fees: the leg
 * books the fees as liquidity removed, or stays uncategorised. The owner
 * books the fees as income. So for each coin of a
 * collect with principal (`splitCollects`), there are three cases. Summ
 * holds the whole amount on one leg: the leg is to be set to the principal
 * and the category Remove liquidity, which Claude does through the Summ
 * connector, and the fee comes in as an income row of the csv. Summ holds
 * the principal and the fee as two legs, as it does once that is done: the
 * coin is reconciled. Summ holds neither: both parts are gaps, written as
 * rows like any other. A coin of a collect with no principal is all fees,
 * so Summ's leg of its whole amount is to be set to Income.
 *
 * How: the legs are first matched whole (`matchLegs`). A coin whose whole
 * leg matched is a split to fix, unless Summ's leg already holds the
 * coin as the fix would set it (`needsFix`). A coin of a collect with
 * principal whose leg did not match is put back as two parts, the
 * principal and the fee, which are matched against Summ's legs still
 * unmatched. The legs of a coin of a collect with no principal stay with
 * the match, and those Summ lacks are booked as any other leg. A coin the
 * position manager paid as PLS, unwrapping the pool's WPLS, with
 * principal or without, has no token leg, since the payment is a call
 * inside the transaction rather than a Transfer log, and Summ's legs of
 * PLS are not matched; such a coin is handed back apart.
 *
 * A payment of a call the object of farms and staking pools books as
 * Income, part of which hands back what the owner's wallets put into the
 * contract (`summ-sweep/deposits.js`), is split the same way, as a split
 * of `kind` `stake` that `poolRoles` gives with the leg it splits: its
 * principal is the part handed back, booked as Staking Withdrawal, and its
 * fee the rest, Income. Each split names the category its principal takes,
 * `principalCategory`, for the fix to set.
 *
 * Fit: the sweep lists the splits to fix in its report, for Claude to make
 * in Summ, and writes their income rows to the csv with the gap rows.
 */

import { getAddress } from "ethers";
import { decimalText } from "./amounts.js";
import { legRow } from "./rows.js";

/**
 * The legs of a collect's coin: the wallet's token legs in, in the
 * collect's transaction, of that coin.
 *
 * @param {object[]} legs - The chain's legs
 * @param {{hash: string, token: string}} split - The coin of the collect
 * @returns {object[]} Its legs
 */
function legsOfSplit(legs, split) {
  if (split.leg !== undefined) return [split.leg];
  return legs.filter(
    (leg) =>
      leg.hash === split.hash &&
      leg.direction === "in" &&
      leg.token === split.token &&
      leg.nftId === undefined,
  );
}

/**
 * Whether Summ's leg of a coin's whole amount needs a fix.
 *
 * The fix sets the leg to the coin's principal, as Remove liquidity, and
 * takes its fee as Income. A coin with principal and fees needs it
 * always, since the fee comes off the leg. A coin with no fee is all
 * principal, so the fix only sets the category, and is needed unless
 * Summ books the leg as Remove liquidity already. A coin with no
 * principal is all fees, so the fix sets the leg to Income, and is needed
 * unless Summ books it as Income already. Summ's category is its Action
 * Category, as `summ-results.js` reads it onto the leg's row.
 *
 * @param {object} split - The coin of the collect: its `principal` and
 *   `fee`
 * @param {object} summLeg - Summ's leg of the coin's whole amount, with
 *   its `row`
 * @returns {boolean} Whether the leg needs a fix
 */
function needsFix(split, summLeg) {
  if (split.principal === 0n) return summLeg.row.category !== "income";
  if (split.fee === 0n)
    return summLeg.row.category !== principalCategoryOf(split);
  return true;
}

/**
 * The category a split's principal takes in Summ.
 *
 * @param {object} split - The split
 * @returns {string} `stakingWithdrawal` for a stake's, `removeLiquidity`
 *   for a 9mm V3 position's
 */
function principalCategoryOf(split) {
  return split.kind === "stake" ? "stakingWithdrawal" : "removeLiquidity";
}

/**
 * The income row of a split's fee.
 *
 * @param {object} split - The coin of the collect
 * @param {object} leg - Its first leg
 * @param {string} wallet - The wallet
 * @param {string} symbol - The coin's symbol in the csv
 * @returns {object} The row, as the Summ csv utility takes it
 */
function feeRow(split, leg, wallet, symbol) {
  const received = decimalText(split.received, leg.decimals);
  const principal = decimalText(split.principal, leg.decimals);
  if (split.kind === "stake")
    return legRow(leg, {
      type: "income",
      symbol,
      amount: split.fee,
      from: leg.counterparty,
      to: getAddress(wallet),
      description: `Income: the ${received} ${symbol} paid in the call ${split.selector} of ${split.contract}, which farms-and-staking-pools books as Income, less the ${principal} of it that hands back what the owner's wallets put into the contract, which comes back first. Summ holds the whole ${received} on one leg, which is set to the ${principal}, as Staking Withdrawal.`,
    });
  return legRow(leg, {
    type: "income",
    symbol,
    amount: split.fee,
    from: leg.counterparty,
    to: getAddress(wallet),
    description: `Fees of 9mm V3 position #${split.nftId}: the ${received} ${symbol} it paid out, less the principal of ${principal}. Summ holds the whole ${received} on one leg, which is set to the principal, as Remove liquidity.`,
  });
}

/**
 * Sorts each coin of each collect with principal into Summ's three cases,
 * makes a fix of each coin with no principal that Summ holds whole as
 * other than Income, and hands back apart each coin the position manager
 * paid as PLS.
 *
 * @param {object} work - What to reconcile
 * @param {object[]} work.splits - Each payment of a call booked as Income
 *   that is part deposit handed back, from `poolRoles`, and each coin of
 *   each collect, from
 *   `splitCollects`
 * @param {object[]} work.legs - The chain's legs
 * @param {Map<object, object>} work.matches - The legs matched whole, with
 *   Summ's legs, from `matchLegs`
 * @param {string} work.wallet - The wallet
 * @param {function(string, string): string} work.csvSymbolOf - A token's
 *   symbol in the csv, from its contract and its own symbol
 * @returns {{fixes: object[], rows: object[], parts: object[],
 *   splitLegs: Set<object>, paidAsCoin: object[]}} The splits to fix in
 *   Summ, each with Summ's leg and the `principalCategory` to set, a coin
 *   with no principal among them with a `principal` of 0; the income rows of the fees of those with principal;
 *   the parts of the coins Summ did not hold whole, to be matched again,
 *   and the fees of those it did whose token has no symbol for the csv;
 *   every leg of a coin with principal, which the parts stand for where
 *   Summ did not hold it whole; and the coins paid as PLS, which have no
 *   leg
 */
export function sortSplits({ splits, legs, matches, wallet, csvSymbolOf }) {
  const fixes = [];
  const rows = [];
  const parts = [];
  const splitLegs = new Set();
  const paidAsCoin = [];
  for (const split of splits) {
    const coinLegs = legsOfSplit(legs, split);
    if (coinLegs.length === 0) {
      paidAsCoin.push(split);
      continue;
    }
    const [first] = coinLegs;
    const summLeg = matches.get(first);
    if (summLeg !== undefined && needsFix(split, summLeg))
      fixes.push({
        ...split,
        principalCategory: principalCategoryOf(split),
        decimals: first.decimals,
        summLeg,
      });
    if (split.principal === 0n) continue;
    for (const leg of coinLegs) splitLegs.add(leg);
    if (summLeg !== undefined) {
      if (split.fee === 0n) continue;
      const symbol = csvSymbolOf(first.token, first.symbol);
      // A fee with no symbol for the csv is left to be asked about
      if (symbol === null)
        parts.push({ ...first, amount: split.fee, part: "fee", split });
      else rows.push(feeRow(split, first, wallet, symbol));
      continue;
    }
    parts.push({ ...first, amount: split.principal, part: "principal", split });
    if (split.fee > 0n)
      parts.push({ ...first, amount: split.fee, part: "fee", split });
  }
  return { fixes, rows, parts, splitLegs, paidAsCoin };
}
