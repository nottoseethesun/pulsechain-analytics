/**
 * The PLS each transaction a wallet sent moved, its gas included: what a
 * receipt shows, and what only a trace shows.
 * @module wallet-history/coin-flows
 *
 * What: PLS leaves no Transfer log when it moves.
 * A transaction the wallet sends spends the PLS it carries, its value,
 * and its gas, which the receipt gives as the gas used times the price
 * paid per unit. A contract the transaction calls can also send PLS back
 * to the wallet as it runs, as a router does at the end of a swap into
 * PLS, or the position manager does when it unwraps the PLS of a
 * withdrawal from a pool. That payment is a call inside the transaction,
 * which neither the receipt nor any log shows; a trace of the
 * transaction, which the endpoint replays call by call, does.
 * `ownCoinFlows` gives, for each transaction the wallet sent, its gas, the
 * PLS it sent, the PLS handed back, and the change in the wallet's balance
 * that adds up to.
 *
 * How: the endpoint gives a transaction's trace as a list, one entry for
 * each call the transaction made, the transaction's own call first. Each
 * entry names its place by its path down from that first call
 * (`traceAddress`), so the entries under a call are those whose path
 * begins with that call's. `paidTo` keeps each entry that paid the
 * wallet: a call, a contract's creation or a contract's self-destruction
 * whose recipient is the wallet and whose value is above zero. A delegate
 * call names the value of the call it runs for, and moves none; a static
 * call moves none either. A call that failed was undone with every call
 * under it, though the list still holds them, so none of those counts. A
 * transaction that reverted moved nothing but its gas. Each trace is asked
 * for on its own, in its turn of the trace lane
 * (`wallet-history/trace-lane.js`), since an endpoint can limit its trace
 * methods apart from its other requests. Tracing needs an endpoint that
 * offers `trace_transaction`, as rpc.pulsechain.com does.
 *
 * Fit: `walletCoinInflows` (`wallet-history/coin-inflows.js`) sets the
 * changes these transactions made against the wallet's balance, to find
 * the PLS that came in from transactions the wallet did not send.
 */

import { getAddress } from "ethers";
import { sameAddress } from "./sent.js";

/**
 * The PLS an entry of a trace names, as a BigInt.
 *
 * @param {string|undefined} value - The value, in hex, as the entry gives
 *   it
 * @returns {bigint} The value, 0 when the entry names none
 */
function amountOf(value) {
  return typeof value === "string" ? BigInt(value) : 0n;
}

/**
 * What one entry of a trace moved, when it is of a kind that moves PLS: a
 * call, a contract's creation, or a contract's self-destruction.
 *
 * @param {object} entry - The entry, as `trace_transaction` gives it
 * @returns {{from: string, to: string|undefined,
 *   value: string|undefined}|null} Who paid, who was paid, and how much,
 *   in hex; null for a kind that moves none, such as a delegate call or a
 *   static call
 */
function movedBy(entry) {
  const { action, result } = entry;
  if (entry.type === "call")
    return action.callType === "call"
      ? { from: action.from, to: action.to, value: action.value }
      : null;
  if (entry.type === "create")
    return { from: action.from, to: result?.address, value: action.value };
  if (entry.type === "suicide")
    return {
      from: action.address,
      to: action.refundAddress,
      value: action.balance,
    };
  return null;
}

/**
 * Whether an entry is a call, or sits under it.
 *
 * @param {number[]} path - The entry's path (`traceAddress`)
 * @param {number[]} call - The call's path
 * @returns {boolean} Whether the entry's path begins with the call's
 */
function isAtOrUnder(path, call) {
  return (
    call.length <= path.length && call.every((step, at) => step === path[at])
  );
}

/**
 * Every entry of a transaction's trace that paid a wallet PLS.
 *
 * @param {object[]} trace - The transaction's trace, as `trace_transaction`
 *   gives it: an entry for each call, each with its `traceAddress`
 * @param {string} wallet - The wallet
 * @returns {Array<{from: string, amount: bigint}>} Each payment: who paid,
 *   in EIP-55's mixed case, and how much, in the PLS's smallest units
 */
