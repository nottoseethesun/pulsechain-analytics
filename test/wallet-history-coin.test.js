/**
 * Tests for how `wallet-history/` follows PLS, which moves without a log:
 * the entries of a trace that pay the wallet (`paidTo`), the PLS each
 * transaction the wallet sent moved (`ownCoinFlows`), the PLS that
 * reached it from elsewhere (`walletCoinInflows`), and the lane their
 * traces are asked for in, paced on its own (`traceLane`).
 * `wallet-history.test.js` tests the rest of the module.
 * @module test/wallet-history-coin.test
 *
 * The stand-in endpoint (`helpers/stand-in-wallet-chain.js`) works out
 * each balance from the blocks a test describes, apart from the code under
 * test, so the search for payments is checked against its own account.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getAddress } from "ethers";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { walletSentTransactions } from "../wallet-history/sent.js";
import { readReceipts } from "../wallet-history/receipts.js";
import { ownCoinFlows, paidTo } from "../wallet-history/coin-flows.js";
import { walletCoinInflows } from "../wallet-history/coin-inflows.js";
import { traceLane } from "../wallet-history/trace-lane.js";
import {
  FIRST_BLOCK_TIME,
  standInWalletChain,
} from "./helpers/stand-in-wallet-chain.js";

/*-
 * The made-up wallets and router, each in EIP-55's mixed case, as every
 * address the repo holds is.
 */

/** The wallet. */
const WALLET = getAddress(`0x${"aa".repeat(20)}`);

/** Another wallet. */
const OTHER = getAddress(`0x${"bb".repeat(20)}`);

/** A router. */
const ROUTER = getAddress(`0x${"cc".repeat(20)}`);

/** Gas used by each made-up transaction, and its price per unit. */
const GAS = { gasUsed: 100n, gasPrice: 3n };

/**
 * A made-up transaction hash.
 *
 * @param {number} n - Which
 * @returns {string} The hash
 */
function hashOf(n) {
  return `0x${n.toString(16).padStart(64, "0")}`;
}

/**
 * A transaction, as the stand-in describes one: sent by the wallet to the
 * router, changed by what the test gives.
 *
 * @param {number} n - Its hash's number, and its nonce
 * @param {object} [changes] - The values to set in place of its own
 * @returns {object} The transaction
 */
function transaction(n, changes = {}) {
  return {
    hash: hashOf(n),
    from: WALLET,
    to: ROUTER,
    value: 0n,
    nonce: n,
    status: 1,
    ...GAS,
    logs: [],
    pays: [],
    ...changes,
  };
}

/**
 * The flows of every transaction the wallet sent, read as a sweep reads
 * them.
 *
 * @param {object} paced - The paced provider
 * @param {number} toBlock - The range's last block
 * @param {object} [tracing] - The trace lane; one that waits for nothing
 *   unless the test gives its own
 * @param {function(object): void} [onProgress] - Told of the progress
 * @returns {Promise<object[]>} The flows
 */
async function ownFlows(
  paced,
  toBlock,
  tracing = traceLane(paced, { spacingMs: 0 }),
  onProgress = undefined,
) {
  const sent = await walletSentTransactions(paced, WALLET, 1, toBlock);
  const receipts = await readReceipts(
    paced,
    sent.map((one) => one.hash),
    { batchSize: 2 },
  );
  return ownCoinFlows(tracing, { wallet: WALLET, sent, receipts, onProgress });
}

/**
 * A clock that moves on only when a wait is asked of it, so a test can
 * tell when each request went out without waiting for real.
 *
 * @returns {{now: function(): number, sleep: function(number):
 *   Promise<void>}} The time now, from 0, and a wait that moves it on
 */
function stoppedClock() {
  let time = 0;
  return {
    now: () => time,
    sleep: async (milliseconds) => {
      time += milliseconds;
    },
  };
}

/**
 * An entry of a trace, as `trace_transaction` gives one: a call, unless
 * the test gives another kind.
 *
 * @param {number[]} traceAddress - Its path down from the transaction's
 *   own call
 * @param {object} action - What it did
 * @param {object} [more] - The values to set beside those: its `type`,
 *   `error`, `result` or `transactionHash`
 * @returns {object} The entry
 */
function entry(traceAddress, action, more = {}) {
  return { action, traceAddress, type: "call", ...more };
}

/**
 * What a plain call did, as an entry's `action` holds it.
 *
 * @param {string} from - Who called
 * @param {string} to - Who was called
 * @param {string} value - The PLS it carried, in hex
 * @returns {object} The action
 */
function plainCall(from, to, value) {
  return { callType: "call", from, to, value };
}

