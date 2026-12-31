/**
 * Tests for the symbols by which Summ prints a token, in the match of
 * `summ-sweep/match.js`: the id Summ prints after the symbol of one NFT,
 * and the tokens Summ prints by a symbol the owner's list does not give
 * them, which `suggestSymbols` finds and `suggestionLines` words, alone
 * and in a whole sweep.
 * @module test/summ-sweep-symbols.test
 *
 * The wallets, hashes, tokens and amounts are made up, and the history
 * swept is on the stand-in chain of `helpers/stand-in-wallet-chain.js`.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getAddress } from "ethers";
import {
  matchLegs,
  suggestSymbols,
  suggestionLines,
  summLegsOf,
} from "../summ-sweep/match.js";
import { reportText } from "../summ-sweep/report.js";
import { PLS } from "../summ-sweep/rows.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import {
  CHAIN,
  ONE,
  OTHER,
  SYNCED_TO,
  TKN,
  WALLET,
  hashOf,
  leg,
  paid,
  summRow,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** A made-up collection of NFTs, BADGE. */
const BADGE = getAddress(`0x${"c3".repeat(20)}`);

/** A made-up ERC-20, RTKN. */
const RTKN = getAddress(`0x${"d6".repeat(20)}`);

/**
 * What the match leaves of the chain's legs and Summ's rows, as the sweep
 * gives it to `suggestSymbols`.
 *
 * @param {object[]} legs - The chain's legs
 * @param {object[]} rows - Summ's rows
 * @returns {object} The legs Summ lacks, Summ's legs no leg matched, and
 *   an empty list of each token's symbols in Summ
 */
function leftOf(legs, rows) {
  const summSymbols = new Map();
  const summLegs = summLegsOf(rows, WALLET);
  const matched = matchLegs(legs, summLegs, summSymbols);
  return {
    unmatched: matched.unmatched,
    summUnmatched: matched.summUnmatched,
    summSymbols,
  };
}

describe("matchLegs, by the id Summ prints after the symbol of one NFT", () => {
  it("matches an NFT's leg with Summ's leg of its collection's symbol and the same id, and with no other id", () => {
    const nfts = [5n, 6n, 7n].map((id) =>
      leg({
        logIndex: Number(id),
        token: BADGE,
        symbol: "BADGE",
        decimals: 0,
        amount: 1n,
        nftId: id,
      }),
    );
    const printed = ["5", "6", "8"].map((id) => ({
      amount: "1",
      symbol: `BADGE #${id}`,
    }));
    const rows = [summRow({ hash: hashOf(1), incoming: printed })];

    const result = matchLegs(nfts, summLegsOf(rows, WALLET), new Map());

    assert.deepEqual(
      nfts
        .filter((one) => result.matches.has(one))
        .map((one) => [one.nftId, result.matches.get(one).symbol]),
      [
        [5n, "BADGE #5"],
        [6n, "BADGE #6"],
      ],
    );
    assert.deepEqual(
      result.unmatched.map((one) => one.nftId),
      [7n],
    );
    assert.deepEqual(
      result.summUnmatched.map((one) => one.symbol),
      ["BADGE #8"],
    );
  });

  it("matches each NFT's leg with Summ's leg of its own id before a leg Summ prints with no id, whatever the order of the chain's logs", () => {
    const [six, five] = [6n, 5n].map((id, logIndex) =>
      leg({
        logIndex,
        token: BADGE,
        symbol: "BADGE",
        decimals: 0,
        amount: 1n,
        nftId: id,
      }),
    );
    const rows = [
      summRow({
        hash: hashOf(1),
        incoming: [
          { amount: "1", symbol: "BADGE" },
          { amount: "1", symbol: "BADGE #6" },
        ],
      }),
    ];

    const result = matchLegs([six, five], summLegsOf(rows, WALLET), new Map());

    assert.deepEqual(
      [six, five].map((one) => [one.nftId, result.matches.get(one)?.symbol]),
      [
        [6n, "BADGE #6"],
        [5n, "BADGE"],
      ],
    );
    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.summUnmatched, []);
  });

  it("matches an ERC-20's leg with Summ's leg of its symbol, whatever id Summ prints after it, as Summ can print an ERC-404 token", () => {
    const fur = leg({ token: RTKN, symbol: "FUR", amount: 4n * ONE });
    const rows = [
      summRow({
        hash: hashOf(1),
        incoming: [{ amount: "4", symbol: "FUR #9" }],
      }),
    ];

    const result = matchLegs([fur], summLegsOf(rows, WALLET), new Map());

    assert.equal(result.matches.get(fur).symbol, "FUR #9");
    assert.deepEqual(result.summUnmatched, []);
  });
});

