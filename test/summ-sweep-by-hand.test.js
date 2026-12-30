/**
 * Tests for the Summ sweep's rows entered by hand: `rowsEnteredByHand`
 * (`summ-sweep/match.js`), the whole sweep (`summ-sweep/sweep.js`), the
 * rows' descriptions (`summ-sweep/gaps.js`) and the report
 * (`summ-sweep/report.js`). By the owner's rule of 2026-12-22, a row
 * entered by hand in Summ counts as missing: the legs of the transaction
 * it stands for are booked in the csv, whose rows say they replace it,
 * and the report lists the row, with each of its legs to be set to Ignore
 * In or Ignore Out once the csv is imported.
 * @module test/summ-sweep-by-hand.test
 *
 * The history swept is that of `helpers/summ-sweep-case.js`, on its
 * stand-in chain, where Summ holds the collect of transaction 2 in a row
 * of its own; the rows entered by hand are made up.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as match from "../summ-sweep/match.js";
import { reportText } from "../summ-sweep/report.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import {
  CHAIN,
  HEX,
  ONE,
  SYNCED_TO,
  WALLET,
  hashOf,
  summRows,
  sweepChain,
} from "./helpers/summ-sweep-case.js";

/** A made-up time, in seconds since 1970: 2023-11-14 22:13:20 UTC. */
const TIME = 1_700_000_000;

/**
 * A row entered by hand, as `parseSummResults` gives it: Summ's own hash
 * of it ends in `-manual`.
 *
 * @param {object} changes - The values to set
 * @returns {object} The row
 */
function byHand(changes) {
  return {
    hash: "0a1b2c3d-0000-4000-8000-000000000000-manual",
    timestamp: TIME,
    category: "in",
    incoming: [],
    outgoing: [],
    ...changes,
  };
}

/**
 * The case's rows of Summ, with their times as the sweep takes them.
 *
 * @returns {object[]} The rows
 */
function caseRows() {
  return summRows().map((row) => ({
    ...row,
    timestamp: Date.parse(row.date) / 1000,
  }));
}

/**
 * Sweeps the case's history against Summ's rows.
 *
 * @param {object[]} rows - Summ's rows
 * @returns {Promise<object>} What `sweepWallet` gives
 */
function sweepCase(rows) {
  return sweepWallet(pacedProvider(sweepChain(), { spacingMs: 0 }), {
    farmsAndStakingPools: {},
    wallet: WALLET,
    fromBlock: 1,
    toBlock: 100,
    chain: CHAIN,
    owner: { summSymbols: {}, csvSymbols: { [HEX]: "pHEX" } },
    summRows: rows,
    syncedTo: SYNCED_TO,
  });
}

describe("rowsEnteredByHand", () => {
  it("finds the transaction whose block has a row's time, and none for a row at no transaction's time", () => {
    const legs = [
      { hash: hashOf(5), timestamp: TIME, amount: ONE, decimals: 8 },
    ];
    const found = byHand({ incoming: [{ amount: "1", symbol: "HEX" }] });
    const lost = byHand({
      hash: "0c0d0e0f-0000-4000-8000-000000000000-manual",
      timestamp: TIME + 5,
    });
    const onChain = { ...found, hash: hashOf(5) };

    assert.deepEqual(match.rowsEnteredByHand([found, lost, onChain], legs), [
      { row: found, hash: hashOf(5) },
      { row: lost, hash: null },
    ]);
  });

  it("picks, among transactions at a row's time, the one with a leg of an amount the row holds", () => {
    const legs = [
      { hash: hashOf(5), timestamp: TIME, amount: ONE, decimals: 8 },
      { hash: hashOf(6), timestamp: TIME, amount: 7n, decimals: 8 },
    ];
    const row = byHand({ incoming: [{ amount: "0.00000007", symbol: "HEX" }] });

    assert.deepEqual(match.rowsEnteredByHand([row], legs), [
      { row, hash: hashOf(6) },
    ]);
  });
});

describe("sweepWallet, with rows entered by hand", () => {
  it("books the transaction a row entered by hand stands for, its rows saying they replace it, and lists the row", async () => {
    const [removed, collected] = caseRows();
    const handRow = { ...collected, hash: byHand({}).hash };

    const result = await sweepCase([removed, handRow]);

    assert.deepEqual(result.enteredByHand, [{ row: handRow, hash: hashOf(2) }]);
    const itsRows = result.rows.filter((row) => row.id === hashOf(2));
    assert.deepEqual(
      itsRows
        .map((row) => [row.type, row.baseCurrency, row.baseAmount.raw])
        .sort(),
      [
        ["income", "pHEX", ONE / 2n],
        ["remove-liquidity", "pHEX", ONE],
      ],
    );
    for (const row of itsRows)
      assert.ok(
        row.description.includes(
          "Bucket D: Summ holds this transaction only as a row entered by hand, which this row replaces: once the csv is imported, that row's legs are set to Ignore In or Ignore Out.",
        ),
        row.description,
      );
    assert.deepEqual(result.summUnmatched, []);
  });

  it("lists a row entered by hand that stands for no transaction, and matches it to no leg", async () => {
    const lost = byHand({
      timestamp: TIME + 555,
      incoming: [{ amount: "9", symbol: "HEX" }],
    });

    const result = await sweepCase([...caseRows(), lost]);

    assert.deepEqual(result.enteredByHand, [{ row: lost, hash: null }]);
    assert.deepEqual(result.summUnmatched, []);
  });
});

describe("the report's rows entered by hand", () => {
  it("writes each with the transaction it stands for, its ids, and each leg's Ignore In or Ignore Out", () => {
    const row = byHand({
      actionId: "a".repeat(24),
      transactionIds: ["b".repeat(24), "c".repeat(24)],
      category: "trade",
      incoming: [{ amount: "1.5", symbol: "HEX" }],
      outgoing: [{ amount: "2", symbol: "TKN" }],
    });
    const result = {
      fixes: [],
      categoryFixes: [],
      errors: [],
      unmatched: [],
      questions: [],
      summUnmatched: [],
      bridges: [],
      enteredByHand: [{ row, hash: hashOf(2) }],
      missingPrices: [],
      tokenFixes: [],
      tokenUnsettled: [],
      problems: [],
    };

    const report = JSON.parse(reportText(result, { wallet: WALLET }));

    assert.deepEqual(report.enteredByHand, [
      {
        hash: hashOf(2),
        summHash: row.hash,
        actionId: "a".repeat(24),
        transactionIds: ["b".repeat(24), "c".repeat(24)],
        timestamp: TIME,
        category: "trade",
        legs: [
          { direction: "in", amount: "1.5", symbol: "HEX", trade: "ignoreIn" },
          { direction: "out", amount: "2", symbol: "TKN", trade: "ignoreOut" },
        ],
      },
    ]);
  });
});
