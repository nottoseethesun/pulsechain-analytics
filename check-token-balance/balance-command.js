/**
 * The balance checker's command line, declared with commander: its
 * options, each checked as it is parsed, and its help.
 * @module check-token-balance/balance-command
 *
 * `buildBalanceCommand` builds the command anew for each parse, so a test
 * can parse several argument lists. A mistake in an option names the
 * option, on stderr, and stops the run, with exit code 1, before the chain
 * is asked anything:
 *
 * - a block is a whole number;
 * - a date is a day of the calendar, written YYYY-MM-DD, which gives the
 *   start of that day in UTC, in seconds since 1970, as
 *   crypto-price-fetchers' `dayStartSeconds` reads it;
 * - an address is 0x and 40 hex digits, in any letter case; it is held in
 *   EIP-55's form from the moment it is read, as LP Ranger holds
 *   addresses;
 * - each token is `Pulse_Native_Gas_Token`, the name the command line takes
 *   for PLS, which has no contract, or a contract's
 *   address;
 * - the rpc endpoint is an http or https url, by crypto-price-fetchers' kind of value `KINDS.url`
 *   (`crypto-price-fetchers/lib/settings-schema`), the same rule
 *   config.json's `defaultRpc` meets (`settings.js`).
 *
 * `--block` and `--date` exclude each other, and a hook before the action
 * checks that one of them is given, so a run without either is named
 * before any hook added after the command is built.
 */

import { Command, InvalidArgumentError, Option } from "commander";
import {
  canonicalAddress,
  isEvmAddress,
} from "crypto-price-fetchers/lib/address-styles";
import { dayStartSeconds } from "crypto-price-fetchers/lib/calendar-day";
import { KINDS, kindParser } from "crypto-price-fetchers/lib/settings-schema";

/** The name the command line takes for PLS, which has no contract. */
export const NATIVE_TOKEN = "Pulse_Native_Gas_Token";

/** What the help says after the options: examples and exit codes. */
const HELP_AFTER = `
Installed from npm, the command is pca-check-token-balance, typed in any
folder in place of node bin/end-user/check-token-balance.js.

The rpc endpoint's default comes from the shipped defaults,
check-token-balance/config-example.json, with your
check-token-balance/config.json laid over them, in the folder of your own
files: pulsechain-analytics/ in the folder XDG_CONFIG_HOME names, or in
~/.config, whichever folder the checker runs in. When config.json
is refused, the help shows the shipped default, and any other run stops:
on a mistake in its options when it has one, else on the file's
problems. When config-example.json is refused, every run stops on its
problems, --help among them. A balance at a past block needs an endpoint
that keeps past state.

Examples:
  A wallet's PLS and HEX at the start of 1 November 2026, UTC, from the
  repo's top folder:
    $ node bin/end-user/check-token-balance.js --address <wallet> --date 2026-11-01 --tokens ${NATIVE_TOKEN},0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39
  The same wallet's PLS at one block, from another rpc endpoint that keeps
  past state:
    $ node bin/end-user/check-token-balance.js --address <wallet> --block 22000000 --tokens ${NATIVE_TOKEN} --rpc https://369.rpc.thirdweb.com

Exit codes:
  0  each balance was printed
  1  an option was wrong or missing, neither --block nor --date was given,
     a settings file was refused, or a read from the chain failed`;

/**
 * An address in EIP-55's form, whatever letter case it was typed in, by
 * crypto-price-fetchers' checks of addresses.
 *
 * @param {string} value - The text typed
 * @returns {?string} The address, or null when the text is no address
 */
function asAddress(value) {
  return isEvmAddress(value) ? canonicalAddress(value) : null;
}

/**
 * Checks a block number, as commander parses it.
 *
 * @param {string} value - The block typed
 * @returns {number} The block number
 * @throws {InvalidArgumentError} When it is not a whole number
 */
export function blockNumber(value) {
  const number = Number(value);
  if (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(number)) {
    throw new InvalidArgumentError(
      "Not a block number, which is a whole number, such as 22000000.",
    );
  }
  return number;
}

/**
 * Checks a date, as commander parses it.
 *
 * @param {string} value - The date typed
 * @returns {number} The start of that day in UTC, in seconds since 1970
 * @throws {InvalidArgumentError} When it is not a day of the calendar, written YYYY-MM-DD
 */
export function utcDayStart(value) {
  const seconds = dayStartSeconds(value);
  if (seconds === null) {
    throw new InvalidArgumentError(
      "Not a day of the calendar written YYYY-MM-DD, such as 2026-11-01.",
    );
  }
  return seconds;
}

/**
 * Checks a wallet's address, as commander parses it.
 *
 * @param {string} value - The address typed
 * @returns {string} The address, in EIP-55's form
 * @throws {InvalidArgumentError} When it is no address
 */
export function walletAddress(value) {
  const address = asAddress(value);
  if (address === null) {
    throw new InvalidArgumentError(
      "Not an address, which is 0x and 40 hex digits, in any letter case.",
    );
  }
  return address;
}

/**
 * Checks the list of tokens, as commander parses it.
 *
 * @param {string} value - The tokens typed, separated by commas
 * @returns {string[]} Each token: `Pulse_Native_Gas_Token`, or a contract's address in EIP-55's form
 * @throws {InvalidArgumentError} Naming the first that is neither
 */
export function tokenList(value) {
  return value.split(",").map((typed) => {
    const tokenName = typed.trim();
    if (tokenName === NATIVE_TOKEN) return tokenName;
    const address = asAddress(tokenName);
    if (address === null) {
      throw new InvalidArgumentError(
        `"${tokenName}" is neither ${NATIVE_TOKEN} nor a contract's address, which is 0x and 40 hex digits.`,
      );
    }
    return address;
  });
}

/**
 * Checks an rpc endpoint's url, as commander parses it: the kind of value
 * config.json's schema gives `defaultRpc` (`settings.js`), so a typed url
 * and the file's meet one rule.
 *
 * @type {function(string): string}
 * @throws {InvalidArgumentError} When it is not an http or https url
 */
export const rpcUrl = kindParser(KINDS.url);

/**
 * Builds the command line.
 *
 * @param {string} defaultRpc - The rpc endpoint taken when --rpc is not given
 * @returns {import('commander').Command} The command, without its action
 */
export function buildBalanceCommand(defaultRpc) {
  return new Command("check-token-balance")
    .description(
      "Prints a PulseChain wallet's balances of tokens, PLS among them, at a block or at the start of a day, in UTC.",
    )
    .requiredOption(
      "-a, --address <address>",
      "PulseChain wallet address (required)",
      walletAddress,
    )
    .addOption(
      new Option(
        "-b, --block <block>",
        "PulseChain block number; this or --date is required, never both",
      )
        .argParser(blockNumber)
        .conflicts("date"),
    )
    .addOption(
      new Option(
        "-d, --date <date>",
        "UTC date in YYYY-MM-DD format: the balance when it starts, 00:00:00 UTC, after the last block made before then; this or --block is required, never both",
      ).argParser(utcDayStart),
    )
    .requiredOption(
      "-t, --tokens <tokens>",
      `Comma-separated list of token contract addresses or "${NATIVE_TOKEN}" for native PLS (required)`,
      tokenList,
    )
    .option(
      "-r, --rpc <url>",
      "RPC URL (use an archive node for historical queries)",
      rpcUrl,
      defaultRpc,
    )
    .hook("preAction", (command) => {
      const { block, date } = command.opts();
      if (block === undefined && date === undefined) {
        command.error("error: give --block or --date");
      }
    })
    .addHelpText("after", HELP_AFTER);
}
