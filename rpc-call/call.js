/**
 * Sends one json-rpc request, of a method that only reads, to the chain's
 * rpc endpoint, and gives the endpoint's answer.
 * @module rpc-call/call
 *
 * What: the other tools of the repo each ask the chain a set question: a
 * wallet's balances, the amount a transaction sent, a wallet's history. A
 * question none of them asks, such as one transaction's receipt, one
 * block, a trace or one contract call at a past block, takes one json-rpc
 * request: a method, such as `eth_getTransactionReceipt`, and its params,
 * a list of values. `chainCaller` sends such a request and gives the
 * endpoint's answer, its `result`, as the endpoint wrote it. It only
 * reads: `readOnlyMethod` names the methods it sends, so a request that
 * would send or sign a transaction never leaves the computer.
 *
 * How: `chainCaller` builds the chain's provider from the chain's facts,
 * the top settings' `pulsechain` or the facts a caller gives, with an
 * endpoint a caller gives in place of theirs
 * (`wallet-history/chain-provider.js`). Its requests go out through the
 * paced provider at the chain's spacing of requests
 * (`wallet-history/paced-provider.js`), and its traces through a trace
 * lane at the spacing of traces (`wallet-history/trace-lane.js`), as the
 * Summ sweep's do, so a program that calls in a loop stays within what a
 * public endpoint serves. ethers' `send` sends a method and its params as
 * they are. When the endpoint answers with an error, ethers throws an
 * error that holds the endpoint's own, and `call` throws one that names
 * the method with that error's code and message; when the endpoint cannot
 * be asked, it throws one that names the endpoint and the method.
 *
 * Fit: the command line (`rpc-call/rpc-command.js`) calls it once in a
 * run, and a program imports it as `pulsechain-analytics/rpc-call`.
 */

import { messageOf } from "crypto-price-fetchers/lib/message-of";
import { readChainSettings } from "../summ-sweep/settings.js";
import { chainProvider } from "../wallet-history/chain-provider.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { traceLane } from "../wallet-history/trace-lane.js";

/** The namespaces of the methods that only read, by the starts of their names. */
const READING_PREFIXES = Object.freeze([
  "eth_",
  "trace_",
  "net_",
  "web3_",
  "txpool_",
  "debug_trace",
]);

/** The starts of the names of the eth_ methods that send, sign or submit. */
const SENDING_PREFIXES = Object.freeze(["eth_send", "eth_sign", "eth_submit"]);

/*-
 * The starts of the names of the trace methods, which an endpoint such as
 * rpc.pulsechain.com limits apart from its other requests.
 */
const TRACE_PREFIXES = Object.freeze(["trace_", "debug_trace"]);

/**
 * Says whether the rpc call sends a method: one that only reads, named in
 * the eth_, trace_, net_, web3_ or txpool_ namespace, or a debug_ trace,
 * and not one of the eth_ methods that send, sign or submit, such as
 * `eth_sendRawTransaction` or `eth_signTypedData_v4`. Every other method,
 * such as `personal_sign`, and what is not a method's name, it does not
 * send.
 *
 * @param {*} method - The method's name
 * @returns {boolean} Whether the call sends it
 */
export function readOnlyMethod(method) {
  if (typeof method !== "string") return false;
  const nameStartsWith = (prefix) => method.startsWith(prefix);
  return (
    READING_PREFIXES.some(nameStartsWith) &&
    !SENDING_PREFIXES.some(nameStartsWith)
  );
}

/**
 * The error an endpoint answered a request with, as ethers holds it on the
 * error it throws: on the error itself, or, for some methods, under its
 * `info`.
 *
 * @param {*} thrown - What ethers threw
 * @returns {?{code: *, message: string, data: *}} The endpoint's error, or null when what was thrown holds none
 */
function endpointError(thrown) {
  if (thrown === null || typeof thrown !== "object") return null;
  const info =
    thrown.info !== null && typeof thrown.info === "object" ? thrown.info : {};
  const held = thrown.error ?? info.error;
  if (held === undefined || held === null || typeof held !== "object")
    return null;
  return typeof held.message === "string" ? held : null;
}

/**
 * The error the endpoint answered a method with, as a message: the method,
 * the error's code and message, and its data when it gives any, a data of
 * null being none.
 *
 * @param {string} method - The method
 * @param {{code: *, message: string, data: *}} answered - The endpoint's error
 * @returns {string} The message
 */
function answeredErrorText(method, answered) {
  const data =
    answered.data === undefined || answered.data === null
      ? ""
      : `, data ${JSON.stringify(answered.data)}`;
  return `The endpoint answered ${method} with error ${answered.code}: ${answered.message}${data}`;
}

/**
 * Builds a caller of the chain's rpc endpoint: one paced provider, whose
 * `call` sends a method that only reads, with its params, and gives the
 * endpoint's answer. All the calls of one caller share its pacing.
 *
 * @param {object} [options] - What to ask, and where
 * @param {object} [options.chain] - The chain's facts, as the top settings give them under `pulsechain`: `rpcEndpoint`, `chainId`, `batchSize`, `requestSpacingMs` and `traceSpacingMs`; read from the settings (`readChainSettings`) when not given
 * @param {string} [options.rpcEndpoint] - An endpoint's url, asked in place of the chain's
 * @returns {{call: function(string, Array<*>=): Promise<*>}} The caller: `call(method, params)` gives the endpoint's answer to the method, with its params, [] when none are given
 * @throws {Error} When the chain's facts are read from settings that are missing, cannot be read, are not JSON, or are refused by their schema, every problem listed
 */
export function chainCaller(options = {}) {
  const chain = options.chain ?? readChainSettings();
  const endpoint = options.rpcEndpoint ?? chain.rpcEndpoint;
  const provider = chainProvider({ ...chain, rpcEndpoint: endpoint });
  const paced = pacedProvider(provider, { spacingMs: chain.requestSpacingMs });
  const traces = traceLane(paced, { spacingMs: chain.traceSpacingMs });
  return {
    async call(method, params = []) {
      if (!readOnlyMethod(method))
        throw new Error(
          `${method} is not a method that only reads: the rpc call never sends or signs a transaction`,
        );
      if (!Array.isArray(params))
        throw new Error(`${method}'s params are not an array`);
      const isTrace = TRACE_PREFIXES.some((prefix) =>
        method.startsWith(prefix),
      );
      try {
        return isTrace
          ? await traces.trace(method, params)
          : await paced.ask("send", method, params);
      } catch (thrown) {
        const answered = endpointError(thrown);
        const message =
          answered === null
            ? `Could not ask ${endpoint} ${method}: ${messageOf(thrown)}`
            : answeredErrorText(method, answered);
        throw new Error(message, { cause: thrown });
      }
    },
  };
}
