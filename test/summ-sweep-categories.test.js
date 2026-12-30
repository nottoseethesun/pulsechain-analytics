/**
 * Tests for the check of the categories Summ books the legs of V2 pools
 * and farms in (`summ-sweep/categories.js`), and for a whole sweep of a
 * V2 deposit and a farm's deposit (`summ-sweep/sweep.js`): the rows of
 * what Summ lacks, and the legs it holds in the wrong category, in the
 * report (`summ-sweep/report.js`).
 * @module test/summ-sweep-categories.test
 *
 * The logs are built by `helpers/pool-logs.js`, on a stand-in chain of
 * `helpers/stand-in-wallet-chain.js`, with the wallets, tokens and hashes
 * of `helpers/summ-sweep-case.js`, all made up but HEX's contract.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ZeroAddress, getAddress } from "ethers";
import { checkCategories } from "../summ-sweep/categories.js";
import { poolRoles } from "../summ-sweep/pool-roles.js";
import { reportText } from "../summ-sweep/report.js";
import { sweepWallet } from "../summ-sweep/sweep.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import {
  FARM,
  FEE_TO,
  PAIR,
  REWARD,
  farmLog,
  mintLog,
  syncLog,
  transferLog,
} from "./helpers/pool-logs.js";
import { standInWalletChain } from "./helpers/stand-in-wallet-chain.js";
import {
  CHAIN,
  HEX,
  ONE,
  SYNCED_TO,
  TKN,
  WALLET,
  hashOf,
  tokenAnswers,
  transaction,
} from "./helpers/summ-sweep-case.js";

/** A router: made up. */
const ROUTER = getAddress(`0x${"ee".repeat(20)}`);

/** The selector of a farm's `deposit(uint256,uint256)`. */
const DEPOSIT_CALL = "0xe2bbb158";

/**
 * The object of farms and staking pools' booking of the farm's deposits, as `farmsAndStakingPoolsBookings` gives it.
 *
 * @param {string} booking - `income` or `createdProperty`
 * @returns {Map<string, Map<string, string>>} The bookings
 */
function booked(booking) {
  return new Map([[FARM, new Map([[DEPOSIT_CALL, booking]])]]);
}

/** The zero address. */
const ZERO = ZeroAddress;

/** The logs of a V2 deposit of 2 TKN and 3 HEX, for 7 LP tokens. */
const DEPOSIT_LOGS = Object.freeze([
  transferLog(TKN, WALLET, PAIR, 2n * ONE),
  transferLog(HEX, WALLET, PAIR, 3n * ONE),
  transferLog(PAIR, ZERO, FEE_TO, 1n),
  transferLog(PAIR, ZERO, WALLET, 7n * ONE),
  syncLog(PAIR),
  mintLog(PAIR, ROUTER, 2n * ONE, 3n * ONE),
]);

/** The logs of a farm's deposit of the 7 LP tokens, paying 1.5 RWD. */
const STAKE_LOGS = Object.freeze([
  transferLog(REWARD, ZERO, FARM, 2n * ONE),
  transferLog(REWARD, FARM, WALLET, (3n * ONE) / 2n),
  transferLog(PAIR, WALLET, FARM, 7n * ONE),
  farmLog("Deposit", WALLET, 24, 7n * ONE),
]);

/**
 * A leg of the wallet's, as `tokenLegs` gives it, of the first
 * transaction.
 *
 * @param {object} changes - The values to set
 * @returns {object} The leg
 */
function leg(changes) {
  return {
    hash: hashOf(1),
    timestamp: 1_700_000_100,
    logIndex: 0,
    direction: "in",
    decimals: 8,
    amount: ONE,
    ...changes,
  };
}

/** The legs of the farm's deposit: the reward in, the LP token out. */
const STAKE_LEGS = Object.freeze([
  leg({ logIndex: 1, token: REWARD, symbol: "RWD", counterparty: FARM }),
  leg({
    logIndex: 2,
    token: PAIR,
    symbol: "9mm-LP",
    direction: "out",
    amount: 7n * ONE,
    counterparty: FARM,
  }),
]);

/**
 * The roles of the farm's deposit, as `poolRoles` gives them.
 *
 * @param {Map<string, Map<string, string>>} [bookings] - The object of farms and staking pools'
 *   bookings of farms' calls, the deposits' rewards Income unless set
 * @returns {Map<string, Map<object, object>>} The roles, by hash
 */
