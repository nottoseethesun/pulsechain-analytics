/**
 * Tests of the rpc call, `rpc-call/call.js`: the rule that picks the
 * methods it sends, and the chain caller, run in the test's thread against
 * a stand-in chain served on the computer (`helpers/served-chain.js`).
 * @module test/rpc-call.test
 *
 * What: a program that imports `pulsechain-analytics/rpc-call` asks the
 * chain's endpoint a question no other tool of the repo asks, so the tests
 * hold the call to what such a program relies on: the method and its
 * params go out as given, the endpoint's answer comes back unchanged, a
 * method that sends or signs never leaves the computer, and the endpoint's
 * error comes back with its code and message.
 *
 * How: most tests serve a chain that echoes each request, answering with
 * its method and params, so a test sees what went out; the others serve
 * the stand-in PulseChain endpoint of `helpers/stand-in-chain.js`, for a
 * null answer and an error. The pacing test reads the times the served
 * chain logged each request at.
 *
 * Fit: `test/rpc-call-command.test.js` tests the command line built on
 * this module, and `test/run-programmatically.test.js` the doc's example
 * of its use.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { chainCaller, readOnlyMethod } from "../rpc-call/call.js";
import { servedChain } from "./helpers/served-chain.js";
import { standInChain, TRANSACTION } from "./helpers/stand-in-chain.js";

/** A stand-in chain that answers each request with its method and params. */
const ECHO_CHAIN = Object.freeze({
  answer: (request) => ({
    jsonrpc: "2.0",
    id: request.id,
    result: { method: request.method, params: request.params },
  }),
});

/** A hash no stand-in transaction has. */
const UNKNOWN_TRANSACTION = `0x${"cd".repeat(32)}`;

/** An rpc endpoint on this computer that refuses every connection. */
const REFUSING_RPC = "http://127.0.0.1:1";

/*-
 * How much sooner than its spacing a request may come in, in
 * milliseconds: a timer can fire a millisecond or so before the time it
 * was set for, by the clock the served chain reads.
 */
const TIMER_SLACK_MS = 15;

/** The served chains a test started, which `after` stops. */
const servedChains = [];

after(async () => {
  for (const served of servedChains.splice(0)) await served.close();
});

/**
 * Serves a stand-in chain for one test, stopped once the tests end.
 *
 * @param {{answer: function(Object): Object}} chain - The stand-in chain
 * @returns {Promise<{url: string, requests: Array<{method: string, at: number}>}>} Its url, and the requests it answered
 */
async function serve(chain) {
  const served = await servedChain(chain);
  servedChains.push(served);
  return served;
}

/**
 * The chain's facts, as the top settings give them under `pulsechain`,
 * for a stand-in endpoint.
 *
 * @param {string} rpcEndpoint - The endpoint's url
 * @param {object} [spacing] - How the requests are paced
 * @param {number} [spacing.requestSpacingMs=0] - The least time between two requests, in milliseconds
 * @param {number} [spacing.traceSpacingMs=0] - The least time between two trace requests, in milliseconds
 * @returns {object} The chain's facts
 */
function chainAt(
  rpcEndpoint,
  { requestSpacingMs = 0, traceSpacingMs = 0 } = {},
) {
  return {
    chainId: 369,
    rpcEndpoint,
    batchSize: 50,
    requestSpacingMs,
    traceSpacingMs,
  };
}

describe("the methods the rpc call sends", () => {
  it("are the methods that only read, named eth_, trace_, net_, web3_, txpool_ or debug_trace", () => {
    for (const method of [
      "eth_getTransactionReceipt",
      "eth_getBlockByNumber",
      "eth_getLogs",
      "eth_call",
      "eth_blockNumber",
      "trace_transaction",
      "trace_block",
      "debug_traceTransaction",
      "net_version",
      "web3_clientVersion",
      "txpool_status",
    ])
      assert.equal(readOnlyMethod(method), true, method);
  });

  it("leave out each method that sends, signs or submits, each method of another namespace, and what is no method's name", () => {
    for (const method of [
      "eth_sendTransaction",
      "eth_sendRawTransaction",
      "eth_sign",
      "eth_signTransaction",
      "eth_signTypedData",
      "eth_signTypedData_v4",
      "eth_submitWork",
      "eth_submitHashrate",
      "personal_sign",
      "admin_peers",
      "miner_start",
      "debug_setHead",
      "",
      "eth",
      undefined,
      null,
      1,
    ])
      assert.equal(readOnlyMethod(method), false, String(method));
  });
});

