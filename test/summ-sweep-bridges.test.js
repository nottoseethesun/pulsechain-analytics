/**
 * Tests for the pairing of the tokens the bridge from Ethereum brought the
 * wallet with Summ's Bridge rows of them (`summ-sweep/bridges.js`), through
 * the whole sweep (`sweepWallet`, `summ-sweep/sweep.js`), and the report's
 * list of the pairs (`summ-sweep/report.js`).
 * @module test/summ-sweep-bridges.test
 *
 * The chain is the stand-in of `helpers/stand-in-wallet-chain.js`, with a
 * made-up bridge: in a transaction a made-up validator sends to the
 * bridge's contract, the bridge's mediator mints a made-up token, BRG, to
 * the wallet, and its TokensBridged event names the token, the wallet and
 * the amount, as the mediator of PulseChain's bridge from Ethereum does.
 * Summ's Bridge rows are made up too, each under a made-up hash of a
 * transaction on Ethereum.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ZeroAddress, getAddress, id, toBeHex } from "ethers";
import { reportText } from "../summ-sweep/report.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { TRANSFER_TOPIC, addressTopic } from "../wallet-history/transfers.js";
import {
  FIRST_BLOCK_TIME,
  standInWalletChain,
} from "./helpers/stand-in-wallet-chain.js";
import {
  CHAIN,
  MEDIATOR,
  OTHER,
  WALLET,
  hashOf,
  paid,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** The made-up token the bridge brings, of eight decimals. */
const BRG = getAddress(`0x${"b1".repeat(20)}`);

/** A made-up validator of the bridge, which sends its transactions. */
const VALIDATOR = getAddress(`0x${"b2".repeat(20)}`);

/** The made-up contract of the bridge the validator sends them to. */
const BRIDGE = getAddress(`0x${"b3".repeat(20)}`);

/** One thousand BRG, in its smallest units. */
const THOUSAND = 1000n * 10n ** 8n;

/*-
 * The first topic of the mediator's event: the keccak256 of its
 * signature.
 */
const TOKENS_BRIDGED = id("TokensBridged(address,address,uint256,bytes32)");

/** The time of block 50, the block of the first bridge. */
const MINTED = FIRST_BLOCK_TIME + 500;

/** One hour, in seconds. */
const HOUR = 3600;

/**
 * The mediator's TokensBridged event: the token, the recipient and the
 * message's id as its topics, the amount as its data.
 *
 * @param {string} recipient - Whom it names
 * @param {bigint} amount - The amount
 * @returns {object} The log
 */
function bridgedLog(recipient, amount) {
  return {
    address: MEDIATOR,
    topics: [
      TOKENS_BRIDGED,
      addressTopic(BRG),
      addressTopic(recipient),
      toBeHex(7n, 32),
    ],
    data: toBeHex(amount, 32),
  };
}

/**
 * A transaction in which the bridge mints BRG to the wallet.
 *
 * @param {number} n - Its hash's number
 * @param {string} [recipient] - Whom the mediator's event names: the
 *   wallet, unless a test sets another
 * @returns {object} The transaction, as the stand-in chain describes one
 */
function bridgeTransaction(n, recipient = WALLET) {
  return transaction(n, {
    from: VALIDATOR,
    to: BRIDGE,
    logs: [paid(BRG, ZeroAddress, THOUSAND), bridgedLog(recipient, THOUSAND)],
  });
}

/**
 * A made-up hash of a transaction on Ethereum.
 *
 * @param {number} n - Which
 * @returns {string} The hash
 */
function ethereumHash(n) {
  return `0x${"e0".repeat(31)}${n.toString(16).padStart(2, "0")}`;
}

/**
 * Summ's Bridge row of 1000 BRG from the wallet's Ethereum account to its
 * PulseChain one.
 *
 * @param {number} n - The number of its hash on Ethereum
 * @param {number} timestamp - Its time, in seconds since 1970
 * @returns {object} The row, as the sweep holds it
 */
function bridgeRow(n, timestamp) {
  const amounts = [{ amount: "1000", symbol: "BRG" }];
  return {
    category: "bridge-transfer",
    hash: ethereumHash(n),
    timestamp,
    from: { name: "Wallet (Ethereum) (eth)", address: WALLET },
    to: { name: "Wallet (PulseChain) (pulsechain)", address: WALLET },
    incoming: amounts,
    outgoing: amounts,
    warnings: [],
  };
}

/**
 * Sweeps blocks of a stand-in chain against Summ's rows.
 *
 * @param {object} blocks - The blocks, as the stand-in chain describes
 *   them
 * @param {object[]} summRows - Summ's rows
 * @param {object} [owner] - The owner's settings
 * @returns {Promise<object>} What `sweepWallet` gives
 */
function sweep(blocks, summRows, owner = {}) {
  const chain = standInWalletChain({
    latest: 1000,
    contracts: { [BRG]: tokenAnswers("BRG") },
    blocks,
  });
  return sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
    farmsAndStakingPools: {},
    wallet: WALLET,
    fromBlock: 1,
    toBlock: 100,
    chain: CHAIN,
    owner,
    summRows,
    syncedTo: FIRST_BLOCK_TIME + 10_000,
  });
}

/**
 * The hashes of each pair of a sweep: the chain's and Summ's.
 *
 * @param {object} result - What `sweepWallet` gave
 * @returns {Array<[string, string]>} The pairs' hashes
 */
function pairsOf(result) {
  return result.bridges.map(({ leg, summLeg }) => [leg.hash, summLeg.hash]);
}

