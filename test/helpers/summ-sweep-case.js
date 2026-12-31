/**
 * The made-up wallet history the tests of `summ-sweep/` sweep: its chain,
 * the records of its withdrawals, and Summ's rows of it.
 * @module test/helpers/summ-sweep-case
 *
 * What: in block 10 the wallet drains 9mm V3 position #7, which pays out
 * 3 HEX and 5 TKN against a principal of 2 HEX and 4 TKN. In block 20 it
 * takes 1 HEX of principal out of position #9 without collecting it, and
 * in block 30 it collects 1.5 HEX from #9: that 1 HEX and 0.5 HEX of
 * fees. In block 40 another wallet sends it 2 TKN. Summ holds the drain's
 * HEX whole, as 3 HEX, holds the collect's HEX as its two parts, and
 * lacks the rest.
 *
 * How: the chain is the stand-in of `stand-in-wallet-chain.js`; the
 * wallets, the pool, TKN and the hashes are made up, and HEX, WPLS and
 * the position manager are PulseChain's public contracts. The records of
 * the withdrawals list each one's liquidity events, as
 * `summ-sweep/liquidity-events.js` reads them, and the chain's receipts
 * hold those events as the position manager's logs, which `liquidityLog`
 * writes with each event's topic as its own constant, so a test of the
 * reading holds it to the events' signatures. The temp folders the tests
 * make are listed here, so a test file removes them once its tests end.
 *
 * Fit: these tests import from it what they need: of the Summ sweep,
 * `test/summ-sweep.test.js` and the files `test/summ-sweep-bridges`,
 * `-by-hand`, `-categories`, `-checks`, `-command`, `-command-range`,
 * `-deposits`, `-erc404`, `-keep-work`, `-positions`, `-run`,
 * `-saved-rows`, `-splits`, `-symbols` and `-zero-transfers`, each
 * `.test.js`; and `test/summ-link.test.js`, `test/summ-pages.test.js`,
 * `test/summ-page-sets.test.js`, `test/wallet-history-cache.test.js` and
 * `test/warnings-at-a-terminal.test.js`. `test/helpers/summ-gaps.js`
 * takes its wallets, tokens and hashes, `test/helpers/summ-pages-case.js`
 * its wallets, hashes and temp folders, and
 * `test/helpers/summ-sweep-command-run.js` its chain, records, rows and
 * temp folders. One of Summ's rows (`summRow`) and one of the chain's legs
 * (`leg`) are built here with the values a test sets, for the tests of
 * the categories, the deposits, ERC-404 tokens and the symbols;
 * `test/summ-sweep.test.js` keeps builders of its own, whose row and leg
 * share one hash.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ethers, getAddress } from "ethers";
import {
  TRANSFER_TOPIC,
  addressTopic,
} from "../../wallet-history/transfers.js";
import { standInWalletChain } from "./stand-in-wallet-chain.js";

/*-
 * Every address here is in EIP-55's mixed case, as the sweep holds them:
 * the made-up ones through `getAddress`, the public ones as written.
 */

/** The wallet: made up. */
export const WALLET = getAddress(`0x${"aa".repeat(20)}`);

/** Another wallet: made up. */
export const OTHER = getAddress(`0x${"bb".repeat(20)}`);

/** A pool: made up. */
export const POOL = getAddress(`0x${"cc".repeat(20)}`);

/** A made-up token, whose contract sorts above HEX's. */
export const TKN = getAddress(`0x${"dd".repeat(20)}`);

/** PulseChain's HEX. */
export const HEX = "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39";

/** WPLS. */
export const WPLS = "0xA1077a294dDE1B09bB078844df40758a5D0f9a27";

/** The 9mm V3 position manager. */
export const PM = "0xCC05bf158202b4F461Ede8843d76dcd7Bbad07f2";

/** One whole token of eight decimals. */
export const ONE = 100000000n;

/** A made-up mediator of a bridge from Ethereum. */
export const MEDIATOR = getAddress(`0x${"b4".repeat(20)}`);

/** The chain's facts the sweep's tests give it. */
export const CHAIN = Object.freeze({
  chainId: 369,
  wrappedCoin: WPLS,
  positionManager: PM,
  bridgeMediator: MEDIATOR,
  bridgeWindowHours: 24,
  spanBlocks: 9000,
  batchSize: 50,
  traceSpacingMs: 0,
});

/*-
 * The time the tests give the sweep as the point Summ's sync has read up
 * to: block 30's, the time of Summ's newest row of the case, 2023-11-14
 * 22:18:20 UTC. The command line gives the start of a day; the sweep
 * takes any time.
 */
export const SYNCED_TO = 1_700_000_300;

