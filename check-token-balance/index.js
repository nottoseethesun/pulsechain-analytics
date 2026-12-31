/**
 * Prints a PulseChain wallet's balances of tokens, PLS among them, at a
 * block or at the start of a day in a time zone: the balance checker's program,
 * which its start file, `bin/end-user/check-token-balance.js`, runs
 * (`runBalanceChecker`).
 * @module check-token-balance
 *
 * What: for each token named, the wallet's balance at the block, first with
 * commas between the thousands, then as plain digits (`format-balance.js`).
 * PLS has no contract: the command line names it
 * `Pulse_Native_Gas_Token`, its balance is read with eth_getBalance, and it
 * has 18 decimals. Any other token is an ERC-20 contract, whose balanceOf
 * and decimals are read at the block.
 *
 * How:
 *
 * - `balance-command.js` declares the command line and checks each option
 *   as it is parsed, before the chain is asked anything.
 * - With --date, the block is the last one made before the start of that
 *   day in the time zone `--time-zone` names, else the top settings'
 *   `timeZone`, read only then, else the zone the platform is set to
 *   (`lib/days-time-zone.js`), whose state is the chain's when the day
 *   starts: a block made at midnight or after holds the day's
 *   transactions. The run says the zone, and the day's start in UTC. A binary
 *   search over the block numbers finds it, which holds because each
 *   block's time is later than the time of the block before it.
 * - A balance at a past block needs an rpc endpoint that keeps past state. The default endpoint is
 *   `defaultRpc` in the user's `check-token-balance/config.json`, in the
 *   folder of the user's own files, else in the shipped defaults,
 *   `config-example.json`, beside this file; `settings.js` checks each
 *   file against its JSON Schema before the checker takes it.
 *
 * Nothing runs as this module loads.
 * - Each balance is read once, then written in both forms.
 */

import { ethers } from "ethers";
import { dayStartSeconds } from "crypto-price-fetchers/lib/calendar-day";
import { daysTimeZone } from "../lib/days-time-zone.js";
import { readTopSettings } from "../summ-sweep/settings.js";
import { buildBalanceCommand, NATIVE_TOKEN } from "./balance-command.js";
import {
  formatBalancePlain,
  formatBalanceWithCommas,
} from "./format-balance.js";
import { defaultRpcFrom, readShippedSettings } from "./settings.js";

