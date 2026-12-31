/**
 * What each of the wallet's legs did in a V2 pool, a farm, or a call of a
 * staking pool, a farm or a mint that the owner's log journal books: the
 * role the sweep books it by, and checks Summ's category of it by.
 * @module summ-sweep/pool-roles
 *
 * What: the owner books a V2 pool's deposit and withdrawal, a farm's, and
 * a yield's, as Summ's categories of them name them (`BOOKINGS`), as the
 * owner's log journal and answers give them:
 *
 * - **A deposit into a V2 pool**: each coin sent to the pool is Add
 *   Liquidity, and the LP token the pool mints to the wallet is Receive LP
 *   Token.
 * - **A withdrawal from a V2 pool**: the LP token the wallet hands back
 *   to the pool, which burns it, is Return LP Token, and each coin the
 *   pool pays out is Remove Liquidity. A V2 pool pays its fees within the
 *   coins it pays out, so none of them is split out as Income, as a 9mm V3
 *   position's fees are.
 * - **A farm**: a token sent to the farm is a Staking Deposit, the token
 *   it hands back is a Staking Withdrawal, and every other token it pays
 *   is its rewards, a yield.
 * - **A yield**, such as a farm's rewards, a stake's end or a mint off a
 *   stake, is Income, or Created Property, which the owner books as
 *   Staking Withdrawal, as of a HEX stake's end, and which is taxed only
 *   when disposed of. The owner's log journal marks which, and the object
 *   of farms and staking pools holds its marks, by the contract and the
 *   call that paid the yield (`summ-sweep/farms-and-staking-pools.js`).
 *   A token sent in such a call is a Staking Deposit.
 *
 * `poolRoles` gives each leg its role, of the transactions the wallet sent
 * whose receipts hold a V2 pool's events or a farm's naming the wallet
 * (`summ-sweep/pool-events.js`), or whose call the object books.
 *
 * How: a pool's legs are known by its events and the wallet's legs
 * together. A pool that logged a Mint and minted its LP token to the
 * wallet, from the zero address, took a deposit of the wallet's: that LP
 * leg is Receive LP Token, and each of the wallet's legs out to the pool
 * is Add Liquidity. A pool that logged a Burn, to which the wallet sent
 * its LP token, took a withdrawal: that LP leg is Return LP Token, and
 * each of the wallet's legs in from the pool is Remove Liquidity, and so
 * is each from the Burn's receiver, a router that passes the coins on, of
 * a token the pool paid it. The PLS a router wraps into the pool's WPLS,
 * or unwraps from it and pays the wallet, moves without a log, so the
 * rows of the deposit or the withdrawal give its amount in their
 * descriptions, and the csv holds no row for it. A farm's legs are those
 * of a transaction the wallet sent to the farm, which logged an event of
 * its own naming the wallet: each leg out to the farm is a Staking
 * Deposit, when the farm logged a Deposit of more than 0. A Withdraw or an
 * EmergencyWithdraw states the amount handed back, so the leg in from the
 * farm of that amount is a Staking Withdrawal; every other leg in from the
 * farm is its rewards, booked as the object books the farm's call, the
 * selector of the function the wallet's transaction called: a call it
 * does not list makes each reward a question, and the call an error
 * (`callErrors`). When no leg in holds a
 * withdrawal's amount, as when a farm keeps a fee of it, the withdrawal
 * cannot be told from the rewards, so each leg in from the farm is a
 * question. But a farm's call that the object books as Income is booked by
 * the count of the owner's deposits, as such a call's legs are, below, so
 * none of its legs is a question: a leg that holds a withdrawal, all of
 * which the count hands back, is a Staking Withdrawal from the farm's
 * pool, and one of which the count hands back less carries a problem that
 * says so (`shortfallProblems`), since a stake that a router, or a wallet
 * outside the owner's settings, put in is not counted. In a transaction
 * whose call the object books, each leg of a
 * token or of PLS that neither a pool nor a farm gave a role is the
 * call's: a leg out is a Staking Deposit, and a leg in is booked as the
 * object books the call. Of a leg in that the contract called paid, in a
 * call booked as Income, the part that hands back what the owner's wallets
 * put into the contract comes first (`summ-sweep/deposits.js`): all of it
 * is a Staking Withdrawal, none of it leaves the leg Income, and a leg of
 * both is split, its part handed back a Staking Withdrawal and the rest
 * Income (`summ-sweep/splits.js`). A leg of an NFT, and any leg none of
 * these fits, gets no role, and goes to the sweep's other rules.
 *
 * Fit: `summ-sweep/gap-rules.js` books the legs Summ lacks by their roles,
 * and `summ-sweep/categories.js` checks the category of each leg Summ
 * holds against its role's.
 */

