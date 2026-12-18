/**
 * Tests of the rpc call's command line, run as its owner runs it, through
 * its start file, `bin/end-user/rpc-call.js`, in a child process from the
 * repo's top folder, against a stand-in PulseChain endpoint served on the
 * computer (`helpers/served-chain.js`).
 * @module test/rpc-call-command.test
 *
 * What: the command prints the endpoint's answer to one request, a method
 * that only reads, as JSON on stdout, so a test holds it to that output,
 * to the endpoint it asks, and to its refusals and exit codes.
 *
 * How: each run reads a top `config.json` of the test's own in place of
 * the owner's, handed to it through crypto-price-fetchers' preload of
 * stand-in settings, which names the endpoint the run asks when `--rpc` is
 * not given: the served stand-in, or an endpoint on this computer that
 * refuses every connection, so a run that asks it shows in its exit code.
 * The served stand-in logs every request, so a test can tell that a
 * refused run asked nothing.
 *
 * Fit: `test/rpc-call.test.js` tests the module the command is built on,
 * and `test/command-line-help.test.js` its help.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";
import { ownFile } from "../lib/own-folder.js";
import { servedChain } from "./helpers/served-chain.js";
import { standInChain, TRANSACTION } from "./helpers/stand-in-chain.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** An rpc endpoint on this computer that refuses every connection. */
const REFUSING_RPC = "http://127.0.0.1:1";

/** A hash no stand-in transaction has. */
const UNKNOWN_TRANSACTION = `0x${"cd".repeat(32)}`;

/** The served chains a test started, which `after` stops. */
const servedChains = [];

after(async () => {
  for (const served of servedChains.splice(0)) await served.close();
});

/**
 * Serves the stand-in PulseChain endpoint for one test, stopped once the
 * tests end.
 *
 * @returns {Promise<{url: string, requests: Array<{method: string, at: number}>, chain: {answer: function(Object): Object}}>} Its url, the requests it answered, and the chain it serves
 */
async function serve() {
  const chain = standInChain(5n);
  const served = await servedChain(chain);
  servedChains.push(served);
  return { ...served, chain };
}

/**
 * The stand-in's answer to a request, as the run should print it.
 *
 * @param {{answer: function(Object): Object}} chain - The stand-in chain
 * @param {string} method - The method
 * @param {Array<*>} params - Its params
 * @returns {string} The answer's result, as JSON indented by two spaces, and a newline
 */
function printed(chain, method, params) {
  const { result } = chain.answer({ jsonrpc: "2.0", id: 1, method, params });
  return `${JSON.stringify(result, null, 2)}\n`;
}

/**
 * Runs the command through its start file, with a top `config.json` of the
 * test's own, whose endpoint is the one given and whose requests go out
 * with no wait.
 *
 * @param {string[]} args - Its arguments
 * @param {string} settingsEndpoint - The endpoint the top `config.json` names
 * @param {object} [extraSettings] - More of the top `config.json`'s settings
 * @returns {Promise<{status: number, stdout: string, stderr: string}>} How it ended, and what it printed
 */
function runRpcCall(args, settingsEndpoint, extraSettings = {}) {
  const topSettings = {
    pulsechain: {
      rpcEndpoint: settingsEndpoint,
      requestSpacingMs: 0,
      traceSpacingMs: 0,
    },
    ...extraSettings,
  };
  const settings = standInSettings({
    [ownFile("config.json")]: JSON.stringify(topSettings),
  });
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "--import",
        STAND_IN_SETTINGS_PRELOAD,
        "bin/end-user/rpc-call.js",
        ...args,
      ],
      { cwd: REPO_TOP, env: { ...process.env, ...settings }, timeout: 30_000 },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

/**
 * Asserts that a run stopped with exit code 1, naming what it refused, and
 * printed nothing on stdout.
 *
 * @param {{status: number, stdout: string, stderr: string}} run - The run
 * @param {string} named - What its message names
 */
function assertRefused(run, named) {
  assert.equal(run.status, 1);
  assert.equal(run.stdout, "");
  assert.ok(run.stderr.includes(named), run.stderr);
}

describe("the rpc call's command", () => {
  it("prints the endpoint's answer as JSON indented by two spaces, from the endpoint --rpc names, with exit code 0", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(
      [
        "eth_getTransactionReceipt",
        JSON.stringify([TRANSACTION]),
        "--rpc",
        endpoint.url,
      ],
      REFUSING_RPC,
    );
    assert.equal(run.stderr, "");
    assert.equal(run.status, 0);
    assert.equal(
      run.stdout,
      printed(endpoint.chain, "eth_getTransactionReceipt", [TRANSACTION]),
    );
    assert.deepEqual(
      endpoint.requests.map(({ method }) => method),
      ["eth_getTransactionReceipt"],
    );
  });

  it("asks the endpoint of the top settings when --rpc is not given, and sends [] when the params are left out", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(["eth_blockNumber"], endpoint.url);
    assert.equal(run.stderr, "");
    assert.equal(run.status, 0);
    assert.equal(run.stdout, printed(endpoint.chain, "eth_blockNumber", []));
  });

  it("prints null when the endpoint answers null, with exit code 0", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(
      ["eth_getTransactionReceipt", JSON.stringify([UNKNOWN_TRANSACTION])],
      endpoint.url,
    );
    assert.equal(run.stderr, "");
    assert.equal(run.status, 0);
    assert.equal(run.stdout, "null\n");
  });

  it("prints the endpoint's error on stderr, with its code and message, and nothing on stdout, with exit code 1", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(
      ["eth_getBalance", JSON.stringify([TRANSACTION, "latest"])],
      endpoint.url,
    );
    assertRefused(
      run,
      "The endpoint answered eth_getBalance with error -32601: The stand-in chain has no eth_getBalance",
    );
  });

  it("refuses a method that sends or signs, naming it, before any request", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(
      ["eth_sendRawTransaction", '["0x00"]'],
      endpoint.url,
    );
    assertRefused(run, "eth_sendRawTransaction");
    assert.deepEqual(endpoint.requests, []);
  });

  it("refuses params that are not a JSON array, naming them, before any request", async () => {
    const endpoint = await serve();
    for (const params of ['{"hash": 1}', "not json", '"0x12"']) {
      const run = await runRpcCall(
        ["eth_getTransactionReceipt", params],
        endpoint.url,
      );
      assertRefused(run, "params");
    }
    assert.deepEqual(endpoint.requests, []);
  });

  it("refuses an --rpc that is not an http or https url, naming it, before any request", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(
      ["eth_blockNumber", "--rpc", "ftp://127.0.0.1/"],
      endpoint.url,
    );
    assertRefused(run, "--rpc");
    assert.deepEqual(endpoint.requests, []);
  });

  it("stops on a top config.json its schema refuses, naming the problem, before any request", async () => {
    const endpoint = await serve();
    const run = await runRpcCall(["eth_blockNumber"], endpoint.url, {
      colour: "blue",
    });
    assertRefused(run, "colour");
    assert.deepEqual(endpoint.requests, []);
  });

  it("ends with exit code 1 when the endpoint cannot be reached, naming the endpoint and the method", async () => {
    const run = await runRpcCall(["eth_blockNumber"], REFUSING_RPC);
    assertRefused(run, `Could not ask ${REFUSING_RPC} eth_blockNumber:`);
  });
});