/** The two calls of an ERC-20 contract the checker makes. */
const ERC20_ABI = Object.freeze([
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

/**
 * The command line, with `--rpc` defaulting to the endpoint the settings
 * name (`settings.js`). When config.json cannot be taken, `--rpc` defaults
 * to the shipped default, and a hook before the action stops the run,
 * with exit code 1 and every problem of config.json listed: `--help` still
 * prints the help, and a mistake in an option is still named first. The
 * help reads the top settings' `timeZone`, only when it is shown, for the
 * zone it names beside `--time-zone`.
 *
 * @param {{defaultRpc: string}} shipped - The shipped defaults (`readShippedSettings`)
 * @returns {import('commander').Command} The command, without its action
 */
function balanceCommand(shipped) {
  const readZoneSetting = () => readTopSettings().timeZone;
  try {
    return buildBalanceCommand(defaultRpcFrom(shipped), readZoneSetting);
  } catch (error) {
    return buildBalanceCommand(shipped.defaultRpc, readZoneSetting).hook(
      "preAction",
      (command) => command.error(`Error: ${error.message}`),
    );
  }
}

/**
 * Reads the shipped defaults, config-example.json, beside this file. When
 * they are refused, it says why on stderr and sets exit code 1, and the
 * checker runs nothing, `--help` among the runs it refuses.
 *
 * @returns {?{defaultRpc: string}} The shipped defaults, or null when they are refused
 */
function shippedSettings() {
  try {
    return readShippedSettings();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
    return null;
  }
}

/**
 * The time of a block.
 *
 * @param {ethers.JsonRpcProvider} provider - The provider of the rpc endpoint
 * @param {number} number - The block's number
 * @returns {Promise<number>} Its time, in seconds since 1970
 * @throws {Error} When the block cannot be read
 */
async function blockTime(provider, number) {
  const block = await provider.getBlock(number);
  if (block === null) throw new Error(`Failed to fetch block ${number}`);
  return block.timestamp;
}

/**
 * Finds the last block made before a time, whose state is the chain's at
 * that time: a block made at the time itself, or after, holds transactions
 * made then, so its state is the chain's after them. A binary search over
 * the block numbers keeps one block made before the time and one made at
 * it or after, and narrows the two until they are neighbours.
 *
 * @param {ethers.JsonRpcProvider} provider - The provider of the rpc endpoint
 * @param {number} targetTimestamp - The time, in seconds since 1970
 * @returns {Promise<number>} The block's number
 * @throws {Error} When a block cannot be read, when the newest block was made before the time, so the chain has not reached it, or when no block was made before it
 */
async function lastBlockBefore(provider, targetTimestamp) {
  const latest = await provider.getBlockNumber();
  if ((await blockTime(provider, latest)) < targetTimestamp) {
    throw new Error(
      `The chain's newest block, ${latest}, was made before ${new Date(targetTimestamp * 1000).toISOString()}, so its state then is not known yet`,
    );
  }
  if ((await blockTime(provider, 0)) >= targetTimestamp) {
    throw new Error(
      `The chain made no block before ${new Date(targetTimestamp * 1000).toISOString()}`,
    );
  }
  let before = 0;
  let notBefore = latest;
  while (notBefore - before > 1) {
    const middle = Math.floor((before + notBefore) / 2);
    if ((await blockTime(provider, middle)) < targetTimestamp) before = middle;
    else notBefore = middle;
  }
  return before;
}

/**
 * Reads a wallet's balance of a token at a block.
 *
 * @param {ethers.JsonRpcProvider} provider - The provider of the rpc endpoint
 * @param {string} tokenName - `Pulse_Native_Gas_Token`, or the token's contract address
 * @param {string} address - The wallet's address
 * @param {number} blockNumber - The block
 * @returns {Promise<{balance: bigint, decimals: number|bigint}>} The balance, in the token's smallest unit, and its decimals
 */
async function readBalance(provider, tokenName, address, blockNumber) {
  if (tokenName === NATIVE_TOKEN) {
    return {
      balance: await provider.getBalance(address, blockNumber),
      decimals: 18,
    };
  }
  const contract = new ethers.Contract(tokenName, ERC20_ABI, provider);
  return {
    balance: await contract.balanceOf(address, { blockTag: blockNumber }),
    decimals: await contract.decimals({ blockTag: blockNumber }),
  };
}

/**
 * The start of the day `--date` names, in the run's time zone, which it
 * prints: `--time-zone`'s, else the top settings' `timeZone`, which it
 * reads only then, else the platform's own (`daysTimeZone`).
 *
 * @param {{date: string, timeZone?: string}} options - The options, as the command parsed them
 * @returns {number} The day's start, in seconds since 1970
 * @throws {Error} When the top settings are refused, or neither names a zone and the platform is set to none named in full
 */
function dayStart(options) {
  const zone = daysTimeZone(
    options.timeZone,
    options.timeZone === undefined || options.timeZone === null
      ? readTopSettings().timeZone
      : undefined,
  );
  const start = dayStartSeconds(options.date, zone);
  console.log(
    `The day ${options.date}, in ${zone}, starts at ${new Date(start * 1000).toISOString()}.`,
  );
  return start;
}

/**
 * Reads the wallet's balances at the block the options name, or at the
 * block nearest the start of their date, and prints them in both forms.
 *
 * @param {{address: string, block?: number, date?: string, timeZone?: string, tokens: string[], rpc: string}} options - The options, as the command parsed them
 * @returns {Promise<void>}
 * @throws {Error} When the top settings are refused, no time zone can be had for the date, or a read from the chain fails
 */
async function printBalances(options) {
  const start =
    options.block === undefined || options.block === null
      ? dayStart(options)
      : undefined;
  const provider = new ethers.JsonRpcProvider(options.rpc);
  try {
    const blockNumber =
      options.block ?? (await lastBlockBefore(provider, start));
    console.log(`Querying balances at block: ${blockNumber}`);
    const balances = [];
    for (const token of options.tokens) {
      const read = await readBalance(
        provider,
        token,
        options.address,
        blockNumber,
      );
      balances.push({ token, ...read });
    }
    console.log("\nFormatted Balances (with commas):");
    for (const { token, balance, decimals } of balances) {
      console.log(`${token}: ${formatBalanceWithCommas(balance, decimals)}`);
    }
    console.log("\nPlain Balances (no commas):");
    for (const { token, balance, decimals } of balances) {
      console.log(`${token}: ${formatBalancePlain(balance, decimals)}`);
    }
  } finally {
    provider.destroy();
  }
}

/**
 * Runs the balance checker's command line on the arguments given. When
 * the shipped defaults are refused, it says why on stderr and runs
 * nothing, `--help` among the runs it refuses.
 *
 * @param {string[]} argv - The arguments, shaped as `process.argv`
 * @returns {Promise<void>} Settles once the run ends, with exit code 1 set on `process.exitCode` when it failed
 */
export async function runBalanceChecker(argv) {
  const shipped = shippedSettings();
  if (shipped === null) return;
  await balanceCommand(shipped)
    .action(async (options) => {
      try {
        await printBalances(options);
      } catch (error) {
        console.error("Error:", error.message);
        process.exitCode = 1;
      }
    })
    .parseAsync(argv);
}