import { getAddress, ZeroAddress } from "ethers";
import { sameAddress } from "../wallet-history/sent.js";
import { decimalText } from "./amounts.js";
import { groupBy } from "./group-by.js";
import { paymentKey } from "./deposits.js";
import { poolEvents } from "./pool-events.js";
import { PLS, PLS_DECIMALS } from "./rows.js";

/** The zero address: the sender of a mint. */
const ZERO = ZeroAddress;

/**
 * How each role is booked: `type`, its type in the csv; `trade`, Summ's
 * category of it, as Summ's connector sets a leg's with
 * `edit_transaction`; `label`, its name in Summ's app; and
 * `accepts`, the categories Summ's rows may hold it in: its own, or that
 * of the group Summ makes of a deposit's or a withdrawal's legs.
 */
export const BOOKINGS = Object.freeze({
  add: Object.freeze({
    type: "add-liquidity",
    trade: "addLiquidity",
    label: "Add Liquidity",
    accepts: Object.freeze(["addLiquidity", "provide-liquidity-trade"]),
  }),
  receiveLp: Object.freeze({
    type: "receive-lp-token",
    trade: "receivingLiquidityProviderToken",
    label: "Receive LP Token",
    accepts: Object.freeze([
      "receivingLiquidityProviderToken",
      "provide-liquidity-trade",
    ]),
  }),
  returnLp: Object.freeze({
    type: "return-lp-token",
    trade: "returningLiquidityProviderToken",
    label: "Return LP Token",
    accepts: Object.freeze([
      "returningLiquidityProviderToken",
      "remove-liquidity-trade",
    ]),
  }),
  remove: Object.freeze({
    type: "remove-liquidity",
    trade: "removeLiquidity",
    label: "Remove Liquidity",
    accepts: Object.freeze(["removeLiquidity", "remove-liquidity-trade"]),
  }),
  stake: Object.freeze({
    type: "staking-deposit",
    trade: "stakingDeposit",
    label: "Staking Deposit",
    accepts: Object.freeze(["stakingDeposit", "stake-deposit-group"]),
  }),
  unstake: Object.freeze({
    type: "staking-withdrawal",
    trade: "stakingWithdrawal",
    label: "Staking Withdrawal",
    accepts: Object.freeze(["stakingWithdrawal", "stake-withdrawal-group"]),
  }),
  income: Object.freeze({
    type: "income",
    trade: "income",
    label: "Income",
    accepts: Object.freeze(["income"]),
  }),
  createdProperty: Object.freeze({
    type: "staking-withdrawal",
    trade: "stakingWithdrawal",
    label: "Staking Withdrawal",
    accepts: Object.freeze(["stakingWithdrawal", "stake-withdrawal-group"]),
  }),
});

/**
 * A role, with its booking.
 *
 * @param {string} kind - Its key in `BOOKINGS`
 * @param {string} from - The row's sender
 * @param {string} to - The row's receiver
 * @param {string} text - Its description
 * @returns {object} The role
 */
function role(kind, from, to, text) {
  return { kind, ...BOOKINGS[kind], from, to, text };
}

