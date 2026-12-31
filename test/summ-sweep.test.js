/**
 * Tests for the parts of `summ-sweep/` that read Summ's results and the
 * chain's legs, and match them: `summ-results.js`, `legs.js` and
 * `match.js`. `summ-sweep-amounts.test.js` tests `amounts.js`, whose
 * figures the match compares, `summ-sweep-splits.test.js` LP Ranger's
 * tool and the sorting of the withdrawals' splits,
 * `summ-sweep-positions.test.js` the split itself,
 * `summ-sweep-by-hand.test.js` the rows entered by hand,
 * `summ-sweep-zero-transfers.test.js` the transfers of 0 tokens,
 * `summ-sweep-run.test.js` the whole sweep, and
 * `summ-sweep-command.test.js` its command line.
 * @module test/summ-sweep.test
 *
 * Summ's pages are written by `helpers/summ-pages.js`; the wallets and
 * hashes are made up, and the tokens are PulseChain's public ones.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ethers } from "ethers";
import { amountsOf, parseSummResults } from "../summ-sweep/summ-results.js";
import { oddTransferLogs, tokenLegs } from "../summ-sweep/legs.js";
import { matchLegs, summLegsOf } from "../summ-sweep/match.js";
import {
  DEPOSIT_TOPIC,
  TRANSFER_TOPIC,
  WITHDRAWAL_TOPIC,
  addressTopic,
} from "../wallet-history/transfers.js";
import { summPage } from "./helpers/summ-pages.js";
import {
  HEX,
  OTHER,
  PM,
  POOL,
  WALLET,
  WPLS,
} from "./helpers/summ-sweep-case.js";

/** A made-up transaction hash. */
const HASH = `0x${"ab".repeat(32)}`;

/** A made-up time, in seconds since 1970: 2023-11-14 22:13:20 UTC. */
const TIME = 1_700_000_000;

/** A made-up amount of HEX: 12345.67890123, in HEX's smallest units. */
const AMOUNT = 1234567890123n;

/**
 * A row of Summ's, as `parseSummResults` gives it.
 *
 * @param {object} changes - The values to set
 * @returns {object} The row
 */
function summRow(changes) {
  return {
    hash: HASH,
    category: "trade",
    timestamp: TIME,
    from: { name: "Wallet", address: WALLET },
    to: { name: "Wallet", address: WALLET },
    incoming: [],
    outgoing: [],
    actionId: "a".repeat(24),
    transactionIds: ["b".repeat(24)],
    ...changes,
  };
}

/**
 * A token leg, as `tokenLegs` gives it.
 *
 * @param {object} changes - The values to set
 * @returns {object} The leg
 */
function leg(changes) {
  return {
    hash: HASH,
    blockNumber: 10,
    timestamp: TIME,
    logIndex: 0,
    direction: "in",
    token: HEX,
    symbol: "HEX",
    decimals: 8,
    amount: AMOUNT,
    counterparty: POOL,
    ...changes,
  };
}

