/**
 * Pairs the tokens the bridge from Ethereum brought the wallet with Summ's
 * Bridge rows of them.
 * @module summ-sweep/bridges
 *
 * What: Summ holds a bridge from Ethereum as one Bridge row, of the
 * category `bridge-transfer`, under the hash of the transaction the wallet
 * sent on Ethereum: the row's outgoing side is the wallet's Ethereum
 * account's, and its incoming side the PulseChain wallet's, at one
 * address. On PulseChain, the token comes in another transaction, which
 * the bridge's validators send: the bridge's mediator mints the token to
 * the wallet, or hands back one of PulseChain's own that went to Ethereum,
 * and its TokensBridged event, in the transaction's receipt, names the
 * token, the wallet and the amount. The two hashes differ, so the match
 * (`summ-sweep/match.js`), which pairs legs within one transaction, leaves
 * both over. `pairBridges` pairs each leg in that such an event names,
 * among the legs Summ lacks, with an incoming leg of a Bridge row, among
 * Summ's legs no leg matched: of the same token, of an amount it holds, as
 * the match reads amounts, and made at most the chain's
 * `bridgeWindowHours` before the leg. A pair is no gap: the leg leaves the
 * legs Summ lacks, and every leg of the row, its Ethereum side among them,
 * leaves Summ's legs no leg matched. A leg of the bridge with no pair stays
 * among the legs Summ lacks, for `summ-sweep/gap-rules.js` to book as
 * Bridge In, and is a problem, as Summ may hold its Ethereum side in the
 * wallet's Ethereum account; so is a Bridge row with no pair, for which the
 * chain shows no token in the window after it.
 *
 * How: the legs are taken in the order of their times, and each pairs with
 * the earliest row it can, as the bridge carries tokens in the order they
 * were sent: two bridges of one amount of one token, sent minutes apart,
 * pair in that order. A leg of a token on the owner's list of spam is left
 * to the spam rule, since anyone can bridge a token to the wallet, and one
 * of a token whose contract gave no decimals to the question it gets,
 * since its amount cannot be read as a figure. A Bridge row of a
 * transaction the history holds is the wallet's own on PulseChain, a
 * bridge to Ethereum, whose PulseChain side the match takes.
 *
 * Fit: `summ-sweep/sweep.js` runs it after both matches, on what they
 * left, with the receipts it read for the history, before it books the
 * gaps (`summ-sweep/gaps.js`).
 */

import { Interface } from "ethers";
import { sameAddress } from "../wallet-history/sent.js";
import { decimalText, summHolds } from "./amounts.js";
import { symbolsInSumm } from "./match.js";
import { csvSymbolOf } from "./owner-lists.js";
import { timeText } from "./times.js";

/** Summ's category of a bridge between two of the owner's accounts. */
const BRIDGE_CATEGORY = "bridge-transfer";

/** The event the bridge's mediator emits for each token it brings. */
const MEDIATOR_EVENTS = new Interface([
  "event TokensBridged(address indexed token, address indexed recipient, uint256 value, bytes32 indexed messageId)",
]);

/** One hour, in seconds. */
const HOUR = 3600;

/**
 * The tokens the mediator's TokensBridged events in a receipt say it
 * brought the wallet.
 *
 * @param {{logs: object[]}} receipt - The receipt
 * @param {string} mediator - The bridge's mediator
 * @param {string} wallet - The wallet
 * @returns {Array<{token: string, amount: bigint}>} Each token, with its
 *   amount
 */
function broughtIn(receipt, mediator, wallet) {
  const brought = [];
  for (const log of receipt.logs) {
    if (!sameAddress(log.address, mediator) || log.topics.length !== 4)
      continue;
    const parsed = MEDIATOR_EVENTS.parseLog(log);
    if (parsed === null || !sameAddress(parsed.args.recipient, wallet))
      continue;
    brought.push({ token: parsed.args.token, amount: parsed.args.value });
  }
  return brought;
}

/**
 * Whether the bridge brought a leg Summ lacks: a token in, outside the
 * owner's list of spam and with its decimals, that a TokensBridged event
 * in its transaction's receipt names, with the wallet and the leg's
 * amount.
 *
 * @param {object} leg - The leg, or a part of a split
 * @param {object} found - What `pairBridges` takes
 * @returns {boolean} Whether it did
 */
function isBridged(leg, found) {
  const { wallet, chain, lists, receipts } = found;
  if (leg.direction !== "in" || typeof leg.nftId === "bigint") return false;
  if (typeof leg.part === "string" || leg.decimals === null) return false;
  if (lists.spamTokens.has(leg.token)) return false;
  const receipt = receipts.get(leg.hash);
  if (receipt === undefined || receipt === null) return false;
  return broughtIn(receipt, chain.bridgeMediator, wallet).some(
    (one) => sameAddress(one.token, leg.token) && one.amount === leg.amount,
  );
}

