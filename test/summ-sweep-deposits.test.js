/**
 * Tests for the count of what the owner's wallets put into each contract
 * whose call the object of farms and staking pools books as Income
 * (`summ-sweep/deposits.js`), and for a whole sweep that books a payment
 * of such a call by it (`summ-sweep/sweep.js`): all of it handing back a
 * deposit, a Staking Withdrawal, and a payment of both, split from the
 * Income (`summ-sweep/pool-roles.js`, `summ-sweep/splits.js`,
 * `summ-sweep/gap-rules.js`), the legs of PLS of such a call among them.
 * @module test/summ-sweep-deposits.test
 *
 * The logs are built by `helpers/pool-logs.js`, on a stand-in chain of
 * `helpers/stand-in-wallet-chain.js`, with the wallets, tokens and hashes
 * of `helpers/summ-sweep-case.js`, all made up but HEX's contract.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getAddress } from "ethers";
import {
  depositLedger,
  incomeContracts,
  paymentKey,
} from "../summ-sweep/deposits.js";
import { reportText } from "../summ-sweep/report.js";
import { PLS } from "../summ-sweep/rows.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { TRANSFER_TOPIC, addressTopic } from "../wallet-history/transfers.js";
import {
  END_CALL,
  STAKER,
  STAKE_CALL,
  transferLog,
} from "./helpers/pool-logs.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import { gapLeg, sentBy } from "./helpers/summ-gaps.js";
import {
  CHAIN,
  HEX,
  ONE,
  OTHER,
  TKN,
  WALLET,
  hashOf,
  summRow,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** A second made-up staking contract. */
const STAKER_TWO = getAddress(`0x${"5c".repeat(20)}`);

/** One PLS, in wei. */
const PLS_ONE = 10n ** 18n;

/** The temp folders the tests make, removed after them. */
const folders = [];

after(() => {
  for (const folder of folders)
    fs.rmSync(folder, { recursive: true, force: true });
});

describe("depositLedger", () => {
  /**
   * A deposit into a contract, or a payment out of it, in its own block.
   *
   * @param {string} kind - `deposit` or `payment`
   * @param {number} n - Its block, and its transaction's hash's number
   * @param {bigint} amount - The amount
   * @param {object} [changes] - The values to set
   * @returns {object} The event
   */
  const event = (kind, n, amount, changes = {}) => ({
    kind,
    contract: STAKER,
    token: HEX,
    amount,
    blockNumber: n,
    index: 0,
    hash: hashOf(n),
    ...changes,
  });

  it("hands back what was put into a contract first, payment by payment in the chain's order, a block's deposits before its payments, apart for each contract and each token", () => {
    const handedBack = depositLedger([
      event("payment", 3, 10n),
      event("deposit", 1, 10n),
      event("payment", 2, 4n),
      event("payment", 4, 5n),
      event("payment", 5, 5n, { index: 0 }),
      event("deposit", 5, 3n, { index: 9 }),
      event("payment", 6, 7n, { contract: STAKER_TWO }),
      event("deposit", 1, 2n, { token: PLS, index: -1 }),
      event("payment", 2, 3n, { token: PLS }),
      event("deposit", 6, 1n, { token: TKN }),
      event("payment", 7, 1n, { token: TKN, index: 1 }),
      event("payment", 7, 1n, { token: TKN, index: 2 }),
    ]);

    assert.deepEqual(
      handedBack,
      new Map([
        [paymentKey(hashOf(2), STAKER, HEX), 4n],
        [paymentKey(hashOf(3), STAKER, HEX), 6n],
        [paymentKey(hashOf(4), STAKER, HEX), 0n],
        [paymentKey(hashOf(5), STAKER, HEX), 3n],
        [paymentKey(hashOf(6), STAKER_TWO, HEX), 0n],
        [paymentKey(hashOf(2), STAKER, PLS), 2n],
        [paymentKey(hashOf(7), STAKER, TKN), 1n],
      ]),
    );
  });
});

