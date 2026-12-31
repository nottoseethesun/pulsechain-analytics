/**
 * The legs of a wallet's history: each token one transaction moved into or
 * out of the wallet, as one leg.
 * @module summ-sweep/legs
 *
 * What: Summ keeps a transaction as legs, one per token in and per token
 * out, so the chain's side is read into the same shape before the two are
 * compared. `tokenLegs` turns the logs that name the wallet
 * (`walletTransferLogs`, in `wallet-history/transfers.js`) into legs: a
 * Transfer of an ERC-20 token, or an ERC-404 token's ERC20Transfer, with
 * its amount; a Transfer of an NFT, such as a 9mm V3 position, with its id
 * and an amount of one; and the wrapped coin's Deposit and Withdrawal, the
 * WPLS a wallet received for PLS it wrapped, and gave up for PLS it
 * unwrapped.
 *
 * How: an ERC-20 Transfer names the sender and receiver in its second and
 * third topics and holds the amount in its data, one 32-byte word, as an
 * ERC20Transfer does; an NFT's names the token's id in a fourth topic, and
 * its contract gives no decimals, as ERC-721, the standard for NFTs,
 * defines none. An ERC-404 token's contract gives decimals and logs both:
 * an NFT's Transfer for each NFT it moves, and the ERC-20 amount of the
 * move. By the owner's rule of 2026-12-30, its NFTs are left out and its
 * ERC-20 amounts kept, so a four-topic Transfer whose contract gives
 * decimals, in a transaction in which that contract logged an ERC-20 move
 * of the wallet's, gives no leg and is no problem. One with no such move
 * beside it may be an ERC-20 that puts its amount in a topic, so it gives
 * no leg, nor does a log of a move of any other shape, as a contract that
 * follows no standard can emit: `oddTransferLogs` lists each, with why,
 * for the sweep to report.
 * A Transfer of 0 tokens, or a Deposit or Withdrawal of 0, moves nothing,
 * so it gives no leg either: a transaction the wallet sent with no other
 * leg is then one that moved no token (`summ-sweep/gaps.js`), and one
 * another wallet sent is nothing of this wallet's. A Transfer from the
 * wallet to itself is a leg out and a leg in. Each leg carries its
 * token's symbol and decimals, from `tokenFacts`, or `null` for each its
 * contract did not give, and its block's time; an NFT's decimals are 0.
 * Its addresses, the token's and the counterparty's, are in EIP-55's
 * mixed case, and its hash in lower case.
 *
 * Fit: `summ-sweep/match.js` matches these legs with Summ's.
 */

import { getAddress } from "ethers";
import {
  DEPOSIT_TOPIC,
  ERC20_TRANSFER_TOPIC,
  TRANSFER_TOPIC,
  WITHDRAWAL_TOPIC,
  isErc20Move,
} from "../wallet-history/transfers.js";
import { sameAddress } from "../wallet-history/sent.js";

/**
 * The address an indexed topic holds.
 *
 * @param {string} topic - The topic: 32 bytes, the address in the last 20
 * @returns {string} The address, in EIP-55's mixed case
 */
function topicAddress(topic) {
  return getAddress(`0x${topic.slice(26)}`);
}

/** The facts of a contract `tokenFacts` was not asked about. */
const NO_FACTS = Object.freeze({ symbol: null, decimals: null });

/**
 * A contract's facts, from `tokenFacts`.
 *
 * @param {Map<string, object>} tokens - Each token's facts, by contract
 *   in EIP-55's mixed case
 * @param {string} address - The contract, in any case
 * @returns {{symbol: (string|null), decimals: (number|null)}} Its facts
 */
function factsOf(tokens, address) {
  return tokens.get(getAddress(address)) ?? NO_FACTS;
}

/**
 * The events a token's move is logged in, each by its topic, with how the
 * sweep's problems name a log of it.
 */
