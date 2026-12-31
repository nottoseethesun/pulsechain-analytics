/**
 * Tests for the local cache of what a sweep reads of the chain
 * (`wallet-history/chain-cache.js`), the reads of a wallet's sent
 * transactions and their PLS through it (`wallet-history/cached-reads.js`),
 * and of a contract's first block and its transfers with the owner's
 * wallets (`wallet-history/contract-history.js`).
 * @module test/wallet-history-cache.test
 *
 * Each test names a cache folder of its own, in a temp folder, and reads a
 * stand-in chain of `helpers/stand-in-wallet-chain.js`, with the wallets
 * and tokens of `helpers/summ-sweep-case.js`, all made up but HEX's
 * contract, and counts the requests the chain answers, to show what the
 * cache spares.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getAddress } from "ethers";
import {
  CACHE_VERSION,
  cacheFolderRefusal,
  chainCache,
} from "../wallet-history/chain-cache.js";
import {
  byKeys,
  cachedCoinFlows,
  cachedSentTransactions,
  joinSpans,
  uncoveredSpans,
} from "../wallet-history/cached-reads.js";
import {
  contractTransfers,
  creationBlock,
} from "../wallet-history/contract-history.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { readReceipts } from "../wallet-history/receipts.js";
import { traceLane } from "../wallet-history/trace-lane.js";
import { TRANSFER_TOPIC, addressTopic } from "../wallet-history/transfers.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import {
  HEX,
  ONE,
  OTHER,
  TKN,
  WALLET,
  hashOf,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** A made-up staking contract. */
const STAKER = getAddress(`0x${"5a".repeat(20)}`);

/** A made-up stranger, none of the owner's wallets. */
const STRANGER = getAddress(`0x${"5b".repeat(20)}`);

/** One PLS, in wei. */
const PLS_ONE = 10n ** 18n;

/** PulseChain's id, which leads the name of each file of the cache. */
const PULSECHAIN = 369;

/** The temp folders the tests make, removed after them. */
const folders = [];

after(() => {
  for (const folder of folders)
    fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * A new cache folder, in a temp folder of its own, not yet made.
 *
 * @returns {string} The folder
 */
function cacheFolder() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "chain-cache-test-"));
  folders.push(top);
  return path.join(top, "cache");
}

/**
 * A Transfer log of a token.
 *
 * @param {string} token - The token
 * @param {string} from - The sender
 * @param {string} to - The receiver
 * @param {bigint} amount - The amount
 * @returns {object} The log
 */
function transferLog(token, from, to, amount) {
  return {
    address: token,
    topics: [TRANSFER_TOPIC, addressTopic(from), addressTopic(to)],
    data: `0x${amount.toString(16).padStart(64, "0")}`,
  };
}

/**
 * A stand-in chain of the wallet's three transactions to the staking
 * contract, at blocks 10, 20 and 900 of 1000, each carrying PLS, the
 * second handed 2 PLS back by the contract, and of the token transfers
 * between the contract and the owner's wallets and a stranger.
 *
 * @returns {object} The stand-in
 */
function stakingChain() {
  return standInWalletChain({
    latest: 1000,
    balances: { [WALLET]: 1000n * PLS_ONE },
    made: { [STAKER]: 7 },
    blocks: {
      10: {
        transactions: [
          transaction(1, {
            to: STAKER,
            value: 5n * PLS_ONE,
            logs: [transferLog(HEX, WALLET, STAKER, 5n * ONE)],
          }),
        ],
      },
      20: {
        transactions: [
          transaction(2, {
            to: STAKER,
            value: PLS_ONE,
            logs: [transferLog(HEX, STAKER, WALLET, 2n * ONE)],
            pays: [{ from: STAKER, to: WALLET, amount: 2n * PLS_ONE }],
          }),
        ],
      },
      30: {
        transactions: [
          transaction(9, {
            from: OTHER,
            to: STAKER,
            nonce: 0,
            logs: [
              transferLog(TKN, OTHER, STAKER, 3n * ONE),
              {
                ...transferLog(TKN, STAKER, OTHER, 1n),
                topics: [
                  ...transferLog(TKN, STAKER, OTHER, 1n).topics,
                  addressTopic(STRANGER),
                ],
              },
              transferLog(HEX, STAKER, STRANGER, ONE),
            ],
          }),
        ],
      },
      900: {
        transactions: [transaction(3, { to: STAKER, value: PLS_ONE })],
      },
    },
  });
}

