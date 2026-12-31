/**
 * Tests for the sweep's checks of what Summ's pages print besides its
 * amounts: the rows Summ marks with a missing price
 * (`summ-sweep/missing-prices.js`), and the token Summ holds on its legs
 * of a symbol two tokens share (`summ-sweep/token-check.js`).
 * `summ-sweep.test.js` tests the reading of the pages, and
 * `summ-sweep-command.test.js` the report that lists what the checks find.
 * @module test/summ-sweep-checks.test
 *
 * Summ's pages are written by `helpers/summ-pages.js`. The wallets,
 * hashes and ids are made up; PulseChain's HEX and the HEX bridged from
 * Ethereum are public contracts, which Summ prints alike, as `HEX`.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parseSummResults } from "../summ-sweep/summ-results.js";
import { missingPrices } from "../summ-sweep/missing-prices.js";
import {
  checkTokens,
  rowsByToken,
  sharedSymbols,
} from "../summ-sweep/token-check.js";
import { summPage } from "./helpers/summ-pages.js";
import { argsFor, repo, runOn } from "./helpers/summ-sweep-command-run.js";
import {
  HEX,
  TKN,
  WALLET,
  hashOf,
  removeTempFolders,
  summRows,
} from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/** The HEX bridged from Ethereum, which Summ prints as `HEX`. */
const EHEX = "0x57fde0a71132198BBeC939B98976993d8D89D225";

/** Summ's warning of a missing price, as a page writes it. */
const MISSING_PRICE = { label: "Missing market price", code: "missingPrice" };

/** A made-up distributor's token whose symbol is also `HEX`. */
const DISTRIBUTOR = "0x7777777777777777777777777777777777777777";

/** The owner's symbols in Summ: both HEX tokens as `HEX`. */
const HEX_SYMBOLS = new Map([
  [HEX, ["HEX"]],
  [EHEX, ["HEX"]],
]);

/**
 * A row of a page, as `helpers/summ-pages.js` takes it.
 *
 * @param {number} n - Its hash's number, and its minute after 22:00
 * @param {object} changes - The values to set
 * @returns {object} The row
 */
function pageRow(n, changes) {
  const side = (address) => ({ name: "x", address });
  return {
    category: "trade",
    hash: hashOf(n),
    date: `2023-11-14T22:${String(n).padStart(2, "0")}:00.000Z`,
    from: side(WALLET),
    to: side(WALLET),
    incoming: [],
    outgoing: [],
    actionId: `${"a".repeat(23)}${n}`,
    transactionIds: [`${"1".repeat(23)}${n}`],
    ...changes,
  };
}

/**
 * Summ's rows, read from one page of them.
 *
 * @param {object[]} rows - The page's rows
 * @returns {object[]} The rows, as `parseSummResults` gives them
 */
function parsed(rows) {
  return parseSummResults([summPage({ page: 1, pages: 1, rows })]);
}

describe("missingPrices", () => {
  it("lists each row Summ marks with a missing price, naming the amounts of a side valued at 0 as its unpriced legs", () => {
    const rows = parsed([
      pageRow(1, {
        incoming: [{ amount: "5", symbol: "TKN" }],
        incomingValue: "0.00",
        outgoing: [{ amount: "2", symbol: "HEX" }],
        outgoingValue: "3.00",
        warnings: [MISSING_PRICE],
      }),
      pageRow(2, { incoming: [{ amount: "7", symbol: "HEX" }] }),
    ]);

    assert.deepEqual(missingPrices(rows, []), [
      {
        hash: hashOf(1),
        timestamp: Date.parse("2023-11-14T22:01:00.000Z") / 1000,
        category: "trade",
        actionId: `${"a".repeat(23)}1`,
        transactionIds: [`${"1".repeat(23)}1`],
        unpriced: "legs",
        legs: [{ direction: "in", amount: "5", symbol: "TKN" }],
      },
    ]);
  });

  it("names the fee, which Summ's pages never print, when every side printed has a value, with the gas of a transaction the wallet sent", () => {
    const rows = parsed([
      pageRow(4, {
        incoming: [{ amount: "1", symbol: "HEX" }],
        incomingValue: "2.00",
        warnings: [
          MISSING_PRICE,
          { label: "Missing purchase history", code: "negativeBalance" },
        ],
      }),
      pageRow(3, {
        incoming: [{ amount: "1", symbol: "HEX" }],
        incomingValue: "2.00",
        outgoing: [{ amount: "2", symbol: "TKN" }],
        outgoingValue: "1,002.10",
        warnings: [MISSING_PRICE],
      }),
    ]);
    const own = [
      { hash: hashOf(3).toUpperCase().replace("0X", "0x"), gasPaid: 300n },
    ];

    assert.deepEqual(
      missingPrices(rows, own).map((one) => [one.hash, one.unpriced, one.gas]),
      [
        [hashOf(3), "fee", "0.0000000000000003 PLS"],
        [hashOf(4), "fee", null],
      ],
    );
  });
});

