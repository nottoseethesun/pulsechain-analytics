/**
 * Tests for the Summ sweep's yields, of staking pools, farms and mints:
 * the roles a call the object of farms and staking pools books gives the
 * wallet's legs (`summ-sweep/pool-roles.js`), the rows and questions the
 * gap rules make of them, and of a call the object does not book
 * (`summ-sweep/gap-rules.js`), and the errors of such calls
 * (`summ-sweep/farms-and-staking-pools.js`).
 * @module test/summ-sweep-yields.test
 *
 * The made-up staking pool, farm, selectors and histories come from
 * `helpers/pool-logs.js`, and the legs and transactions from
 * `helpers/summ-gaps.js`.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  callErrors,
  errorLines,
} from "../summ-sweep/farms-and-staking-pools.js";
import { paymentKey } from "../summ-sweep/deposits.js";
import { poolRoles, shortfallProblems } from "../summ-sweep/pool-roles.js";
import {
  DEPOSIT_CALL,
  END_CALL,
  FARM,
  STAKER,
  WITHDRAW_CALL,
  farmLog,
  historyOf,
  rolesOf,
  transferLog,
} from "./helpers/pool-logs.js";
import {
  HEX,
  ONE,
  WALLET,
  ZERO,
  brief,
  gapLeg,
  hashOf,
  runGaps,
  TKN,
  sentBy,
} from "./helpers/summ-gaps.js";

describe("callErrors", () => {
  it("lists each call that paid the wallet what the object of farms and staking pools does not book once, as an error, with its transactions by time, from the roles and the questions alike, the calls by the time of their first", () => {
    const asked = (selector) => ({
      kind: "question",
      question: "?",
      call: { contract: FARM, selector },
    });
    const at = (n, timestamp) => ({ hash: hashOf(n), timestamp });
    const roles = new Map([
      [hashOf(2), new Map([[at(2, 30), asked(DEPOSIT_CALL)]])],
      [
        hashOf(1),
        new Map([
          [at(1, 20), asked(WITHDRAW_CALL)],
          [at(1, 20), asked(WITHDRAW_CALL)],
        ]),
      ],
      [
        hashOf(3),
        new Map([
          [at(3, 10), asked(DEPOSIT_CALL)],
          [at(3, 10), { kind: "income" }],
          [at(3, 10), { kind: "question", question: "?" }],
        ]),
      ],
    ]);
    const questions = [
      {
        hash: hashOf(4),
        timestamp: 5,
        call: { contract: STAKER, selector: null },
      },
      {
        hash: hashOf(3),
        timestamp: 10,
        call: { contract: FARM, selector: DEPOSIT_CALL },
      },
      { hash: hashOf(5), timestamp: 40 },
    ];
    const error = (contract, selector, hashes) => ({
      message: `the call ${selector ?? "with no data"} of ${contract} is not in farms-and-staking-pools, so what it paid the wallet is not booked: the owner's log journal says whether it is Income or Created Property`,
      contract,
      selector,
      hashes,
    });

    assert.deepEqual(callErrors(roles, questions), [
      error(STAKER, null, [hashOf(4)]),
      error(FARM, DEPOSIT_CALL, [hashOf(3), hashOf(2)]),
      error(FARM, WITHDRAW_CALL, [hashOf(1)]),
    ]);
    assert.deepEqual(callErrors(new Map(), []), []);
  });

  it("gives the lines of an error's warning: what is wrong, then each transaction's hash, by time", () => {
    const [error] = callErrors(new Map(), [
      {
        hash: hashOf(2),
        timestamp: 20,
        call: { contract: STAKER, selector: END_CALL },
      },
      {
        hash: hashOf(1),
        timestamp: 10,
        call: { contract: STAKER, selector: END_CALL },
      },
    ]);

    assert.deepEqual(errorLines(error), [
      `Warning: the call ${END_CALL} of ${STAKER} is not in farms-and-staking-pools, so what it paid the wallet is not booked: the owner's log journal says whether it is Income or Created Property. Its transactions, by time:`,
      hashOf(1),
      hashOf(2),
    ]);
  });
});

describe("poolRoles, given a call the object of farms and staking pools books", () => {
  const ended = () =>
    gapLeg({ token: HEX, amount: 5n * ONE, counterparty: ZERO });
  const staked = () =>
    gapLeg({ direction: "out", amount: 2n * ONE, counterparty: STAKER });
  const booked = (booking) =>
    new Map([[STAKER, new Map([[END_CALL, booking]])]]);
  const call = `the call ${END_CALL} of ${STAKER}`;

  it("books each token the call paid the wallet as the object books the call, Income, or Created Property, booked as Staking Withdrawal, and each token it sent as a Staking Deposit", () => {
    const history = historyOf({
      legs: [ended(), staked()],
      logs: [],
      to: STAKER,
      selector: END_CALL,
    });

    const [created, stake] = rolesOf(history, booked("createdProperty"));
    const [income] = rolesOf(history, booked("income"));

    assert.deepEqual(
      [created.kind, created.type, created.trade, created.from, created.to],
      [
        "createdProperty",
        "staking-withdrawal",
        "stakingWithdrawal",
        ZERO,
        WALLET,
      ],
    );
    assert.equal(
      created.text,
      `Created Property: paid in ${call}, which farms-and-staking-pools books as Created Property, booked as Staking Withdrawal.`,
    );
    assert.deepEqual(
      [income.kind, income.type, income.trade, income.from, income.to],
      ["income", "income", "income", ZERO, WALLET],
    );
    assert.equal(
      income.text,
      `Income: paid in ${call}, which farms-and-staking-pools books as Income.`,
    );
    assert.deepEqual(
      [stake.kind, stake.type, stake.from, stake.to],
      ["stake", "staking-deposit", WALLET, STAKER],
    );
    assert.equal(
      stake.text,
      `Staking deposit, sent in ${call}, which farms-and-staking-pools books.`,
    );
  });

  it("gives no role in a call the object does not book, in another call of the same contract, or in a transaction with no receipt", () => {
    const history = historyOf({
      legs: [ended()],
      logs: [],
      to: STAKER,
      selector: END_CALL,
    });
    const other = new Map([[STAKER, new Map([["0x12345678", "income"]])]]);

    assert.deepEqual(rolesOf(history, new Map()), [null]);
    assert.deepEqual(rolesOf(history, other), [null]);
    assert.deepEqual(
      rolesOf({ ...history, receipts: new Map() }, booked("income")).map(
        (one) => one?.kind,
      ),
      ["income"],
    );
  });
});

describe("poolRoles, given a farm's call the object books as Income, and the count of what the owner's wallets put into the farm", () => {
  /**
   * The role of the one leg a farm's call paid the wallet, by a count of
   * the deposits.
   *
   * @param {object} paid - `selector`, the call's; `leg`; `logs`, the
   *   receipt's; and `back`, what the count hands back of the payment
   * @returns {object} The leg's role
   */
  const roleOf = ({ selector, leg, logs, back }) => {
    const history = historyOf({ to: FARM, selector, legs: [leg], logs });
    const bookings = new Map([[FARM, new Map([[selector, "income"]])]]);
    const handedBack = new Map([
      [paymentKey(hashOf(0), FARM, leg.token), back],
    ]);
    return poolRoles(history, WALLET, bookings, handedBack)
      .get(hashOf(0))
      .get(leg);
  };

  it("books a farm's rewards of a token the owner's wallets put into the farm as a Staking Withdrawal, up to what the count hands back, and only the rest as Income", () => {
    const harvest = (back) => {
      const leg = gapLeg({ token: HEX, amount: 10n * ONE, counterparty: FARM });
      return roleOf({
        selector: DEPOSIT_CALL,
        leg,
        logs: [
          farmLog("Deposit", WALLET, 0, 0n),
          transferLog(HEX, FARM, WALLET, 10n * ONE),
        ],
        back,
      });
    };

    const [all, part, none] = [10n * ONE, 4n * ONE, 0n].map(harvest);

    assert.deepEqual(
      [all.kind, part.kind, part.split.principal, part.split.fee, none.kind],
      ["unstake", "split", 4n * ONE, 6n * ONE, "income"],
    );
    assert.equal(
      none.text,
      `Income: rewards the farm ${FARM} paid the wallet in its call ${DEPOSIT_CALL}, which farms-and-staking-pools books as Income.`,
    );
  });

  it("books a farm's withdrawal by the count too, as the farm's Withdraw states it when the count hands all of it back, and warns when the count hands back less", () => {
    const withdrawn = (back) =>
      roleOf({
        selector: WITHDRAW_CALL,
        leg: gapLeg({ token: TKN, amount: 10n * ONE, counterparty: FARM }),
        logs: [
          transferLog(TKN, FARM, WALLET, 10n * ONE),
          farmLog("Withdraw", WALLET, 3, 10n * ONE),
        ],
        back,
      });

    const [whole, short] = [10n * ONE, 6n * ONE].map(withdrawn);

    assert.deepEqual(
      [whole.kind, whole.text, whole.shortfall],
      [
        "unstake",
        `Staking withdrawal from the farm ${FARM}, its pool 3.`,
        undefined,
      ],
    );
    assert.deepEqual(
      [short.kind, short.split.principal, short.split.fee],
      ["split", 6n * ONE, 4n * ONE],
    );
    assert.deepEqual(
      shortfallProblems(new Map([[hashOf(0), new Map([[{}, short]])]])),
      [
        {
          hash: hashOf(0),
          problem: `the farm ${FARM} logged a withdrawal of ${10n * ONE} of its token's smallest units from its pool 3, of which the count of what the owner's wallets put into the farm hands back ${6n * ONE}, so the rest is booked as Income, as what they put in comes back first: what came back before counts first, and a stake that a router, or a wallet outside the owner's settings, put in is not counted`,
        },
      ],
    );
  });

  it("hands the count back to the leg of the farm's withdrawal before the rewards of the same token that the farm paid first, so the rewards are Income and nothing is reported", () => {
    const reward = gapLeg({ token: TKN, amount: 2n * ONE, counterparty: FARM });
    const stake = gapLeg({
      logIndex: 1,
      token: TKN,
      amount: 10n * ONE,
      counterparty: FARM,
    });
    const history = historyOf({
      to: FARM,
      selector: WITHDRAW_CALL,
      legs: [reward, stake],
      logs: [
        transferLog(TKN, FARM, WALLET, 2n * ONE),
        transferLog(TKN, FARM, WALLET, 10n * ONE),
        farmLog("Withdraw", WALLET, 3, 10n * ONE),
      ],
    });
    const bookings = new Map([[FARM, new Map([[WITHDRAW_CALL, "income"]])]]);
    const handedBack = new Map([[paymentKey(hashOf(0), FARM, TKN), 10n * ONE]]);

    const roles = poolRoles(history, WALLET, bookings, handedBack);

    assert.deepEqual(
      [reward, stake].map((leg) => roles.get(hashOf(0)).get(leg).kind),
      ["income", "unstake"],
    );
    assert.deepEqual(shortfallProblems(roles), []);
  });
});

