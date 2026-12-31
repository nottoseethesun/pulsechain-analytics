/**
 * Tests for the sweep's reading of an ERC-404 token, an ERC-20 whose
 * contract also keeps an NFT for each whole token a wallet holds: by the
 * owner's rule its NFTs are left out and its ERC-20 amounts kept, whether
 * its contract logs them in an ERC-20's Transfer or in an ERC20Transfer
 * (`summ-sweep/legs.js`), which the search for the wallet's logs finds
 * (`wallet-history/transfers.js`).
 * @module test/summ-sweep-erc404.test
 *
 * The wallets, hashes, the token and its amounts are made up, and the
 * history swept is on the stand-in chain of
 * `helpers/stand-in-wallet-chain.js`.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ZeroAddress, ethers, getAddress } from "ethers";
import { oddTransferLogs, tokenLegs } from "../summ-sweep/legs.js";
import { poolRoles } from "../summ-sweep/pool-roles.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import {
  ERC20_TRANSFER_TOPIC,
  TRANSFER_TOPIC,
  addressTopic,
} from "../wallet-history/transfers.js";
import {
  END_CALL,
  PAIR,
  STAKER,
  STAKE_CALL,
  burnLog,
  historyOf,
  syncLog,
  transferLog,
} from "./helpers/pool-logs.js";
import { ROUTER, gapLeg } from "./helpers/summ-gaps.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import {
  CHAIN,
  ONE,
  OTHER,
  POOL,
  SYNCED_TO,
  WALLET,
  WPLS,
  hashOf,
  summRow,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** A made-up ERC-404 token, FUR, of eight decimals. */
const FUR = getAddress(`0x${"e4".repeat(20)}`);

/** FUR's facts, as `tokenFacts` reads them. */
const FACTS = new Map([[FUR, { symbol: "FUR", decimals: 8 }]]);

/**
 * A log of a move of FUR's ERC-20 amount.
 *
 * @param {string} topic - Its event's topic: `TRANSFER_TOPIC` or
 *   `ERC20_TRANSFER_TOPIC`
 * @param {string} from - The sender
 * @param {string} to - The receiver
 * @param {bigint} amount - The amount
 * @returns {object} The log
 */
function moveLog(topic, from, to, amount) {
  return {
    address: FUR,
    topics: [topic, addressTopic(from), addressTopic(to)],
    data: ethers.toBeHex(amount, 32),
  };
}

/**
 * A Transfer log of one of FUR's NFTs, with its id as the fourth topic.
 *
 * @param {string} from - The sender
 * @param {string} to - The receiver
 * @param {bigint} id - The NFT's id
 * @returns {object} The log
 */
function nftLog(from, to, id) {
  return {
    address: FUR,
    topics: [
      TRANSFER_TOPIC,
      addressTopic(from),
      addressTopic(to),
      ethers.toBeHex(id, 32),
    ],
    data: "0x",
  };
}

/**
 * Logs of one transaction in block 10, as the search for the wallet's
 * logs gives them.
 *
 * @param {number} n - The transaction's hash's number
 * @param {object[]} logs - Its logs, in order
 * @returns {object[]} The logs, each with its transaction, block and place
 */
function inTransaction(n, logs) {
  return logs.map((log, at) => ({
    ...log,
    transactionHash: hashOf(n),
    blockNumber: 10,
    index: at,
  }));
}

/**
 * The legs of logs in block 10, as the sweep reads them.
 *
 * @param {object[]} logs - The logs
 * @returns {object[]} The legs
 */
function legsOf(logs) {
  return tokenLegs({
    wallet: WALLET,
    wrappedCoin: WPLS,
    tokens: FACTS,
    times: new Map([[10, 1_700_000_100]]),
    logs,
  });
}

describe("tokenLegs, of an ERC-404 token", () => {
  for (const [event, topic] of [
    ["an ERC20Transfer", ERC20_TRANSFER_TOPIC],
    ["an ERC-20's Transfer", TRANSFER_TOPIC],
  ])
    it(`reads ${event} as the token's leg, and no leg from its NFTs beside it, nor a problem`, () => {
      const logs = inTransaction(1, [
        moveLog(topic, POOL, WALLET, 4n * ONE),
        nftLog(ZeroAddress, WALLET, 1n),
        nftLog(ZeroAddress, WALLET, 2n),
      ]);

      const legs = legsOf(logs);

      assert.deepEqual(
        legs.map((one) => [one.direction, one.token, one.amount, one.nftId]),
        [["in", FUR, 4n * ONE, undefined]],
      );
      assert.equal(legs[0].decimals, 8);
      assert.deepEqual(oddTransferLogs(logs, FACTS), []);
    });

  it("keeps as a problem the token's NFT in a transaction in which the contract logged no ERC-20 move of the wallet's", () => {
    const logs = [
      ...inTransaction(1, [moveLog(ERC20_TRANSFER_TOPIC, POOL, WALLET, ONE)]),
      ...inTransaction(2, [nftLog(ZeroAddress, WALLET, 3n)]),
    ];

    const legs = legsOf(logs);

    assert.deepEqual(
      legs.map((one) => one.hash),
      [hashOf(1)],
    );
    assert.deepEqual(
      oddTransferLogs(logs, FACTS).map((one) => [
        one.log.transactionHash,
        one.kind,
        one.problem,
      ]),
      [
        [
          hashOf(2),
          "a Transfer log",
          "has 4 topics, as an NFT's Transfer has, but its contract gives decimals, which ERC-721 defines none of, and logged no ERC-20 move of the wallet's in its transaction, as an ERC-404 token's does: it may be an ERC-20 that puts its amount in a topic",
        ],
      ],
    );
  });

  it("reads no leg from an ERC20Transfer of another shape, even beside one of its own shape, and lists it for the sweep to report", () => {
    const logs = inTransaction(1, [
      moveLog(ERC20_TRANSFER_TOPIC, POOL, WALLET, ONE),
      { ...moveLog(ERC20_TRANSFER_TOPIC, POOL, WALLET, ONE), data: "0x" },
      {
        ...nftLog(POOL, WALLET, 5n),
        topics: [
          ERC20_TRANSFER_TOPIC,
          addressTopic(POOL),
          addressTopic(WALLET),
          ethers.toBeHex(5n, 32),
        ],
      },
    ]);

    const legs = legsOf(logs);

    assert.deepEqual(
      legs.map((one) => one.logIndex),
      [0],
    );
    const shape =
      "where an ERC20Transfer has 3 topics and its amount as 32 bytes of data";
    assert.deepEqual(
      oddTransferLogs(logs, FACTS).map((one) => [one.kind, one.problem]),
      [
        ["an ERC20Transfer log", `has 3 topics and 0 bytes of data, ${shape}`],
        ["an ERC20Transfer log", `has 4 topics and 0 bytes of data, ${shape}`],
      ],
    );
  });
});