describe("suggestSymbols", () => {
  it("pairs, by amount, the legs left of a token Summ prints by a symbol the owner's list does not give it, and gives the entry to list for it", () => {
    const legs = [
      leg({ token: RTKN, symbol: "RTKN", amount: 5n * ONE }),
      leg({
        hash: hashOf(3),
        token: RTKN,
        symbol: "RTKN",
        direction: "out",
        amount: 2n * ONE,
      }),
    ];
    const rows = [
      summRow({
        hash: hashOf(1),
        incoming: [{ amount: "5", symbol: "RTKNX" }],
      }),
      summRow({
        hash: hashOf(3),
        outgoing: [{ amount: "2", symbol: "RTKNX" }],
      }),
    ];

    const result = suggestSymbols(leftOf(legs, rows));

    assert.deepEqual(result.suggestions, [
      {
        token: RTKN,
        symbol: "RTKN",
        printedAs: ["RTKNX"],
        summSymbols: ["RTKN", "RTKNX"],
        hashes: [hashOf(1), hashOf(3)],
      },
    ]);
    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.summUnmatched, []);
  });

  it("leaves a leg whose amount Summ's leg does not hold, an NFT's leg, a leg of PLS, and Summ's leg of a symbol the token's list gives", () => {
    const unmatched = [
      leg({ token: RTKN, symbol: "RTKN", amount: 5n * ONE }),
      leg({
        hash: hashOf(3),
        token: BADGE,
        symbol: "BADGE",
        decimals: 0,
        amount: 1n,
        nftId: 4n,
      }),
      leg({
        hash: hashOf(4),
        token: PLS,
        symbol: "PLS",
        decimals: 18,
        direction: "out",
        amount: 10n ** 18n,
      }),
      leg({ hash: hashOf(5), token: RTKN, symbol: "RTKN", amount: 3n * ONE }),
    ];
    const summUnmatched = [
      { hash: hashOf(1), direction: "in", amount: "6", symbol: "RTKNX" },
      { hash: hashOf(3), direction: "in", amount: "1", symbol: "BADGEX" },
      { hash: hashOf(4), direction: "out", amount: "1", symbol: "PULSE" },
      { hash: hashOf(5), direction: "in", amount: "3", symbol: "RTKN" },
    ];

    const result = suggestSymbols({
      unmatched,
      summUnmatched,
      summSymbols: new Map(),
    });

    assert.deepEqual(result.suggestions, []);
    assert.deepEqual(result.unmatched, unmatched);
    assert.deepEqual(result.summUnmatched, summUnmatched);
  });
});

describe("suggestionLines", () => {
  it("words the warning for a token Summ prints by a symbol the owner's list does not give it, then lists its transactions", () => {
    const suggestion = {
      token: RTKN,
      symbol: "RTKN",
      printedAs: ["RTKNX"],
      summSymbols: ["RTKN", "RTKNX"],
      hashes: [hashOf(1), hashOf(3)],
    };

    assert.deepEqual(suggestionLines(suggestion), [
      `Warning: Summ prints the token ${RTKN}, whose contract's symbol is RTKN, as RTKNX, and summ-sweep/config.json's summSymbols lists no such symbol for it. The sweep matched the token's legs below with Summ's legs of it by their amounts, and booked no row for them. To match them without this warning, list the token there, on the owner's yes, as ["RTKN","RTKNX"]. Its transactions, by time:`,
      hashOf(1),
      hashOf(3),
    ]);
    assert.match(
      suggestionLines({ ...suggestion, symbol: null })[0],
      /^Warning: Summ prints the token \S+, whose contract gives no symbol, as RTKNX, /,
    );
  });
});

describe("sweepWallet, with a token Summ prints by a symbol the owner's list does not give it", () => {
  it("books no row for the token's legs Summ holds by that symbol, and reports the entry to list", async () => {
    const chain = standInWalletChain({
      latest: 100,
      contracts: { [TKN]: tokenAnswers("TKN") },
      blocks: {
        40: {
          transactions: [
            transaction(9, {
              from: OTHER,
              to: TKN,
              logs: [paid(TKN, OTHER, 2n * ONE)],
            }),
          ],
        },
      },
    });
    const range = { wallet: WALLET, fromBlock: 1, toBlock: 100 };

    const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
      ...range,
      farmsAndStakingPools: {},
      chain: CHAIN,
      owner: { summSymbols: {}, csvSymbols: {} },
      summRows: [
        summRow({
          hash: hashOf(9),
          incoming: [{ amount: "2", symbol: "TKNX" }],
        }),
      ],
      syncedTo: SYNCED_TO,
    });

    const suggested = [
      {
        token: TKN,
        symbol: "TKN",
        printedAs: ["TKNX"],
        summSymbols: ["TKN", "TKNX"],
        hashes: [hashOf(9)],
      },
    ];
    assert.deepEqual(result.symbolSuggestions, suggested);
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.summUnmatched, []);
    assert.deepEqual(result.questions, []);
    assert.deepEqual(result.problems, []);
    const report = JSON.parse(reportText(result, range));
    assert.deepEqual(report.symbolSuggestions, suggested);
  });
});
