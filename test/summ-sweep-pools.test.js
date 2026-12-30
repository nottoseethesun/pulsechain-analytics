/**
 * Tests for the Summ sweep's V2 pools and farms: reading their events
 * from a receipt (`summ-sweep/pool-events.js`), the role each of the
 * wallet's legs takes in them (`summ-sweep/pool-roles.js`), and the rows
 * the gap rules make of the legs Summ lacks by their roles
 * (`summ-sweep/gap-rules.js`).
 * @module test/summ-sweep-pools.test
 *
 * The logs are built by `helpers/pool-logs.js`, and the legs and
 * transactions by `helpers/summ-gaps.js`, with made-up wallets, pools,
 * farms, tokens and hashes.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getAddress } from "ethers";
import { poolEvents } from "../summ-sweep/pool-events.js";
import { poolRoles } from "../summ-sweep/pool-roles.js";
import {
  BOOKED,
  DEPOSIT_CALL,
  FARM,
  FEE_TO,
  PAIR,
  REWARD,
  WITHDRAW_CALL,
  burnLog,
  farmLog,
  historyOf,
  mintLog,
  rolesOf,
  syncLog,
  transferLog,
} from "./helpers/pool-logs.js";
import {
  DAI,
  HEX,
  ONE,
  OTHER,
  PLS_ONE,
  ROUTER,
  TKN,
  WALLET,
  WPLS,
  ZERO,
  brief,
  gapLeg,
  runGaps,
  sentBy,
} from "./helpers/summ-gaps.js";

/**
 * A leg of the pool's LP token.
 *
 * @param {object} changes - The values to set
 * @returns {object} The leg
 */
function lpLeg(changes) {
  return gapLeg({
    token: PAIR,
    symbol: "9mm-LP",
    decimals: 18,
    amount: 7n * ONE,
    ...changes,
  });
}

/**
 * A leg of the farm's reward token.
 *
 * @param {object} changes - The values to set
 * @returns {object} The leg
 */
function rewardLeg(changes) {
  return gapLeg({
    token: REWARD,
    symbol: "RWD",
    counterparty: FARM,
    ...changes,
  });
}

/** A V2 deposit of 2 TKN and 3 HEX, for 7 of the pool's LP token. */
const DEPOSIT = Object.freeze({
  legs: [
    gapLeg({ direction: "out", amount: 2n * ONE, counterparty: PAIR }),
    gapLeg({
      logIndex: 1,
      token: HEX,
      direction: "out",
      amount: 3n * ONE,
      counterparty: PAIR,
    }),
    lpLeg({ logIndex: 3, counterparty: ZERO }),
  ],
  logs: [
    transferLog(TKN, WALLET, PAIR, 2n * ONE),
    transferLog(HEX, WALLET, PAIR, 3n * ONE),
    transferLog(PAIR, ZERO, FEE_TO, 1n),
    transferLog(PAIR, ZERO, WALLET, 7n * ONE),
    syncLog(PAIR),
    mintLog(PAIR, ROUTER, 2n * ONE, 3n * ONE),
  ],
});

/** A farm's deposit of 7 LP tokens into its pool 24, paying 1.5 RWD. */
const STAKE = Object.freeze({
  to: FARM,
  selector: DEPOSIT_CALL,
  legs: [
    rewardLeg({ logIndex: 1, amount: (3n * ONE) / 2n }),
    lpLeg({ logIndex: 2, direction: "out", counterparty: FARM }),
  ],
  logs: [
    transferLog(REWARD, ZERO, FARM, 2n * ONE),
    transferLog(REWARD, FARM, WALLET, (3n * ONE) / 2n),
    transferLog(PAIR, WALLET, FARM, 7n * ONE),
    farmLog("Deposit", WALLET, 24, 7n * ONE),
  ],
});

