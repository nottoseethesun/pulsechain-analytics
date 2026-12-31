/**
 * The transactions a wallet sent and the PLS each moved, read through the
 * local cache, so the blocks a run searched are not searched again.
 * @module wallet-history/cached-reads
 *
 * What: `cachedSentTransactions` gives the transactions a wallet sent in a
 * range of blocks, as `walletSentTransactions` does
 * (`wallet-history/sent.js`), searching only the spans of the range the
 * cache does not cover; `cachedCoinFlows` gives the PLS each moved, as
 * `ownCoinFlows` does (`wallet-history/coin-flows.js`), tracing only the
 * transactions the cache lacks. Each keeps what it found in final blocks,
 * those at or below `finalBlock` (`wallet-history/chain-cache.js`).
 *
 * How: the cache holds, for each wallet, the spans of blocks searched, as
 * pairs of first and last block, and the transactions found in them; a
 * range's spans no pair covers are searched, and a span reaching past
 * `finalBlock` is kept only up to it, though its transactions past it are
 * given too. The PLS of each transaction is kept by its hash, written
 * after every `FLOWS_AT_ONCE` traced, so a run stopped midway keeps what it
 * traced.
 *
 * Fit: the Summ sweep reads the swept range through them
 * (`summ-sweep/sweep.js`), and the transactions from before the range
 * that put PLS into a contract whose call the object of farms and staking
 * pools books as Income (`summ-sweep/deposits.js`).
 */

import { ownCoinFlows } from "./coin-flows.js";
import { walletSentTransactions } from "./sent.js";

/** How many transactions are traced between two writes of the cache. */
const FLOWS_AT_ONCE = 25;

/**
 * Compares two items by the first of their keys in which they differ.
 *
 * @param {number[]} first - The first item's keys, in order
 * @param {number[]} second - The second item's, in the same order
 * @returns {number} Below 0 when the first sorts first, above 0 when the
 *   second does, 0 when every key is the same
 */
export function byKeys(first, second) {
  const at = first.findIndex((key, place) => key !== second[place]);
  return at === -1 ? 0 : first[at] - second[at];
}

/**
 * Spans of blocks, sorted and joined where they touch or overlap.
 *
 * @param {Array<[number, number]>} spans - The spans, each its first and
 *   last block
 * @returns {Array<[number, number]>} The spans joined
 */
export function joinSpans(spans) {
  const joined = [];
  for (const [low, high] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = joined.at(-1);
    if (Array.isArray(last) && low <= last[1] + 1)
      last[1] = Math.max(last[1], high);
    else joined.push([low, high]);
  }
  return joined;
}

/**
 * The parts of a range of blocks that no span covers.
 *
 * @param {Array<[number, number]>} spans - The spans covered
 * @param {number} fromBlock - The range's first block
 * @param {number} toBlock - The range's last block
 * @returns {Array<[number, number]>} The parts not covered, in order
 */
export function uncoveredSpans(spans, fromBlock, toBlock) {
  const left = [];
  let next = fromBlock;
  for (const [low, high] of joinSpans(spans)) {
    if (high < next) continue;
    if (low > toBlock) break;
    if (low > next) left.push([next, low - 1]);
    next = high + 1;
  }
  if (next <= toBlock) left.push([next, toBlock]);
  return left;
}

/**
 * Every transaction a wallet sent in a range of blocks, in the order sent,
 * searched only where the cache does not cover the range.
 *
 * @param {{ask: function}} paced - The paced provider
 * @param {object} cache - The cache, from `chainCache`
 * @param {object} search - What to search
 * @param {string} search.wallet - The wallet
 * @param {number} search.fromBlock - The range's first block, above block
 *   0
 * @param {number} search.toBlock - The range's last block
 * @param {number} search.finalBlock - The newest block whose
 *   transactions the cache may keep
 * @returns {Promise<object[]>} The transactions, as
 *   `walletSentTransactions` gives them
 */
export async function cachedSentTransactions(
  paced,
  cache,
  { wallet, fromBlock, toBlock, finalBlock },
) {
  const name = `sent-${wallet.toLowerCase()}`;
  const kept = cache.read(name) ?? { spans: [], transactions: [] };
  const keep = new Map(
    kept.transactions.map((one) => [one.hash.toLowerCase(), one]),
  );
  const found = new Map(keep);
  let { spans } = kept;
  for (const [low, high] of uncoveredSpans(spans, fromBlock, toBlock)) {
    const sent = await walletSentTransactions(paced, wallet, low, high);
    for (const one of sent) {
      found.set(one.hash.toLowerCase(), one);
      if (one.blockNumber <= finalBlock) keep.set(one.hash.toLowerCase(), one);
    }
    if (low <= finalBlock)
      spans = joinSpans([...spans, [low, Math.min(high, finalBlock)]]);
  }
  if (spans !== kept.spans)
    cache.write(name, { spans, transactions: [...keep.values()] });
  return [...found.values()]
    .filter((one) => one.blockNumber >= fromBlock && one.blockNumber <= toBlock)
    .sort((a, b) => byKeys([a.blockNumber, a.nonce], [b.blockNumber, b.nonce]));
}

/**
 * The PLS each transaction a wallet sent moved, traced only where the
 * cache lacks it.
 *
 * @param {{trace: function}} tracing - The trace lane, from `traceLane`
 * @param {object} cache - The cache, from `chainCache`
 * @param {object} transactions - What to trace
 * @param {string} transactions.wallet - The wallet
 * @param {object[]} transactions.sent - The wallet's transactions, from
 *   `walletSentTransactions`
 * @param {function(string[]): Promise<Map<string, object>>}
 *   transactions.receiptsOf - The receipts of the transactions to trace,
 *   by hash in lower case
 * @param {number} transactions.finalBlock - The newest block whose
 *   transactions' PLS the cache may keep
 * @param {function({done: number, of: number}): void}
 *   [transactions.onProgress] - Told after each transaction is traced:
 *   how many have been, of how many to trace
 * @returns {Promise<object[]>} Each transaction's PLS, in the order given,
 *   as `ownCoinFlows` gives it
 */
export async function cachedCoinFlows(
  tracing,
  cache,
  { wallet, sent, receiptsOf, finalBlock, onProgress },
) {
  const name = `flows-${wallet.toLowerCase()}`;
  const kept = cache.read(name) ?? {};
  const byHash = new Map(Object.entries(kept));
  const missing = sent.filter((one) => !byHash.has(one.hash.toLowerCase()));
  const receipts =
    missing.length === 0
      ? new Map()
      : await receiptsOf(missing.map((one) => one.hash));
  for (let at = 0; at < missing.length; at += FLOWS_AT_ONCE) {
    const traced = await ownCoinFlows(tracing, {
      wallet,
      sent: missing.slice(at, at + FLOWS_AT_ONCE),
      receipts,
      onProgress: (seen) =>
        onProgress?.({ done: at + seen.done, of: missing.length }),
    });
    let wrote = false;
    for (const flow of traced) {
      byHash.set(flow.hash.toLowerCase(), flow);
      if (flow.blockNumber <= finalBlock) {
        kept[flow.hash.toLowerCase()] = flow;
        wrote = true;
      }
    }
    if (wrote) cache.write(name, kept);
  }
  return sent.map((one) => byHash.get(one.hash.toLowerCase()));
}