describe("sharedSymbols", () => {
  it("gives the tokens of each symbol in Summ that two or more tokens share", () => {
    const symbols = new Map([
      [HEX, ["HEX"]],
      [EHEX, ["HEX", "EHEX"]],
      [TKN, ["TKN"]],
    ]);

    assert.deepEqual([...sharedSymbols(symbols)], [["HEX", [HEX, EHEX]]]);
  });
});

describe("rowsByToken", () => {
  const swap = { hash: hashOf(1), transactionIds: ["2", "1"] };
  const buy = { hash: hashOf(2), transactionIds: ["3"] };

  it("gives the rows each token's pages hold, known by their Transaction IDs in any order", () => {
    const byToken = rowsByToken(
      new Map([
        [HEX, [{ ...swap, transactionIds: ["1", "2"] }]],
        [EHEX, [swap, buy]],
      ]),
      [swap, buy],
      HEX_SYMBOLS,
    );

    assert.deepEqual(
      [...byToken].map(([token, keys]) => [token, [...keys]]),
      [
        [HEX, ["1 2"]],
        [EHEX, ["1 2", "3"]],
      ],
    );
  });

  it("refuses a token that shares no symbol in Summ with another, and a row of a token's pages that no row of the main pages holds", () => {
    assert.throws(
      () => rowsByToken(new Map([[TKN, [buy]]]), [buy], HEX_SYMBOLS),
      {
        message: `--summ-token-results names ${TKN}, which summ-sweep/config.json → summSymbols gives no symbol another token shares, so its pages would check nothing`,
      },
    );
    assert.throws(
      () => rowsByToken(new Map([[HEX, [swap, buy]]]), [swap], HEX_SYMBOLS),
      {
        message: `The pages --summ-token-results gives for ${HEX} hold the row of ${hashOf(2)} with Transaction IDs 3, which no row of --summ-results holds: the pages were saved while Summ's rows changed, so save them all again`,
      },
    );
  });
});