describe("sweepWallet, with an ERC-404 token", () => {
  it("finds the token's ERC20Transfer, matches its amount with Summ's leg whatever id Summ prints after the symbol, and reports nothing of its NFTs", async () => {
    const nfts = [1n, 2n, 3n, 4n].map((id) => nftLog(ZeroAddress, WALLET, id));
    const chain = standInWalletChain({
      latest: 100,
      contracts: { [FUR]: tokenAnswers("FUR") },
      blocks: {
        40: {
          transactions: [
            transaction(9, {
              from: OTHER,
              to: FUR,
              logs: [
                moveLog(ERC20_TRANSFER_TOPIC, POOL, WALLET, 4n * ONE),
                ...nfts,
              ],
            }),
          ],
        },
      },
    });

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      farmsAndStakingPools: {},
      wallet: WALLET,
      fromBlock: 1,
      toBlock: 100,
      chain: CHAIN,
      owner: { summSymbols: {}, csvSymbols: {} },
      summRows: [
        summRow({
          hash: hashOf(9),
          incoming: [{ amount: "4", symbol: "FUR #1" }],
        }),
      ],
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(result.problems, []);
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.summUnmatched, []);
    assert.deepEqual(result.symbolSuggestions, []);
  });
});

describe("an ERC-404 token in the sweep's other reads of the chain", () => {
  it("counts the token the wallet put into a staking contract by an ERC20Transfer, so the contract's payment of it back is a Staking Withdrawal", async () => {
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
      contracts: { [FUR]: tokenAnswers("FUR") },
      blocks: {
        5: {
          transactions: [
            call(1, 0, STAKE_CALL, [
              moveLog(ERC20_TRANSFER_TOPIC, WALLET, STAKER, 5n * ONE),
              nftLog(WALLET, STAKER, 1n),
            ]),
          ],
        },
        20: {
          transactions: [
            call(2, 1, END_CALL, [
              moveLog(ERC20_TRANSFER_TOPIC, STAKER, WALLET, 5n * ONE),
              nftLog(STAKER, WALLET, 1n),
            ]),
          ],
        },
      },
    });

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      farmsAndStakingPools: { [STAKER]: { [END_CALL]: "income" } },
      wallet: WALLET,
      fromBlock: 10,
      toBlock: 100,
      chain: CHAIN,
      owner: { ownWallets: {}, summSymbols: {}, csvSymbols: {} },
      summRows: [],
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(
      result.rows.map((row) => [row.type, row.baseAmount.raw]),
      [["staking-withdrawal", 5n * ONE]],
    );
    assert.deepEqual(result.problems, []);
  });

  it("gives the token a V2 pool pays out through a router in an ERC20Transfer the role of the pool's withdrawal, as an ERC-20's", () => {
    const lpOut = gapLeg({
      direction: "out",
      token: PAIR,
      amount: ONE,
      counterparty: PAIR,
    });
    const furIn = gapLeg({
      token: FUR,
      amount: 3n * ONE,
      counterparty: ROUTER,
      logIndex: 4,
    });
    const history = historyOf({
      legs: [lpOut, furIn],
      logs: [
        transferLog(PAIR, WALLET, PAIR, ONE),
        moveLog(ERC20_TRANSFER_TOPIC, PAIR, ROUTER, 3n * ONE),
        transferLog(WPLS, PAIR, ROUTER, 2n * ONE),
        syncLog(PAIR),
        burnLog(PAIR, ROUTER, 3n * ONE, 2n * ONE, ROUTER),
        moveLog(ERC20_TRANSFER_TOPIC, ROUTER, WALLET, 3n * ONE),
      ],
    });

    const roles = poolRoles(history, WALLET, new Map()).get(hashOf(0));

    assert.deepEqual(
      [roles.get(lpOut)?.kind, roles.get(furIn)?.kind],
      ["returnLp", "remove"],
    );
  });
});
