/**
 * What the owner's wallets put into each contract whose call the object
 * of farms and staking pools books as Income, and the part of each of the
 * contract's payments that hands it back.
 * @module summ-sweep/deposits
 *
 * What: by the owner's rule of 2026-12-30, what the owner's wallets put
 * into a contract comes back first. Of a token or PLS that a call the
 * object books as Income pays the wallet from the contract called, a
 * farm's call among them (the owner's decision of 2026-12-30), the part up
 * to what the owner's wallets have put into that contract, and not had
 * back, is a deposit handed back, booked as Staking Withdrawal, and only
 * the rest is Income (`summ-sweep/pool-roles.js`). Tokens are counted from
 * all the owner's wallets, from their moves with the contract, in Transfer
 * or ERC20Transfer logs of an ERC-20's shape, in any year (`isErc20Move`,
 * `wallet-history/transfers.js`). PLS moves without a log, so it is counted from
 * the swept wallet alone: the PLS it sent to the contract, and the PLS the
 * contract handed back to it, in the transactions it sent to the contract
 * (the owner's decision of 2026-12-30). What a router or another contract
 * put in for a wallet is not counted, nor PLS put in by a call inside
 * another contract's.
 *
 * How: for each contract that a call booked as Income paid the wallet
 * from in the range, the count starts at the block that made the contract
 * (`wallet-history/contract-history.js`). Each token's deposits, and the
 * contract's payments of it to any of the owner's wallets, are taken in
 * the chain's order: by block, then deposits before payments, then by
 * place in the block. A payment takes what is left of the deposits first,
 * so the count is one for the contract, not for each stake in it, which
 * the chain does not always tell apart. The transactions the swept wallet
 * sent before the range are read only when a call booked as Income paid it
 * PLS from the contract in the range, from the block that made the
 * earliest such contract, and only those sent to such a contract are
 * traced for their PLS. All of it goes through the local cache
 * (`wallet-history/chain-cache.js`), so a later sweep reads only what is
 * new.
 *
 * Fit: `summ-sweep/sweep.js` counts the deposits before the roles are
 * given, and `poolRoles` books each payment's parts by them.
 */

import { getAddress } from "ethers";
import {
  byKeys,
  cachedCoinFlows,
  cachedSentTransactions,
} from "../wallet-history/cached-reads.js";
import {
  contractTransfers,
  creationBlock,
} from "../wallet-history/contract-history.js";
import { readReceipts } from "../wallet-history/receipts.js";
import { sameAddress } from "../wallet-history/sent.js";
import { traceLane } from "../wallet-history/trace-lane.js";
import { groupBy } from "./group-by.js";
import { PLS } from "./rows.js";

/** Where a payment of PLS sorts in its block: after its logs. */
const AFTER_LOGS = Number.MAX_SAFE_INTEGER;

/**
 * The key of a transaction's payments of one token from one contract.
 *
 * @param {string} hash - The transaction's hash, in lower case
 * @param {string} contract - The contract, in EIP-55's mixed case
 * @param {string} token - The token's contract, or `PLS`
 * @returns {string} The key
 */
export function paymentKey(hash, contract, token) {
  return `${hash} ${contract} ${token}`;
}

/**
 * The part of each payment that hands back what was put in: deposits and
 * payments, token by token, contract by contract, in the chain's order.
 *
 * @param {Array<{kind: string, contract: string, token: string, amount:
 *   bigint, blockNumber: number, index: number, hash: string}>} events -
 *   Each `deposit` into a contract and each `payment` out of it
 * @returns {Map<string, bigint>} What each transaction's payments of a
 *   token from a contract handed back of the deposits, by `paymentKey`
 */
export function depositLedger(events) {
  const handedBack = new Map();
  const keysOf = (one) => [
    one.blockNumber,
    one.kind === "deposit" ? 0 : 1,
    one.index,
  ];
  for (const group of groupBy(
    events,
    (one) => `${one.contract} ${one.token}`,
  ).values()) {
    const ordered = [...group].sort((a, b) => byKeys(keysOf(a), keysOf(b)));
    let left = 0n;
    for (const one of ordered) {
      if (one.kind === "deposit") {
        left += one.amount;
        continue;
      }
      const taken = one.amount < left ? one.amount : left;
      left -= taken;
      const key = paymentKey(one.hash, one.contract, one.token);
      handedBack.set(key, (handedBack.get(key) ?? 0n) + taken);
    }
  }
  return handedBack;
}