/**
 * The note of PLS that moved without a log, for a role's description.
 *
 * @param {bigint} amount - The PLS, in wei
 * @param {string} verb - What the wallet did with it, such as `paid
 *   0x…`
 * @param {string} rest - What follows the amount, such as ` for the pool`
 * @returns {string} The note, or the empty text when the amount is 0
 */
function plsNote(amount, verb, rest) {
  if (amount <= 0n) return "";
  return ` The wallet also ${verb} ${decimalText(amount, PLS_DECIMALS)} ${PLS}${rest}, which moved without a log, so this file holds no row for it.`;
}

/**
 * The PLS one address handed the wallet back in a transaction.
 *
 * @param {object|undefined} flow - The transaction's PLS
 * @param {string} from - The address
 * @returns {bigint} The PLS, in wei
 */
function handedBackBy(flow, from) {
  return (flow?.handedBack ?? [])
    .filter((one) => sameAddress(one.from, from))
    .reduce((sum, one) => sum + one.amount, 0n);
}

/**
 * The roles of a transaction's legs in V2 pools.
 *
 * @param {object[]} legs - The transaction's legs, NFTs left out
 * @param {object[]} pairs - The pools' events, from `poolEvents`
 * @param {object} context - `wallet`; `sentTo`, the transaction's
 *   receiver; and `flow`, its PLS
 * @returns {Map<object, object>} Each leg's role
 */
function pairRoles(legs, pairs, context) {
  const { wallet, sentTo, flow } = context;
  const has = (test) => legs.some(test);
  const minted = new Set(
    pairs
      .filter((one) => one.event === "Mint")
      .map((one) => one.pool)
      .filter((pool) =>
        has(
          (leg) =>
            leg.token === pool &&
            leg.direction === "in" &&
            leg.counterparty === ZERO,
        ),
      ),
  );
  const burns = pairs.filter(
    (one) =>
      one.event === "Burn" &&
      has(
        (leg) =>
          leg.token === one.pool &&
          leg.direction === "out" &&
          leg.counterparty === one.pool,
      ),
  );
  const paidIn =
    (flow?.sent ?? 0n) - (sentTo === null ? 0n : handedBackBy(flow, sentTo));
  const addNote = plsNote(paidIn, `paid ${sentTo}`, " for the pool");
  const roles = new Map();
  for (const leg of legs) {
    const found = pairRole(leg, { minted, burns, wallet, flow, addNote });
    if (found !== undefined && found !== null) roles.set(leg, found);
  }
  return roles;
}

/**
 * The role of one leg in a V2 pool's deposit or withdrawal.
 *
 * @param {object} leg - The leg
 * @param {object} pools - `minted`, the pools that minted the wallet LP
 *   tokens; `burns`, the Burns of the pools the wallet handed LP tokens
 *   back to; `wallet`; `flow`, the transaction's PLS; and `addNote`, the
 *   note of the PLS paid for a deposit
 * @returns {object|undefined} Its role; `undefined` when it has none
 */
function pairRole(leg, pools) {
  const { minted, burns, wallet, flow, addNote } = pools;
  if (leg.direction === "in" && leg.counterparty === ZERO) {
    if (!minted.has(leg.token)) return undefined;
    return role(
      "receiveLp",
      leg.token,
      wallet,
      `The LP token of the V2 pool ${leg.token}, which the pool minted to the wallet for its deposit.${addNote}`,
    );
  }
  if (leg.direction === "out") {
    if (burns.some((one) => one.pool === leg.token))
      return leg.counterparty === leg.token
        ? role(
            "returnLp",
            wallet,
            leg.token,
            `The LP token of the V2 pool ${leg.token}, which the wallet handed back to the pool, which burned it, for its withdrawal.${removeNote(burns, flow, wallet)}`,
          )
        : undefined;
    if (!minted.has(leg.counterparty)) return undefined;
    return role(
      "add",
      wallet,
      leg.counterparty,
      `Deposit into the V2 pool ${leg.counterparty}, which minted the wallet its LP token for it.${addNote}`,
    );
  }
  const burn = burns.find(
    (one) =>
      leg.counterparty === one.pool ||
      (leg.counterparty === one.to &&
        one.to !== wallet &&
        one.paid.has(leg.token)),
  );
  if (burn === undefined || burn === null) return undefined;
  const through =
    leg.counterparty === burn.pool ? "" : `, paid through ${burn.to}`;
  return role(
    "remove",
    leg.counterparty,
    wallet,
    `Withdrawal from the V2 pool ${burn.pool}${through}, for the LP token the wallet handed back. A V2 pool pays its fees within the coins it pays out, so all of it is Remove Liquidity.${removeNote(burns, flow, wallet)}`,
  );
}