function stakeRoles(bookings = booked("income")) {
  return poolRoles(
    {
      sent: [{ hash: hashOf(1), to: FARM, selector: DEPOSIT_CALL }],
      own: [],
      receipts: new Map([[hashOf(1), { logs: STAKE_LOGS }]]),
      legs: STAKE_LEGS,
    },
    WALLET,
    bookings,
  );
}

/**
 * Summ's leg of an amount, on a row of a category.
 *
 * @param {string} category - The row's category
 * @param {string} amount - The amount, as Summ prints it
 * @param {string} symbol - The symbol, as Summ prints it
 * @returns {object} The leg
 */
function summLeg(category, amount, symbol) {
  return {
    amount,
    symbol,
    row: { category, actionId: "a1", transactionIds: ["t1", "t2"] },
  };
}

describe("checkCategories", () => {
  it("lists each leg of a farm's deposit that Summ holds as a trade, with the category to set, its rewards' as the object of farms and staking pools books the farm's call", () => {
    const [reward, lp] = STAKE_LEGS;
    const trade = [
      summLeg("trade", "1.5", "RWD"),
      summLeg("trade", "7", "9MM-LP"),
    ];
    const matches = new Map([
      [reward, trade[0]],
      [lp, trade[1]],
    ]);

    const { categoryFixes, problems } = checkCategories({
      roles: stakeRoles(),
      matches,
    });
    const created = checkCategories({
      roles: stakeRoles(booked("createdProperty")),
      matches,
    });

    assert.deepEqual(problems, []);
    assert.deepEqual(
      categoryFixes.map((one) => [
        one.token,
        one.direction,
        one.amount,
        one.trade,
        one.label,
        one.summLeg,
      ]),
      [
        [REWARD, "in", ONE, "income", "Income", trade[0]],
        [PAIR, "out", 7n * ONE, "stakingDeposit", "Staking Deposit", trade[1]],
      ],
    );
    assert.equal(
      categoryFixes[1].booking,
      `Staking deposit into the farm ${FARM}, its pool 24.`,
    );
    assert.deepEqual(
      [
        created.categoryFixes[0].trade,
        created.categoryFixes[0].label,
        created.categoryFixes[0].booking,
      ],
      [
        "stakingWithdrawal",
        "Staking Withdrawal",
        `Created Property: rewards the farm ${FARM} paid the wallet in its call ${DEPOSIT_CALL}, which farms-and-staking-pools books as Created Property, booked as Staking Withdrawal.`,
      ],
    );
  });

  it("passes a leg held in its own category, in the group Summ makes of it, or ignored, and checks no leg the sweep asks about, as the rewards of a call the object of farms and staking pools does not book", () => {
    const [reward, lp] = STAKE_LEGS;
    const check = (rewardCategory, lpCategory, bookings) =>
      checkCategories({
        roles: stakeRoles(bookings),
        matches: new Map([
          [reward, summLeg(rewardCategory, "1", "RWD")],
          [lp, summLeg(lpCategory, "7", "9MM-LP")],
        ]),
      }).categoryFixes.length;
    const created = booked("createdProperty");

    assert.equal(check("income", "stakingDeposit"), 0);
    assert.equal(check("income", "stake-deposit-group"), 0);
    assert.equal(check("ignoreIn", "ignoreOut"), 0);
    assert.equal(check("staking", "stakingDeposit"), 1);
    assert.equal(check("stakingWithdrawal", "stakingDeposit", created), 0);
    assert.equal(check("stake-withdrawal-group", "stakingDeposit", created), 0);
    assert.equal(check("income", "stakingDeposit", created), 1);
    assert.deepEqual(
      checkCategories({
        roles: stakeRoles(new Map()),
        matches: new Map([[reward, summLeg("trade", "1", "RWD")]]),
      }),
      { categoryFixes: [], problems: [] },
    );
  });

  it("names as a problem one of Summ's legs that holds legs of two roles, and lists no fix of it", () => {
    const [reward, lp] = STAKE_LEGS;
    const both = summLeg("trade", "8", "X");

    const { categoryFixes, problems } = checkCategories({
      roles: stakeRoles(),
      matches: new Map([
        [reward, both],
        [lp, both],
      ]),
    });

    assert.deepEqual(categoryFixes, []);
    assert.deepEqual(problems, [
      {
        hash: hashOf(1),
        problem:
          "Summ holds legs of different kinds on one leg of 8 X, Income and Staking Deposit, which no one category books, so the sweep does not check its category",
      },
    ]);
  });
});