describe("incomeContracts", () => {
  it("names each contract a call booked as Income paid the wallet a token or PLS from, with whether it paid PLS, and no other", () => {
    const calls = [
      sentBy(1, { to: STAKER, selector: END_CALL }),
      sentBy(2, {
        to: STAKER_TWO,
        selector: END_CALL,
        handedBack: [{ from: STAKER_TWO.toLowerCase(), amount: PLS_ONE }],
      }),
      sentBy(3, { to: OTHER, selector: END_CALL }),
      sentBy(4, { to: STAKER, selector: STAKE_CALL }),
      sentBy(5, {
        to: STAKER,
        selector: END_CALL,
        handedBack: [{ from: STAKER, amount: PLS_ONE }],
      }),
    ];
    const paid = (n, counterparty) =>
      gapLeg({ n, token: HEX, amount: ONE, counterparty });
    const history = {
      sent: calls.map((one) => one.sent),
      own: calls.map((one) => one.flow),
      legs: [paid(1, STAKER), paid(3, OTHER), paid(4, STAKER)],
    };
    const bookings = new Map([
      [STAKER, new Map([[END_CALL, "income"]])],
      [STAKER_TWO, new Map([[END_CALL, "income"]])],
      [OTHER, new Map([[END_CALL, "createdProperty"]])],
    ]);

    assert.deepEqual(
      incomeContracts(history, bookings),
      new Map([
        [STAKER, { paidPls: true }],
        [STAKER_TWO, { paidPls: true }],
      ]),
    );
    assert.deepEqual(
      incomeContracts({ ...history, sent: history.sent.slice(0, 1) }, bookings),
      new Map([[STAKER, { paidPls: false }]]),
    );
  });
});

/**
 * A whole sweep of blocks 10 to 100 of a staking contract made at block 3,
 * whose call `END_CALL` the object books as Income. Before the range, at
 * block 5, the wallet staked 5 HEX and 100 PLS in it, and another of the
 * owner's wallets 1 TKN. At block 20 the call paid the wallet 8 HEX and 60
 * PLS, which Summ holds on one row as Income, and the transaction's gas on
 * another, as an approval; at block 30 it paid 50 PLS and 2 TKN, which
 * Summ lacks.
 *
 * @param {string} [cache] - The cache's folder
 * @returns {Promise<{result: object, report: object, chain: object}>}
 *   What the sweep found, the report, as json reads it, and the chain
 */
async function sweepOfStakes(cache) {
  const ended = (n, changes) =>
    transaction(n, {
      to: STAKER,
      data: `${END_CALL}${"00".repeat(32)}`,
      ...changes,
    });
  const chain = standInWalletChain({
    latest: 2000,
    balances: { [WALLET]: 1000n * PLS_ONE },
    made: { [STAKER]: 3 },
    contracts: {
      [HEX]: tokenAnswers("HEX"),
      [TKN]: tokenAnswers("TKN"),
    },
    blocks: {
      5: {
        transactions: [
          transaction(1, {
            to: STAKER,
            nonce: 0,
            data: `${STAKE_CALL}${"00".repeat(32)}`,
            value: 100n * PLS_ONE,
            logs: [transferLog(HEX, WALLET, STAKER, 5n * ONE)],
          }),
          transaction(7, {
            from: OTHER,
            to: STAKER,
            nonce: 0,
            logs: [transferLog(TKN, OTHER, STAKER, ONE)],
          }),
        ],
      },
      20: {
        transactions: [
          ended(2, {
            nonce: 1,
            logs: [transferLog(HEX, STAKER, WALLET, 8n * ONE)],
            pays: [{ from: STAKER, to: WALLET, amount: 60n * PLS_ONE }],
          }),
        ],
      },
      30: {
        transactions: [
          ended(3, {
            nonce: 2,
            logs: [transferLog(TKN, STAKER, WALLET, 2n * ONE)],
            pays: [{ from: STAKER, to: WALLET, amount: 50n * PLS_ONE }],
          }),
        ],
      },
    },
  });
  const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
    wallet: WALLET,
    fromBlock: 10,
    toBlock: 100,
    chain: CHAIN,
    owner: {
      ownWallets: { [WALLET]: "Staking", [OTHER]: "Other" },
      summSymbols: {},
      csvSymbols: {},
    },
    farmsAndStakingPools: { [STAKER]: { [END_CALL]: "income" } },
    summRows: [
      summRow({
        category: "income",
        type: "income",
        heading: "income",
        from: { name: "x", address: STAKER },
        incoming: [
          { amount: "8", symbol: "HEX" },
          { amount: "60", symbol: "PLS" },
        ],
      }),
      summRow({
        actionId: "a3",
        transactionIds: ["t5"],
        category: "approval",
        type: "approval",
        heading: "approval",
        to: { name: "x", address: STAKER },
        outgoing: [{ amount: "0.0000000000000003", symbol: "PLS" }],
      }),
    ],
    syncedTo: 1_700_001_000,
    cache,
  });
  const report = JSON.parse(
    reportText(result, { wallet: WALLET, fromBlock: 10, toBlock: 100 }),
  );
  return { result, report, chain };
}

