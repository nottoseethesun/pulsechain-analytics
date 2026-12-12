/**
 * Tests for how `summ-sweep/` reads the liquidity events of the
 * transactions the wallet sent to the position manager
 * (`liquidity-events.js`), sorts the splits of withdrawals from 9mm V3
 * positions into Summ's cases (`splits.js`), and reads what each position
 * was owed when the range began (`owed.js`).
 * `summ-sweep-positions.test.js` tests the split itself,
 * `summ-sweep.test.js` the reading and the match,
 * `summ-sweep-run.test.js` the whole sweep, and
 * `summ-sweep-command.test.js` its command line.
 * @module test/summ-sweep-splits.test
 *
 * The withdrawals are those of `helpers/summ-sweep-case.js`, whose
 * chain's receipts hold the position manager's events, or receipts a test
 * writes.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ZeroAddress, ethers } from "ethers";
import { liquidityRecords } from "../summ-sweep/liquidity-events.js";
import { sortSplits } from "../summ-sweep/splits.js";
import { csvSymbolOf, ownerLists } from "../summ-sweep/owner-lists.js";
import { owedWhenRangeBegan } from "../summ-sweep/owed.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { readReceipts } from "../wallet-history/receipts.js";
import { TRANSFER_TOPIC, addressTopic } from "../wallet-history/transfers.js";
import {
  HEX,
  ONE,
  OTHER,
  PM,
  POOL,
  RECORDS,
  WALLET,
  WPLS,
  event,
  hashOf,
  liquidityLog,
  paid,
  sweepChain,
} from "./helpers/summ-sweep-case.js";

// keccak256 of "Approval(address,address,uint256)": the Approval event's first topic.
const APPROVAL_TOPIC =
  "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925";

describe("liquidityRecords", () => {
  it("reads the case's records from its chain's receipts, as the sweep read them", async () => {
    const order = [hashOf(0), hashOf(1), hashOf(2)];
    const receipts = await readReceipts(
      pacedProvider(sweepChain(), { spacingMs: 0 }),
      order,
      { batchSize: 50 },
    );

    assert.deepEqual(liquidityRecords(order, receipts, PM), RECORDS);
  });

  it("reads the position manager's liquidity events alone, in the order of the logs, its address in any case", () => {
    const nft = ethers.toBeHex(12n, 32);
    const receipt = {
      logs: [
        // The position's NFT minted to the wallet: a Transfer of the
        // position manager's, with four topics
        {
          address: PM,
          topics: [
            TRANSFER_TOPIC,
            addressTopic(ZeroAddress),
            addressTopic(WALLET),
            nft,
          ],
          data: "0x",
        },
        liquidityLog(event("IncreaseLiquidity", 12, 5n, 6n)),
        // A log of another contract's, of a Collect's shape
        { ...liquidityLog(event("Collect", 12, 1n, 1n)), address: POOL },
        paid(HEX, POOL, ONE),
        // The NFT's Approval, with four topics
        {
          address: PM,
          topics: [
            APPROVAL_TOPIC,
            addressTopic(WALLET),
            addressTopic(OTHER),
            nft,
          ],
          data: "0x",
        },
        // A log of the position manager's with two topics, of no
        // liquidity event
        {
          address: PM,
          topics: [ethers.id("Refunded(uint256)"), nft],
          data: "0x",
        },
        liquidityLog(event("Collect", 12, 2n, 3n)),
      ],
    };
    const receipts = new Map([
      [hashOf(5), receipt],
      [hashOf(6), { logs: [] }],
    ]);

    assert.deepEqual(
      liquidityRecords([hashOf(5), hashOf(6)], receipts, PM.toLowerCase()),
      new Map([
        [
          hashOf(5),
          {
            liquidity: [
              event("IncreaseLiquidity", 12, 5n, 6n),
              event("Collect", 12, 2n, 3n),
            ],
          },
        ],
        [hashOf(6), { liquidity: [] }],
      ]),
    );
  });
});

describe("sortSplits, with the owner's lists", () => {
  it("leaves the fee of a position's coin with no symbol for the csv to be asked about, rather than book a fee row with none", () => {
    const leg = {
      hash: hashOf(9),
      direction: "in",
      token: HEX,
      symbol: "PLS",
      amount: 3n,
      decimals: 8,
    };
    const lists = ownerLists({});
    const sorted = sortSplits({
      splits: [
        {
          hash: hashOf(9),
          nftId: "11",
          token: HEX,
          received: 3n,
          principal: 2n,
          fee: 1n,
        },
      ],
      legs: [leg],
      matches: new Map([[leg, { id: "summ-leg" }]]),
      wallet: WALLET,
      csvSymbolOf: (token, symbol) => csvSymbolOf(lists, token, symbol),
    });
    assert.deepEqual(sorted.rows, []);
    assert.equal(sorted.fixes.length, 1);
    assert.deepEqual(
      sorted.parts.map((part) => [part.part, part.amount]),
      [["fee", 1n]],
    );
  });
});

describe("sortSplits", () => {
  const sort = (splits, legs = []) =>
    sortSplits({
      splits,
      legs,
      matches: new Map(),
      wallet: WALLET,
      csvSymbolOf: (token, symbol) => symbol,
    });

  it("hands back apart a coin the position manager paid as PLS, with principal or without", () => {
    const withPrincipal = {
      hash: hashOf(9),
      nftId: "11",
      token: WPLS,
      received: 3n,
      principal: 2n,
      fee: 1n,
    };
    const feesAlone = { ...withPrincipal, principal: 0n, fee: 3n };

    assert.deepEqual(sort([withPrincipal, feesAlone]).paidAsCoin, [
      withPrincipal,
      feesAlone,
    ]);
  });

  it("leaves a token coin with no principal to the match, as any other leg", () => {
    const leg = {
      hash: hashOf(9),
      direction: "in",
      token: HEX,
      amount: 3n,
      decimals: 8,
    };
    const sorted = sort(
      [
        {
          hash: hashOf(9),
          nftId: "11",
          token: HEX,
          received: 3n,
          principal: 0n,
          fee: 3n,
        },
      ],
      [leg],
    );

    assert.deepEqual(sorted.paidAsCoin, []);
    assert.deepEqual(sorted.parts, []);
    assert.equal(sorted.splitLegs.has(leg), false);
  });

  /**
   * Sorts one coin of a collect, paid to the wallet in one leg, which Summ
   * holds whole on a leg of a row of the category given.
   *
   * @param {bigint} principal - The coin's principal
   * @param {bigint} fee - Its fee
   * @param {string} category - The category of Summ's row
   * @returns {object} What `sortSplits` gives back
   */
  const sortHeldWhole = (principal, fee, category) => {
    const leg = {
      hash: hashOf(9),
      direction: "in",
      token: HEX,
      symbol: "HEX",
      amount: principal + fee,
      decimals: 8,
    };
    const summLeg = { amount: "3", symbol: "HEX", row: { category } };
    return sortSplits({
      splits: [
        {
          hash: hashOf(9),
          nftId: "11",
          token: HEX,
          received: principal + fee,
          principal,
          fee,
        },
      ],
      legs: [leg],
      matches: new Map([[leg, summLeg]]),
      wallet: WALLET,
      csvSymbolOf: (token, symbol) => symbol,
    });
  };

  it("fixes a coin with no principal that Summ holds whole as other than Income, with no row for the csv, since its leg is set to Income", () => {
    const sorted = sortHeldWhole(0n, 3n, "removeLiquidity");

    assert.deepEqual(
      sorted.fixes.map((fix) => [fix.principal, fix.fee, fix.summLeg.amount]),
      [[0n, 3n, "3"]],
    );
    assert.deepEqual(sorted.rows, []);
    assert.deepEqual(sorted.parts, []);
  });

  it("leaves a coin with no principal that Summ holds as Income", () => {
    assert.deepEqual(sortHeldWhole(0n, 3n, "income").fixes, []);
  });

  it("leaves a coin with no fee that Summ holds whole as Remove liquidity, which the fix would not change", () => {
    const sorted = sortHeldWhole(3n, 0n, "removeLiquidity");

    assert.deepEqual(sorted.fixes, []);
    assert.deepEqual(sorted.rows, []);
    assert.deepEqual(sorted.parts, []);
  });

  it("fixes a coin with no fee that Summ holds whole as other than Remove liquidity, with no row for the csv", () => {
    const sorted = sortHeldWhole(3n, 0n, "income");

    assert.deepEqual(
      sorted.fixes.map((fix) => [fix.principal, fix.fee]),
      [[3n, 0n]],
    );
    assert.deepEqual(sorted.rows, []);
  });

  it("fixes a coin with principal and fees whatever Summ calls its leg, since the fee comes off it", () => {
    const sorted = sortHeldWhole(2n, 1n, "removeLiquidity");

    assert.deepEqual(
      sorted.fixes.map((fix) => [fix.principal, fix.fee]),
      [[2n, 1n]],
    );
    assert.deepEqual(
      sorted.rows.map((row) => [row.type, row.baseAmount.raw]),
      [["income", 1n]],
    );
  });
});