describe("checkTokens", () => {
  /*-
   * Four of Summ's rows, each with its `HEX` legs, and the chain's legs
   * matched to them: a swap of HEX for the bridged HEX, a buy of the
   * bridged HEX, and two incomes of HEX.
   */
  const row = (n, category, transactionIds) => ({
    hash: hashOf(n),
    timestamp: 1_700_000_000 + n,
    category,
    actionId: `${"a".repeat(23)}${n}`,
    transactionIds,
  });
  const swap = row(4, "trade", ["s1", "s2"]);
  const buy = row(1, "buy", ["b1"]);
  const income = row(2, "income", ["i1"]);
  const elsewhere = row(3, "income", ["e1"]);
  const pair = (summRow, direction, amount, token) => [
    { hash: summRow.hash, direction, token, amount: BigInt(amount) },
    { amount, symbol: "HEX", row: summRow },
  ];
  const pairs = [
    pair(swap, "in", "131", EHEX),
    pair(swap, "out", "61", HEX),
    pair(buy, "in", "50", EHEX),
    pair(income, "in", "7", HEX),
    pair(elsewhere, "in", "9", HEX),
  ];

  it("fixes a row Summ holds as the other token or as neither, passes one it holds as the chain's, and leaves one holding both to inspect_transaction", () => {
    const byToken = new Map([
      [HEX, new Set(["s1 s2", "b1", "i1"])],
      [EHEX, new Set(["s1 s2"])],
    ]);

    const checked = checkTokens({ pairs, summSymbols: HEX_SYMBOLS, byToken });

    const found = (summRow, legs, summHolds) => ({
      hash: summRow.hash,
      timestamp: summRow.timestamp,
      symbol: "HEX",
      summ: {
        actionId: summRow.actionId,
        transactionIds: summRow.transactionIds,
        category: summRow.category,
      },
      legs,
      summHolds,
    });
    assert.deepEqual(checked.tokenFixes, [
      found(buy, [{ direction: "in", amount: "50", token: EHEX }], [HEX]),
      found(elsewhere, [{ direction: "in", amount: "9", token: HEX }], []),
    ]);
    assert.deepEqual(checked.tokenUnsettled, [
      found(
        swap,
        [
          { direction: "in", amount: "131", token: EHEX },
          { direction: "out", amount: "61", token: HEX },
        ],
        [HEX, EHEX],
      ),
    ]);
    assert.deepEqual(checked.problems, []);
  });

  it("checks by symbol alone the legs of a symbol one of whose tokens has no pages, and names that as a problem", () => {
    const byToken = new Map([[HEX, new Set(["b1", "i1", "e1"])]]);

    const checked = checkTokens({ pairs, summSymbols: HEX_SYMBOLS, byToken });

    assert.deepEqual(checked.tokenFixes, []);
    assert.deepEqual(checked.tokenUnsettled, []);
    assert.deepEqual(checked.problems, [
      {
        symbol: "HEX",
        problem: `Summ prints ${HEX} and ${EHEX} alike, as HEX, and --summ-token-results gave no pages of Summ's rows for ${EHEX}, so 5 of the chain's legs matched to Summ's HEX legs were checked by symbol alone, not for which of the tokens Summ holds`,
      },
    ]);
  });

  it("passes a third token Summ prints alike unless a page holds its row, leaves a row of it and one of the symbol's tokens to inspect_transaction, and names it as a problem", () => {
    const third = row(5, "income", ["t1"]);
    const held = row(6, "income", ["t2"]);
    const mixed = row(7, "trade", ["m1", "m2"]);
    const byToken = new Map([
      [HEX, new Set(["t2", "m1 m2"])],
      [EHEX, new Set()],
    ]);

    const checked = checkTokens({
      pairs: [
        pair(third, "in", "11", DISTRIBUTOR),
        pair(held, "in", "12", DISTRIBUTOR),
        pair(mixed, "in", "13", DISTRIBUTOR),
        pair(mixed, "out", "14", HEX),
      ],
      summSymbols: HEX_SYMBOLS,
      byToken,
    });

    assert.deepEqual(
      checked.tokenFixes.map((one) => [one.hash, one.summHolds]),
      [[held.hash, [HEX]]],
    );
    assert.deepEqual(
      checked.tokenUnsettled.map((one) => [one.hash, one.summHolds]),
      [[mixed.hash, [HEX]]],
    );
    assert.deepEqual(checked.problems, [
      {
        symbol: "HEX",
        token: DISTRIBUTOR,
        problem: `the chain moved ${DISTRIBUTOR} in 3 of the legs matched to Summ's HEX legs, a token summ-sweep/config.json → summSymbols does not list under HEX, so its rows were checked only for not being held as ${HEX} or ${EHEX}: to check which token Summ holds, list it there under HEX, and give its pages with --summ-token-results`,
      },
    ]);
  });

  it("checks nothing of a symbol no two tokens share", () => {
    const checked = checkTokens({
      pairs,
      summSymbols: new Map([[HEX, ["HEX"]]]),
      byToken: new Map(),
    });

    assert.deepEqual(checked, {
      tokenFixes: [],
      tokenUnsettled: [],
      problems: [],
    });
  });
});

/**
 * A repo top of the command line's tests whose owner's settings give both
 * HEX tokens the symbol `HEX`, with the case's two rows of Summ's, given
 * Transaction IDs of their own, on its main page: the drain's row, whose
 * 3 HEX Summ values at 0 and marks with a missing price, and the
 * collect's.
 *
 * @returns {{top: string, rows: object[], write: function(string,
 *   object[]): string}} The repo top, the rows, and what writes a page of
 *   rows in it, giving its path
 */
function tokenRepo() {
  const top = repo();
  const settings = path.join(top, "summ-sweep", "config.json");
  fs.writeFileSync(
    settings,
    JSON.stringify({
      ...JSON.parse(fs.readFileSync(settings, "utf8")),
      summSymbols: { [HEX]: ["HEX"], [EHEX]: ["HEX"] },
    }),
  );
  const [drain, collect] = summRows();
  const rows = [
    {
      ...drain,
      transactionIds: ["1".repeat(24)],
      incomingValue: "0.00",
      warnings: [MISSING_PRICE],
    },
    { ...collect, transactionIds: ["2".repeat(24), "3".repeat(24)] },
  ];
  const write = (name, pageRows) => {
    const file = path.join(top, name);
    fs.writeFileSync(file, summPage({ page: 1, pages: 1, rows: pageRows }));
    return file;
  };
  write("page-1.txt", rows);
  return { top, rows, write };
}