describe("paidTo", () => {
  it("keeps the entries that paid the wallet, a call made under a delegatecall, as a proxy pays, among them, and none undone or moving no PLS", () => {
    const trace = [
      entry([], plainCall(WALLET, ROUTER, "0x0")),
      entry([0], plainCall(ROUTER, WALLET, "0x5")),
      entry([1], {
        ...plainCall(ROUTER, WALLET, "0x7"),
        callType: "delegatecall",
      }),
      entry([1, 0], plainCall(ROUTER, WALLET, "0xc")),
      entry([2], { callType: "staticcall", from: ROUTER, to: WALLET }),
      entry([3], plainCall(ROUTER, WALLET, "0x9"), { error: "Reverted" }),
      entry([3, 0], plainCall(OTHER, WALLET, "0x4")),
      entry(
        [4],
        { address: OTHER, refundAddress: WALLET, balance: "0x3" },
        { type: "suicide" },
      ),
      entry([5], plainCall(ROUTER, OTHER, "0x2")),
      entry([6], plainCall(ROUTER, WALLET.toLowerCase(), "0x0")),
      entry(
        [7],
        { from: ROUTER, value: "0x6" },
        { type: "create", result: { address: WALLET } },
      ),
      entry(
        [8],
        { from: ROUTER, value: "0x8" },
        { type: "create", result: { address: OTHER } },
      ),
      entry([9], { author: WALLET, value: "0xa" }, { type: "reward" }),
      entry([30], plainCall(ROUTER, WALLET, "0xb")),
    ];

    assert.deepEqual(paidTo(trace, WALLET), [
      { from: ROUTER, amount: 5n },
      { from: ROUTER, amount: 12n },
      { from: OTHER, amount: 3n },
      { from: ROUTER, amount: 6n },
      { from: ROUTER, amount: 11n },
    ]);
  });

  it("keeps nothing of a transaction whose own call failed", () => {
    const trace = [
      entry([], plainCall(OTHER, ROUTER, "0x0"), { error: "Reverted" }),
      entry([0], plainCall(ROUTER, WALLET, "0x5")),
    ];

    assert.deepEqual(paidTo(trace, WALLET), []);
  });
});

describe("ownCoinFlows", () => {
  const chain = () =>
    standInWalletChain({
      latest: 100,
      blocks: {
        10: {
          transactions: [
            transaction(0, {
              pays: [{ from: ROUTER, to: WALLET, amount: 1000n }],
            }),
          ],
        },
        20: { transactions: [transaction(1, { value: 500n })] },
        30: {
          transactions: [
            transaction(2, {
              value: 50n,
              status: 0,
              pays: [{ from: ROUTER, to: WALLET, amount: 10n }],
            }),
          ],
        },
        40: { transactions: [transaction(3, { to: WALLET, value: 77n })] },
      },
    });

  it("gives each transaction's gas, the PLS it sent and was handed back, and the change", async () => {
    const flows = await ownFlows(pacedProvider(chain(), { spacingMs: 0 }), 100);

    assert.deepEqual(
      flows.map((flow) => ({
        ...flow,
        timestamp: flow.timestamp - FIRST_BLOCK_TIME,
      })),
      [
        {
          hash: hashOf(0),
          blockNumber: 10,
          timestamp: 100,
          succeeded: true,
          gasPaid: 300n,
          sent: 0n,
          handedBack: [{ from: ROUTER, amount: 1000n }],
          change: 700n,
        },
        {
          hash: hashOf(1),
          blockNumber: 20,
          timestamp: 200,
          succeeded: true,
          gasPaid: 300n,
          sent: 500n,
          handedBack: [],
          change: -800n,
        },
        {
          hash: hashOf(2),
          blockNumber: 30,
          timestamp: 300,
          succeeded: false,
          gasPaid: 300n,
          sent: 0n,
          handedBack: [],
          change: -300n,
        },
        {
          hash: hashOf(3),
          blockNumber: 40,
          timestamp: 400,
          succeeded: true,
          gasPaid: 300n,
          sent: 77n,
          handedBack: [],
          change: -300n,
        },
      ],
    );
  });

  it("tells its progress after each transaction it traced: how many of how many", async () => {
    const told = [];
    const paced = pacedProvider(chain(), { spacingMs: 0 });

    await ownFlows(paced, 100, undefined, (one) => told.push(one));

    assert.deepEqual(
      told,
      [1, 2, 3, 4].map((done) => ({ done, of: 4 })),
    );
  });

  it("stops at a transaction whose receipt was not read, before asking for its trace", async () => {
    const endpoint = chain();
    const paced = pacedProvider(endpoint, { spacingMs: 0 });
    const sent = await walletSentTransactions(paced, WALLET, 1, 100);

    await assert.rejects(
      ownCoinFlows(traceLane(paced, { spacingMs: 0 }), {
        wallet: WALLET,
        sent,
        receipts: new Map(),
      }),
      /No receipt was read for 0x0+, which the wallet sent/,
    );
    assert.equal(endpoint.requests.trace_transaction, undefined);
  });
});

