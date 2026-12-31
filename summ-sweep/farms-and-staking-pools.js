/**
 * The object of farms and staking pools: how the sweep books what each
 * call of a staking pool, a farm or a mint paid the wallet, Income or
 * Created Property, built from the owner's log journal.
 *
 * @module summ-sweep/farms-and-staking-pools
 *
 * What: a yield, such as a farm's rewards, a stake's end or a mint off a
 * stake, is Income, taxed when received, or Created Property, taxed only
 * when disposed of, which the owner books in Summ as a Staking Withdrawal,
 * as of a HEX stake's end. Neither the chain nor the token can say which:
 * one token can be either, paid by two contracts' calls. The owner's
 * Crypto Transaction Log Journal marks each yield, and Claude builds this
 * object from it: each contract, each of its calls by the selector of the
 * function the wallet's transaction called, `0x` and 8 hex digits, and
 * `income` or `createdProperty`. The sweep cannot run without it, though
 * `{}`, which books no call, will do, and each call whose yields it met
 * that the object lacks is an error, for the journal to be read for.
 *
 * Fit: `summ-sweep/command-line.js` reads the object from the file
 * `--farms-and-staking-pools` names; `sweepWallet`
 * (`summ-sweep/sweep.js`) checks it and makes its bookings, which
 * `summ-sweep/pool-roles.js` and `summ-sweep/gap-rules.js` book by; and
 * `callErrors` lists the calls the object lacks, each of which the
 * command line prints as a warning (`errorLines`).
 */

import {
  checkSettings,
  readSettingsFile,
} from "crypto-price-fetchers/lib/settings-file";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";

/**
 * The object's JSON Schema: each contract, by its address, holds the
 * booking of one or more of its calls, by selector.
 */
export const FARMS_AND_STAKING_POOLS_SCHEMA = Object.freeze({
  type: "object",
  propertyNames: KINDS.address,
  additionalProperties: {
    type: "object",
    minProperties: 1,
    propertyNames: {
      type: "string",
      pattern: "^0x[0-9a-fA-F]{8}$",
      description:
        "a function's selector: 0x and 8 hex digits, in any letter case",
    },
    additionalProperties: {
      type: "string",
      enum: ["income", "createdProperty"],
      description: "income or createdProperty",
    },
    description:
      "the booking of what one or more of the contract's calls paid the wallet, by the selector of each call's function",
  },
  description:
    "the booking of what each call of a staking pool, a farm or a mint paid the wallet, by its contract",
});

/**
 * Reads the object from its file, once it holds to its schema.
 *
 * @param {string} file - The file
 * @returns {Object} The object, each contract in EIP-55's mixed case
 * @throws {Error} When the file is missing, cannot be read, is not JSON,
 *   or has a problem the schema finds, every problem listed
 */
export function readFarmsAndStakingPools(file) {
  return readSettingsFile(file, {
    required: true,
    schema: FARMS_AND_STAKING_POOLS_SCHEMA,
    name: file,
  });
}

/**
 * The bookings of the object's calls, once it holds to its schema.
 *
 * @param {Object} object - The object, as a program gives it
 * @returns {Map<string, Map<string, string>>} The booking of each call,
 *   `income` or `createdProperty`, by its contract in EIP-55's mixed case,
 *   then by its selector in lower case
 * @throws {Error} When there is no object, or it has a problem the schema
 *   finds, every problem listed
 */
export function farmsAndStakingPoolsBookings(object) {
  if (object === undefined || object === null)
    throw new Error(
      "The sweep needs farmsAndStakingPools, the object built from the owner's log journal that books what each call of a staking pool, a farm or a mint paid the wallet, as income or createdProperty: {} books none.",
    );
  const checked = checkSettings(object, FARMS_AND_STAKING_POOLS_SCHEMA, {
    name: "farmsAndStakingPools",
  });
  return new Map(
    Object.entries(checked).map(([contract, calls]) => [
      contract,
      new Map(
        Object.entries(calls).map(([selector, booking]) => [
          selector.toLowerCase(),
          booking,
        ]),
      ),
    ]),
  );
}

/**
 * The calls whose payments to the wallet the sweep met that the object
 * does not book, each once, as errors, so the owner's log journal is read
 * once for each.
 *
 * @param {Map<string, Map<object, object>>} roles - Each transaction's
 *   roles, from `poolRoles` (`summ-sweep/pool-roles.js`): a farm's rewards
 *   in such a call are a question with its `call`
 * @param {object[]} questions - The questions about the legs Summ lacks: a
 *   token received in such a call is one with its `call`
 * @returns {Array<{message: string, contract: string, selector:
 *   (string|null), hashes: string[]}>} Each call: what is wrong, the
 *   contract, the selector, `null` for a call with no data, and the hashes
 *   of its transactions, by time; the calls by the time of their first
 */
export function callErrors(roles, questions) {
  const calls = new Map();
  const add = (call, hash, timestamp) => {
    const key = `${call.contract} ${call.selector}`;
    const entry = calls.get(key) ?? { call, times: new Map() };
    entry.times.set(hash.toLowerCase(), timestamp);
    calls.set(key, entry);
  };
  for (const found of roles.values())
    for (const [leg, one] of found)
      if (one.call !== undefined && one.call !== null)
        add(one.call, leg.hash, leg.timestamp);
  for (const one of questions)
    if (one.call !== undefined && one.call !== null)
      add(one.call, one.hash, one.timestamp);
  const firstOf = (entry) => Math.min(...entry.times.values());
  return [...calls.values()]
    .sort((a, b) => firstOf(a) - firstOf(b))
    .map(({ call, times }) => ({
      message: `the call ${call.selector ?? "with no data"} of ${call.contract} is not in farms-and-staking-pools, so what it paid the wallet is not booked: the owner's log journal says whether it is Income or Created Property`,
      contract: call.contract,
      selector: call.selector,
      hashes: [...times].sort(([, a], [, b]) => a - b).map(([hash]) => hash),
    }));
}

/**
 * The lines of the warning that tells of an error: a call that paid the
 * wallet what the object does not book.
 *
 * @param {{message: string, hashes: string[]}} error - The error, from
 *   `callErrors`
 * @returns {string[]} Its lines: what is wrong, then the hash of each of
 *   its transactions, by time
 */
export function errorLines(error) {
  return [
    `Warning: ${error.message}. Its transactions, by time:`,
    ...error.hashes,
  ];
}