describe("the bridges from Ethereum", () => {
  it("pairs a token the bridge brought the wallet with Summ's Bridge row of it, made within the window before it, so neither is a gap", async () => {
    const row = bridgeRow(1, MINTED - HOUR / 2);

    const result = await sweep(
      { 50: { transactions: [bridgeTransaction(50)] } },
      [row],
    );

    assert.deepEqual(result.questions, []);
    assert.deepEqual(result.unmatched, []);
    assert.deepEqual(result.summUnmatched, []);
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.problems, []);
    assert.deepEqual(pairsOf(result), [[hashOf(50), row.hash]]);
    assert.deepEqual(JSON.parse(reportText(result, {})).bridges, [
      {
        hash: hashOf(50),
        timestamp: MINTED,
        token: BRG,
        amount: String(THOUSAND),
        decimals: 8,
        summHash: row.hash,
        summTimestamp: MINTED - HOUR / 2,
        summ: { category: "bridge-transfer", amount: "1000", symbol: "BRG" },
      },
    ]);
  });

  it("books a token the bridge brought the wallet that no Bridge row pairs with as Bridge In, and names it among the problems", async () => {
    const result = await sweep(
      { 50: { transactions: [bridgeTransaction(50)] } },
      [],
    );

    assert.deepEqual(result.questions, []);
    assert.deepEqual(
      result.rows.map((row) => [row.type, row.baseAmount.raw, row.id]),
      [["bridge-in", THOUSAND, hashOf(50)]],
    );
    assert.deepEqual(
      result.problems.map((one) => one.hash),
      [hashOf(50)],
    );
    assert.equal(
      result.problems[0].problem,
      `1000 BRG the bridge from Ethereum brought the wallet, by its mediator ${MEDIATOR}, pairs with no Bridge row of Summ's pages made in the 24 hours before it, so the sweep books it as Bridge In: check the wallet's Ethereum account in Summ for the Bridge Out of it before the csv is imported`,
    );
    assert.deepEqual(result.bridges, []);
  });

  it("pairs no Bridge row made more than the window before the token or after it, and names each among the problems", async () => {
    const early = bridgeRow(1, MINTED - 24 * HOUR - 1);
    const late = bridgeRow(2, MINTED + 1);

    const result = await sweep(
      { 50: { transactions: [bridgeTransaction(50)] } },
      [early, late],
    );

    assert.deepEqual(
      result.problems.map((one) => one.hash),
      [hashOf(50), early.hash, late.hash],
    );
    assert.deepEqual(result.bridges, []);
    assert.match(
      result.problems[1].problem,
      /^Summ's Bridge row of 1000 BRG into the wallet, made at 2023-11-13 22:21:39 UTC, pairs with no token the bridge from Ethereum brought the wallet, among the legs Summ lacks, in the 24 hours after it$/,
    );
    assert.deepEqual(
      result.summUnmatched.map((leg) => [leg.hash, leg.direction]),
      [
        [early.hash, "in"],
        [early.hash, "out"],
        [late.hash, "in"],
        [late.hash, "out"],
      ],
    );
  });

  it("pairs a row made exactly the window before the token, and two bridges of one amount of one token in the order they were sent", async () => {
    const first = bridgeRow(1, MINTED - 24 * HOUR);
    const second = bridgeRow(2, MINTED - HOUR / 2);

    const result = await sweep(
      {
        50: { transactions: [bridgeTransaction(50)] },
        51: { transactions: [bridgeTransaction(51)] },
      },
      [second, first],
    );

    assert.deepEqual(result.problems, []);
    assert.deepEqual(pairsOf(result), [
      [hashOf(50), first.hash],
      [hashOf(51), second.hash],
    ]);
  });

  it("takes no token whose transaction's TokensBridged event names another wallet, which stays a question", async () => {
    const result = await sweep(
      { 50: { transactions: [bridgeTransaction(50, OTHER)] } },
      [],
    );

    assert.deepEqual(result.problems, []);
    assert.deepEqual(result.rows, []);
    assert.deepEqual(
      result.questions.map((one) => [one.hash, one.reason]),
      [
        [
          hashOf(50),
          "minted to the wallet: an airdrop, the end of a stake, or a bridge",
        ],
      ],
    );
    assert.deepEqual(result.bridges, []);
  });

  it("books a token on the owner's list of spam as Spam, though the bridge brought it, as anyone can bridge a token to the wallet", async () => {
    const result = await sweep(
      { 50: { transactions: [bridgeTransaction(50)] } },
      [],
      { spamTokens: [BRG] },
    );

    assert.deepEqual(result.problems, []);
    assert.deepEqual(
      result.rows.map((row) => [row.type, row.id]),
      [["spam", hashOf(50)]],
    );
    assert.deepEqual(result.bridges, []);
  });

  it("takes no Bridge row of a transaction the wallet sent, a bridge from PulseChain to Ethereum", async () => {
    const out = {
      address: BRG,
      topics: [TRANSFER_TOPIC, addressTopic(WALLET), addressTopic(MEDIATOR)],
      data: toBeHex(THOUSAND, 32),
    };
    const sent = transaction(0, { to: MEDIATOR, logs: [out] });
    const row = {
      ...bridgeRow(1, MINTED),
      hash: hashOf(0),
      from: { name: "Wallet (PulseChain) (pulsechain)", address: WALLET },
      to: { name: "Wallet (Ethereum) (eth)", address: WALLET },
    };

    const result = await sweep({ 50: { transactions: [sent] } }, [row]);

    assert.deepEqual(result.problems, []);
    assert.deepEqual(result.bridges, []);
  });
});
