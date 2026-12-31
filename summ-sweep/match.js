/**
 * Which legs of a wallet's history Summ holds, and which it lacks.
 * @module summ-sweep/match
 *
 * What: a leg the chain shows is in Summ when one of Summ's rows for the
 * same transaction holds the same token, going the same way, in the same
 * amount, to what Summ's figure can say (`summHolds`). A matching hash
 * alone proves nothing: Summ can hold a transaction's gas, as an
 * approval, and none of its tokens, the first of the ways the owner's
 * skill for missing transactions lists in which Summ's sync records a
 * transaction wrongly. `matchLegs` matches every leg it can and gives back
 * those it cannot, the gaps a sweep writes rows for, and Summ's legs that
 * matched no leg, for the owner to look at. Of those, `suggestSymbols`
 * pairs the legs of a token Summ prints by a symbol the owner's list does
 * not give it, by their amounts, as likely entries for the list.
 *
 * How: Summ prints a token by a symbol of its own, which is not always the
 * contract's: both PulseChain's HEX and the HEX bridged from Ethereum show
 * as `HEX`, and bridged ICSA as `EICSA` or `ICSA`. So each token's symbols
 * in Summ come from the owner's list, by contract, or else are the
 * contract's own symbol in capitals; a token whose contract gave no
 * symbol, and that the list leaves out, matches nothing. A row's incoming
 * amounts are the wallet's when the row's receiver is the wallet, or it
 * names none, and its outgoing amounts when its sender is, or it names
 * none. Summ's trade rows name the wallet on both sides, so both their
 * sides are the wallet's; a transfer between two wallets lists both sides,
 * and only the wallet's side is its. Within a transaction and a direction, each leg is
 * matched to one of Summ's amounts first; then the legs of one token left
 * over are added up and matched to one amount, as Summ holds a swap
 * routed through more than one pool as one amount. An NFT is a leg of 1:
 * Summ prints one NFT's quantity as 1 or as 0, and either matches it, and
 * the NFTs of one collection that a transaction moved as one amount, their
 * count, which their legs match once added up. Summ can print the id of
 * one NFT after its collection's symbol, as `BADGE #5`, and prints an
 * ERC-404 token's amount so too: the id is no part of the symbol, and an
 * NFT's leg matches only Summ's leg of its own id, when Summ prints one
 * (the owner's rule of 2026-12-30). PLS, which moves without
 * a log, is left out on both sides but in the transactions whose call the
 * object of farms and staking pools books, whose PLS the sweep reads from
 * their traces. There Summ's outgoing leg of PLS that holds the
 * transaction's gas is left out: Summ's pages print no fee on a row, but
 * print the gas of a transaction they hold nothing else of as such a leg,
 * on a row such as an approval or a fee. A Summ leg matches one leg, or one
 * sum, only: each match returns the Summ legs it used, and a later match
 * of other legs takes them, so it leaves them out.
 *
 * Fit: the sweep matches the chain's legs whole, then the parts of the
 * withdrawals Summ did not hold whole, against the Summ legs the first
 * match left, and, once it has paired the bridges from Ethereum, looks for
 * the symbols the owner's list lacks in the legs left on both sides
 * (`summ-sweep/sweep.js`).
 */

import { getAddress } from "ethers";
import { summHolds } from "./amounts.js";
import { groupBy } from "./group-by.js";
import { PLS, PLS_DECIMALS } from "./rows.js";
import { enteredByHand } from "./summ-results.js";