describe("parseSummResults", () => {
  const row = {
    category: "transfer",
    hash: HASH.toUpperCase().replace("0X", "0x"),
    date: "2023-11-14T22:13:20.000Z",
    from: { name: "Second", address: OTHER },
    to: { name: "First", address: WALLET.toUpperCase().replace("0X", "0x") },
    incoming: [{ amount: "12345.67890123", symbol: "HEX" }],
    outgoing: [{ amount: "12345.67890123", symbol: "HEX" }],
    actionId: "0123456789abcdef01234567",
    transactionIds: ["1123456789abcdef01234567", "2123456789abcdef01234567"],
  };

  it("reads each row's ids, hash, time, category, sides and amounts", () => {
    const [parsed] = parseSummResults([
      summPage({ page: 1, pages: 1, rows: [row] }),
    ]);

    assert.deepEqual(parsed, {
      page: 1,
      place: 1,
      heading: "transfer",
      actionId: "0123456789abcdef01234567",
      transactionIds: ["1123456789abcdef01234567", "2123456789abcdef01234567"],
      hash: HASH,
      timestamp: TIME,
      category: "transfer",
      type: "transfer",
      from: { name: "Second (PulseChain) (pulsechain)", address: OTHER },
      to: { name: "First (PulseChain) (pulsechain)", address: WALLET },
      incoming: [{ amount: "12345.67890123", symbol: "HEX" }],
      outgoing: [{ amount: "12345.67890123", symbol: "HEX" }],
      incomingValue: 1.23,
      outgoingValue: 1.23,
      warnings: [],
    });
  });

  it("reads each side's value in USD, and the code of each of the row's warnings", () => {
    const [parsed] = parseSummResults([
      summPage({
        page: 1,
        pages: 1,
        rows: [
          {
            ...row,
            incomingValue: "0.00",
            outgoingValue: "1,234.56",
            warnings: [
              { label: "Missing market price", code: "missingPrice" },
              { label: "Missing purchase history", code: "negativeBalance" },
            ],
          },
        ],
      }),
    ]);

    assert.equal(parsed.incomingValue, 0);
    assert.equal(parsed.outgoingValue, 1234.56);
    assert.deepEqual(parsed.warnings, ["missingPrice", "negativeBalance"]);
  });

  it("reads pages in any order, and a page saved as the connector's json", () => {
    const second = JSON.stringify([
      {
        type: "text",
        text: summPage({
          page: 2,
          pages: 2,
          rows: [{ ...row, actionId: "c".repeat(24) }],
          total: 2,
        }),
      },
    ]);

    const rows = parseSummResults([
      second,
      summPage({ page: 1, pages: 2, rows: [row], total: 2 }),
    ]);

    assert.deepEqual(
      rows.map((one) => [one.page, one.actionId]),
      [
        [1, "0123456789abcdef01234567"],
        [2, "c".repeat(24)],
      ],
    );
  });

  it("refuses saved pages whose counts of pages or totals disagree, a page past the last, or rows that fall short of the total", () => {
    const other = { ...row, actionId: "c".repeat(24) };
    assert.throws(
      () =>
        parseSummResults([
          summPage({ page: 1, pages: 2, rows: [row], total: 3 }),
          summPage({ page: 2, pages: 2, rows: [other], total: 2 }),
        ]),
      /Page 2 says Summ holds 2 in total, but page 1 says 3/,
    );
    assert.throws(
      () =>
        parseSummResults([
          summPage({ page: 1, pages: 1, rows: [row], total: 2 }),
          summPage({ page: 2, pages: 2, rows: [other], total: 2 }),
        ]),
      /Page 2 says Summ's results run to 2 pages, but page 1 says 1/,
    );
    assert.throws(
      () => parseSummResults([summPage({ page: 3, pages: 2, rows: [row] })]),
      /Page 3 is past the 2 pages it names/,
    );
    assert.throws(
      () =>
        parseSummResults([
          summPage({ page: 1, pages: 2, rows: [row], total: 3 }),
          summPage({ page: 2, pages: 2, rows: [other], total: 3 }),
        ]),
      /The pages hold 2 rows, but say Summ holds 3 in total/,
    );
  });

  it("takes pages saved across a change that kept Summ's total, since its checks compare counts, not rows: a row the change moved off both pages is missing from them", () => {
    const rowOf = (n) => ({
      ...row,
      hash: `0x${String(n).repeat(64)}`,
      actionId: String(n).repeat(24),
    });
    const rows = parseSummResults([
      summPage({ page: 1, pages: 2, rows: [rowOf(1), rowOf(2)], total: 4 }),
      summPage({ page: 2, pages: 2, rows: [rowOf(4), rowOf(5)], total: 4 }),
    ]);

    assert.deepEqual(
      rows.map((one) => one.actionId),
      [1, 2, 4, 5].map((n) => String(n).repeat(24)),
    );
  });

  it("refuses a missing page, a page given twice, a short page, and a file that is no page", () => {
    const one = summPage({ page: 1, pages: 2, rows: [row] });

    assert.throws(
      () => parseSummResults([one]),
      /Page 2 of Summ's 2 pages is missing/,
    );
    assert.throws(() => parseSummResults([one, one]), /Page 1 is given twice/);
    assert.throws(
      () =>
        parseSummResults([
          summPage({ page: 1, pages: 1, rows: [row], returned: 2 }),
        ]),
      /Page 1 holds 1 rows, but says it returned 2/,
    );
    assert.throws(
      () => parseSummResults(["hello"]),
      /not a page of Summ's transactions/,
    );
  });

  it("splits an amounts line into its amounts, without their value", () => {
    assert.deepEqual(amountsOf("40.28 HEX, 1 9MM-V3-POS (332.27)"), [
      { amount: "40.28", symbol: "HEX" },
      { amount: "1", symbol: "9MM-V3-POS" },
    ]);
  });
});