describe("poolEvents", () => {
  it("reads a V2 pool's Mint and Burn when the pool logged a Sync too, a Burn with its receiver and the tokens the pool paid it, and passes over a Mint with no Sync", () => {
    const quiet = getAddress(`0x${"e5".repeat(20)}`);
    const receipt = {
      logs: [
        transferLog(HEX, PAIR, ROUTER, ONE),
        transferLog(WPLS, PAIR, ROUTER, ONE),
        transferLog(TKN, PAIR, OTHER, ONE),
        syncLog(PAIR),
        burnLog(PAIR, ROUTER, ONE, ONE, ROUTER),
        mintLog(quiet, ROUTER, ONE, ONE),
      ],
    };

    assert.deepEqual(poolEvents(receipt, WALLET), {
      pairs: [
        { pool: PAIR, event: "Burn", to: ROUTER, paid: new Set([HEX, WPLS]) },
      ],
      farms: [],
    });
  });

  it("reads a farm's events that name the wallet, with the farm's pool and the amount, and passes over one naming another user and one of another shape", () => {
    const longer = farmLog("EmergencyWithdraw", WALLET, 3, 9n);
    const receipt = {
      logs: [
        farmLog("Deposit", WALLET, 24, 5n),
        farmLog("Harvest", WALLET, 24, 0n),
        farmLog("Withdraw", OTHER, 24, 7n),
        { ...longer, data: `${longer.data}${"00".repeat(32)}` },
      ],
    };

    assert.deepEqual(poolEvents(receipt, WALLET), {
      pairs: [],
      farms: [
        { farm: FARM, event: "Deposit", pid: "24", amount: 5n },
        { farm: FARM, event: "Harvest", pid: "24", amount: 0n },
      ],
    });
  });
});