/**
 * The rows the owner entered by hand in Summ, each with the transaction it
 * stands for.
 *
 * A row entered by hand carries no transaction hash: Summ's hash ends in
 * `-manual`. It stands for the transaction whose block has the row's time,
 * when one transaction does; when more than one does, for the one with a
 * leg of an amount the row holds, when one does; otherwise for none. By
 * the owner's rule of 2026-12-22, such a row counts as missing: the sweep
 * leaves it out of the match, so the legs of its transaction are booked
 * like any Summ lacks, and lists it, for its legs to be set to Ignore In
 * or Ignore Out once the csv is imported.
 *
 * @param {object[]} rows - Summ's rows
 * @param {object[]} legs - The chain's legs: of tokens, and of PLS in the
 *   calls the object of farms and staking pools books
 * @returns {Array<{row: object, hash: ?string}>} Each row entered by
 *   hand, with the hash of the transaction it stands for, or null when no
 *   transaction is found
 */
export function rowsEnteredByHand(rows, legs) {
  return rows.filter(enteredByHand).map((row) => {
    const sameTime = legs.filter((leg) => leg.timestamp === row.timestamp);
    const hashes = [...new Set(sameTime.map((leg) => leg.hash))];
    const amounts = [...row.incoming, ...row.outgoing].map(
      (item) => item.amount,
    );
    const holding = hashes.filter((hash) =>
      sameTime.some(
        (leg) =>
          leg.hash === hash &&
          amounts.some((amount) => summHolds(leg.amount, leg.decimals, amount)),
      ),
    );
    if (hashes.length === 1) return { row, hash: hashes[0] };
    if (holding.length === 1) return { row, hash: holding[0] };
    return { row, hash: null };
  });
}

/**
 * Whether the sweep leaves one of Summ's legs out: a leg of PLS, but in a
 * transaction whose PLS it matches, where it leaves out only an outgoing
 * leg that holds the transaction's gas.
 *
 * @param {{amount: string, symbol: string}} item - Summ's leg
 * @param {string} direction - `in` or `out`
 * @param {bigint|undefined} gas - The gas of the transaction, when the
 *   sweep matches its PLS
 * @returns {boolean} Whether the leg is left out
 */
function leftOut(item, direction, gas) {
  if (item.symbol !== PLS) return false;
  if (typeof gas !== "bigint") return true;
  return direction === "out" && summHolds(gas, PLS_DECIMALS, item.amount);
}

/**
 * Summ's legs for the wallet, by transaction hash and direction. Its legs
 * of PLS are left out, since the sweep matches PLS only in the
 * transactions whose call the object of farms and staking pools books;
 * in those, only its outgoing leg of PLS that holds the gas is left out.
 *
 * @param {object[]} rows - Summ's rows, from `parseSummResults`
 * @param {string} wallet - The wallet
 * @param {Map<string, bigint>} [plsOf] - The gas of each transaction
 *   whose legs of PLS are kept, by hash; none by default
 * @returns {Map<string, {in: object[], out: object[]}>} Each transaction's
 *   legs: `amount` as Summ prints it, `symbol`, and the `row`
 */
export function summLegsOf(rows, wallet, plsOf = new Map()) {
  const own = getAddress(wallet);
  const legs = new Map();
  for (const row of rows) {
    if (typeof row.hash !== "string") continue;
    const toWallet = row.to.address === own;
    const fromWallet = row.from.address === own;
    const transferOut =
      row.category === "transfer" && !(toWallet && fromWallet);
    const takesIn = transferOut
      ? toWallet
      : toWallet || row.to.address === null;
    const takesOut = transferOut
      ? fromWallet
      : fromWallet || row.from.address === null;
    const entry = legs.get(row.hash) ?? { in: [], out: [] };
    const leg = (item) => ({ ...item, row });
    const gas = plsOf.get(row.hash);
    const kept = (items, direction) =>
      items.filter((item) => !leftOut(item, direction, gas)).map(leg);
    legs.set(row.hash, {
      in: takesIn ? [...entry.in, ...kept(row.incoming, "in")] : entry.in,
      out: takesOut ? [...entry.out, ...kept(row.outgoing, "out")] : entry.out,
    });
  }
  return legs;
}