describe("traceLane", () => {
  it("gives each trace request a turn of its own, its spacing after the one before, and sends it through the shared queue", async () => {
    const clock = stoppedClock();
    const shared = [];
    const paced = {
      inTurn: async (send) =>
        send({
          send: async (traceMethod, params) => {
            shared.push({ traceMethod, params, at: clock.now() });
            return `the answer to ${traceMethod}`;
          },
        }),
    };
    const tracing = traceLane(paced, { spacingMs: 2000, ...clock });

    assert.equal(
      await tracing.trace("trace_transaction", [hashOf(1)]),
      "the answer to trace_transaction",
    );
    assert.equal(
      await tracing.trace("trace_block", ["0xa"]),
      "the answer to trace_block",
    );
    assert.deepEqual(shared, [
      { traceMethod: "trace_transaction", params: [hashOf(1)], at: 0 },
      { traceMethod: "trace_block", params: ["0xa"], at: 2000 },
    ]);
  });

  it("sends two traces at least its spacing apart, with a request of the shared queue just before each", async () => {
    const clock = stoppedClock();
    const sent = [];
    const endpoint = {
      send: async (method) => {
        sent.push({ method, at: clock.now() });
        return null;
      },
    };
    const paced = pacedProvider(endpoint, { spacingMs: 222, ...clock });
    const tracing = traceLane(paced, { spacingMs: 2000, ...clock });
    for (const block of ["0x1", "0x2"]) {
      await paced.ask("send", "eth_getBlockByNumber", [block, false]);
      await tracing.trace("trace_block", [block]);
    }

    const [first, second] = sent.filter(
      ({ method }) => method === "trace_block",
    );
    assert.ok(
      second.at - first.at >= 2000,
      `the two traces went out ${second.at - first.at} ms apart`,
    );
  });
});