/**
 * The contracts that a call booked as Income paid the wallet from in the
 * range, each with whether it paid PLS.
 *
 * @param {object} history - The history read: `sent`, `own` and `legs`
 * @param {Map<string, Map<string, string>>} bookings - The object's
 *   bookings of calls, by contract, then by selector
 * @returns {Map<string, {paidPls: boolean}>} The contracts, in EIP-55's
 *   mixed case
 */
export function incomeContracts(history, bookings) {
  const flows = new Map(
    history.own.map((one) => [one.hash.toLowerCase(), one]),
  );
  const contracts = new Map();
  for (const sent of history.sent) {
    if (sent.to === null) continue;
    const contract = getAddress(sent.to);
    if (bookings.get(contract)?.get(sent.selector) !== "income") continue;
    const hash = sent.hash.toLowerCase();
    const paidToken = history.legs.some(
      (leg) =>
        leg.hash === hash &&
        leg.direction === "in" &&
        leg.token !== PLS &&
        leg.counterparty === contract,
    );
    const paidPls = (flows.get(hash)?.handedBack ?? []).some((one) =>
      sameAddress(one.from, contract),
    );
    if (!paidToken && !paidPls) continue;
    contracts.set(contract, {
      paidPls: paidPls || contracts.get(contract)?.paidPls === true,
    });
  }
  return contracts;
}

/**
 * The deposits and payments of tokens in a contract's transfers with the
 * owner's wallets.
 *
 * @param {object[]} transfers - The transfers, from `contractTransfers`
 * @param {string} contract - The contract
 * @returns {object[]} The events, as `depositLedger` takes them
 */
function tokenEvents(transfers, contract) {
  return transfers.map((one) => ({
    kind: one.to === contract ? "deposit" : "payment",
    contract,
    token: one.token,
    amount: one.amount,
    blockNumber: one.blockNumber,
    index: one.index,
    hash: one.hash,
  }));
}

/**
 * The deposits and payments of PLS in the transactions the wallet sent to
 * the contracts.
 *
 * @param {object[]} sent - The transactions
 * @param {Map<string, object>} flows - Their PLS, by hash in lower case
 * @param {string[]} contracts - The contracts, in EIP-55's mixed case
 * @returns {object[]} The events, as `depositLedger` takes them
 */
function plsEvents(sent, flows, contracts) {
  const events = [];
  for (const one of sent) {
    const contract = contracts.find((each) => sameAddress(each, one.to));
    const flow = flows.get(one.hash.toLowerCase());
    if (contract === undefined || contract === null) continue;
    if (flow === undefined || flow === null || !flow.succeeded) continue;
    const at = {
      contract,
      token: PLS,
      blockNumber: one.blockNumber,
      hash: one.hash.toLowerCase(),
    };
    if (flow.sent > 0n)
      events.push({ ...at, kind: "deposit", amount: flow.sent, index: -1 });
    const paid = flow.handedBack
      .filter((each) => sameAddress(each.from, contract))
      .reduce((sum, each) => sum + each.amount, 0n);
    if (paid > 0n)
      events.push({ ...at, kind: "payment", amount: paid, index: AFTER_LOGS });
  }
  return events;
}

/**
 * The PLS events of the transactions the swept wallet sent to the
 * contracts that paid it PLS: those of the range, from the history, and
 * those before it, read and traced through the cache.
 *
 * @param {object} paced - The paced provider
 * @param {object} reading - `cache`, `wallet`, `history`, `fromBlock`,
 *   `finalBlock`, `chain` and `progress`; `contracts`, those that paid
 *   PLS; and `made`, the block that made each contract
 * @returns {Promise<object[]>} The events
 */