describe("a chain caller", () => {
  it("sends a method with its params as given, [] when none are, and gives the endpoint's answer unchanged", async () => {
    const endpoint = await serve(ECHO_CHAIN);
    const chain = chainCaller({ chain: chainAt(endpoint.url) });
    const params = [TRANSACTION, { nested: [1, "two", null] }, false];
    assert.deepEqual(await chain.call("eth_getTransactionReceipt", params), {
      method: "eth_getTransactionReceipt",
      params,
    });
    assert.deepEqual(await chain.call("eth_blockNumber"), {
      method: "eth_blockNumber",
      params: [],
    });
  });

  it("gives null when the endpoint answers null", async () => {
    const endpoint = await serve(standInChain(5n));
    const chain = chainCaller({ chain: chainAt(endpoint.url) });
    assert.equal(
      await chain.call("eth_getTransactionReceipt", [UNKNOWN_TRANSACTION]),
      null,
    );
  });

  it("refuses a method that sends or signs, naming it, before any request", async () => {
    const endpoint = await serve(ECHO_CHAIN);
    const chain = chainCaller({ chain: chainAt(endpoint.url) });
    for (const method of ["eth_sendRawTransaction", "personal_sign"])
      await assert.rejects(chain.call(method, ["0x00"]), {
        message: `${method} is not a method that only reads: the rpc call never sends or signs a transaction`,
      });
    assert.deepEqual(endpoint.requests, []);
  });

  it("refuses params that are not an array, before any request", async () => {
    const endpoint = await serve(ECHO_CHAIN);
    const chain = chainCaller({ chain: chainAt(endpoint.url) });
    for (const params of ["[]", { 0: TRANSACTION }, null])
      await assert.rejects(
        chain.call("eth_getTransactionReceipt", params),
        /eth_getTransactionReceipt's params are not an array/,
      );
    assert.deepEqual(endpoint.requests, []);
  });

  it("throws the endpoint's error, naming the method, with the error's code and message", async () => {
    const endpoint = await serve(standInChain(5n));
    const chain = chainCaller({ chain: chainAt(endpoint.url) });
    await assert.rejects(
      chain.call("eth_getBalance", [TRANSACTION, "latest"]),
      {
        message:
          "The endpoint answered eth_getBalance with error -32601: The stand-in chain has no eth_getBalance",
      },
    );
    await assert.rejects(chain.call("eth_getTransactionReceipt", ["0x12"]), {
      message:
        'The endpoint answered eth_getTransactionReceipt with error -32602: invalid argument 0: "0x12" is not a hash of 0x and 64 hex digits',
    });
  });

  it("leaves the data out of the endpoint's error when the endpoint gives it as null, as when it gives none", async () => {
    const endpoint = await serve({
      answer: (request) => ({
        jsonrpc: "2.0",
        id: request.id,
        error: { code: -32000, message: "header not found", data: null },
      }),
    });
    const chain = chainCaller({ chain: chainAt(endpoint.url) });
    await assert.rejects(chain.call("eth_getBlockByNumber", ["0x5", false]), {
      message:
        "The endpoint answered eth_getBlockByNumber with error -32000: header not found",
    });
  });

  it("asks the endpoint given in place of the chain's", async () => {
    const endpoint = await serve(ECHO_CHAIN);
    const chain = chainCaller({
      chain: chainAt(REFUSING_RPC),
      rpcEndpoint: endpoint.url,
    });
    assert.deepEqual(await chain.call("net_version"), {
      method: "net_version",
      params: [],
    });
  });

  it("reads the chain's facts from the settings when given none, the shipped defaults with no config.json of the user's, and asks the endpoint given", async () => {
    const endpoint = await serve(ECHO_CHAIN);
    const chain = chainCaller({ rpcEndpoint: endpoint.url });
    assert.deepEqual(await chain.call("web3_clientVersion"), {
      method: "web3_clientVersion",
      params: [],
    });
  });

  it("sends its requests at least the chain's spacing apart, and its traces at least the spacing of traces apart", async () => {
    const endpoint = await serve(ECHO_CHAIN);
    const chain = chainCaller({
      chain: chainAt(endpoint.url, {
        requestSpacingMs: 60,
        traceSpacingMs: 250,
      }),
    });
    await chain.call("eth_blockNumber");
    await chain.call("eth_blockNumber");
    await chain.call("trace_transaction", [TRANSACTION]);
    await chain.call("trace_transaction", [TRANSACTION]);
    const [first, second, firstTrace, secondTrace] = endpoint.requests.map(
      ({ at }) => at,
    );
    assert.ok(second - first >= 60 - TIMER_SLACK_MS, `${second - first}`);
    assert.ok(
      firstTrace - second >= 60 - TIMER_SLACK_MS,
      `${firstTrace - second}`,
    );
    assert.ok(
      secondTrace - firstTrace >= 250 - TIMER_SLACK_MS,
      `${secondTrace - firstTrace}`,
    );
  });
});