/**
 * The note of the PLS the receivers of a transaction's Burns, routers
 * that unwrap the pools' WPLS, handed the wallet.
 *
 * @param {object[]} burns - The Burns
 * @param {object|undefined} flow - The transaction's PLS
 * @param {string} wallet - The wallet
 * @returns {string} The note, or the empty text when they handed it none
 */
function removeNote(burns, flow, wallet) {
  const routers = [
    ...new Set(burns.map((one) => one.to).filter((to) => to !== wallet)),
  ];
  const paid = routers.reduce((sum, to) => sum + handedBackBy(flow, to), 0n);
  return plsNote(
    paid,
    "received",
    ` from the pool, through ${routers.join(" and ")}`,
  );
}

/**
 * The text of the farm's pools that a role names.
 *
 * @param {string[]} pids - The pools' ids
 * @returns {string} Such as `its pool 24`
 */
function poolsText(pids) {
  const unique = [...new Set(pids)];
  return unique.length === 1
    ? `its pool ${unique[0]}`
    : `its pools ${unique.join(" and ")}`;
}

/**
 * The role of a farm's rewards: the booking the object of farms and
 * staking pools gives the call that paid them, or a question, with the
 * call, when it does not list it.
 *
 * @param {object} paid - `farm`; `selector`, the call's; `bookings`, the
 *   object's bookings of calls; `wallet`; and `note`, the note of any PLS
 *   the farm paid
 * @returns {object} The role
 */
function rewardRole({ farm, selector, bookings, wallet, note }) {
  const booking = bookings.get(farm)?.get(selector);
  if (booking === "income")
    return role(
      "income",
      farm,
      wallet,
      `Income: rewards the farm ${farm} paid the wallet in its call ${selector}, which farms-and-staking-pools books as Income.${note}`,
    );
  if (booking === "createdProperty")
    return role(
      "createdProperty",
      farm,
      wallet,
      `Created Property: rewards the farm ${farm} paid the wallet in its call ${selector}, which farms-and-staking-pools books as Created Property, booked as Staking Withdrawal.${note}`,
    );
  return {
    kind: "question",
    question: `rewards the farm ${farm} paid in its call ${selector ?? "with no data"}, which farms-and-staking-pools does not list: the owner's log journal says whether they are Income or Created Property`,
    call: { contract: farm, selector },
  };
}

/**
 * The farm's withdrawals that the wallet's legs in from it hold: each
 * Withdraw or EmergencyWithdraw of more than 0, in order, paired with the
 * first leg of its amount not yet paired, and those no leg holds.
 *
 * @param {object[]} ins - The legs in from the farm
 * @param {object[]} own - The farm's events naming the wallet
 * @returns {{paired: Map<object, object>, unpaired: object[]}} Each leg
 *   that holds a withdrawal, with the farm's event, and the withdrawals no
 *   leg holds
 */