describe("owedWhenRangeBegan", () => {
  it("gives the coins each position was owed at the block before the range, for those owed any", async () => {
    const chain = sweepChain({ 7: [0n, 0n], 9: [ONE, 0n] });
    const paced = pacedProvider(chain, { spacingMs: 0 });

    const owed = await owedWhenRangeBegan(paced, {
      positionManager: PM,
      nftIds: ["7", "9", "12"],
      fromBlock: 5,
    });

    assert.deepEqual([...owed], [["9", [ONE, 0n]]]);
    assert.deepEqual(chain.callBlocks, [4, 4, 4]);
  });

  it("stops on an endpoint's error answer to its call, which is not the position manager's", async () => {
    const failing = {
      async call() {
        throw Object.assign(new Error("missing revert data"), {
          code: "CALL_EXCEPTION",
          data: null,
          info: { error: { code: -32005, message: "limit exceeded" } },
        });
      },
    };

    await assert.rejects(
      owedWhenRangeBegan(pacedProvider(failing, { spacingMs: 0 }), {
        positionManager: PM,
        nftIds: ["9"],
        fromBlock: 5,
      }),
      /positions\(9\) at block 4: limit exceeded/,
    );
  });

  it("asks nothing for a range that starts at block 0", async () => {
    const chain = sweepChain({ 9: [ONE, 0n] });

    const owed = await owedWhenRangeBegan(
      pacedProvider(chain, { spacingMs: 0 }),
      { positionManager: PM, nftIds: ["9"], fromBlock: 0 },
    );

    assert.equal(owed.size, 0);
    assert.equal(chain.requests.call, undefined);
  });
});