const MOVES = new Map([
  [TRANSFER_TOPIC, "a Transfer log"],
  [ERC20_TRANSFER_TOPIC, "an ERC20Transfer log"],
]);

/**
 * Whether a log is of a token's move: a Transfer or an ERC20Transfer.
 *
 * @param {object} log - The log
 * @returns {boolean} Whether it is
 */
function isMove(log) {
  return MOVES.has(log.topics[0].toLowerCase());
}

/**
 * Where a move's log is, for an ERC-404 token's NFTs to be told by: its
 * transaction's hash and its contract, in EIP-55's mixed case.
 *
 * @param {object} log - The log
 * @returns {string} The hash and the contract, a space between
 */
function placeOfLog(log) {
  return `${log.transactionHash.toLowerCase()} ${getAddress(log.address)}`;
}

/**
 * Each transaction and contract in which the contract logged an ERC-20
 * move of the wallet's.
 *
 * @param {object[]} logs - The logs that name the wallet
 * @returns {Set<string>} Their places, from `placeOfLog`
 */
function erc20Places(logs) {
  return new Set(logs.filter(isErc20Move).map(placeOfLog));
}

/**
 * Whether a log is of an ERC-404 token's NFT, which the owner's rule
 * leaves out: a four-topic Transfer, as an NFT's, whose contract gives
 * decimals, in a transaction in which that contract logged an ERC-20 move
 * of the wallet's.
 *
 * @param {object} log - The log, of a move
 * @param {{decimals: (number|null)}} facts - Its contract's facts
 * @param {Set<string>} places - The places of the ERC-20 moves, from
 *   `erc20Places`
 * @returns {boolean} Whether it is
 */
function isErc404Nft(log, facts, places) {
  const transfer = log.topics[0].toLowerCase() === TRANSFER_TOPIC;
  if (!transfer || log.topics.length !== 4) return false;
  return facts.decimals !== null && places.has(placeOfLog(log));
}

/**
 * Why a move's log gives no leg, or null when it gives one: an ERC-20
 * Transfer and an ERC20Transfer have three topics and their amount as one
 * 32-byte word of data, and an NFT's Transfer four topics, from a contract
 * that gives no decimals.
 *
 * @param {object} log - The log, a Transfer or an ERC20Transfer
 * @param {{decimals: (number|null)}} facts - Its contract's facts
 * @returns {?string} Why, in words that follow the log's contract, or
 *   null when a leg can be read from it
 */
function shapeProblem(log, facts) {
  const transfer = log.topics[0].toLowerCase() === TRANSFER_TOPIC;
  if (transfer && log.topics.length === 4)
    return facts.decimals === null
      ? null
      : "has 4 topics, as an NFT's Transfer has, but its contract gives decimals, which ERC-721 defines none of, and logged no ERC-20 move of the wallet's in its transaction, as an ERC-404 token's does: it may be an ERC-20 that puts its amount in a topic";
  if (isErc20Move(log)) return null;
  const bytes = Math.max(0, (log.data.length - 2) / 2);
  const shape = `has ${log.topics.length} topics and ${bytes} bytes of data`;
  return transfer
    ? `${shape}, a shape no ERC-20 or NFT Transfer has`
    : `${shape}, where an ERC20Transfer has 3 topics and its amount as 32 bytes of data`;
}

/**
 * The logs of a token's move from which `tokenLegs` reads no leg, each
 * with why, but for an ERC-404 token's NFTs, which the owner's rule leaves
 * out.
 *
 * @param {object[]} logs - The logs that name the wallet
 * @param {Map<string, object>} tokens - Each token's facts, by contract
 *   in EIP-55's mixed case
 * @returns {Array<{log: object, kind: string, problem: string}>} Those
 *   logs, in their order, each with its kind, such as `a Transfer log`,
 *   and why, in words that follow its contract's address
 */
