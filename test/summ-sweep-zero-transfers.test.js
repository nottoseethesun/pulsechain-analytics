/**
 * Tests for the Summ sweep's transfers of 0 tokens: `tokenLegs`
 * (`summ-sweep/legs.js`) and the whole sweep (`summ-sweep/sweep.js`). A
 * Transfer of 0 tokens, or a Deposit or Withdrawal of 0 of the wrapped
 * coin, moves nothing, so it gives no leg. On 2026-12-28 a sweep of a
 * year of one wallet read an eICSA transfer of 0 tokens, which another of
 * the owner's wallets had sent it, as a leg Summ lacks; the Summ csv
 * utility refused the row of 0 it booked, so the run wrote nothing.
 * @module test/summ-sweep-zero-transfers.test
 *
 * The wallets, hashes and tokens are those of `helpers/summ-sweep-case.js`,
 * on a stand-in chain of `helpers/stand-in-wallet-chain.js`.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ethers } from "ethers";
import { tokenLegs } from "../summ-sweep/legs.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import {
  DEPOSIT_TOPIC,
  TRANSFER_TOPIC,
  WITHDRAWAL_TOPIC,
  addressTopic,
} from "../wallet-history/transfers.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import {
  CHAIN,
  HEX,
  ONE,
  OTHER,
  SYNCED_TO,
  WALLET,
  WPLS,
  hashOf,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** A log's data of an amount of 0: one 32-byte word. */
const ZERO = ethers.toBeHex(0n, 32);

/**
 * A HEX Transfer log of 0 tokens.
 *
 * @param {string} from - The sender
 * @param {string} to - The receiver
 * @returns {object} The log
 */
function zeroHex(from, to) {
  return {
    address: HEX,
    topics: [TRANSFER_TOPIC, addressTopic(from), addressTopic(to)],
    data: ZERO,
  };
}

/**
 * Sweeps a stand-in chain of one transaction, in block 10, against no row
 * of Summ's.
 *
 * @param {object} sent - The transaction, as `transaction` makes it
 * @returns {Promise<object>} What `sweepWallet` gives
 */
function sweepOne(sent) {
  const chain = standInWalletChain({
    latest: 1000,
    contracts: { [HEX]: tokenAnswers("HEX") },
    blocks: { 10: { transactions: [sent] } },
  });
  return sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
    wallet: WALLET,
    fromBlock: 1,
    toBlock: 100,
    chain: CHAIN,
    owner: { summSymbols: {}, csvSymbols: {} },
    summRows: [],
    syncedTo: SYNCED_TO,
  });
}

describe("tokenLegs, given transfers of 0 tokens", () => {
  it("reads no leg from a Transfer of 0 tokens, in or out, nor from a Deposit or Withdrawal of 0 of the wrapped coin", () => {
    const log = (index, address, topics, data = ZERO) => ({
      transactionHash: hashOf(1),
      blockNumber: 10,
      index,
      address,
      topics,
      data,
    });

    const legs = tokenLegs({
      wallet: WALLET,
      wrappedCoin: WPLS,
      tokens: new Map([
        [HEX, { symbol: "HEX", decimals: 8 }],
        [WPLS, { symbol: "WPLS", decimals: 18 }],
      ]),
      times: new Map([[10, 1_700_000_100]]),
      logs: [
        log(0, HEX, [
          TRANSFER_TOPIC,
          addressTopic(OTHER),
          addressTopic(WALLET),
        ]),
        log(1, HEX, [
          TRANSFER_TOPIC,
          addressTopic(WALLET),
          addressTopic(OTHER),
        ]),
        log(2, WPLS, [DEPOSIT_TOPIC, addressTopic(WALLET)]),
        log(3, WPLS, [WITHDRAWAL_TOPIC, addressTopic(WALLET)]),
        log(
          4,
          HEX,
          [TRANSFER_TOPIC, addressTopic(OTHER), addressTopic(WALLET)],
          ethers.toBeHex(ONE, 32),
        ),
      ],
    });

    assert.deepEqual(
      legs.map((leg) => [leg.logIndex, leg.direction, leg.amount]),
      [[4, "in", ONE]],
    );
  });
});

describe("sweepWallet, given a transfer of 0 tokens", () => {
  it("books no row for a transfer of 0 tokens that another wallet sent", async () => {
    const result = await sweepOne(
      transaction(1, { from: OTHER, to: HEX, logs: [zeroHex(OTHER, WALLET)] }),
    );

    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.rows, []);
  });

  it("books a transfer of 0 tokens that the wallet sent as a transaction that moved no token: a Fee row of its gas", async () => {
    const result = await sweepOne(
      transaction(0, { to: HEX, logs: [zeroHex(WALLET, OTHER)] }),
    );

    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(
      result.rows.map((row) => [row.id, row.type, row.baseAmount.raw]),
      [[hashOf(0), "fee", 300n]],
    );
    assert.ok(
      result.rows[0].description.startsWith(
        "Gas of a transaction that moved no token and no PLS",
      ),
      result.rows[0].description,
    );
  });
});