describe("the gap rules, given a call of a staking pool, a farm or a mint", () => {
  const ended = gapLeg({ token: HEX, amount: 5n * ONE, counterparty: ZERO });
  const staked = gapLeg({
    direction: "out",
    amount: 2n * ONE,
    counterparty: STAKER,
  });
  const history = historyOf({
    legs: [ended, staked],
    logs: [],
    to: STAKER,
    selector: END_CALL,
  });
  const txs = [sentBy(0, { to: STAKER, selector: END_CALL })];

  it("books what a call the object books paid the wallet as the object books it, and what it sent as a Staking Deposit, not as a swap of one token for the other", () => {
    const booked = (booking) =>
      runGaps({
        legs: history.legs,
        txs,
        roles: poolRoles(
          history,
          WALLET,
          new Map([[STAKER, new Map([[END_CALL, booking]])]]),
        ),
      });

    const created = booked("createdProperty");
    const income = booked("income");

    assert.deepEqual(created.questions, []);
    assert.deepEqual(created.rows.map(brief), [
      ["staking-withdrawal", "HEX", 5n * ONE, ZERO, WALLET, HEX],
      ["staking-deposit", "TKN", 2n * ONE, WALLET, STAKER, TKN],
    ]);
    assert.deepEqual(
      income.rows.map((one) => one.type),
      ["income", "staking-deposit"],
    );
  });

  it("asks about a token the wallet received in a call the object does not book, naming the call, and books a token on the list of income tokens as Income only in a transaction the wallet did not send", () => {
    const owner = { incomeTokens: [HEX] };

    const sent = runGaps({ legs: [ended], txs, owner });
    const unsent = runGaps({ legs: [ended], owner });

    assert.deepEqual(sent.rows, []);
    assert.deepEqual(
      sent.questions.map((one) => [one.reason, one.call]),
      [
        [
          `the wallet received it in the call ${END_CALL} of ${STAKER}, which farms-and-staking-pools does not list: the owner's log journal says whether it is Income or Created Property`,
          { contract: STAKER, selector: END_CALL },
        ],
      ],
    );
    assert.deepEqual(unsent.questions, []);
    assert.deepEqual(unsent.rows.map(brief), [
      ["income", "HEX", 5n * ONE, ZERO, WALLET, HEX],
    ]);
  });
});