describe("poolRoles", () => {
  it("books a V2 deposit's coins as Add Liquidity and the LP token the pool minted the wallet as Receive LP Token, naming the PLS the router kept for the pool", () => {
    const history = historyOf({
      ...DEPOSIT,
      flow: {
        sent: 2n * PLS_ONE,
        handedBack: [{ from: ROUTER, amount: PLS_ONE / 2n }],
      },
    });

    const roles = rolesOf(history);

    assert.deepEqual(
      roles.map((one) => [one.kind, one.type, one.trade, one.from, one.to]),
      [
        ["add", "add-liquidity", "addLiquidity", WALLET, PAIR],
        ["add", "add-liquidity", "addLiquidity", WALLET, PAIR],
        [
          "receiveLp",
          "receive-lp-token",
          "receivingLiquidityProviderToken",
          PAIR,
          WALLET,
        ],
      ],
    );
    const note = ` The wallet also paid ${ROUTER} 1.5 PLS for the pool, which moved without a log, so this file holds no row for it.`;
    assert.equal(
      roles[0].text,
      `Deposit into the V2 pool ${PAIR}, which minted the wallet its LP token for it.${note}`,
    );
    assert.equal(
      roles[2].text,
      `The LP token of the V2 pool ${PAIR}, which the pool minted to the wallet for its deposit.${note}`,
    );
  });

  it("books a V2 withdrawal's LP token as Return LP Token and its coins as Remove Liquidity, paid by the pool, or through a router of a token the pool paid it, with the PLS the router unwrapped", () => {
    const direct = historyOf({
      legs: [
        lpLeg({ direction: "out", counterparty: PAIR }),
        gapLeg({ logIndex: 2, counterparty: PAIR }),
      ],
      logs: [
        transferLog(PAIR, WALLET, PAIR, 7n * ONE),
        transferLog(PAIR, PAIR, ZERO, 7n * ONE),
        transferLog(TKN, PAIR, WALLET, ONE),
        syncLog(PAIR),
        burnLog(PAIR, ROUTER, ONE, ONE, WALLET),
      ],
    });
    const routed = historyOf({
      legs: [
        lpLeg({ direction: "out", counterparty: PAIR }),
        gapLeg({ logIndex: 4, counterparty: ROUTER }),
        gapLeg({ logIndex: 5, token: DAI, counterparty: ROUTER }),
      ],
      logs: [
        transferLog(PAIR, WALLET, PAIR, 7n * ONE),
        transferLog(PAIR, PAIR, ZERO, 7n * ONE),
        transferLog(TKN, PAIR, ROUTER, ONE),
        transferLog(WPLS, PAIR, ROUTER, 3n * PLS_ONE),
        transferLog(TKN, ROUTER, WALLET, ONE),
        transferLog(DAI, ROUTER, WALLET, ONE),
        syncLog(PAIR),
        burnLog(PAIR, ROUTER, ONE, 3n * PLS_ONE, ROUTER),
      ],
      flow: { handedBack: [{ from: ROUTER, amount: 3n * PLS_ONE }] },
    });

    const [lp, coin] = rolesOf(direct);
    const [, routedCoin, other] = rolesOf(routed);

    assert.deepEqual(
      [lp.kind, lp.type, lp.trade, lp.from, lp.to],
      [
        "returnLp",
        "return-lp-token",
        "returningLiquidityProviderToken",
        WALLET,
        PAIR,
      ],
    );
    assert.deepEqual(
      [coin.kind, coin.type, coin.from, coin.to],
      ["remove", "remove-liquidity", PAIR, WALLET],
    );
    assert.equal(
      coin.text,
      `Withdrawal from the V2 pool ${PAIR}, for the LP token the wallet handed back. A V2 pool pays its fees within the coins it pays out, so all of it is Remove Liquidity.`,
    );
    assert.equal(
      routedCoin.text,
      `Withdrawal from the V2 pool ${PAIR}, paid through ${ROUTER}, for the LP token the wallet handed back. A V2 pool pays its fees within the coins it pays out, so all of it is Remove Liquidity. The wallet also received 3 PLS from the pool, through ${ROUTER}, which moved without a log, so this file holds no row for it.`,
    );
    assert.equal(other, null);
  });

  it("books a farm's deposit as a Staking Deposit into its pool, and the rewards it paid as the object of farms and staking pools books the farm's call: Income, or Created Property, booked as Staking Withdrawal", () => {
    const [reward, stake] = rolesOf(historyOf(STAKE));
    const created = new Map([
      [FARM, new Map([[DEPOSIT_CALL, "createdProperty"]])],
    ]);
    const [property] = rolesOf(historyOf(STAKE), created);

    assert.deepEqual(
      [stake.kind, stake.type, stake.trade, stake.from, stake.to],
      ["stake", "staking-deposit", "stakingDeposit", WALLET, FARM],
    );
    assert.equal(
      stake.text,
      `Staking deposit into the farm ${FARM}, its pool 24.`,
    );
    assert.deepEqual(
      [reward.kind, reward.type, reward.from, reward.to, reward.text],
      [
        "income",
        "income",
        FARM,
        WALLET,
        `Income: rewards the farm ${FARM} paid the wallet in its call ${DEPOSIT_CALL}, which farms-and-staking-pools books as Income.`,
      ],
    );
    assert.deepEqual(
      [
        property.kind,
        property.type,
        property.trade,
        property.label,
        property.text,
      ],
      [
        "createdProperty",
        "staking-withdrawal",
        "stakingWithdrawal",
        "Staking Withdrawal",
        `Created Property: rewards the farm ${FARM} paid the wallet in its call ${DEPOSIT_CALL}, which farms-and-staking-pools books as Created Property, booked as Staking Withdrawal.`,
      ],
    );
  });

  it("books the PLS a farm handed back in a call the object of farms and staking pools books by its leg, with no note of PLS the file holds no row for, and notes the PLS when it has no leg", () => {
    const flow = { handedBack: [{ from: FARM, amount: 2n * PLS_ONE }] };
    const plsLeg = gapLeg({
      logIndex: 9,
      token: "PLS",
      symbol: "PLS",
      decimals: 18,
      amount: 2n * PLS_ONE,
      counterparty: FARM,
    });
    const income = (note) =>
      `Income: rewards the farm ${FARM} paid the wallet in its call ${DEPOSIT_CALL}, which farms-and-staking-pools books as Income.${note}`;

    const [noted] = rolesOf(historyOf({ ...STAKE, flow }));
    const [reward, , coin] = rolesOf(
      historyOf({ ...STAKE, legs: [...STAKE.legs, plsLeg], flow }),
    );

    assert.equal(
      noted.text,
      income(
        " The wallet also received 2 PLS from it, which moved without a log, so this file holds no row for it.",
      ),
    );
    assert.equal(reward.text, income(""));
    assert.deepEqual(
      [coin.kind, coin.from, coin.to, coin.text],
      ["income", FARM, WALLET, income("")],
    );
  });

  it("asks about the rewards of a farm's call the object of farms and staking pools does not book, naming the farm and the call", () => {
    const unbooked = new Map([[FARM, new Map([[WITHDRAW_CALL, "income"]])]]);

    const [reward, stake] = rolesOf(historyOf(STAKE), unbooked);
    const [none] = rolesOf(historyOf({ ...STAKE, selector: null }), unbooked);

    assert.deepEqual(reward, {
      kind: "question",
      question: `rewards the farm ${FARM} paid in its call ${DEPOSIT_CALL}, which farms-and-staking-pools does not list: the owner's log journal says whether they are Income or Created Property`,
      call: { contract: FARM, selector: DEPOSIT_CALL },
    });
    assert.equal(stake.kind, "stake");
    assert.equal(
      none.question,
      `rewards the farm ${FARM} paid in its call with no data, which farms-and-staking-pools does not list: the owner's log journal says whether they are Income or Created Property`,
    );
  });

  it("tells a farm's withdrawal from its rewards of the same token by the amount its Withdraw states, and names an emergency withdrawal", () => {
    const withdrawn = historyOf({
      to: FARM,
      selector: WITHDRAW_CALL,
      legs: [
        gapLeg({ amount: 5n * ONE, counterparty: FARM }),
        gapLeg({ logIndex: 1, amount: 10n * ONE, counterparty: FARM }),
      ],
      logs: [
        transferLog(TKN, FARM, WALLET, 5n * ONE),
        transferLog(TKN, FARM, WALLET, 10n * ONE),
        farmLog("Withdraw", WALLET, 3, 10n * ONE),
      ],
    });
    const emergency = historyOf({
      to: FARM,
      legs: [gapLeg({ amount: 10n * ONE, counterparty: FARM })],
      logs: [
        transferLog(TKN, FARM, WALLET, 10n * ONE),
        farmLog("EmergencyWithdraw", WALLET, 3, 10n * ONE),
      ],
    });

    const [reward, unstake] = rolesOf(withdrawn);
    const [hurried] = rolesOf(emergency);

    assert.deepEqual(
      [reward.kind, unstake.kind, unstake.type, unstake.trade],
      ["createdProperty", "unstake", "staking-withdrawal", "stakingWithdrawal"],
    );
    assert.equal(
      unstake.text,
      `Staking withdrawal from the farm ${FARM}, its pool 3.`,
    );
    assert.equal(
      hurried.text,
      `Staking withdrawal from the farm ${FARM}, its pool 3, by an emergency withdrawal, which pays no rewards.`,
    );
  });

  it("asks about every leg in from a farm when no leg holds the amount its Withdraw states", () => {
    const history = historyOf({
      to: FARM,
      legs: [
        gapLeg({ amount: 9n * ONE, counterparty: FARM }),
        rewardLeg({ logIndex: 1 }),
      ],
      logs: [
        transferLog(TKN, FARM, WALLET, 9n * ONE),
        transferLog(REWARD, FARM, WALLET, ONE),
        farmLog("Withdraw", WALLET, 3, 10n * ONE),
      ],
    });

    const question = `the farm ${FARM} logged a withdrawal of ${10n * ONE} of its token's smallest units from its pool 3 that no leg in holds, so the sweep cannot tell the withdrawal from the rewards`;
    assert.deepEqual(rolesOf(history), [
      { kind: "question", question },
      { kind: "question", question },
    ]);
  });

  it("gives no role to legs of a transaction the wallet did not send, of a farm's events in a transaction sent to another contract, or of a pool that logged no Sync", () => {
    const notSent = { ...historyOf(STAKE), sent: [], own: [] };
    const elsewhere = historyOf({ ...STAKE, to: ROUTER });
    const unsynced = historyOf({
      ...DEPOSIT,
      logs: DEPOSIT.logs.filter((log) => log.topics.length !== 1),
    });

    assert.deepEqual(rolesOf(notSent), [null, null]);
    assert.deepEqual(rolesOf(elsewhere), [null, null]);
    assert.deepEqual(rolesOf(unsynced), [null, null, null]);
  });
});