/**
 * A made-up transaction hash.
 *
 * @param {number} n - Which
 * @returns {string} The hash
 */
export function hashOf(n) {
  return `0x${n.toString(16).padStart(64, "0")}`;
}

/**
 * A transaction, as the stand-in chain describes one: the wallet's, to
 * the position manager.
 *
 * @param {number} n - Its hash's number and nonce
 * @param {object} [changes] - The values to set
 * @returns {object} The transaction
 */
export function transaction(n, changes = {}) {
  return {
    hash: hashOf(n),
    from: WALLET,
    to: PM,
    value: 0n,
    nonce: n,
    status: 1,
    gasUsed: 100n,
    gasPrice: 3n,
    logs: [],
    pays: [],
    ...changes,
  };
}

/**
 * A token's Transfer log to the wallet.
 *
 * @param {string} token - The token
 * @param {string} from - The sender
 * @param {bigint} amount - The amount
 * @returns {object} The log
 */
export function paid(token, from, amount) {
  return {
    address: token,
    topics: [TRANSFER_TOPIC, addressTopic(from), addressTopic(WALLET)],
    data: ethers.toBeHex(amount, 32),
  };
}

/**
 * A liquidity event of a withdrawal's record, as
 * `summ-sweep/liquidity-events.js` reads it from a receipt.
 *
 * @param {string} event - Its name
 * @param {number} nftId - The position
 * @param {bigint} amount0 - The lower coin's amount
 * @param {bigint} amount1 - The higher coin's amount
 * @returns {object} The event
 */
export function event(event, nftId, amount0, amount1) {
  return {
    event,
    nftId: String(nftId),
    amount0: String(amount0),
    amount1: String(amount1),
  };
}

/*-
 * The first topic of each of the position manager's liquidity events: the
 * keccak256 of its signature, `IncreaseLiquidity(uint256,uint128,uint256,uint256)`,
 * `DecreaseLiquidity(uint256,uint128,uint256,uint256)` and
 * `Collect(uint256,address,uint256,uint256)`.
 */
const LIQUIDITY_TOPICS = Object.freeze({
  IncreaseLiquidity:
    "0x3067048beee31b25b2f1681f88dac838c8bba36af25bfb2b7cf7473a5847e35f",
  DecreaseLiquidity:
    "0x26f6a048ee9138f2c0ce266f322cb99228e8d619ae2bff30c67f8dcf9d2377b4",
  Collect: "0x40d0efd1a53d60ecbf40971b9daf7dc90178c3aadc7aab1765632738fa8b8f01",
});

/** The liquidity an IncreaseLiquidity or a DecreaseLiquidity log states. */
const LIQUIDITY = 1000n;

/**
 * The position manager's log of a liquidity event: its topics, the event's
 * and the NFT id, and its data, the event's other values, ABI-encoded: the
 * liquidity and two amounts, or, for a Collect, the recipient, which is
 * the wallet, and two amounts.
 *
 * @param {object} one - The event, as `event` makes it
 * @returns {object} The log
 */
export function liquidityLog(one) {
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const amounts = [BigInt(one.amount0), BigInt(one.amount1)];
  const data =
    one.event === "Collect"
      ? coder.encode(["address", "uint256", "uint256"], [WALLET, ...amounts])
      : coder.encode(
          ["uint128", "uint256", "uint256"],
          [LIQUIDITY, ...amounts],
        );
  return {
    address: PM,
    topics: [
      LIQUIDITY_TOPICS[one.event],
      ethers.toBeHex(BigInt(one.nftId), 32),
    ],
    data,
  };
}

/** The records of the history's transactions to the position manager. */
export const RECORDS = new Map([
  [
    hashOf(0),
    {
      liquidity: [
        event("DecreaseLiquidity", 7, 2n * ONE, 4n * ONE),
        event("Collect", 7, 3n * ONE, 5n * ONE),
      ],
    },
  ],
  [hashOf(1), { liquidity: [event("DecreaseLiquidity", 9, ONE, 0n)] }],
  [hashOf(2), { liquidity: [event("Collect", 9, (3n * ONE) / 2n, 0n)] }],
]);

/**
 * A token's answers to `symbol()` and `decimals()`.
 *
 * @param {string} symbol - The symbol
 * @returns {object} The answers
 */
export function tokenAnswers(symbol) {
  const coder = ethers.AbiCoder.defaultAbiCoder();
  return {
    symbol: coder.encode(["string"], [symbol]),
    decimals: coder.encode(["uint8"], [8]),
  };
}

