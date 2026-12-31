/**
 * Reads the events of V2 pools and of farms from a transaction's receipt.
 * @module summ-sweep/pool-events
 *
 * What: a V2 pool, such as 9mm's V2 pools or PulseX's, holds two coins,
 * and its share is a token of its own, its LP token, which the pool's own
 * contract issues. A deposit sends the pool both coins, and the pool
 * mints LP tokens to the depositor; a withdrawal hands the pool back its
 * LP tokens, which it burns, and it pays out its coins. Each logs an
 * event of the pool's, Mint or Burn, and Sync, which states the coins the
 * pool holds after it. A farm takes a token, often a pool's LP token, and
 * pays rewards in another for the time it holds it, in the manner of
 * SushiSwap's MasterChef, which most farms copy: Deposit and Withdraw
 * name the user, the farm's pool and the amount, as do EmergencyWithdraw,
 * which hands the token back and pays no rewards, and Harvest, which a
 * farm with a call of its own for paying rewards logs. `poolEvents` gives
 * the pools' events and the farms' events that name the wallet, which
 * `summ-sweep/pool-roles.js` books its legs by.
 *
 * How: each event is told by its first topic, the keccak256 of its
 * signature, and by its shape: the number of its topics and of the
 * 32-byte words of its data. Mint has two topics, the event's and the
 * sender, and two words, the amounts of the pool's two coins; Burn three,
 * the third the receiver of the coins, and the same two words; Sync one,
 * and two words; a farm's events three topics, the user and the farm's
 * pool, and one word, the amount. A Mint or a Burn counts only when the
 * same contract logs a Sync in the receipt too, as every V2 pool does in
 * each. A Burn's receiver is the wallet, or a router that passes the
 * coins on, as one does that unwraps the pool's WPLS into PLS, so a
 * Burn's record also names the tokens the pool paid its receiver, from
 * the receipt's moves of ERC-20 amounts, Transfers or ERC20Transfers
 * (`isErc20Move`), as an ERC-404 token can log its amount in either. The
 * receipts are those the sweep read for the wallet's history, so no
 * endpoint is asked again.
 *
 * Fit: `summ-sweep/pool-roles.js` reads the events of each transaction
 * the wallet sent.
 */

import { getAddress, id } from "ethers";
import { isErc20Move } from "../wallet-history/transfers.js";
import { sameAddress } from "../wallet-history/sent.js";

/**
 * The events read, by first topic: each one's name, the number of its
 * topics and the number of the 32-byte words of its data.
 */
const SHAPES = new Map(
  [
    ["Mint", "Mint(address,uint256,uint256)", 2, 2],
    ["Burn", "Burn(address,uint256,uint256,address)", 3, 2],
    ["Sync", "Sync(uint112,uint112)", 1, 2],
    ["Deposit", "Deposit(address,uint256,uint256)", 3, 1],
    ["Withdraw", "Withdraw(address,uint256,uint256)", 3, 1],
    ["EmergencyWithdraw", "EmergencyWithdraw(address,uint256,uint256)", 3, 1],
    ["Harvest", "Harvest(address,uint256,uint256)", 3, 1],
  ].map(([name, signature, topics, words]) => [
    id(signature),
    { name, topics, words },
  ]),
);

/** The names of a farm's events. */
const FARM_EVENTS = new Set([
  "Deposit",
  "Withdraw",
  "EmergencyWithdraw",
  "Harvest",
]);

/**
 * The address an indexed topic holds.
 *
 * @param {string} topic - The topic: 32 bytes, the address in the last 20
 * @returns {string} The address, in EIP-55's mixed case
 */
function topicAddress(topic) {
  return getAddress(`0x${topic.slice(26)}`);
}

/**
 * The 32-byte words of a log's data, as numbers.
 *
 * @param {string} data - The data, as hex text
 * @returns {bigint[]|null} The words; `null` when the data is no whole
 *   number of words
 */
function wordsOf(data) {
  const hex = data.slice(2);
  if (hex.length % 64 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) return null;
  return (hex.match(/.{64}/g) ?? []).map((word) => BigInt(`0x${word}`));
}

/**
 * Reads a log as one of the events, when it has that event's shape.
 *
 * @param {object} log - The log: `address`, `topics` and `data`
 * @returns {{name: string, contract: string, topics: string[],
 *   words: bigint[]}|null} The event, with the contract that logged it in
 *   EIP-55's mixed case; `null` when the log is none of the events
 */
function eventOf(log) {
  const shape = SHAPES.get(log.topics[0]);
  if (shape === undefined || shape === null) return null;
  if (log.topics.length !== shape.topics) return null;
  const words = wordsOf(log.data);
  if (words === null || words.length !== shape.words) return null;
  return {
    name: shape.name,
    contract: getAddress(log.address),
    topics: log.topics,
    words,
  };
}

/**
 * The tokens of a receipt's moves of an ERC-20 amount, Transfers or
 * ERC20Transfers, from one address to another.
 *
 * @param {object[]} logs - The receipt's logs
 * @param {string} from - The sender
 * @param {string} to - The receiver
 * @returns {Set<string>} The tokens, in EIP-55's mixed case
 */
function tokensSent(logs, from, to) {
  const tokens = new Set();
  for (const log of logs) {
    if (!isErc20Move(log)) continue;
    if (!sameAddress(topicAddress(log.topics[1]), from)) continue;
    if (sameAddress(topicAddress(log.topics[2]), to))
      tokens.add(getAddress(log.address));
  }
  return tokens;
}

/**
 * The V2 pools' events and the farms' events naming the wallet in one
 * receipt.
 *
 * @param {{logs: object[]}} receipt - The receipt
 * @param {string} wallet - The wallet, in EIP-55's mixed case
 * @returns {{pairs: object[], farms: object[]}} `pairs`, each Mint or
 *   Burn of a contract that logged a Sync too: `pool`, the contract, and
 *   `event`, and for a Burn `to`, the receiver of the coins, and `paid`,
 *   the tokens the pool sent it; and `farms`, each of a farm's events that
 *   names the wallet as its user: `farm`, `event`, `pid`, the farm's pool,
 *   as decimal text, and `amount`. Addresses are in EIP-55's mixed case
 */
export function poolEvents(receipt, wallet) {
  const events = receipt.logs.map(eventOf).filter((one) => one !== null);
  const synced = new Set(
    events.filter((one) => one.name === "Sync").map((one) => one.contract),
  );
  const pairs = events
    .filter((one) => one.name === "Mint" || one.name === "Burn")
    .filter((one) => synced.has(one.contract))
    .map((one) => {
      if (one.name === "Mint") return { pool: one.contract, event: "Mint" };
      const to = topicAddress(one.topics[2]);
      return {
        pool: one.contract,
        event: "Burn",
        to,
        paid: tokensSent(receipt.logs, one.contract, to),
      };
    });
  const farms = events
    .filter((one) => FARM_EVENTS.has(one.name))
    .filter((one) => sameAddress(topicAddress(one.topics[1]), wallet))
    .map((one) => ({
      farm: one.contract,
      event: one.name,
      pid: BigInt(one.topics[2]).toString(),
      amount: one.words[0],
    }));
  return { pairs, farms };
}