/**
 * A token's symbols in Summ: those the owner's settings list for its
 * contract, else its contract's symbol in capitals, else none.
 *
 * @param {Map<string, string[]>} summSymbols - The owner's list of each
 *   token's symbols in Summ, by contract
 * @returns {function(string, (string|null)): string[]} A token's symbols
 *   in Summ, from its contract and its contract's symbol
 */
export function symbolsInSumm(summSymbols) {
  return (token, symbol) =>
    summSymbols.get(token) ?? (symbol === null ? [] : [symbol.toUpperCase()]);
}

/** The id Summ prints after the symbol of one NFT, as in `BADGE #5`. */
const PRINTED_ID = / #(\d+)$/;

/**
 * The token of one of Summ's legs, from its symbol as Summ prints it: the
 * symbol without the id Summ prints after the symbol of one NFT, and that
 * id.
 *
 * @param {string} printed - The symbol, as Summ prints it
 * @returns {{symbol: string, nftId: (bigint|null)}} The symbol, and the
 *   NFT's id, or null when Summ prints none
 */
function summToken(printed) {
  const found = PRINTED_ID.exec(printed);
  if (found === null) return { symbol: printed, nftId: null };
  return { symbol: printed.slice(0, found.index), nftId: BigInt(found[1]) };
}

/**
 * Whether one of Summ's legs, not yet used, holds an amount of a token.
 *
 * @param {object} summLeg - Summ's leg
 * @param {Set<object>} used - The Summ legs already matched
 * @param {function(string): boolean} fits - Whether a symbol of Summ's
 *   fits the token
 * @param {{amount: bigint, decimals: (number|null), nftId: (bigint|null)}}
 *   like - The amount, the token's decimals, and the id of the NFT the
 *   amount is, or null for an amount of an ERC-20 or a count of NFTs
 * @returns {boolean} Whether it holds it
 */
function holds(summLeg, used, fits, like) {
  if (used.has(summLeg)) return false;
  const printed = summToken(summLeg.symbol);
  if (!fits(printed.symbol)) return false;
  if (like.nftId === null)
    return summHolds(like.amount, like.decimals, summLeg.amount);
  if (printed.nftId !== null && printed.nftId !== like.nftId) return false;
  return summLeg.amount === "1" || summLeg.amount === "0";
}

/**
 * The first of Summ's legs, not yet used, that holds an amount of a token:
 * for one NFT, a leg Summ prints with the NFT's own id before one it prints
 * with none, so that each NFT whose id Summ prints is matched with that
 * leg, whatever the order of the chain's logs.
 *
 * @param {object[]} pool - Summ's legs
 * @param {Set<object>} used - The Summ legs already matched
 * @param {function(string): boolean} fits - Whether a symbol of Summ's
 *   fits the token
 * @param {{amount: bigint, decimals: (number|null), nftId: (bigint|null)}}
 *   like - The amount, as `holds` takes it
 * @returns {object|undefined} Summ's leg, or undefined when none holds it
 */
function firstHolding(pool, used, fits, like) {
  const holding = (s) => holds(s, used, fits, like);
  if (like.nftId === null) return pool.find(holding);
  const own = pool.find(
    (s) => summToken(s.symbol).nftId === like.nftId && holding(s),
  );
  return own ?? pool.find(holding);
}

/**
 * Matches the legs of one transaction and direction: each leg with one of
 * Summ's amounts first, then the legs of one token left over, added up,
 * with one amount.
 *
 * @param {object[]} legs - The chain's legs
 * @param {object[]} pool - Summ's legs
 * @param {function(string, (string|null)): function(string): boolean}
 *   fitsOf - Whether a symbol of Summ's fits a token, from the token's
 *   contract and its own symbol
 * @param {Set<object>} used - The Summ legs already matched, to which this
 *   adds those it matches
 * @returns {Array<[object, object]>} Each leg matched, with Summ's leg
 */