/**
 * The chain of the history.
 *
 * @param {Object<string, bigint[]>} [positions] - The coins each position
 *   was owed before the history, by NFT id, which the position manager's
 *   `positions` gives; without them, the position manager answers no call
 * @param {Map<string, object>} [records] - The records of the
 *   transactions to the position manager, whose events their receipts
 *   hold, after their payments' logs
 * @returns {object} A stand-in chain
 */
export function sweepChain(positions, records = RECORDS) {
  const events = (n) => records.get(hashOf(n)).liquidity.map(liquidityLog);
  return standInWalletChain({
    latest: 1000,
    contracts: {
      [HEX]: tokenAnswers("HEX"),
      [TKN]: tokenAnswers("TKN"),
      ...(positions === undefined ? {} : { [PM]: { positions } }),
    },
    blocks: {
      10: {
        transactions: [
          transaction(0, {
            logs: [
              paid(HEX, POOL, 3n * ONE),
              paid(TKN, POOL, 5n * ONE),
              ...events(0),
            ],
          }),
        ],
      },
      20: { transactions: [transaction(1, { logs: events(1) })] },
      30: {
        transactions: [
          transaction(2, {
            logs: [paid(HEX, POOL, (3n * ONE) / 2n), ...events(2)],
          }),
        ],
      },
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
}

/**
 * Summ's rows of the history, as `helpers/summ-pages.js` takes them, each
 * with no warning, as `summ-sweep/summ-results.js` reads a row Summ marks
 * with none, so a test can also hand them to the sweep as its rows.
 *
 * @returns {object[]} The rows
 */
export function summRows() {
  const side = (address) => ({ name: "x", address });
  return [
    {
      category: "removeLiquidity",
      hash: hashOf(0),
      date: "2023-11-14T22:15:00.000Z",
      from: side(POOL),
      to: side(WALLET),
      incoming: [{ amount: "3", symbol: "HEX" }],
      outgoing: [],
      warnings: [],
    },
    {
      category: "in",
      hash: hashOf(2),
      date: "2023-11-14T22:18:20.000Z",
      from: side(POOL),
      to: side(WALLET),
      incoming: [
        { amount: "1", symbol: "HEX" },
        { amount: "0.5", symbol: "HEX" },
      ],
      outgoing: [],
      warnings: [],
    },
  ];
}

/**
 * One of Summ's rows, as `parseSummResults` reads it: by default a trade
 * of the wallet's in `hashOf(2)`, with no amounts.
 *
 * @param {object} changes - The values to set
 * @returns {object} The row
 */
export function summRow(changes) {
  const side = { name: "x", address: WALLET };
  return {
    actionId: "a2",
    transactionIds: ["t3", "t4"],
    hash: hashOf(2),
    timestamp: 1_700_000_200,
    category: "trade",
    type: "trade",
    heading: "trade",
    from: side,
    to: side,
    incoming: [],
    outgoing: [],
    incomingValue: null,
    outgoingValue: null,
    warnings: [],
    ...changes,
  };
}

/**
 * A leg of the wallet's, as `tokenLegs` gives it: by default 1 HEX in, in
 * `hashOf(1)`, from the pool.
 *
 * @param {object} changes - The values to set
 * @returns {object} The leg
 */
export function leg(changes) {
  return {
    hash: hashOf(1),
    blockNumber: 10,
    timestamp: 1_700_000_100,
    logIndex: 0,
    direction: "in",
    token: HEX,
    symbol: "HEX",
    decimals: 8,
    amount: ONE,
    counterparty: POOL,
    ...changes,
  };
}

/*-
 * The header of Summ's custom csv template, with which the owner's
 * template file starts: the Summ csv utility takes a csv's header from
 * the template, and the template itself stays outside the repo.
 */
export const TEMPLATE_HEADER = [
  "Timestamp (UTC)",
  "Type",
  "Base Currency",
  "Base Amount",
  "Quote Currency (Optional)",
  "Quote Amount (Optional)",
  "Fee Currency (Optional)",
  "Fee Amount (Optional)",
  "From (Optional)",
  "To (Optional)",
  "Blockchain (Optional)",
  " ID (Optional)",
  "Description (Optional)",
  "Reference Price Per Unit (Optional)",
  "Reference Price Currency (Optional)",
  " Contract Address (Optional)",
].join(",");

/** The temp folders the tests made. */
const madeFolders = [];

/**
 * Makes a temp folder, listed for `removeTempFolders`.
 *
 * @param {string} prefix - The start of its name
 * @returns {string} Its path
 */
export function tempFolder(prefix) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  madeFolders.push(folder);
  return folder;
}

/** Removes the temp folders the tests made. */
export function removeTempFolders() {
  for (const folder of madeFolders.splice(0))
    fs.rmSync(folder, { recursive: true, force: true });
}
