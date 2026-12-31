/**
 * Builds the logs of V2 pools' and farms' events, as a receipt holds
 * them, and the made-up pool, farm, staking pool and tokens they name,
 * the selectors of their calls and the bookings of them, and the history
 * of a transaction the wallet sent and its legs' roles, for the tests of
 * the Summ sweep's pools, farms and yields.
 * @module test/helpers/pool-logs
 *
 * What: a V2 pool logs Mint or Burn, with Sync, as a deposit or a
 * withdrawal changes what it holds, and a farm logs Deposit, Withdraw,
 * EmergencyWithdraw or Harvest, naming the user and its pool
 * (`summ-sweep/pool-events.js`). These builders write each log as a
 * receipt holds it: its contract, its topics and its data, ABI-encoded.
 * Each event's first topic is written here as its own constant, the
 * keccak256 of its signature, so a test of the reading holds it to the
 * events' signatures. Every address is made up, in EIP-55's mixed case.
 *
 * Fit: `test/summ-sweep-pools.test.js`,
 * `test/summ-sweep-yields.test.js` and
 * `test/summ-sweep-categories.test.js` use it.
 */

import { ethers, getAddress } from "ethers";
import { poolRoles } from "../../summ-sweep/pool-roles.js";
import { ROUTER, WALLET, hashOf, sentBy } from "./summ-gaps.js";
import {
  TRANSFER_TOPIC,
  addressTopic,
} from "../../wallet-history/transfers.js";

/** A V2 pool, whose contract is its LP token too: made up. */
export const PAIR = getAddress(`0x${"e1".repeat(20)}`);

/** A farm: made up. */
export const FARM = getAddress(`0x${"e2".repeat(20)}`);

/** The token a farm pays its rewards in: made up. */
export const REWARD = getAddress(`0x${"e3".repeat(20)}`);

/** The address a pool mints its protocol's share of fees to: made up. */
export const FEE_TO = getAddress(`0x${"e4".repeat(20)}`);

/*-
 * The first topic of each event: the keccak256 of its signature,
 * `Mint(address,uint256,uint256)`, `Burn(address,uint256,uint256,address)`,
 * `Sync(uint112,uint112)`, and `Deposit(address,uint256,uint256)`,
 * `Withdraw(address,uint256,uint256)`,
 * `EmergencyWithdraw(address,uint256,uint256)` and
 * `Harvest(address,uint256,uint256)`.
 */
const TOPICS = Object.freeze({
  Mint: "0x4c209b5fc8ad50758f13e2e1088ba56a560dff690a1c6fef26394f4c03821c4f",
  Burn: "0xdccd412f0b1252819cb1fd330b93224ca42612892bb3f4f789976e6d81936496",
  Sync: "0x1c411e9a96e071241c2f21f7726b17ae89e3cab4c78be50e062b03a9fffbbad1",
  Deposit: "0x90890809c654f11d6e72a28fa60149770a0d11ec6c92319d6ceb2bb0a4ea1a15",
  Withdraw:
    "0xf279e6a1f5e320cca91135676d9cb6e44ca8a08c0b88342bcdb1144f6511b568",
  EmergencyWithdraw:
    "0xbb757047c2b5f3974fe26b7c10f732e7bce710b0952a71082702781e62ae0595",
  Harvest: "0x71bab65ced2e5750775a0613be067df48ef06cf92a496ebf7663ae0660924954",
});

/**
 * Data of one or more 32-byte words.
 *
 * @param {...bigint} words - The words
 * @returns {string} The data, as hex text
 */
function wordsData(...words) {
  return ethers.concat(words.map((word) => ethers.toBeHex(word, 32)));
}

/**
 * An ERC-20 token's Transfer log.
 *
 * @param {string} token - The token
 * @param {string} from - The sender
 * @param {string} to - The receiver
 * @param {bigint} amount - The amount
 * @returns {object} The log
 */
export function transferLog(token, from, to, amount) {
  return {
    address: token,
    topics: [TRANSFER_TOPIC, addressTopic(from), addressTopic(to)],
    data: wordsData(amount),
  };
}