function matchGroup(legs, pool, fitsOf, used) {
  const pairs = [];
  for (const leg of legs) {
    const like = {
      amount: leg.amount,
      decimals: leg.decimals,
      nftId: typeof leg.nftId === "bigint" ? leg.nftId : null,
    };
    const fits = fitsOf(leg.token, leg.symbol);
    const found = firstHolding(pool, used, fits, like);
    if (found === undefined || found === null) continue;
    used.add(found);
    pairs.push([leg, found]);
  }
  const paired = new Set(pairs.map(([leg]) => leg));
  const left = groupBy(
    legs.filter((leg) => !paired.has(leg)),
    (leg) => leg.token,
  );
  for (const group of left.values()) {
    if (group.length < 2) continue;
    const total = group.reduce((sum, leg) => sum + leg.amount, 0n);
    const like = { amount: total, decimals: group[0].decimals, nftId: null };
    const fits = fitsOf(group[0].token, group[0].symbol);
    const found = pool.find((s) => holds(s, used, fits, like));
    if (found === undefined || found === null) continue;
    used.add(found);
    for (const leg of group) pairs.push([leg, found]);
  }
  return pairs;
}

/**
 * Where a leg is, for the match: its transaction's hash and its
 * direction.
 *
 * @param {{hash: string, direction: string}} leg - A leg, the chain's or
 *   Summ's
 * @returns {string} The hash and the direction, a space between
 */
function placeOf(leg) {
  return `${leg.hash} ${leg.direction}`;
}

/**
 * Matches the chain's legs with Summ's.
 *
 * @param {object[]} legs - The chain's legs: of tokens, from
 *   `tokenLegs`, and of PLS in the calls the object of farms and staking
 *   pools books
 * @param {Map<string, {in: object[], out: object[]}>} summLegs - Summ's
 *   legs, from `summLegsOf`
 * @param {Map<string, string[]>} summSymbols - The owner's list of each
 *   token's symbols in Summ, by contract
 * @param {Set<object>} [usedBefore] - The Summ legs an earlier match used,
 *   which this one leaves out
 * @returns {{matches: Map<object, object>, unmatched: object[],
 *   summUnmatched: object[], used: Set<object>}} Each matched leg with
 *   Summ's leg; the legs Summ lacks; Summ's legs no match has used; and the
 *   Summ legs used, by this match and those before it
 */
export function matchLegs(legs, summLegs, summSymbols, usedBefore = new Set()) {
  const symbolsOf = symbolsInSumm(summSymbols);
  const fitsOf = (token, symbol) => {
    const symbols = symbolsOf(token, symbol);
    return (summSymbol) => symbols.includes(summSymbol);
  };
  const used = new Set(usedBefore);
  const matches = new Map();
  for (const [key, group] of groupBy(legs, placeOf)) {
    const [hash, direction] = key.split(" ");
    const pool = summLegs.get(hash)?.[direction] ?? [];
    const pairs = matchGroup(group, pool, fitsOf, used);
    for (const [leg, found] of pairs) matches.set(leg, found);
  }
  const summUnmatched = [...summLegs.entries()].flatMap(([hash, entry]) =>
    ["in", "out"].flatMap((direction) =>
      entry[direction]
        .filter((leg) => !used.has(leg))
        .map((leg) => ({ hash, direction, ...leg })),
    ),
  );
  return {
    matches,
    unmatched: legs.filter((leg) => !matches.has(leg)),
    summUnmatched,
    used,
  };
}