describe("the whole sweep, given payments of a call the object books as Income, from a contract the owner's wallets put tokens and PLS into", () => {
  it("fixes the payment Summ holds whole that is part deposit handed back, sets one that is all deposit to Staking Withdrawal, writes the rows of one Summ lacks, its deposit apart from its Income, and takes no leg of the gas Summ holds as an approval", async () => {
    const { result, report } = await sweepOfStakes();
    const call = `the call ${END_CALL} of ${STAKER}`;

    assert.deepEqual(result.problems, []);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(report.summUnmatched, []);
    assert.deepEqual(report.fixes, [
      {
        hash: hashOf(2),
        kind: "stake",
        contract: STAKER,
        selector: END_CALL,
        token: HEX,
        received: String(8n * ONE),
        principal: String(5n * ONE),
        fee: String(3n * ONE),
        principalCategory: "stakingWithdrawal",
        decimals: 8,
        summ: report.fixes[0].summ,
      },
    ]);
    assert.deepEqual(
      result.categoryFixes.map((fix) => [
        fix.hash,
        fix.token,
        fix.amount,
        fix.trade,
      ]),
      [[hashOf(2), PLS, 60n * PLS_ONE, "stakingWithdrawal"]],
    );
    const lacks = " Bucket B: Summ holds nothing of this transaction.";
    assert.deepEqual(
      result.rows.map((row) => [
        row.type,
        row.baseCurrency,
        row.baseAmount.raw,
        row.from,
        row.to,
        row.contractAddress,
        row.description,
      ]),
      [
        [
          "income",
          "HEX",
          3n * ONE,
          STAKER,
          WALLET,
          HEX,
          `Income: the 8 HEX paid in ${call}, which farms-and-staking-pools books as Income, less the 5 of it that hands back what the owner's wallets put into the contract, which comes back first. Summ holds the whole 8 on one leg, which is set to the 5, as Staking Withdrawal.`,
        ],
        [
          "staking-withdrawal",
          "TKN",
          ONE,
          STAKER,
          WALLET,
          TKN,
          `Staking withdrawal: of the 2 TKN paid in ${call}, the 1 TKN that hands back what the owner's wallets put into the contract, which comes back first.${lacks} Its gas, 0.0000000000000003 PLS, is on this row only.`,
        ],
        [
          "income",
          "TKN",
          ONE,
          STAKER,
          WALLET,
          TKN,
          `Income: the 2 TKN paid in ${call}, which farms-and-staking-pools books as Income, less the 1 TKN that hands back what the owner's wallets put into the contract.${lacks}`,
        ],
        [
          "staking-withdrawal",
          PLS,
          40n * PLS_ONE,
          STAKER,
          WALLET,
          undefined,
          `Staking withdrawal: of the 50 PLS paid in ${call}, the 40 PLS that hands back what the owner's wallets put into the contract, which comes back first.${lacks}`,
        ],
        [
          "income",
          PLS,
          10n * PLS_ONE,
          STAKER,
          WALLET,
          undefined,
          `Income: the 50 PLS paid in ${call}, which farms-and-staking-pools books as Income, less the 40 PLS that hands back what the owner's wallets put into the contract.${lacks}`,
        ],
      ],
    );
    assert.deepEqual(result.questions, []);
  });

  it("keeps what it read of final blocks in the folder of its cache, so a second sweep reads no transaction, code or log of them again", async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "deposits-test-"));
    folders.push(top);
    const cache = path.join(top, "cache");

    const first = await sweepOfStakes(cache);
    const second = await sweepOfStakes(cache);

    assert.deepEqual(second.result.rows, first.result.rows);
    assert.equal(second.result.fixes.length, 1);
    assert.equal(second.chain.requests.getCode, undefined);
    assert.equal(second.chain.requests.trace_transaction, undefined);
    assert.equal(second.chain.requests.getTransactionCount, undefined);
    assert.ok(first.chain.requests.getTransactionCount > 0);
    assert.ok(second.chain.requests.getLogs < first.chain.requests.getLogs);
    assert.deepEqual(fs.readdirSync(cache).sort(), [
      `369-flows-${WALLET.toLowerCase()}.json`,
      `369-made-${STAKER.toLowerCase()}.json`,
      `369-sent-${WALLET.toLowerCase()}.json`,
      `369-transfers-${STAKER.toLowerCase()}.json`,
    ]);
  });
});