/**
 * A V2 pool's Mint log.
 *
 * @param {string} pair - The pool
 * @param {string} sender - Who called the pool's `mint`, such as a router
 * @param {bigint} amount0 - The lower coin's amount
 * @param {bigint} amount1 - The higher coin's amount
 * @returns {object} The log
 */
export function mintLog(pair, sender, amount0, amount1) {
  return {
    address: pair,
    topics: [TOPICS.Mint, addressTopic(sender)],
    data: wordsData(amount0, amount1),
  };
}

/**
 * A V2 pool's Burn log.
 *
 * @param {string} pair - The pool
 * @param {string} sender - Who called the pool's `burn`
 * @param {bigint} amount0 - The lower coin's amount
 * @param {bigint} amount1 - The higher coin's amount
 * @param {string} to - The receiver of the coins
 * @returns {object} The log
 */
export function burnLog(pair, sender, amount0, amount1, to) {
  return {
    address: pair,
    topics: [TOPICS.Burn, addressTopic(sender), addressTopic(to)],
    data: wordsData(amount0, amount1),
  };
}

/**
 * A V2 pool's Sync log.
 *
 * @param {string} pair - The pool
 * @returns {object} The log, of reserves of 1000 of each coin
 */
export function syncLog(pair) {
  return {
    address: pair,
    topics: [TOPICS.Sync],
    data: wordsData(1000n, 1000n),
  };
}

/**
 * A farm's log of one of its events.
 *
 * @param {string} event - The event: `Deposit`, `Withdraw`,
 *   `EmergencyWithdraw` or `Harvest`
 * @param {string} user - The user it names
 * @param {number} pid - The farm's pool
 * @param {bigint} amount - The amount
 * @param {string} [farm] - The farm; by default `FARM`
 * @returns {object} The log
 */
export function farmLog(event, user, pid, amount, farm = FARM) {
  return {
    address: farm,
    topics: [TOPICS[event], addressTopic(user), ethers.toBeHex(pid, 32)],
    data: wordsData(amount),
  };
}

/** The selector of a farm's `deposit(uint256,uint256)`. */
export const DEPOSIT_CALL = "0xe2bbb158";

/** The selector of the call that ends the made-up staking pool's stake. */
export const END_CALL = "0x343009a2";

/** A made-up staking pool, whose stake's end pays its yield. */
export const STAKER = "0x5555555555555555555555555555555555555555";

/** The selector of a made-up staking pool's `stake(uint256)`. */
export const STAKE_CALL = "0xa694fc3a";

/** The selector of a farm's `withdraw(uint256,uint256)`. */
export const WITHDRAW_CALL = "0x441a3e70";

/**
 * The object of farms and staking pools' bookings of the farm's calls, as `farmsAndStakingPoolsBookings` gives them:
 * the rewards of its deposits Income, those of its withdrawals Created
 * Property.
 */
export const BOOKED = new Map([
  [
    FARM,
    new Map([
      [DEPOSIT_CALL, "income"],
      [WITHDRAW_CALL, "createdProperty"],
    ]),
  ],
]);

/**
 * The history of one transaction the wallet sent, in block 0.
 *
 * @param {object} one - `legs`, `logs`, its receipt's; `to`, its receiver,
 *   `ROUTER` unless set; `selector`, that of the function it called; and
 *   `flow`, the values of its PLS to set
 * @returns {object} The history, as `poolRoles` reads it
 */
export function historyOf({
  legs,
  logs,
  to = ROUTER,
  selector = null,
  flow = {},
}) {
  const { sent, flow: own } = sentBy(0, { to, selector, ...flow });
  return {
    sent: [sent],
    own: [own],
    receipts: new Map([[hashOf(0), { logs }]]),
    legs,
  };
}

/**
 * The roles of a history's legs, leg by leg.
 *
 * @param {object} history - The history
 * @param {Map<string, Map<string, string>>} [bookings] - The object of farms and staking pools'
 *   bookings of farms' calls, `BOOKED` unless set
 * @returns {Array<object|null>} Each leg's role, or null when it has none
 */
export function rolesOf(history, bookings = BOOKED) {
  const roles = poolRoles(history, WALLET, bookings);
  return history.legs.map((leg) => roles.get(leg.hash)?.get(leg) ?? null);
}