describe("the gap rules, given the roles of legs in V2 pools and farms", () => {
  it("books a farm's deposit that paid rewards as a Staking Deposit and Income, not as a swap of the LP token for the reward", () => {
    const history = historyOf(STAKE);

    const { rows, questions } = runGaps({
      legs: history.legs,
      txs: [sentBy(0, { to: FARM, selector: DEPOSIT_CALL })],
      roles: poolRoles(history, WALLET, BOOKED),
    });
    const unbooked = runGaps({
      legs: history.legs,
      txs: [sentBy(0, { to: FARM, selector: DEPOSIT_CALL })],
      roles: poolRoles(history, WALLET, new Map()),
    });

    assert.deepEqual(questions, []);
    assert.deepEqual(rows.map(brief), [
      ["income", "RWD", (3n * ONE) / 2n, FARM, WALLET, REWARD],
      ["staking-deposit", "9mm-LP", 7n * ONE, WALLET, FARM, PAIR],
    ]);
    const lead = `Staking deposit into the farm ${FARM}, its pool 24. `;
    assert.equal(rows[1].description.slice(0, lead.length), lead);
    assert.deepEqual(unbooked.rows.map(brief), [
      ["staking-deposit", "9mm-LP", 7n * ONE, WALLET, FARM, PAIR],
    ]);
    assert.deepEqual(
      unbooked.questions.map((one) => one.reason),
      [
        `rewards the farm ${FARM} paid in its call ${DEPOSIT_CALL}, which farms-and-staking-pools does not list: the owner's log journal says whether they are Income or Created Property`,
      ],
    );
  });

  it("books a V2 deposit's coins and LP token, with the gas on the first row", () => {
    const history = historyOf(DEPOSIT);

    const { rows, questions } = runGaps({
      legs: history.legs,
      txs: [sentBy(0)],
      roles: poolRoles(history, WALLET, BOOKED),
    });

    assert.deepEqual(questions, []);
    assert.deepEqual(rows.map(brief), [
      ["add-liquidity", "TKN", 2n * ONE, WALLET, PAIR, TKN],
      ["add-liquidity", "HEX", 3n * ONE, WALLET, PAIR, HEX],
      ["receive-lp-token", "9mm-LP", 7n * ONE, PAIR, WALLET, PAIR],
    ]);
    assert.equal(rows[0].feeAmount.raw, 300n);
    assert.equal(rows[1].feeAmount, undefined);
  });

  it("makes a farm's withdrawal and its rewards of one token two rows, the rewards Created Property, and a question of each leg it cannot tell apart", () => {
    const history = historyOf({
      to: FARM,
      selector: WITHDRAW_CALL,
      legs: [
        gapLeg({ amount: 5n * ONE, counterparty: FARM }),
        gapLeg({ logIndex: 1, amount: 10n * ONE, counterparty: FARM }),
      ],
      logs: [
        transferLog(TKN, FARM, WALLET, 5n * ONE),
        transferLog(TKN, FARM, WALLET, 10n * ONE),
        farmLog("Withdraw", WALLET, 3, 10n * ONE),
      ],
    });
    const unpaired = historyOf({
      to: FARM,
      legs: [gapLeg({ amount: 9n * ONE, counterparty: FARM })],
      logs: [
        transferLog(TKN, FARM, WALLET, 9n * ONE),
        farmLog("Withdraw", WALLET, 3, 10n * ONE),
      ],
    });

    const booked = runGaps({
      legs: history.legs,
      txs: [sentBy(0, { to: FARM, selector: WITHDRAW_CALL })],
      roles: poolRoles(history, WALLET, BOOKED),
    });
    const asked = runGaps({
      legs: unpaired.legs,
      txs: [sentBy(0, { to: FARM, selector: WITHDRAW_CALL })],
      roles: poolRoles(unpaired, WALLET, BOOKED),
    });

    assert.deepEqual(booked.rows.map(brief), [
      ["staking-withdrawal", "TKN", 5n * ONE, FARM, WALLET, TKN],
      ["staking-withdrawal", "TKN", 10n * ONE, FARM, WALLET, TKN],
    ]);
    const lead = `Created Property: rewards the farm ${FARM} paid the wallet in its call ${WITHDRAW_CALL}, which farms-and-staking-pools books as Created Property, booked as Staking Withdrawal. `;
    assert.equal(booked.rows[0].description.slice(0, lead.length), lead);
    assert.deepEqual(asked.rows, []);
    assert.deepEqual(
      asked.questions.map((one) => one.reason),
      [
        `the farm ${FARM} logged a withdrawal of ${10n * ONE} of its token's smallest units from its pool 3 that no leg in holds, so the sweep cannot tell the withdrawal from the rewards`,
      ],
    );
  });
});