/**
 * The problem of a leg of the bridge with no pair.
 *
 * @param {object} leg - The leg
 * @param {object} found - What `pairBridges` takes
 * @returns {{hash: string, problem: string}} The problem
 */
function legProblem(leg, { chain, lists }) {
  const symbol = csvSymbolOf(lists, leg.token, leg.symbol) ?? leg.token;
  return {
    hash: leg.hash,
    problem: `${decimalText(leg.amount, leg.decimals)} ${symbol} the bridge from Ethereum brought the wallet, by its mediator ${chain.bridgeMediator}, pairs with no Bridge row of Summ's pages made in the ${chain.bridgeWindowHours} hours before it, so the sweep books it as Bridge In: check the wallet's Ethereum account in Summ for the Bridge Out of it before the csv is imported`,
  };
}

/**
 * The problem of a Bridge row with no pair.
 *
 * @param {object} summLeg - The row's incoming leg
 * @param {object} chain - The chain's facts
 * @returns {{hash: string, problem: string}} The problem
 */
function rowProblem(summLeg, chain) {
  return {
    hash: summLeg.hash,
    problem: `Summ's Bridge row of ${summLeg.amount} ${summLeg.symbol} into the wallet, made at ${timeText(summLeg.row.timestamp)} UTC, pairs with no token the bridge from Ethereum brought the wallet, among the legs Summ lacks, in the ${chain.bridgeWindowHours} hours after it`,
  };
}

/**
 * Pairs the legs the bridge from Ethereum brought the wallet with Summ's
 * Bridge rows of them.
 *
 * @param {object} found - What the matches left, and what to read
 * @param {string} found.wallet - The wallet, in EIP-55's mixed case
 * @param {object[]} found.unmatched - The legs and parts Summ lacks
 * @param {object[]} found.summUnmatched - Summ's legs no leg matched, each
 *   with its `hash`, `direction` and `row`
 * @param {Map<string, object>} found.receipts - The receipt of each
 *   transaction of the history, by hash in lower case, as `readReceipts`
 *   (`wallet-history/receipts.js`) gives them
 * @param {object} found.chain - The chain's facts: `bridgeMediator`, in
 *   EIP-55's mixed case, and `bridgeWindowHours`
 * @param {object} found.lists - The owner's lists, from `ownerLists`
 * @returns {{pairs: Array<{leg: object, summLeg: object}>,
 *   unmatched: object[], summUnmatched: object[], bridged: Set<object>,
 *   problems: Array<{hash: string, problem: string}>}} The pairs, each a
 *   leg with the incoming leg of its Bridge row; the legs Summ lacks and
 *   Summ's legs no leg matched, without those of the pairs; the legs of
 *   the bridge with no pair; and the problems of those legs and of the
 *   Bridge rows with no pair
 */
export function pairBridges(found) {
  const { chain, lists } = found;
  const window = chain.bridgeWindowHours * HOUR;
  const symbolsOf = symbolsInSumm(lists.summSymbols);
  const legs = found.unmatched
    .filter((leg) => isBridged(leg, found))
    .sort((a, b) => {
      const byTime = a.timestamp - b.timestamp;
      return byTime !== 0 ? byTime : a.logIndex - b.logIndex;
    });
  const rows = found.summUnmatched
    .filter(
      (summLeg) =>
        summLeg.direction === "in" &&
        summLeg.row.category === BRIDGE_CATEGORY &&
        !found.receipts.has(summLeg.hash.toLowerCase()),
    )
    .sort((a, b) => a.row.timestamp - b.row.timestamp);
  const used = new Set();
  const pairs = [];
  for (const leg of legs) {
    const symbols = symbolsOf(leg.token, leg.symbol);
    const summLeg = rows.find(
      (one) =>
        !used.has(one) &&
        symbols.includes(one.symbol) &&
        summHolds(leg.amount, leg.decimals, one.amount) &&
        one.row.timestamp <= leg.timestamp &&
        leg.timestamp - one.row.timestamp <= window,
    );
    if (summLeg === undefined || summLeg === null) continue;
    used.add(summLeg);
    pairs.push({ leg, summLeg });
  }
  const pairedLegs = new Set(pairs.map((pair) => pair.leg));
  const pairedRows = new Set(pairs.map((pair) => pair.summLeg.row));
  const bridged = new Set(legs.filter((leg) => !pairedLegs.has(leg)));
  return {
    pairs,
    unmatched: found.unmatched.filter((leg) => !pairedLegs.has(leg)),
    summUnmatched: found.summUnmatched.filter(
      (summLeg) => !pairedRows.has(summLeg.row),
    ),
    bridged,
    problems: [
      ...[...bridged].map((leg) => legProblem(leg, found)),
      ...rows
        .filter((summLeg) => !used.has(summLeg))
        .map((summLeg) => rowProblem(summLeg, chain)),
    ],
  };
}