async function walletPlsEvents(paced, reading) {
  const { cache, wallet, history, fromBlock, finalBlock, chain } = reading;
  const { contracts, made, progress } = reading;
  const ownFlows = new Map(
    history.own.map((one) => [one.hash.toLowerCase(), one]),
  );
  const events = plsEvents(history.sent, ownFlows, contracts);
  const first = Math.max(1, Math.min(...contracts.map((one) => made.get(one))));
  if (first >= fromBlock) return events;
  progress.step(
    `Finding the transactions the wallet sent in blocks ${first} to ${fromBlock - 1}, before the range, for the PLS it put into ${contracts.join(", ")}.`,
  );
  const before = (
    await cachedSentTransactions(paced, cache, {
      wallet,
      fromBlock: first,
      toBlock: fromBlock - 1,
      finalBlock,
    })
  ).filter((one) => contracts.some((each) => sameAddress(each, one.to)));
  progress.step(
    `Tracing the PLS moved by the ${before.length} transactions the wallet sent to them before the range.`,
  );
  const flows = await cachedCoinFlows(
    traceLane(paced, { spacingMs: chain.traceSpacingMs }),
    cache,
    {
      wallet,
      sent: before,
      receiptsOf: (hashes) =>
        readReceipts(paced, hashes, { batchSize: chain.batchSize }),
      finalBlock,
      onProgress: progress.count(
        "Tracing the PLS of the transactions before the range",
        "transactions",
      ),
    },
  );
  const beforeFlows = new Map(
    flows.map((one) => [one.hash.toLowerCase(), one]),
  );
  return [...plsEvents(before, beforeFlows, contracts), ...events];
}

/**
 * What each payment of a call the object books as Income handed back of
 * what the owner's wallets put into the contract that paid it.
 *
 * @param {object} paced - The paced provider of an endpoint that keeps
 *   past state and offers `trace_transaction`
 * @param {object} reading - What to count
 * @param {object} reading.cache - The cache, from `chainCache`
 * @param {string} reading.wallet - The swept wallet, in EIP-55's mixed
 *   case
 * @param {string[]} reading.ownWallets - The owner's other wallets
 * @param {object} reading.history - The range's history: `sent`, `own`
 *   and `legs`
 * @param {Map<string, Map<string, string>>} reading.bookings - The
 *   object's bookings of calls
 * @param {number} reading.fromBlock - The range's first block
 * @param {number} reading.toBlock - The range's last block
 * @param {number} reading.finalBlock - The newest block the cache may
 *   keep what it holds of
 * @param {object} reading.chain - `spanBlocks`, `batchSize` and
 *   `traceSpacingMs`
 * @param {object} reading.progress - The lines of the run's progress
 * @returns {Promise<Map<string, bigint>>} What each transaction's
 *   payments of a token, or PLS, from a contract handed back, by
 *   `paymentKey`; empty when no call booked as Income paid the wallet
 */
export async function countDeposits(paced, reading) {
  const { cache, wallet, ownWallets, history, bookings, toBlock } = reading;
  const { finalBlock, chain, progress } = reading;
  const contracts = incomeContracts(history, bookings);
  if (contracts.size === 0) return new Map();
  progress.step(
    `Counting what the owner's wallets put into the ${contracts.size} contracts whose calls farms-and-staking-pools books as Income, which they get back first.`,
  );
  const wallets = [...new Set([wallet, ...ownWallets])];
  const made = new Map();
  const events = [];
  for (const contract of contracts.keys()) {
    const first = await creationBlock(paced, cache, {
      address: contract,
      heldAt: toBlock,
      finalBlock,
    });
    made.set(contract, first);
    const transfers = await contractTransfers(paced, cache, {
      contract,
      wallets,
      fromBlock: first,
      toBlock,
      finalBlock,
      spanBlocks: chain.spanBlocks,
      onProgress: progress.blocks(
        `Reading the token transfers of ${contract} with the owner's wallets`,
        { fromBlock: first, toBlock },
        "transfers",
      ),
    });
    events.push(...tokenEvents(transfers, contract));
  }
  const paidPls = [...contracts]
    .filter(([, one]) => one.paidPls)
    .map(([contract]) => contract);
  if (paidPls.length > 0) {
    const plsEvents = await walletPlsEvents(paced, {
      ...reading,
      contracts: paidPls,
      made,
    });
    events.push(...plsEvents);
  }
  return depositLedger(events);
}