function pairWithdrawals(ins, own) {
  const paired = new Map();
  const unpaired = [];
  for (const one of own) {
    const withdrawal =
      one.event === "Withdraw" || one.event === "EmergencyWithdraw";
    if (!withdrawal || one.amount <= 0n) continue;
    const leg = ins.find(
      (each) => !paired.has(each) && each.amount === one.amount,
    );
    if (leg === undefined || leg === null) unpaired.push(one);
    else paired.set(leg, one);
  }
  return { paired, unpaired };
}

/**
 * The role of a leg in from a farm that holds a withdrawal the farm
 * logged: a Staking Withdrawal from the farm's pool.
 *
 * @param {string} farm - The farm
 * @param {string} wallet - The wallet
 * @param {object} one - The farm's Withdraw or EmergencyWithdraw
 * @returns {object} The role
 */
function withdrawalRole(farm, wallet, one) {
  const emergency =
    one.event === "EmergencyWithdraw"
      ? ", by an emergency withdrawal, which pays no rewards"
      : "";
  return role(
    "unstake",
    farm,
    wallet,
    `Staking withdrawal from the farm ${farm}, its pool ${one.pid}${emergency}.`,
  );
}

/**
 * What a farm's rewards' description says of the PLS the farm handed the
 * wallet back without a leg of PLS.
 *
 * @param {object[]} ins - The legs in from the farm
 * @param {object} context - `sentTo`, the farm, and `flow`, the
 *   transaction's PLS
 * @returns {string} The note, or the empty text
 */
function farmPlsNote(ins, { sentTo, flow }) {
  if (ins.some((one) => one.token === PLS)) return "";
  return plsNote(handedBackBy(flow, sentTo), "received", " from it");
}

/**
 * The roles of the legs in from a farm, by the farm's events: a leg that
 * holds a withdrawal is a Staking Withdrawal, and every other is the
 * farm's rewards, booked as the object books the farm's call, or, when a
 * withdrawal no leg holds leaves the rewards untold, a question.
 *
 * @param {object[]} ins - The legs in from the farm
 * @param {{paired: Map<object, object>, unpaired: object[]}} withdrawals -
 *   The farm's withdrawals, from `pairWithdrawals`
 * @param {object} context - As `farmRoles` takes it
 * @returns {Map<object, object>} Each leg's role
 */
function paidByEvents(ins, { paired, unpaired }, context) {
  const { wallet, sentTo: farm } = context;
  const roles = new Map();
  for (const [leg, one] of paired)
    roles.set(leg, withdrawalRole(farm, wallet, one));
  const paid = { ...context, farm, note: farmPlsNote(ins, context) };
  for (const leg of ins.filter((one) => !paired.has(one)))
    roles.set(
      leg,
      unpaired.length > 0
        ? {
            kind: "question",
            question: `the farm ${farm} logged a withdrawal of ${unpaired.map((one) => `${one.amount} of its token's smallest units from its pool ${one.pid}`).join(" and ")} that no leg in holds, so the sweep cannot tell the withdrawal from the rewards`,
          }
        : rewardRole(paid),
    );
  return roles;
}

/**
 * The role of one leg in from a farm whose call the object books as
 * Income, by how much of it the count of the owner's deposits hands back.
 *
 * @param {object} leg - The leg
 * @param {object|undefined} withdrawal - The withdrawal the leg holds, or
 *   undefined when it holds none
 * @param {bigint} back - How much of the leg hands back the deposits
 * @param {object} context - As `farmRoles` takes it, with `note`, the
 *   note of the PLS the farm paid, from `farmPlsNote`
 * @returns {object} The role
 */
function countedRole(leg, withdrawal, back, context) {
  const { wallet, sentTo: farm, selector } = context;
  const held = withdrawal !== undefined && withdrawal !== null;
  if (held && back === leg.amount)
    return withdrawalRole(farm, wallet, withdrawal);
  if (!held && back === 0n) return rewardRole({ ...context, farm });
  return incomeRole(
    leg,
    { ...context, call: `the call ${selector} of ${farm}` },
    back,
  );
}