describe("the count of deposits, given a log of a token's move whose data holds no amount", () => {
  it("leaves the log out of the count, as the sweep's legs leave it out, and books the payment by the rest", async () => {
    const odd = {
      address: getAddress(`0x${"e6".repeat(20)}`),
      topics: [TRANSFER_TOPIC, addressTopic(WALLET), addressTopic(STAKER)],
      data: "0x",
    };
    const call = (n, nonce, selector, logs) =>
      transaction(n, {
        to: STAKER,
        nonce,
        data: `${selector}${"00".repeat(32)}`,
        logs,
      });
    const chain = standInWalletChain({
      latest: 2000,
      made: { [STAKER]: 3 },
      contracts: { [HEX]: tokenAnswers("HEX") },
      blocks: {
        5: {
          transactions: [
            call(1, 0, STAKE_CALL, [
              transferLog(HEX, WALLET, STAKER, 5n * ONE),
              odd,
            ]),
          ],
        },
        20: {
          transactions: [
            call(2, 1, END_CALL, [transferLog(HEX, STAKER, WALLET, 5n * ONE)]),
          ],
        },
      },
    });

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      wallet: WALLET,
      fromBlock: 10,
      toBlock: 100,
      chain: CHAIN,
      owner: { ownWallets: {}, summSymbols: {}, csvSymbols: {} },
      farmsAndStakingPools: { [STAKER]: { [END_CALL]: "income" } },
      summRows: [],
      syncedTo: 1_700_001_000,
    });

    assert.deepEqual(
      result.rows.map((row) => [row.type, row.baseAmount.raw]),
      [["staking-withdrawal", 5n * ONE]],
    );
  });
});

describe("the whole sweep, given a payment of two legs of one token, part deposit handed back, that Summ holds added up on one leg", () => {
  it("fixes Summ's leg to the whole deposit handed back, and books all the rest of the payment as Income", async () => {
    const call = (n, nonce, selector, logs) =>
      transaction(n, {
        to: STAKER,
        nonce,
        data: `${selector}${"00".repeat(32)}`,
        logs,
      });
    const chain = standInWalletChain({
      latest: 2000,
      made: { [STAKER]: 3 },
      contracts: { [TKN]: tokenAnswers("TKN") },
      blocks: {
        5: {
          transactions: [
            call(1, 0, STAKE_CALL, [
              transferLog(TKN, WALLET, STAKER, 95n * ONE),
            ]),
          ],
        },
        20: {
          transactions: [
            call(2, 1, END_CALL, [
              transferLog(TKN, STAKER, WALLET, 100n * ONE),
              transferLog(TKN, STAKER, WALLET, 10n * ONE),
            ]),
          ],
        },
      },
    });

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      wallet: WALLET,
      fromBlock: 10,
      toBlock: 100,
      chain: CHAIN,
      owner: { ownWallets: {}, summSymbols: {}, csvSymbols: {} },
      farmsAndStakingPools: { [STAKER]: { [END_CALL]: "income" } },
      summRows: [
        summRow({
          hash: hashOf(2),
          category: "income",
          type: "income",
          heading: "income",
          from: { name: "x", address: STAKER },
          incoming: [{ amount: "110", symbol: "TKN" }],
        }),
      ],
      syncedTo: 1_700_001_000,
    });

    assert.deepEqual(
      result.fixes.map((one) => [
        one.received,
        one.principal,
        one.fee,
        one.principalCategory,
        one.summLeg.amount,
      ]),
      [[110n * ONE, 95n * ONE, 15n * ONE, "stakingWithdrawal", "110"]],
    );
    assert.deepEqual(
      result.rows.map((row) => [row.type, row.baseAmount.raw]),
      [["income", 15n * ONE]],
    );
    assert.deepEqual(result.problems, []);
  });
});