/**
 * The tokens Summ prints by a symbol the owner's list of each token's
 * symbols in Summ does not give them, found in the legs the match left on
 * both sides.
 *
 * A token Summ prints by a symbol of its own, which neither the owner's
 * list nor the contract gives, as it could print RTKN as `RTKNX`, leaves both
 * sides of each of its legs unmatched: the chain's leg is one Summ lacks,
 * and Summ's leg one no chain leg matched. So the legs left over are
 * matched once more, as `matchLegs` matches them, each with Summ's legs
 * left over in its transaction and direction whose symbol is not among the
 * token's symbols in Summ. Each pair is a leg Summ holds by another symbol,
 * rather than one it lacks, so it gets no row in the csv, and the token is
 * a likely entry for the list, which takes the owner's yes. An NFT's leg,
 * of one, and a leg of PLS, for which the list holds no entry, are not
 * matched so: an amount of one is no evidence that two legs are the same.
 *
 * @param {object} left - What the match left
 * @param {object[]} left.unmatched - The chain's legs Summ lacks
 * @param {object[]} left.summUnmatched - Summ's legs no chain leg matched,
 *   each with its `hash` and `direction`
 * @param {Map<string, string[]>} left.summSymbols - The owner's list of
 *   each token's symbols in Summ, by contract
 * @returns {{suggestions: Array<{token: string, symbol: (string|null),
 *   printedAs: string[], summSymbols: string[], hashes: string[]}>,
 *   unmatched: object[], summUnmatched: object[]}} Each token Summ prints
 *   by a symbol the list does not give it: its contract, its contract's
 *   symbol or null, the symbols Summ printed it by, the symbols to list for
 *   it, its own and those, and the hashes of the transactions, by time; and
 *   the legs left on each side
 */
export function suggestSymbols({ unmatched, summUnmatched, summSymbols }) {
  const symbolsOf = symbolsInSumm(summSymbols);
  const fitsOf = (token, symbol) => {
    const symbols = symbolsOf(token, symbol);
    return (summSymbol) => !symbols.includes(summSymbol);
  };
  const pools = groupBy(summUnmatched, placeOf);
  const tokens = unmatched.filter(
    (leg) => typeof leg.nftId !== "bigint" && leg.token !== PLS,
  );
  const used = new Set();
  const pairs = [];
  for (const [place, group] of groupBy(tokens, placeOf)) {
    const pool = pools.get(place) ?? [];
    const found = matchGroup(group, pool, fitsOf, used);
    pairs.push(...found);
  }
  const byToken = groupBy(pairs, ([leg]) => leg.token);
  const suggestions = [...byToken.values()].map((group) => {
    const [leg] = group[0];
    const symbols = group.map(([, summLeg]) => summToken(summLeg.symbol));
    const printedAs = [...new Set(symbols.map((one) => one.symbol))];
    return {
      token: leg.token,
      symbol: leg.symbol,
      printedAs,
      summSymbols: [...symbolsOf(leg.token, leg.symbol), ...printedAs],
      hashes: [...new Set(group.map(([one]) => one.hash))],
    };
  });
  const taken = new Set(pairs.map(([leg]) => leg));
  return {
    suggestions,
    unmatched: unmatched.filter((leg) => !taken.has(leg)),
    summUnmatched: summUnmatched.filter((leg) => !used.has(leg)),
  };
}

/**
 * The lines of the warning the sweep prints for a token Summ prints by a
 * symbol the owner's list does not give it: what Summ printed, the entry
 * to list, and the transactions.
 *
 * @param {object} suggestion - One of `suggestSymbols`' suggestions
 * @returns {string[]} The lines
 */
export function suggestionLines(suggestion) {
  const own =
    suggestion.symbol === null
      ? "whose contract gives no symbol"
      : `whose contract's symbol is ${suggestion.symbol}`;
  const printed = suggestion.printedAs.join(" and ");
  const entry = JSON.stringify(suggestion.summSymbols);
  return [
    `Warning: Summ prints the token ${suggestion.token}, ${own}, as ${printed}, and summ-sweep/config.json's summSymbols lists no such symbol for it. The sweep matched the token's legs below with Summ's legs of it by their amounts, and booked no row for them. To match them without this warning, list the token there, on the owner's yes, as ${entry}. Its transactions, by time:`,
    ...suggestion.hashes,
  ];
}