/**
 * The roles of the legs in from a farm whose call the object books as
 * Income, by the count of what the owner's wallets put into the farm,
 * which comes back first (the owner's rule of 2026-12-30), as a call's
 * legs are booked: a leg the count hands all of back is a Staking
 * Withdrawal, in the words of the farm's withdrawal when it holds one, a
 * leg it hands none of back is Income, and a leg of both is split. The
 * legs that hold the farm's withdrawals take the count first, then the
 * others, in the order of their logs, since a farm can pay its rewards of
 * the token staked before it hands the stake back. A leg that holds a
 * withdrawal of which the count hands back less carries a problem that
 * says so (`shortfall`), as a stake a router or another wallet put in for
 * the wallet is not counted.
 *
 * @param {object[]} ins - The legs in from the farm
 * @param {{paired: Map<object, object>}} withdrawals - The farm's
 *   withdrawals, from `pairWithdrawals`
 * @param {object} context - As `farmRoles` takes it
 * @returns {Map<object, object>} Each leg's role
 */
function paidByCount(ins, { paired }, context) {
  const roles = new Map();
  const noted = { ...context, note: farmPlsNote(ins, context) };
  // The withdrawals' legs take the count first: a farm may pay its rewards
  // of the token staked before the withdrawal
  const first = [
    ...ins.filter((leg) => paired.has(leg)),
    ...ins.filter((leg) => !paired.has(leg)),
  ];
  for (const leg of first) {
    const back = context.backOf(leg);
    const withdrawal = paired.get(leg);
    const found = countedRole(leg, withdrawal, back, noted);
    if (withdrawal === undefined || withdrawal === null || back >= leg.amount)
      roles.set(leg, found);
    else
      roles.set(leg, {
        ...found,
        shortfall: {
          hash: leg.hash,
          problem: `the farm ${context.sentTo} logged a withdrawal of ${withdrawal.amount} of its token's smallest units from its pool ${withdrawal.pid}, of which the count of what the owner's wallets put into the farm hands back ${back}, so the rest is booked as Income, as what they put in comes back first: what came back before counts first, and a stake that a router, or a wallet outside the owner's settings, put in is not counted`,
        },
      });
  }
  return roles;
}

/**
 * The roles of a transaction's legs in the farm the wallet sent it to.
 *
 * @param {object[]} legs - The transaction's legs, NFTs left out
 * @param {object[]} farms - The farms' events naming the wallet, from
 *   `poolEvents`
 * @param {object} context - `wallet`; `sentTo`, the transaction's
 *   receiver; `selector`, the selector of the function it called; `flow`,
 *   its PLS; `bookings`, the object's bookings of calls; and `backOf`, the
 *   part of a leg that hands back the owner's deposits, from
 *   `backCounter`
 * @returns {Map<object, object>} Each leg's role
 */
function farmRoles(legs, farms, context) {
  const { wallet, sentTo, selector, bookings } = context;
  const roles = new Map();
  const own = farms.filter((one) => one.farm === sentTo);
  if (own.length === 0) return roles;
  const farm = sentTo;
  const deposits = own.filter(
    (one) => one.event === "Deposit" && one.amount > 0n,
  );
  const ofFarm = legs.filter((leg) => leg.counterparty === farm);
  for (const leg of ofFarm.filter((one) => one.direction === "out")) {
    if (deposits.length === 0) continue;
    const same = deposits.filter((one) => one.amount === leg.amount);
    const pids = (same.length > 0 ? same : deposits).map((one) => one.pid);
    roles.set(
      leg,
      role(
        "stake",
        wallet,
        farm,
        `Staking deposit into the farm ${farm}, ${poolsText(pids)}.`,
      ),
    );
  }
  const ins = ofFarm.filter((one) => one.direction === "in");
  const withdrawals = pairWithdrawals(ins, own);
  const paid =
    bookings.get(farm)?.get(selector) === "income"
      ? paidByCount(ins, withdrawals, context)
      : paidByEvents(ins, withdrawals, context);
  for (const [leg, one] of paid) roles.set(leg, one);
  return roles;
}