describe("the command line's --summ-token-results and the report's lists", () => {
  it("lists in the report the rows Summ marks with a missing price, and a row whose leg Summ holds as the other HEX, from each token's pages", async () => {
    const { top, rows, write } = tokenRepo();

    const run = await runOn(top, [
      ...argsFor(top),
      "--summ-token-results",
      HEX,
      write("hex-1.txt", [rows[1]]),
      "--summ-token-results",
      EHEX,
      write("ehex-1.txt", [rows[0]]),
    ]);

    assert.equal(run.err, "");
    assert.equal(run.code, 0);
    assert.match(
      run.out,
      /1 questions, 0 tokens Summ prints by a symbol summSymbols does not list, 0 bridges from Ethereum paired with Summ's Bridge rows, 1 rows with a missing price, 1 rows holding a leg as the wrong token, 0 rows to check with inspect_transaction, 0 problems\./,
    );
    const report = JSON.parse(
      fs.readFileSync(path.join(top, "report.json"), "utf8"),
    );
    assert.deepEqual(
      report.missingPrices.map((one) => [one.hash, one.unpriced, one.legs]),
      [[hashOf(0), "legs", [{ direction: "in", amount: "3", symbol: "HEX" }]]],
    );
    assert.deepEqual(
      report.tokenFixes.map((one) => [one.hash, one.legs, one.summHolds]),
      [[hashOf(0), [{ direction: "in", amount: "3", token: HEX }], [EHEX]]],
    );
    assert.deepEqual(report.tokenUnsettled, []);
    assert.deepEqual(report.problems, []);
  });

  it("names as a problem the legs it checked by symbol alone when no token's pages are given, and prints it as a warning", async () => {
    const { top } = tokenRepo();

    const run = await runOn(top, argsFor(top));

    assert.equal(run.code, 0);
    const report = JSON.parse(
      fs.readFileSync(path.join(top, "report.json"), "utf8"),
    );
    assert.deepEqual(report.tokenFixes, []);
    assert.deepEqual(
      report.problems.map((one) => one.symbol),
      ["HEX"],
    );
    assert.equal(run.err, `Warning: HEX: ${report.problems[0].problem}\n`);
  });

  it("refuses a file named before a token's contract, a contract with no pages after it, and a token named twice, naming the option, before it reads anything", async () => {
    const { top, write } = tokenRepo();
    const page = write("hex-1.txt", []);
    const option = "option '--summ-token-results <contract-and-pages...>'";
    const mistakes = [
      [
        [page],
        `${option} argument '${page}' is invalid. It comes before a token's contract`,
      ],
      [
        [HEX],
        `${option} argument '${HEX}' is invalid. No saved pages follow it`,
      ],
      [
        [HEX, page, "--summ-token-results", HEX.toLowerCase(), page],
        `${option} argument '${HEX}' is invalid. It names a token named before`,
      ],
    ];

    for (const [values, said] of mistakes) {
      const run = await runOn(top, [
        ...argsFor(top),
        "--summ-token-results",
        ...values,
      ]);
      assert.equal(run.code, 1, said);
      assert.ok(run.err.includes(said), `${said}: ${run.err}`);
      assert.equal(run.chainMade, false, said);
    }
  });

  it("refuses a token's pages that hold a row the main pages lack, before it asks the chain anything, writing neither file", async () => {
    const { top, rows, write } = tokenRepo();
    const changed = { ...rows[1], transactionIds: ["4".repeat(24)] };

    const run = await runOn(top, [
      ...argsFor(top),
      "--summ-token-results",
      HEX,
      write("hex-1.txt", [changed]),
      "--summ-token-results",
      EHEX,
      write("ehex-1.txt", [rows[0]]),
    ]);

    assert.equal(run.code, 1);
    assert.match(
      run.err,
      /which no row of --summ-results holds: the pages were saved while Summ's rows changed/,
    );
    assert.equal(run.chainMade, false);
    assert.equal(fs.existsSync(path.join(top, "rows.csv")), false);
    assert.equal(fs.existsSync(path.join(top, "report.json")), false);
  });
});
