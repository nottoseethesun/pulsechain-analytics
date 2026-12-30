/**
 * Tests for the whole sweep of `summ-sweep/` (`sweep.js`).
 * `summ-sweep.test.js` tests the reading and the match,
 * `summ-sweep-splits.test.js` the reading of the withdrawals and what is
 * done with their splits, and `summ-sweep-command.test.js` the command
 * line.
 * @module test/summ-sweep-run.test
 *
 * The history swept is that of `helpers/summ-sweep-case.js`, on its
 * stand-in chain, whose receipts hold the position manager's events of
 * its withdrawals.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import {
  CHAIN,
  HEX,
  ONE,
  OTHER,
  PM,
  POOL,
  RECORDS,
  SYNCED_TO,
  TKN,
  WALLET,
  event,
  hashOf,
  liquidityLog,
  paid,
  summRows,
  sweepChain,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

describe("sweepWallet", () => {
  it("fixes a split Summ holds whole, matches one it holds in parts, and books the gaps", async () => {
    const chain = sweepChain();

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      farmsAndStakingPools: {},
      wallet: WALLET.toLowerCase(),
      fromBlock: 1,
      toBlock: 100,
      chain: CHAIN,
      owner: { summSymbols: {}, csvSymbols: { [HEX]: "pHEX" } },
      summRows: summRows().map((row) => ({
        ...row,
        timestamp: Date.parse(row.date) / 1000,
      })),
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(result.problems, []);
    assert.deepEqual(
      result.fixes.map(({ summLeg, ...fix }) => ({
        ...fix,
        summ: summLeg.amount,
      })),
      [
        {
          hash: hashOf(0),
          nftId: "7",
          token: HEX,
          received: 3n * ONE,
          principal: 2n * ONE,
          fee: ONE,
          principalCategory: "removeLiquidity",
          decimals: 8,
          summ: "3",
        },
      ],
    );
    assert.deepEqual(
      result.rows.map((row) => [
        row.type,
        row.baseCurrency,
        row.baseAmount.raw,
        row.from,
        row.id,
      ]),
      [
        ["income", "pHEX", ONE, POOL, hashOf(0)],
        ["remove-liquidity", "TKN", 4n * ONE, POOL, hashOf(0)],
        ["income", "TKN", ONE, POOL, hashOf(0)],
        ["fee", "PLS", 300n, WALLET, hashOf(1)],
      ],
    );
    assert.deepEqual(
      result.unmatched.map((leg) => [
        leg.hash,
        leg.token,
        leg.amount,
        leg.part,
      ]),
      [
        [hashOf(9), TKN, 2n * ONE, undefined],
        [hashOf(0), TKN, 4n * ONE, "principal"],
        [hashOf(0), TKN, ONE, "fee"],
      ],
    );
    assert.deepEqual(
      result.questions.map((one) => [
        one.hash,
        one.reason,
        one.legs[0].amountText,
      ]),
      [
        [
          hashOf(9),
          "received from an address on none of the owner's lists",
          "2 TKN",
        ],
      ],
    );
    assert.deepEqual(result.summUnmatched, []);
    /*- Blocks 10, 20 and 30 hold the wallet's transactions, read once
     * each by the search for them, which gives their times; of the
     * blocks the logs name, only block 40 is read again, for its time. */
    assert.equal(chain.requests.getBlock, 4);
  });

  it("places a withdrawal's PLS on its side, and reports it, since it matches PLS only in the calls the object of farms and staking pools books", async () => {
    /*- Position #11 holds HEX and WPLS. Its drain pays 2 HEX as a token,
     * and 3 PLS that the position manager unwraps from WPLS and pays
     * inside the transaction. */
    const plsWei = 10n ** 18n;
    const chain = standInWalletChain({
      latest: 100,
      contracts: { [HEX]: tokenAnswers("HEX") },
      blocks: {
        10: {
          transactions: [
            transaction(0, {
              logs: [
                paid(HEX, POOL, 2n * ONE),
                liquidityLog(event("DecreaseLiquidity", 11, ONE, 2n * plsWei)),
                liquidityLog(event("Collect", 11, 2n * ONE, 3n * plsWei)),
              ],
              pays: [{ from: PM, to: WALLET, amount: 3n * plsWei }],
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
      summRows: [],
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(
      result.unmatched.map((leg) => [leg.token, leg.amount, leg.part]),
      [
        [HEX, ONE, "principal"],
        [HEX, ONE, "fee"],
      ],
    );
    assert.deepEqual(
      result.rows.map((row) => [row.type, row.baseAmount.raw, row.feeAmount]),
      [
        ["remove-liquidity", ONE, { raw: 300n, decimals: 18 }],
        ["income", ONE, undefined],
      ],
    );
    assert.deepEqual(result.problems, [
      {
        hash: hashOf(0),
        problem:
          "position #11 paid 3 PLS through the position manager, 1 of it fees, and the sweep matches PLS only in the calls farms-and-staking-pools books, so its principal and fees are not checked against Summ",
      },
    ]);
  });

  it("fixes a collect's coin of fees alone that Summ holds as Remove liquidity, and leaves the one it holds as Income", async () => {
    /*-
     * Position #11, owed nothing when the range began, collects 1 HEX and
     * 2 TKN of fees, with no DecreaseLiquidity, so no principal. Summ
     * holds the HEX as Remove liquidity and the TKN as Income.
     */
    const chain = standInWalletChain({
      latest: 100,
      contracts: {
        [HEX]: tokenAnswers("HEX"),
        [TKN]: tokenAnswers("TKN"),
        [PM]: { positions: { 11: [0n, 0n] } },
      },
      blocks: {
        10: {
          transactions: [
            transaction(0, {
              logs: [
                paid(HEX, POOL, ONE),
                paid(TKN, POOL, 2n * ONE),
                liquidityLog(event("Collect", 11, ONE, 2n * ONE)),
              ],
            }),
          ],
        },
      },
    });
    const side = (address) => ({ name: "x", address });
    const heldAs = (category, amount, symbol) => ({
      category,
      hash: hashOf(0),
      timestamp: Date.parse("2023-11-14T22:15:00.000Z") / 1000,
      from: side(POOL),
      to: side(WALLET),
      incoming: [{ amount, symbol }],
      outgoing: [],
      warnings: [],
    });

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      farmsAndStakingPools: {},
      wallet: WALLET,
      fromBlock: 1,
      toBlock: 100,
      chain: CHAIN,
      owner: { summSymbols: {}, csvSymbols: {} },
      summRows: [
        heldAs("removeLiquidity", "1", "HEX"),
        heldAs("income", "2", "TKN"),
      ],
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(result.problems, []);
    assert.deepEqual(
      result.fixes.map(({ summLeg, ...fix }) => ({
        ...fix,
        summ: [summLeg.amount, summLeg.row.category],
      })),
      [
        {
          hash: hashOf(0),
          nftId: "11",
          token: HEX,
          received: ONE,
          principal: 0n,
          fee: ONE,
          principalCategory: "removeLiquidity",
          decimals: 8,
          summ: ["1", "removeLiquidity"],
        },
      ],
    );
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.questions, []);
    assert.deepEqual(result.summUnmatched, []);
  });

  it("reports a position's first collect in the range when the position was owed coins as the range began, and asks about its coins rather than book them", async () => {
    /*- Position #9's DecreaseLiquidity is left out of the range: its
     * collect at hashOf(2) then pays principal from before the range,
     * which the position manager shows as coins owed when it began. */
    const records = new Map(RECORDS);
    records.set(hashOf(1), { liquidity: [] });
    const chain = sweepChain({ 9: [ONE, 0n] }, records);

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      farmsAndStakingPools: {},
      wallet: WALLET,
      fromBlock: 1,
      toBlock: 100,
      chain: CHAIN,
      owner: { summSymbols: {}, csvSymbols: {} },
      summRows: summRows().map((row) => ({
        ...row,
        timestamp: Date.parse(row.date) / 1000,
      })),
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(result.problems, [
      {
        hash: hashOf(2),
        problem:
          "position #9 was owed coins when the swept range began, so this collect, its first in the range, may pay principal from a DecreaseLiquidity before the range, which the range does not show",
      },
    ]);
    assert.ok(!result.rows.some((row) => row.id === hashOf(2)));
    assert.deepEqual(
      result.questions
        .filter((one) => one.hash === hashOf(2))
        .map((one) => one.reason),
      [`the sweep could not split this collect: ${result.problems[0].problem}`],
    );
  });

  it("reports a Transfer log of a shape no ERC-20 or NFT Transfer has as a problem, and reads no leg from it", async () => {
    const chain = standInWalletChain({
      latest: 100,
      contracts: { [TKN]: tokenAnswers("TKN") },
      blocks: {
        40: {
          transactions: [
            transaction(9, {
              from: OTHER,
              to: TKN,
              logs: [{ ...paid(TKN, OTHER, 0n), data: "0x" }],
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
      summRows: [],
      syncedTo: SYNCED_TO,
    });

    assert.deepEqual(result.problems, [
      {
        hash: hashOf(9),
        problem: `a Transfer log of ${TKN} has 3 topics and 0 bytes of data, a shape no ERC-20 or NFT Transfer has, so the sweep reads no leg from it`,
      },
    ]);
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.questions, []);
  });

  it("stops on a change of balance no payment explains", async () => {
    const chain = standInWalletChain({
      latest: 100,
      blocks: {},
      unaccounted: [{ address: WALLET, block: 50, amount: 7n }],
    });

    await assert.rejects(
      sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
        farmsAndStakingPools: {},
        wallet: WALLET,
        fromBlock: 1,
        toBlock: 100,
        chain: CHAIN,
        owner: { summSymbols: {}, csvSymbols: {} },
        summRows: [],
        syncedTo: SYNCED_TO,
      }),
      /changed in a way no payment explains, in blocks 50/,
    );
  });

  it("throws before it asks the chain anything when it is given no object of farms and staking pools, or one that fails its check", async () => {
    const asked = [];
    const paced = {
      ask: (method) => {
        asked.push(method);
        throw new Error("the chain was asked");
      },
    };
    const sweep = (farmsAndStakingPools) =>
      sweepWallet(paced, {
        farmsAndStakingPools,
        wallet: WALLET,
        fromBlock: 1,
        toBlock: 100,
        chain: CHAIN,
        owner: { summSymbols: {}, csvSymbols: {} },
        summRows: [],
        syncedTo: SYNCED_TO,
      });

    await assert.rejects(sweep(undefined), {
      message:
        "The sweep needs farmsAndStakingPools, the object built from the owner's log journal that books what each call of a staking pool, a farm or a mint paid the wallet, as income or createdProperty: {} books none.",
    });
    await assert.rejects(sweep({ [TKN]: { "0xe2bbb158": "Income" } }), {
      message: `farmsAndStakingPools → ${TKN}.0xe2bbb158 must be income or createdProperty; it is "Income"`,
    });
    assert.deepEqual(asked, []);
  });
});