/**
 * How much of each leg in a transaction hands back what the owner's
 * wallets put into the contract the transaction was sent to: of what the
 * count of deposits hands back of the transaction's payments of the leg's
 * token from that contract, what the legs before it did not take.
 *
 * @param {Map<string, bigint>} handedBack - What each payment handed back,
 *   by `paymentKey`, from `countDeposits` (`summ-sweep/deposits.js`)
 * @param {string|null} sentTo - The contract the transaction was sent to
 * @returns {function(object): bigint} The part of a leg that hands back
 *   the deposits, 0 for a leg from any other address
 */
function backCounter(handedBack, sentTo) {
  const left = new Map();
  return (leg) => {
    if (leg.counterparty !== sentTo) return 0n;
    const key = paymentKey(leg.hash, sentTo, leg.token);
    const owed = left.get(key) ?? handedBack.get(key) ?? 0n;
    const back = owed < leg.amount ? owed : leg.amount;
    left.set(key, owed - back);
    return back;
  };
}

/**
 * The role of a leg in that a call the object books as Income paid: by
 * how much of it hands back what the owner's wallets put into the
 * contract called.
 *
 * @param {object} leg - The leg
 * @param {object} context - `wallet`, `sentTo`, `selector` and `call`, the
 *   call's name
 * @param {bigint} back - How much of the leg hands back what was put in
 * @returns {object} The role: Income, Staking Withdrawal, or a split of
 *   both, `kind` `split` with its `split`, as `sortSplits` takes it
 */
function incomeRole(leg, context, back) {
  const { wallet, sentTo, selector, call } = context;
  if (back === 0n)
    return role(
      "income",
      leg.counterparty,
      wallet,
      `Income: paid in ${call}, which farms-and-staking-pools books as Income.`,
    );
  if (back === leg.amount)
    return role(
      "unstake",
      leg.counterparty,
      wallet,
      `Staking withdrawal: paid in ${call}, which farms-and-staking-pools books as Income, all of it handing back what the owner's wallets put into ${sentTo}, which comes back first.`,
    );
  return {
    kind: "split",
    from: leg.counterparty,
    to: wallet,
    split: {
      hash: leg.hash,
      kind: "stake",
      contract: sentTo,
      selector,
      token: leg.token,
      received: leg.amount,
      principal: back,
      fee: leg.amount - back,
      leg,
    },
  };
}

/**
 * The roles of a transaction's legs of tokens and PLS in the call the
 * object of farms and staking pools books, each leg that a pool or a farm
 * gave none: a leg out a Staking Deposit, and a leg in as the object books
 * the call, what it hands back of the owner's deposits first when the
 * object books the call as Income.
 *
 * @param {object[]} legs - The transaction's legs, NFTs left out
 * @param {Map<object, object>} taken - The roles pools and farms gave
 * @param {object} context - `wallet`; `sentTo`, the transaction's
 *   receiver; `selector`, the selector of the function it called;
 *   `bookings`, the object's bookings of calls; and `backOf`, the part of
 *   a leg that hands back the owner's deposits, from `backCounter`
 * @returns {Map<object, object>} Each leg's role; none when the object
 *   does not book the call
 */
function callRoles(legs, taken, context) {
  const { wallet, sentTo, selector, bookings, backOf } = context;
  const roles = new Map();
  const booking = bookings.get(sentTo)?.get(selector);
  if (booking === undefined || booking === null) return roles;
  const call = `the call ${selector} of ${sentTo}`;
  for (const leg of legs.filter((one) => !taken.has(one))) {
    if (leg.direction === "out")
      roles.set(
        leg,
        role(
          "stake",
          wallet,
          leg.counterparty,
          `Staking deposit, sent in ${call}, which farms-and-staking-pools books.`,
        ),
      );
    else if (booking === "income")
      roles.set(leg, incomeRole(leg, { ...context, call }, backOf(leg)));
    else
      roles.set(
        leg,
        role(
          "createdProperty",
          leg.counterparty,
          wallet,
          `Created Property: paid in ${call}, which farms-and-staking-pools books as Created Property, booked as Staking Withdrawal.`,
        ),
      );
  }
  return roles;
}