export function paidTo(trace, wallet) {
  const failed = trace
    .filter((entry) => typeof entry.error === "string")
    .map((entry) => entry.traceAddress);
  return trace
    .filter(
      (entry) => !failed.some((call) => isAtOrUnder(entry.traceAddress, call)),
    )
    .map(movedBy)
    .filter(
      (move) =>
        move !== null &&
        sameAddress(move.to, wallet) &&
        amountOf(move.value) > 0n,
    )
    .map((move) => ({
      from: getAddress(move.from),
      amount: amountOf(move.value),
    }));
}

/**
 * The PLS one transaction the wallet sent moved, from its receipt and its
 * trace.
 *
 * @param {object} transaction - The transaction, as `walletSentTransactions`
 *   gives it
 * @param {object} receipt - Its receipt: `status`, `gasUsed`, and
 *   `gasPrice`, the price paid per unit of gas
 * @param {object[]} trace - Its trace, from `trace_transaction`
 * @param {string} wallet - The wallet
 * @returns {object} The transaction's flows
 */
function flowsOf(transaction, receipt, trace, wallet) {
  const gasPaid = BigInt(receipt.gasUsed) * BigInt(receipt.gasPrice);
  const succeeded = Number(receipt.status) === 1;
  const payments = succeeded ? paidTo(trace, wallet) : [];
  const received = payments.reduce((sum, payment) => sum + payment.amount, 0n);
  const sent = succeeded ? BigInt(transaction.value) : 0n;
  return {
    hash: transaction.hash,
    blockNumber: transaction.blockNumber,
    timestamp: transaction.timestamp,
    succeeded,
    gasPaid,
    sent,
    handedBack: payments.filter(
      (payment) => !sameAddress(payment.from, wallet),
    ),
    change: received - sent - gasPaid,
  };
}

/**
 * The PLS each transaction a wallet sent moved: its gas, the PLS it sent,
 * the PLS handed back to the wallet inside it, and the change in the
 * wallet's balance those make.
 *
 * A transaction sent from the wallet to itself pays the wallet the PLS it
 * carries, so its change is its gas alone, and no payment of the wallet's
 * own counts as handed back.
 *
 * @param {{trace: function}} tracing - The trace lane, from `traceLane`
 *   (`wallet-history/trace-lane.js`), which asks for each transaction's
 *   trace in its turn
 * @param {object} transactions - What to trace
 * @param {string} transactions.wallet - The wallet
 * @param {object[]} transactions.sent - The wallet's transactions, from
 *   `walletSentTransactions`
 * @param {Map<string, object>} transactions.receipts - Their receipts, by
 *   hash in lower case, from `readReceipts`
 * @param {function({done: number, of: number}): void}
 *   [transactions.onProgress] - Told after each transaction is traced:
 *   how many have been, of how many; by default, nothing is told
 * @returns {Promise<Array<{hash: string, blockNumber: number,
 *   timestamp: number, succeeded: boolean, gasPaid: bigint, sent: bigint,
 *   handedBack: Array<{from: string, amount: bigint}>,
 *   change: bigint}>>} Each transaction's flows, in the order given
 */
export async function ownCoinFlows(
  tracing,
  { wallet, sent, receipts, onProgress },
) {
  const flows = [];
  for (const transaction of sent) {
    const receipt = receipts.get(transaction.hash.toLowerCase());
    if (receipt === undefined || receipt === null)
      throw new Error(
        `No receipt was read for ${transaction.hash}, which the wallet sent`,
      );
    const trace = await tracing.trace("trace_transaction", [transaction.hash]);
    flows.push(flowsOf(transaction, receipt, trace, wallet));
    onProgress?.({ done: flows.length, of: sent.length });
  }
  return flows;
}
