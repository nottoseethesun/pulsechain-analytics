/**
 * What the chain holds of a contract that the owner's deposits into it
 * are counted by: the block in which it was made, and its token transfers
 * with the owner's wallets, read through the local cache.
 * @module wallet-history/contract-history
 *
 * What: `creationBlock` finds the first block in which a contract holds
 * code, the block of the transaction that made it, and
 * `contractTransfers` every move of a token's ERC-20 amount, a Transfer or
 * an ERC20Transfer, from one of a set of wallets to the contract, or from
 * the contract to one of them, from a block on. Each keeps what it read of final blocks, those at or below
 * `finalBlock`, in the cache (`wallet-history/chain-cache.js`).
 *
 * How: a contract holds code from the block that made it on, so halving
 * the blocks up to one in which it holds code finds that block in about 25
 * requests, each asking for its code at the end of a past block, which an
 * endpoint that keeps past state answers. The logs of both events are
 * searched in spans of `spanBlocks`, two searches a span, one with the
 * wallets as the sender and the contract as the receiver, one the other
 * way round. The cache keeps the moves with the spans searched and the
 * wallets searched for, and a change in the wallets makes the search start
 * over. Only a log in an ERC-20 move's shape is kept (`isErc20Move`), as
 * only tokens' amounts are counted: an NFT's Transfer of four topics is
 * left out, an ERC-404 token's among them, and so is a log of another
 * shape, which the sweep's legs report when it names the swept wallet in
 * the range (`summ-sweep/legs.js`).
 *
 * Fit: `summ-sweep/deposits.js` counts with them what the owner's wallets
 * put into each contract whose call the object of farms and staking pools
 * books as Income.
 */

import { getAddress } from "ethers";
import { spansOf } from "./blocks.js";
import { byKeys, joinSpans, uncoveredSpans } from "./cached-reads.js";
import { MOVE_TOPICS, addressTopic, isErc20Move } from "./transfers.js";

/**
 * The first block in which a contract holds code.
 *
 * @param {{ask: function}} paced - The paced provider of an endpoint that
 *   keeps past state
 * @param {object} cache - The cache, from `chainCache`
 * @param {object} contract - What to find
 * @param {string} contract.address - The contract
 * @param {number} contract.heldAt - A block at whose end it holds code
 * @param {number} contract.finalBlock - The newest block the cache may
 *   keep what it holds of
 * @returns {Promise<number>} The block
 * @throws {Error} When the contract holds no code at `heldAt`
 */
export async function creationBlock(
  paced,
  cache,
  { address, heldAt, finalBlock },
) {
  const name = `made-${address.toLowerCase()}`;
  const kept = cache.read(name);
  if (kept !== undefined && kept !== null) return kept.block;
  const holdsCode = async (block) =>
    (await paced.ask("getCode", address, block)) !== "0x";
  if (!(await holdsCode(heldAt)))
    throw new Error(
      `${address} holds no code at the end of block ${heldAt}, so it is no contract the wallet's deposits went into`,
    );
  let low = 0;
  let high = heldAt;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (await holdsCode(middle)) high = middle;
    else low = middle + 1;
  }
  if (low <= finalBlock) cache.write(name, { block: low });
  return low;
}

/**
 * A log of a move of a token's ERC-20 amount, with what a deposit's count
 * needs.
 *
 * @param {object} log - The log, as ethers gives it
 * @returns {object} `hash`, in lower case; `blockNumber`; `index`, its
 *   place in the block; `token`, `from` and `to`, in EIP-55's mixed case;
 *   and `amount`
 */
function transferOf(log) {
  const address = (topic) => getAddress(`0x${topic.slice(26)}`);
  return {
    hash: log.transactionHash.toLowerCase(),
    blockNumber: log.blockNumber,
    index: log.index,
    token: getAddress(log.address),
    from: address(log.topics[1]),
    to: address(log.topics[2]),
    amount: BigInt(log.data),
  };
}

/**
 * Every move of a token's ERC-20 amount between a contract and a set of
 * wallets, either way, in a range of blocks, a Transfer or an
 * ERC20Transfer, searched only where the cache does not cover the range.
 *
 * @param {{askAll: function}} paced - The paced provider
 * @param {object} cache - The cache, from `chainCache`
 * @param {object} search - What to search
 * @param {string} search.contract - The contract
 * @param {string[]} search.wallets - The wallets
 * @param {number} search.fromBlock - The range's first block
 * @param {number} search.toBlock - The range's last block
 * @param {number} search.finalBlock - The newest block whose logs the
 *   cache may keep
 * @param {number} search.spanBlocks - The widest span one search may ask
 *   for
 * @param {function({block: number, found: number}): void}
 *   [search.onProgress] - Told after each span: its last block, and how
 *   many transfers have been found so far
 * @returns {Promise<object[]>} The transfers, as `transferOf` gives them,
 *   by block and place in the block
 */
export async function contractTransfers(
  paced,
  cache,
  { contract, wallets, fromBlock, toBlock, finalBlock, spanBlocks, onProgress },
) {
  const name = `transfers-${contract.toLowerCase()}`;
  const walletsKey = [...new Set(wallets.map((one) => one.toLowerCase()))]
    .sort()
    .join(" ");
  const stored = cache.read(name);
  const kept =
    stored?.wallets === walletsKey
      ? stored
      : { wallets: walletsKey, spans: [], transfers: [] };
  const keyOf = (one) => `${one.hash} ${one.index}`;
  const keep = new Map(kept.transfers.map((one) => [keyOf(one), one]));
  const found = new Map(keep);
  const contractTopic = addressTopic(contract);
  const walletTopics = walletsKey.split(" ").map(addressTopic);
  let { spans } = kept;
  for (const [low, high] of uncoveredSpans(spans, fromBlock, toBlock)) {
    for (const span of spansOf(low, high, spanBlocks)) {
      const answers = await paced.askAll("getLogs", [
        [{ ...span, topics: [MOVE_TOPICS, walletTopics, contractTopic] }],
        [{ ...span, topics: [MOVE_TOPICS, contractTopic, walletTopics] }],
      ]);
      for (const log of answers.flat()) {
        if (!isErc20Move(log)) continue;
        const one = transferOf(log);
        found.set(keyOf(one), one);
        if (one.blockNumber <= finalBlock) keep.set(keyOf(one), one);
      }
      onProgress?.({ block: span.toBlock, found: found.size });
    }
    if (low <= finalBlock)
      spans = joinSpans([...spans, [low, Math.min(high, finalBlock)]]);
  }
  if (spans !== kept.spans || kept !== stored)
    cache.write(name, {
      wallets: walletsKey,
      spans,
      transfers: [...keep.values()],
    });
  return [...found.values()]
    .filter((one) => one.blockNumber >= fromBlock && one.blockNumber <= toBlock)
    .sort((a, b) => byKeys([a.blockNumber, a.index], [b.blockNumber, b.index]));
}