describe("walletCoinInflows", () => {
  const blocks = {
    10: {
      transactions: [
        transaction(0, { pays: [{ from: ROUTER, to: WALLET, amount: 1000n }] }),
      ],
    },
    15: {
      transactions: [
        transaction(20, { from: OTHER, to: WALLET, value: 2000n }),
      ],
    },
    25: {
      transactions: [
        transaction(21, {
          from: OTHER,
          pays: [{ from: ROUTER, to: WALLET, amount: 300n }],
        }),
      ],
    },
    35: { withdrawals: [{ address: WALLET, amount: 5n }] },
    45: {
      miner: WALLET.toLowerCase(),
      baseFee: 1n,
      transactions: [transaction(22, { from: OTHER })],
    },
    55: { transactions: [transaction(1)] },
  };

  /**
   * The payments found over blocks 1 to 100 of a chain.
   *
   * @param {object} description - The chain, less its latest block and
   *   the wallet's balance at block 0
   * @param {function(object): void} [onProgress] - Told of the progress
   * @returns {Promise<object>} What `walletCoinInflows` found, with times
   *   counted from block 0's
   */
  async function inflowsOf(description, onProgress = undefined) {
    const paced = pacedProvider(
      standInWalletChain({
        latest: 100,
        balances: { [WALLET.toLowerCase()]: 10000n },
        ...description,
      }),
      { spacingMs: 0 },
    );
    const own = await ownFlows(paced, 100);
    const found = await walletCoinInflows(paced, {
      wallet: WALLET,
      fromBlock: 1,
      toBlock: 100,
      own,
      tracing: traceLane(paced, { spacingMs: 0 }),
      onProgress,
    });
    return {
      ...found,
      payments: found.payments.map((payment) => ({
        ...payment,
        timestamp: payment.timestamp - FIRST_BLOCK_TIME,
      })),
    };
  }

  it("finds PLS sent by others, paid by contracts, withdrawn and tipped", async () => {
    assert.deepEqual(await inflowsOf({ blocks }), {
      payments: [
        {
          kind: "call",
          blockNumber: 15,
          timestamp: 150,
          hash: hashOf(20),
          from: OTHER,
          amount: 2000n,
        },
        {
          kind: "call",
          blockNumber: 25,
          timestamp: 250,
          hash: hashOf(21),
          from: ROUTER,
          amount: 300n,
        },
        {
          kind: "withdrawal",
          blockNumber: 35,
          timestamp: 350,
          index: 0,
          amount: 5000000000n,
        },
        { kind: "tips", blockNumber: 45, timestamp: 450, amount: 200n },
      ],
      unexplained: [],
    });
  });

  it("tells its progress as it settles each span, from the range's first block up: the span's last block and the payments found so far", async () => {
    const told = [];

    const found = await inflowsOf({ blocks }, (one) => told.push(one));

    const reached = told.map((one) => one.block);
    assert.ok(told.length > 2, `${told.length} told`);
    assert.ok(
      reached.every((block, at) => at === 0 || block > reached[at - 1]),
      `${reached}`,
    );
    assert.ok(
      told.every((one, at) => at === 0 || one.found >= told[at - 1].found),
      JSON.stringify(told),
    );
    assert.deepEqual(told.at(-1), {
      block: 100,
      found: found.payments.length,
    });
  });

  it("finds nothing where the wallet's own transactions explain its balance", async () => {
    assert.deepEqual(
      await inflowsOf({ blocks: { 10: blocks[10], 55: blocks[55] } }),
      {
        payments: [],
        unexplained: [],
      },
    );
  });

  it("reports a change of balance no payment explains, rather than guess at one", async () => {
    assert.deepEqual(
      await inflowsOf({
        blocks: { 10: blocks[10] },
        unaccounted: [{ address: WALLET, block: 65, amount: 42n }],
      }),
      { payments: [], unexplained: [{ blockNumber: 65, amount: 42n }] },
    );
  });

  /**
   * The payments found in block 10 of an endpoint whose balance for the
   * wallet rises by 5 in that block, and which answers the block's trace
   * as the test says.
   *
   * @param {function(): Promise<object[]>} traceBlock - Answers
   *   `trace_block`
   * @returns {Promise<object>} What `walletCoinInflows` found
   */
  function inflowsOfBlockTen(traceBlock) {
    const endpoint = {
      getBalance: async (_address, block) => (block === 9 ? 0n : 5n),
      send: async (method) =>
        method === "eth_getBlockByNumber"
          ? {
              number: "0xa",
              timestamp: "0x64",
              miner: OTHER,
              baseFeePerGas: "0x1",
              withdrawals: [],
            }
          : traceBlock(),
    };
    const paced = pacedProvider(endpoint, { spacingMs: 0 });
    return walletCoinInflows(paced, {
      wallet: WALLET,
      fromBlock: 10,
      toBlock: 10,
      own: [],
      tracing: traceLane(paced, { spacingMs: 0 }),
    });
  }

  it("asks for each trace on its own, in turns of the trace lane its spacing apart, through the shared queue", async () => {
    const endpoint = standInWalletChain({
      latest: 100,
      balances: { [WALLET.toLowerCase()]: 10000n },
      blocks,
    });
    const clock = stoppedClock();
    const traced = [];
    const watched = {
      ...endpoint,
      send: async (method, params) => {
        if (method.startsWith("trace_"))
          traced.push({ method, at: clock.now() });
        return endpoint.send(method, params);
      },
    };
    const paced = pacedProvider(watched, { spacingMs: 0 });
    const tracing = traceLane(paced, { spacingMs: 2000, ...clock });

    const own = await ownFlows(paced, 100, tracing);
    await walletCoinInflows(paced, {
      wallet: WALLET,
      fromBlock: 1,
      toBlock: 100,
      own,
      tracing,
    });

    assert.deepEqual(traced, [
      { method: "trace_transaction", at: 0 },
      { method: "trace_transaction", at: 2000 },
      { method: "trace_block", at: 4000 },
      { method: "trace_block", at: 6000 },
      { method: "trace_block", at: 8000 },
      { method: "trace_block", at: 10000 },
    ]);
    assert.equal(endpoint.requests.trace_transaction, 2);
    assert.equal(endpoint.requests.trace_block, 4);
  });

  it("reads a block's trace transaction by transaction, and passes over an entry that names none", async () => {
    const failed = { transactionHash: hashOf(30) };
    const made = { transactionHash: hashOf(31) };
    const found = await inflowsOfBlockTen(async () => [
      entry([], plainCall(OTHER, ROUTER, "0x0"), {
        ...failed,
        error: "Reverted",
      }),
      entry([0], plainCall(ROUTER, WALLET, "0x9"), failed),
      entry([], plainCall(OTHER, ROUTER, "0x0"), made),
      entry([0], plainCall(ROUTER, WALLET, "0x5"), made),
      entry(
        [],
        { author: WALLET, value: "0x7" },
        { type: "reward", transactionHash: null },
      ),
    ]);

    assert.deepEqual(found, {
      payments: [
        {
          kind: "call",
          blockNumber: 10,
          timestamp: 100,
          hash: hashOf(31),
          from: ROUTER,
          amount: 5n,
        },
      ],
      unexplained: [],
    });
  });

  it("stops on the endpoint's error for a block it could not trace", async () => {
    await assert.rejects(
      inflowsOfBlockTen(async () => {
        throw new Error("could not find block 10");
      }),
      /could not find block 10/,
    );
  });
});