describe("chainCache", () => {
  it("keeps a value in a file of the folder, bigints and all, writes no part of a file, and reads a file another version of the cache wrote as missing", () => {
    const folder = cacheFolder();
    const cache = chainCache(PULSECHAIN, folder);
    const value = { sent: 5n, list: [{ amount: 7n, bigint: "a word" }] };

    assert.equal(cache.read("flows-0xab"), undefined);
    cache.write("flows-0xab", value);

    assert.equal(cache.folder, folder);
    assert.deepEqual(chainCache(PULSECHAIN, folder).read("flows-0xab"), value);
    assert.deepEqual(fs.readdirSync(folder), ["369-flows-0xab.json"]);
    assert.equal(
      fs.statSync(path.join(folder, "369-flows-0xab.json")).mode & 0o777,
      0o600,
    );
    fs.writeFileSync(
      path.join(folder, "369-old.json"),
      JSON.stringify({ version: CACHE_VERSION + 1, value: 1 }),
    );
    assert.equal(cache.read("old"), undefined);
  });

  it("keeps values in memory for one run when it names no folder, and refuses a name of more than small letters, digits and dashes, in a folder or not", () => {
    const memory = chainCache(PULSECHAIN);

    memory.write("made-0xab", { block: 7 });

    assert.equal(memory.folder, null);
    assert.deepEqual(memory.read("made-0xab"), { block: 7 });
    assert.equal(chainCache(PULSECHAIN).read("made-0xab"), undefined);
    for (const cache of [memory, chainCache(PULSECHAIN, cacheFolder())]) {
      assert.throws(() => cache.read("../x"), /small letters/);
      assert.throws(() => cache.write("Made-0xAB", 1), /small letters/);
    }
  });

  it("keeps each chain's files apart in one folder, and refuses a chain's id that is no whole number above 0", () => {
    const folder = cacheFolder();

    chainCache(PULSECHAIN, folder).write("made-0xab", { block: 7 });

    assert.equal(chainCache(1, folder).read("made-0xab"), undefined);
    assert.deepEqual(fs.readdirSync(folder), ["369-made-0xab.json"]);
    for (const id of [undefined, null, "369", 0, 3.5])
      assert.throws(() => chainCache(id, folder), /the chain's id/);
  });
});

describe("cacheFolderRefusal", () => {
  it("takes a folder, or a path where nothing is yet under one, and refuses an empty path, and a file or a path under one", () => {
    const folder = cacheFolder();
    const file = path.join(path.dirname(folder), "a-file");
    fs.writeFileSync(file, "");

    assert.equal(cacheFolderRefusal(path.dirname(folder)), null);
    assert.equal(cacheFolderRefusal(path.join(folder, "deeper")), null);
    assert.equal(cacheFolderRefusal(""), "It names no folder.");
    assert.equal(cacheFolderRefusal(file), `${file} is a file, not a folder.`);
    assert.equal(
      cacheFolderRefusal(path.join(file, "below")),
      `${file} is a file, not a folder.`,
    );
  });
});

describe("the spans of blocks the cache covers", () => {
  it("joins spans that touch or overlap, and finds the parts of a range none covers", () => {
    assert.deepEqual(
      joinSpans([
        [20, 30],
        [1, 9],
        [10, 12],
        [25, 40],
        [50, 60],
      ]),
      [
        [1, 12],
        [20, 40],
        [50, 60],
      ],
    );
    assert.deepEqual(
      uncoveredSpans(
        [
          [20, 40],
          [1, 9],
        ],
        5,
        70,
      ),
      [
        [10, 19],
        [41, 70],
      ],
    );
    assert.deepEqual(uncoveredSpans([[1, 100]], 5, 70), []);
    assert.deepEqual(uncoveredSpans([], 5, 70), [[5, 70]]);
  });

  it("compares items by the first of their keys in which they differ", () => {
    assert.ok(byKeys([1, 9], [2, 0]) < 0);
    assert.ok(byKeys([2, 1, 0], [2, 0, 9]) > 0);
    assert.equal(byKeys([2, 3], [2, 3]), 0);
  });
});

describe("cachedSentTransactions", () => {
  it("finds the transactions a wallet sent, keeps those of final blocks with the spans searched, and searches again only what the cache does not cover", async () => {
    const chain = stakingChain();
    const paced = pacedProvider(chain, { spacingMs: 0 });
    const folder = cacheFolder();
    const search = { wallet: WALLET, finalBlock: 500 };

    const first = await cachedSentTransactions(
      paced,
      chainCache(PULSECHAIN, folder),
      {
        ...search,
        fromBlock: 1,
        toBlock: 1000,
      },
    );
    const asked = chain.requests.getTransactionCount;
    const within = await cachedSentTransactions(
      paced,
      chainCache(PULSECHAIN, folder),
      {
        ...search,
        fromBlock: 5,
        toBlock: 400,
      },
    );

    assert.deepEqual(
      first.map((one) => [one.hash, one.blockNumber, one.value]),
      [
        [hashOf(1), 10, 5n * PLS_ONE],
        [hashOf(2), 20, PLS_ONE],
        [hashOf(3), 900, PLS_ONE],
      ],
    );
    assert.deepEqual(
      within.map((one) => one.hash),
      [hashOf(1), hashOf(2)],
    );
    assert.equal(chain.requests.getTransactionCount, asked);
    assert.deepEqual(
      chainCache(PULSECHAIN, folder).read(`sent-${WALLET.toLowerCase()}`).spans,
      [[1, 500]],
    );
    const again = await cachedSentTransactions(
      paced,
      chainCache(PULSECHAIN, folder),
      {
        ...search,
        fromBlock: 1,
        toBlock: 1000,
      },
    );
    assert.deepEqual(again, first);
    assert.ok(chain.requests.getTransactionCount > asked);
  });
});

describe("cachedCoinFlows", () => {
  it("traces the transactions whose PLS the cache lacks, keeps those of final blocks, and gives every transaction's in the order given", async () => {
    const chain = stakingChain();
    const paced = pacedProvider(chain, { spacingMs: 0 });
    const tracing = traceLane(paced, { spacingMs: 0 });
    const cache = chainCache(PULSECHAIN, cacheFolder());
    const sent = await cachedSentTransactions(paced, cache, {
      wallet: WALLET,
      fromBlock: 1,
      toBlock: 1000,
      finalBlock: 500,
    });
    const asked = [];
    const flows = (onProgress) =>
      cachedCoinFlows(tracing, cache, {
        wallet: WALLET,
        sent,
        receiptsOf: (hashes) => {
          asked.push(hashes);
          return readReceipts(paced, hashes, { batchSize: 50 });
        },
        finalBlock: 500,
        onProgress,
      });
    const told = [];

    const first = await flows((seen) => told.push(seen));
    const traced = chain.requests.trace_transaction;
    const second = await flows();

    assert.deepEqual(
      first.map((one) => [one.hash, one.sent, one.handedBack]),
      [
        [hashOf(1), 5n * PLS_ONE, []],
        [hashOf(2), PLS_ONE, [{ from: STAKER, amount: 2n * PLS_ONE }]],
        [hashOf(3), PLS_ONE, []],
      ],
    );
    assert.deepEqual(second, first);
    assert.equal(traced, 3);
    assert.equal(chain.requests.trace_transaction, 4);
    assert.deepEqual(asked, [[hashOf(1), hashOf(2), hashOf(3)], [hashOf(3)]]);
    assert.deepEqual(told.at(-1), { done: 3, of: 3 });
  });
});

describe("creationBlock", () => {
  it("finds the first block in which a contract holds code, and keeps it when the block is final", async () => {
    const chain = stakingChain();
    const paced = pacedProvider(chain, { spacingMs: 0 });
    const cache = chainCache(PULSECHAIN, cacheFolder());
    const find = () =>
      creationBlock(paced, cache, {
        address: STAKER,
        heldAt: 1000,
        finalBlock: 500,
      });

    assert.equal(await find(), 7);
    const asked = chain.requests.getCode;
    assert.equal(await find(), 7);
    assert.equal(chain.requests.getCode, asked);
    assert.ok(asked <= 12);
  });

  it("refuses an address that holds no code at the block given", async () => {
    const paced = pacedProvider(stakingChain(), { spacingMs: 0 });

    await assert.rejects(
      creationBlock(paced, chainCache(PULSECHAIN), {
        address: STAKER,
        heldAt: 6,
        finalBlock: 500,
      }),
      {
        message: `${STAKER} holds no code at the end of block 6, so it is no contract the wallet's deposits went into`,
      },
    );
  });
});

describe("contractTransfers", () => {
  it("finds a token's transfers between a contract and the owner's wallets either way, and no NFT's or a stranger's, and searches again when the wallets change", async () => {
    const chain = stakingChain();
    const paced = pacedProvider(chain, { spacingMs: 0 });
    const cache = chainCache(PULSECHAIN, cacheFolder());
    const search = (wallets) =>
      contractTransfers(paced, cache, {
        contract: STAKER,
        wallets,
        fromBlock: 7,
        toBlock: 1000,
        finalBlock: 500,
        spanBlocks: 400,
      });
    const brief = (transfers) =>
      transfers.map((one) => [one.token, one.from, one.to, one.amount]);

    const both = await search([OTHER, WALLET.toLowerCase()]);
    const asked = chain.requests.getLogs;
    const again = await search([WALLET, OTHER]);
    const askedAgain = chain.requests.getLogs;
    const one = await search([WALLET]);

    assert.deepEqual(brief(both), [
      [HEX, WALLET, STAKER, 5n * ONE],
      [HEX, STAKER, WALLET, 2n * ONE],
      [TKN, OTHER, STAKER, 3n * ONE],
    ]);
    assert.deepEqual(
      both.map((transfer) => [transfer.hash, transfer.blockNumber]),
      [
        [hashOf(1), 10],
        [hashOf(2), 20],
        [hashOf(9), 30],
      ],
    );
    assert.equal(asked, 6);
    assert.deepEqual(again, both);
    assert.equal(askedAgain, 10);
    assert.deepEqual(brief(one), brief(both).slice(0, 2));
    assert.equal(chain.requests.getLogs, 16);
  });
});