describe("tokenLegs", () => {
  const log = (n, address, topics, data = ethers.toBeHex(5n, 32)) => ({
    transactionHash: HASH,
    blockNumber: 10,
    index: n,
    address,
    topics,
    data,
  });
  const facts = new Map([
    [HEX, { symbol: "HEX", decimals: 8 }],
    [PM, { symbol: "9mm-V3-POS", decimals: null }],
    [WPLS, { symbol: "WPLS", decimals: 18 }],
  ]);

  it("makes a leg of each token in or out, NFTs and the wrapped coin included", () => {
    const legs = tokenLegs({
      wallet: WALLET,
      wrappedCoin: WPLS,
      tokens: facts,
      times: new Map([[10, TIME]]),
      logs: [
        log(0, HEX, [TRANSFER_TOPIC, addressTopic(POOL), addressTopic(WALLET)]),
        log(1, HEX, [
          TRANSFER_TOPIC,
          addressTopic(WALLET),
          addressTopic(WALLET),
        ]),
        log(
          2,
          PM,
          [
            TRANSFER_TOPIC,
            addressTopic(ethers.ZeroAddress),
            addressTopic(WALLET),
            ethers.toBeHex(12345n, 32),
          ],
          "0x",
        ),
        log(3, WPLS, [DEPOSIT_TOPIC, addressTopic(WALLET)]),
        log(4, WPLS, [WITHDRAWAL_TOPIC, addressTopic(WALLET)]),
        log(5, HEX, [DEPOSIT_TOPIC, addressTopic(WALLET)]),
        log(6, OTHER, [
          TRANSFER_TOPIC,
          addressTopic(POOL),
          addressTopic(WALLET),
        ]),
      ],
    });

    assert.deepEqual(
      legs.map((one) => [
        one.logIndex,
        one.direction,
        one.symbol,
        one.amount,
        one.nftId,
        one.wrap,
        one.counterparty,
      ]),
      [
        [0, "in", "HEX", 5n, undefined, undefined, POOL],
        [1, "out", "HEX", 5n, undefined, undefined, WALLET],
        [1, "in", "HEX", 5n, undefined, undefined, WALLET],
        [2, "in", "9mm-V3-POS", 1n, 12345n, undefined, ethers.ZeroAddress],
        [3, "in", "WPLS", 5n, undefined, "deposit", WPLS],
        [4, "out", "WPLS", 5n, undefined, "withdrawal", WPLS],
        [6, "in", null, 5n, undefined, undefined, POOL],
      ],
    );
    assert.equal(legs[3].decimals, 0);
    assert.equal(legs[6].decimals, null);
    assert.equal(legs[0].timestamp, TIME);
  });

  it("reads no leg from a Transfer log of a shape no ERC-20 or NFT Transfer has, and lists it for the sweep to report", () => {
    const odd = [
      log(0, HEX, [TRANSFER_TOPIC, addressTopic(WALLET)]),
      log(
        1,
        HEX,
        [TRANSFER_TOPIC, addressTopic(POOL), addressTopic(WALLET)],
        "0x",
      ),
    ];
    const legs = tokenLegs({
      wallet: WALLET,
      wrappedCoin: WPLS,
      tokens: facts,
      times: new Map([[10, TIME]]),
      logs: odd,
    });
    assert.deepEqual(legs, []);
    assert.deepEqual(
      oddTransferLogs(odd, facts).map((one) => [one.log, one.problem]),
      [
        [
          odd[0],
          "has 2 topics and 32 bytes of data, a shape no ERC-20 or NFT Transfer has",
        ],
        [
          odd[1],
          "has 3 topics and 0 bytes of data, a shape no ERC-20 or NFT Transfer has",
        ],
      ],
    );
  });

  it("reads no leg from a four-topic Transfer whose contract gives decimals, as an ERC-20's does and no ERC-721 contract's does, with no ERC-20 move of that contract in its transaction, and lists it for the sweep to report", () => {
    const fourTopics = [
      log(
        0,
        HEX,
        [
          TRANSFER_TOPIC,
          addressTopic(POOL),
          addressTopic(WALLET),
          ethers.toBeHex(5n, 32),
        ],
        "0x",
      ),
    ];
    const legs = tokenLegs({
      wallet: WALLET,
      wrappedCoin: WPLS,
      tokens: facts,
      times: new Map([[10, TIME]]),
      logs: fourTopics,
    });
    assert.deepEqual(legs, []);
    assert.deepEqual(
      oddTransferLogs(fourTopics, facts).map((one) => one.problem),
      [
        "has 4 topics, as an NFT's Transfer has, but its contract gives decimals, which ERC-721 defines none of, and logged no ERC-20 move of the wallet's in its transaction, as an ERC-404 token's does: it may be an ERC-20 that puts its amount in a topic",
      ],
    );
  });
});

