/**
 * The rpc call's command line, declared with commander: its arguments and
 * option, each checked as it is parsed, its help, and its run.
 * @module rpc-call/rpc-command
 *
 * What: `npm run rpc-call -- <method> [params]` in a clone, and the
 * command `pca-rpc-call` installed from npm, sends one request to the
 * chain's rpc endpoint, of a method that only reads, and prints the
 * endpoint's answer as JSON on stdout, so it can go straight into a file
 * or another program.
 *
 * How: `buildRpcCommand` declares the method, the params and `--rpc`, each
 * checked as commander parses it, so a mistake names its argument or
 * option, on stderr, and stops the run with exit code 1 before any
 * request: a method the rpc call does not send (`readOnlyMethod`), params
 * that are not one JSON array, and an endpoint that is not an http or
 * https url, by crypto-price-fetchers' kind of value `KINDS.url`
 * (`crypto-price-fetchers/lib/settings-schema`), the kind the top
 * settings' `rpcEndpoint` takes. `runRpcCall` parses a run's arguments,
 * builds a caller of the chain's endpoint (`chainCaller`), which reads the
 * chain's facts from the top settings, and prints the endpoint's answer,
 * indented by two spaces; an error, of the settings or of the endpoint,
 * goes to stderr, with exit code 1. The settings are read only in a run,
 * so the help answers whatever the settings hold.
 *
 * Fit: the start file, `bin/end-user/rpc-call.js`, runs `runRpcCall` on
 * the process's arguments; the call itself is `rpc-call/call.js`.
 */

import { Command, InvalidArgumentError } from "commander";
import { messageOf } from "crypto-price-fetchers/lib/message-of";
import { KINDS, kindParser } from "crypto-price-fetchers/lib/settings-schema";
import { chainCaller, readOnlyMethod } from "./call.js";

/** What the help says after the arguments and options: examples and exit codes. */
const HELP_AFTER = `
Installed from npm, the command is pca-rpc-call, typed in any folder in
place of npm run rpc-call --.

The endpoint is pulsechain.rpcEndpoint in the top config-example.json, the
shipped defaults, PulseChain's own endpoint, with your config.json laid
over them, at the top of the folder of your own files:
pulsechain-analytics/ in the folder XDG_CONFIG_HOME names, or in ~/.config.
--rpc asks another endpoint. A request about a past block needs an
endpoint that keeps past state, and a trace one that offers the trace
methods, as PulseChain's own does. The answer is printed as the endpoint
gives it, numbers in hex.

Examples:
  A transaction's receipt:
    $ npm run rpc-call -- eth_getTransactionReceipt '["0x<transaction-hash>"]'
  A block's time and hash, without its transactions, at block 22,000,000:
    $ npm run rpc-call -- eth_getBlockByNumber '["0x14fb180", false]'
  A wallet's PLS at the same block, in wei:
    $ npm run rpc-call -- eth_getBalance '["0x<wallet>", "0x14fb180"]'
  A transaction's trace:
    $ npm run rpc-call -- trace_transaction '["0x<transaction-hash>"]'
  The newest block's number:
    $ npm run rpc-call -- eth_blockNumber
  The same, from another rpc endpoint:
    $ npm run rpc-call -- eth_blockNumber --rpc https://369.rpc.thirdweb.com

Exit codes:
  0  the endpoint answered, and its answer was printed
  1  an argument or option was wrong, the method sends or signs, a settings
     file was refused, the endpoint answered with an error, or it could not
     be reached`;

/**
 * Checks an rpc endpoint's url, as commander parses it: the kind of value
 * the top settings' `rpcEndpoint` takes, so a typed url and the file's
 * meet one rule.
 *
 * @type {function(string): string}
 * @throws {InvalidArgumentError} When it is not an http or https url
 */
const rpcUrl = kindParser(KINDS.url);

/**
 * Checks the method, as commander parses it: one the rpc call sends.
 *
 * @param {string} method - The method typed
 * @returns {string} The method
 * @throws {InvalidArgumentError} When the rpc call does not send it
 */
function methodArgument(method) {
  if (!readOnlyMethod(method))
    throw new InvalidArgumentError(
      "It is not a method that only reads: this command never sends or signs a transaction.",
    );
  return method;
}

/**
 * Reads JSON text, giving undefined when it is not JSON.
 *
 * @param {string} text - The text
 * @returns {*} What it holds, or undefined
 */
function jsonOrUndefined(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Checks the params, as commander parses them: one JSON array, the form
 * json-rpc takes.
 *
 * @param {string} text - The params typed
 * @returns {Array<*>} The params
 * @throws {InvalidArgumentError} When the text is not a JSON array
 */
function paramsArgument(text) {
  const params = jsonOrUndefined(text);
  if (!Array.isArray(params))
    throw new InvalidArgumentError(
      `It is not one JSON array, such as '["0x<transaction-hash>"]'.`,
    );
  return params;
}

/**
 * Builds the command line.
 *
 * @returns {import('commander').Command} The command, without its action
 */
export function buildRpcCommand() {
  return new Command("rpc-call")
    .description(
      "Sends one request to the chain's rpc endpoint, of a method that only reads, and prints the endpoint's answer as JSON.",
    )
    .argument(
      "<method>",
      "the json-rpc method, such as eth_getTransactionReceipt; one that sends or signs a transaction is refused",
      methodArgument,
    )
    .argument(
      "[params]",
      `the method's params as one JSON array, such as '["0x<transaction-hash>"]'`,
      paramsArgument,
      [],
    )
    .option(
      "-r, --rpc <url>",
      "the rpc endpoint, in place of pulsechain.rpcEndpoint in your settings",
      rpcUrl,
    )
    .addHelpText("after", HELP_AFTER);
}

/**
 * Runs the command line on a process's arguments: sends the request, and
 * prints the endpoint's answer, or the error, with exit code 1.
 *
 * @param {string[]} argv - The process's arguments, as `process.argv` gives them
 * @returns {Promise<void>} Settles once the answer or the error is printed
 */
export async function runRpcCall(argv) {
  await buildRpcCommand()
    .action(async (method, params, options) => {
      try {
        const chain = chainCaller({ rpcEndpoint: options.rpc });
        const answer = await chain.call(method, params);
        const printed = JSON.stringify(answer, null, 2);
        process.stdout.write(`${printed}\n`);
      } catch (thrown) {
        console.error("Error:", messageOf(thrown));
        process.exitCode = 1;
      }
    })
    .parseAsync(argv);
}