/**
 * The roles of the wallet's legs in V2 pools, farms and the calls the
 * object of farms and staking pools books, transaction by transaction.
 *
 * @param {object} history - The history read: `sent`, the wallet's
 *   transactions, each with the selector of the function it called; `own`,
 *   the PLS each moved; `receipts`, by hash in lower case; and `legs`
 * @param {string} wallet - The wallet, in EIP-55's mixed case
 * @param {Map<string, Map<string, string>>} bookings - The bookings of what
 *   each call paid the wallet, by contract, then by selector, from
 *   `farmsAndStakingPoolsBookings` (`summ-sweep/farms-and-staking-pools.js`)
 * @param {Map<string, bigint>} [handedBack] - What each payment of a call
 *   booked as Income handed back of the owner's deposits, by `paymentKey`,
 *   from `countDeposits` (`summ-sweep/deposits.js`); none by default, so
 *   every such payment is Income
 * @returns {Map<string, Map<object, object>>} Each transaction's roles, by
 *   hash in lower case: each leg's role, `kind`, `type`, `trade`, `label`,
 *   `accepts`, `from`, `to` and `text`, or, for a leg the sweep cannot
 *   book, `kind` `question` and the `question`, with the `call`,
 *   `contract` and `selector`, when the object does not book a farm's
 *   call, or, for a leg in part of which hands back the owner's deposits,
 *   `kind` `split`, `from`, `to` and its `split`, as `sortSplits`
 *   (`summ-sweep/splits.js`) takes it. Only the transactions the wallet
 *   sent with a leg that has a role are given
 */
export function poolRoles(history, wallet, bookings, handedBack = new Map()) {
  const sentByHash = new Map(
    history.sent.map((one) => [one.hash.toLowerCase(), one]),
  );
  const flowByHash = new Map(
    history.own.map((one) => [one.hash.toLowerCase(), one]),
  );
  const roles = new Map();
  for (const [hash, all] of groupBy(history.legs, (leg) => leg.hash)) {
    const sent = sentByHash.get(hash);
    if (sent === undefined || sent === null) continue;
    const receipt = history.receipts.get(hash);
    const { pairs, farms } =
      receipt === undefined || receipt === null
        ? { pairs: [], farms: [] }
        : poolEvents(receipt, wallet);
    const sentTo = sent.to === null ? null : getAddress(sent.to);
    const context = {
      wallet,
      sentTo,
      selector: sent.selector,
      flow: flowByHash.get(hash),
      bookings,
      backOf: backCounter(handedBack, sentTo),
    };
    const legs = all.filter((leg) => typeof leg.nftId !== "bigint");
    const found = new Map([
      ...pairRoles(legs, pairs, context),
      ...farmRoles(legs, farms, context),
    ]);
    for (const [leg, one] of callRoles(legs, found, context))
      found.set(leg, one);
    if (found.size > 0) roles.set(hash, found);
  }
  return roles;
}

/**
 * The problems of the farms' withdrawals of which the count of the
 * owner's deposits hands back less than the farm's Withdraw states, from
 * the roles (`paidByCount`).
 *
 * @param {Map<string, Map<object, object>>} roles - Each transaction's
 *   roles, from `poolRoles`
 * @returns {Array<{hash: string, problem: string}>} The problems, in the
 *   roles' order
 */
export function shortfallProblems(roles) {
  return [...roles.values()].flatMap((byLeg) =>
    [...byLeg.values()]
      .map((one) => one.shortfall)
      .filter((one) => one !== undefined && one !== null),
  );
}