describe("matchLegs", () => {
  it("takes a transfer's side of the wallet's, and both sides of a trade, and leaves PLS out but for the transactions named, where it leaves out only the outgoing PLS that is the gas", () => {
    const named = `0x${"cd".repeat(32)}`;
    const rows = [
      summRow({
        category: "transfer",
        from: { name: "", address: OTHER },
        incoming: [{ amount: "1", symbol: "HEX" }],
        outgoing: [{ amount: "1", symbol: "HEX" }],
      }),
      summRow({
        hash: named,
        incoming: [
          { amount: "2", symbol: "HEX" },
          { amount: "12.5", symbol: "PLS" },
        ],
        outgoing: [{ amount: "3", symbol: "PLS" }],
      }),
      summRow({
        hash: named,
        category: "approval",
        to: { name: "", address: POOL },
        outgoing: [{ amount: "12.5", symbol: "PLS" }],
      }),
    ];
    const legs = summLegsOf(rows, WALLET);
    const withPls = summLegsOf(
      rows,
      WALLET,
      new Map([[named, 12_500_000_000_000_000_000n]]),
    );
    const sides = (entry) =>
      ["in", "out"].map((direction) =>
        entry[direction].map((one) => [one.amount, one.symbol]),
      );

    assert.deepEqual(sides(legs.get(HASH)), [[["1", "HEX"]], []]);
    assert.deepEqual(sides(legs.get(named)), [[["2", "HEX"]], []]);
    assert.deepEqual(sides(withPls.get(named)), [
      [
        ["2", "HEX"],
        ["12.5", "PLS"],
      ],
      [["3", "PLS"]],
    ]);
    assert.deepEqual(withPls.get(HASH), legs.get(HASH));
  });

  it("matches leg by leg, then legs of one token added up, and lists what is left on both sides", () => {
    const legs = [
      leg({ amount: 100000000n }),
      leg({
        logIndex: 1,
        amount: 200000000n,
        token: WPLS,
        symbol: "WPLS",
        decimals: 18,
      }),
      leg({ logIndex: 2, amount: 50000000n }),
      leg({ logIndex: 3, amount: 25000000n }),
      leg({
        logIndex: 4,
        direction: "out",
        amount: 1n,
        token: PM,
        symbol: "9mm-V3-POS",
        decimals: 0,
        nftId: 7n,
      }),
      leg({ logIndex: 5, amount: 999n, hash: `0x${"ef".repeat(32)}` }),
      leg({ logIndex: 6, amount: 900000000n, symbol: null, token: OTHER }),
    ];
    const summLegs = summLegsOf(
      [
        summRow({
          incoming: [
            { amount: "1", symbol: "HEX" },
            { amount: "0.75", symbol: "HEX" },
            { amount: "9", symbol: "HEX" },
          ],
          outgoing: [{ amount: "0", symbol: "9MM-V3-POS" }],
        }),
      ],
      WALLET,
    );

    const result = matchLegs(legs, summLegs, new Map([[PM, ["9MM-V3-POS"]]]));

    assert.deepEqual(
      result.unmatched.map((one) => one.logIndex),
      [1, 5, 6],
    );
    assert.equal(result.matches.get(legs[2]).amount, "0.75");
    assert.equal(result.matches.get(legs[3]).amount, "0.75");
    assert.deepEqual(
      result.summUnmatched.map((one) => one.amount),
      ["9"],
    );
  });

  it("adds up the NFTs of one collection a transaction moved, which Summ holds as one leg of their count", () => {
    const badge = ethers.getAddress(`0x${"c3".repeat(20)}`);
    const legs = [1, 2, 3].map((id) =>
      leg({
        logIndex: id,
        token: badge,
        symbol: "BADGE",
        decimals: 0,
        amount: 1n,
        nftId: BigInt(id),
        counterparty: ethers.ZeroAddress,
      }),
    );
    const summLegs = summLegsOf(
      [summRow({ incoming: [{ amount: "3", symbol: "BADGE" }] })],
      WALLET,
    );

    const result = matchLegs(legs, summLegs, new Map());

    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.summUnmatched, []);
    assert.deepEqual(
      legs.map((one) => result.matches.get(one).amount),
      ["3", "3", "3"],
    );
  });

  it("leaves out of a later match the Summ legs an earlier one used, without changing them", () => {
    const summLegs = summLegsOf(
      [summRow({ incoming: [{ amount: "1", symbol: "HEX" }] })],
      WALLET,
    );
    const first = matchLegs([leg({ amount: 100000000n })], summLegs, new Map());

    const second = matchLegs(
      [leg({ logIndex: 1, amount: 100000000n })],
      summLegs,
      new Map(),
      first.used,
    );

    assert.equal(first.unmatched.length, 0);
    assert.equal(second.unmatched.length, 1);
    assert.deepEqual(second.summUnmatched, []);
    assert.deepEqual(Object.keys(summLegs.get(HASH).in[0]).sort(), [
      "amount",
      "row",
      "symbol",
    ]);
  });
});