export function oddTransferLogs(logs, tokens) {
  const places = erc20Places(logs);
  const odd = [];
  for (const log of logs.filter(isMove)) {
    const facts = factsOf(tokens, log.address);
    if (isErc404Nft(log, facts, places)) continue;
    const problem = shapeProblem(log, facts);
    if (problem === null) continue;
    const kind = MOVES.get(log.topics[0].toLowerCase());
    odd.push({ log, kind, problem });
  }
  return odd;
}

/**
 * The legs one log makes for the wallet: none for a log of 0 tokens, nor
 * for an ERC-404 token's NFT.
 *
 * @param {object} log - The log
 * @param {{decimals: (number|null)}} facts - The log's contract's facts
 * @param {object} around - What the log is read with
 * @param {string} around.wallet - The wallet
 * @param {string} around.wrappedCoin - The wrapped coin's contract
 * @param {Set<string>} around.places - The places of the ERC-20 moves,
 *   from `erc20Places`
 * @returns {Array<object>} The legs, without their token's facts and time
 */
function legsOfLog(log, facts, { wallet, wrappedCoin, places }) {
  const token = getAddress(log.address);
  const at = {
    hash: log.transactionHash.toLowerCase(),
    blockNumber: log.blockNumber,
    logIndex: log.index,
    token,
  };
  const topic = log.topics[0].toLowerCase();
  if (topic === DEPOSIT_TOPIC || topic === WITHDRAWAL_TOPIC) {
    if (!sameAddress(token, wrappedCoin)) return [];
    const amount = BigInt(log.data);
    if (amount === 0n) return [];
    const deposit = topic === DEPOSIT_TOPIC;
    return [
      {
        ...at,
        direction: deposit ? "in" : "out",
        amount,
        counterparty: token,
        wrap: deposit ? "deposit" : "withdrawal",
      },
    ];
  }
  if (!isMove(log) || isErc404Nft(log, facts, places)) return [];
  if (shapeProblem(log, facts) !== null) return [];
  const from = topicAddress(log.topics[1]);
  const to = topicAddress(log.topics[2]);
  const nft = log.topics.length === 4;
  const moved = nft
    ? { amount: 1n, nftId: BigInt(log.topics[3]) }
    : { amount: BigInt(log.data) };
  if (moved.amount === 0n) return [];
  const legs = [];
  if (sameAddress(from, wallet))
    legs.push({ ...at, ...moved, direction: "out", counterparty: to });
  if (sameAddress(to, wallet))
    legs.push({ ...at, ...moved, direction: "in", counterparty: from });
  return legs;
}

/**
 * The token legs of a wallet's history.
 *
 * @param {object} history - What the chain holds
 * @param {string} history.wallet - The wallet
 * @param {object[]} history.logs - The logs that name it, from
 *   `walletTransferLogs`
 * @param {Map<string, {symbol: (string|null), decimals: (number|null)}>}
 *   history.tokens - Each token's facts, by contract in EIP-55's mixed
 *   case
 * @param {Map<number, number>} history.times - Each block's time, in
 *   seconds since 1970
 * @param {string} history.wrappedCoin - The wrapped coin's contract
 * @returns {Array<{hash: string, blockNumber: number, timestamp: number,
 *   logIndex: number, direction: string, token: string,
 *   symbol: (string|null), decimals: (number|null), amount: bigint,
 *   counterparty: string, nftId?: bigint, wrap?: string}>} The legs, in
 *   the logs' order
 */
export function tokenLegs({ wallet, logs, tokens, times, wrappedCoin }) {
  const around = { wallet, wrappedCoin, places: erc20Places(logs) };
  return logs
    .flatMap((log) => {
      const facts = factsOf(tokens, log.address);
      return legsOfLog(log, facts, around);
    })
    .map((leg) => {
      const facts = factsOf(tokens, leg.token);
      return {
        ...leg,
        timestamp: times.get(leg.blockNumber),
        symbol: facts.symbol,
        decimals: typeof leg.nftId === "bigint" ? 0 : facts.decimals,
      };
    });
}