/**
 * One of Summ's rows, as `parseSummResults` reads it.
 *
 * @param {object} changes - The values to set
 * @returns {object} The row
 */
function summRow(changes) {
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
 * A whole sweep of a V2 deposit Summ lacks, at block 10, and a farm's
 * deposit Summ holds as a trade, at block 20, with the report it writes.
 *
 * @param {object} bookings - The object of farms and staking pools
 * @returns {Promise<{result: object, report: object}>} What the sweep
 *   found, and the report, as json reads it
 */
async function sweepOfStake(bookings) {
  const chain = standInWalletChain({
    latest: 1000,
    contracts: {
      [TKN]: tokenAnswers("TKN"),
      [HEX]: tokenAnswers("HEX"),
      [PAIR]: tokenAnswers("9mm-LP"),
      [REWARD]: tokenAnswers("RWD"),
    },
    blocks: {
      10: {
        transactions: [transaction(1, { to: ROUTER, logs: DEPOSIT_LOGS })],
      },
      20: {
        transactions: [
          transaction(2, {
            to: FARM,
            data: `${DEPOSIT_CALL}${"00".repeat(64)}`,
            logs: STAKE_LOGS,
          }),
        ],
      },
    },
  });

  const result = await sweepWallet(pacedProvider(chain, { spacingMs: 0 }), {
    wallet: WALLET,
    fromBlock: 1,
    toBlock: 100,
    chain: CHAIN,
    owner: {
      summSymbols: {},
      csvSymbols: {},
    },
    farmsAndStakingPools: bookings,
    summRows: [
      summRow({
        incoming: [{ amount: "1.5", symbol: "RWD" }],
        outgoing: [{ amount: "7", symbol: "9MM-LP" }],
      }),
    ],
    syncedTo: SYNCED_TO,
  });
  const report = JSON.parse(
    reportText(result, { wallet: WALLET, fromBlock: 1, toBlock: 100 }),
  );
  return { result, report };
}

describe("the whole sweep, given a V2 deposit Summ lacks and a farm's deposit Summ holds as a trade", () => {
  it("writes the deposit's rows, and lists in the report the legs of the farm's deposit to set to Staking Deposit and Income", async () => {
    const { result, report } = await sweepOfStake({
      [FARM]: { [DEPOSIT_CALL]: "income" },
    });

    assert.deepEqual(result.questions, []);
    assert.deepEqual(
      result.rows.map((row) => [row.type, row.baseCurrency, row.to]),
      [
        ["add-liquidity", "TKN", PAIR],
        ["add-liquidity", "HEX", PAIR],
        ["receive-lp-token", "9mm-LP", WALLET],
      ],
    );
    assert.deepEqual(
      report.categoryFixes.map((one) => [
        one.hash,
        one.token,
        one.amount,
        one.trade,
        one.summ,
      ]),
      [
        [
          hashOf(2),
          REWARD,
          String((3n * ONE) / 2n),
          "income",
          {
            actionId: "a2",
            transactionIds: ["t3", "t4"],
            category: "trade",
            amount: "1.5",
            symbol: "RWD",
          },
        ],
        [
          hashOf(2),
          PAIR,
          String(7n * ONE),
          "stakingDeposit",
          {
            actionId: "a2",
            transactionIds: ["t3", "t4"],
            category: "trade",
            amount: "7",
            symbol: "9MM-LP",
          },
        ],
      ],
    );
    assert.deepEqual(report.errors, []);
  });

  it("lists in the report's errors, once, the farm's call whose rewards the object of farms and staking pools does not book, with its transaction, and leaves the rewards' category unchecked", async () => {
    const { result, report } = await sweepOfStake({});

    assert.deepEqual(result.questions, []);
    assert.deepEqual(report.errors, [
      {
        message: `the call ${DEPOSIT_CALL} of ${FARM} is not in farms-and-staking-pools, so what it paid the wallet is not booked: the owner's log journal says whether it is Income or Created Property`,
        contract: FARM,
        selector: DEPOSIT_CALL,
        hashes: [hashOf(2)],
      },
    ]);
    assert.deepEqual(
      report.categoryFixes.map((one) => [one.token, one.trade]),
      [[PAIR, "stakingDeposit"]],
    );
  });
});
