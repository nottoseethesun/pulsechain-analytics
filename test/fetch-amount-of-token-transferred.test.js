/**
 * Tests for fetch-amount-of-token-transferred.js, which reads how much of a
 * token one PulseChain transaction sent a wallet.
 * @module test/fetch-amount-of-token-transferred.test
 *
 * `getTokenTransferred` asks a PulseChain rpc endpoint, through ethers, for
 * the transaction's receipt and the token's decimals. The tests answer
 * those requests from the stand-in chain in `helpers/stand-in-chain.js`,
 * routed there by `helpers/ethers-stand-in.js`, so they ask nothing outside
 * the computer. ethers' own http is put back once the tests end. The cases
 * are the ones the Sheets script is held to too (`helpers/transfer-cases.js`).
 * One test runs the module in a child process instead, whose ethers fetch
 * refuses every request, and holds the program to ending once the call
 * has thrown.
 *
 * Each call reads the repo's top settings, for the chain's id, so the
 * tests name a settings file of their own in `PROJECT_CONFIG_FILE_PATH`:
 * one that is not there, so that a call, the child's among them, reads
 * only the shipped `config-example.json`, never the owner's
 * `config.json`, or one a test writes.
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTokenTransferred } from "../fetch-amount-of-token-transferred.js";
import {
  TOKEN,
  WALLET,
  TRANSACTION,
  standInChain,
} from "./helpers/stand-in-chain.js";
import { TRANSFER_CASES } from "./helpers/transfer-cases.js";
import {
  useStandInChain,
  useEthersOwnHttp,
} from "./helpers/ethers-stand-in.js";

/** The repo's top folder, whose settings name PulseChain's rpc endpoint. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The endpoint the tests name, which the stand-in chain answers for. */
const ENDPOINT = "https://rpc.stand-in.test";

/** The folder of the settings file the tests name, which is never written. */
let noSettingsFolder;

/** What `PROJECT_CONFIG_FILE_PATH` named before the tests, put back after them. */
let namedBefore;

/**
 * Names the file `PROJECT_CONFIG_FILE_PATH` names, or names none when
 * given none.
 *
 * @param {string|undefined} file - The settings file
 */
function nameSettingsFile(file) {
  if (file === undefined) delete process.env.PROJECT_CONFIG_FILE_PATH;
  else process.env.PROJECT_CONFIG_FILE_PATH = file;
}

/*-
 *  TEST-ONLY change to the process's environment, for this file's tests:
 *  the module reads the top settings when it is called, from the file
 *  PROJECT_CONFIG_FILE_PATH names, here one that is not there, and the
 *  variable is put back after.
 */
before(() => {
  noSettingsFolder = fs.mkdtempSync(path.join(os.tmpdir(), "pa-no-settings-"));
  namedBefore = process.env.PROJECT_CONFIG_FILE_PATH;
  nameSettingsFile(path.join(noSettingsFolder, "config.json"));
});

after(() => {
  nameSettingsFile(namedBefore);
  fs.rmSync(noSettingsFolder, { recursive: true, force: true });
});

/**
 * Makes a call with the top settings read from a file the test writes,
 * holding the settings given, then names the file the tests name again
 * and removes the one it wrote.
 *
 * @param {object} settings - What the file holds
 * @param {function(): Promise<*>} call - The call
 * @returns {Promise<*>} What the call gave
 */
async function withSettings(settings, call) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pa-settings-"));
  const file = path.join(folder, "config.json");
  fs.writeFileSync(file, JSON.stringify(settings));
  const named = process.env.PROJECT_CONFIG_FILE_PATH;
  nameSettingsFile(file);
  try {
    return await call();
  } finally {
    nameSettingsFile(named);
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

describe("getTokenTransferred, the Node script", () => {
  after(useEthersOwnHttp);

  for (const {
    name,
    chain,
    amount,
    error,
    transaction = TRANSACTION,
    token = TOKEN,
    wallet = WALLET,
  } of TRANSFER_CASES) {
    it(name, async () => {
      useStandInChain(chain());
      if (error === undefined) {
        assert.equal(
          await getTokenTransferred(transaction, token, wallet, ENDPOINT),
          amount,
        );
      } else {
        await assert.rejects(
          getTokenTransferred(transaction, token, wallet, ENDPOINT),
          error,
        );
      }
    });
  }

  it("asks the endpoint it is given, and, given none, the one the repo's top settings name", async () => {
    const urls = [];
    useStandInChain(standInChain(250n), urls);
    await getTokenTransferred(
      TRANSACTION,
      TOKEN,
      WALLET,
      "https://rpc.given.example",
    );
    assert.deepEqual([...new Set(urls)], ["https://rpc.given.example"]);
    const shipped = JSON.parse(
      fs.readFileSync(path.join(REPO_TOP, "config-example.json"), "utf8"),
    );
    urls.length = 0;
    await withSettings(
      {
        ...shipped,
        pulsechain: {
          ...shipped.pulsechain,
          rpcEndpoint: "https://rpc.moved.example",
        },
      },
      () => getTokenTransferred(TRANSACTION, TOKEN, WALLET),
    );
    assert.deepEqual([...new Set(urls)], ["https://rpc.moved.example"]);
  });

  it("reads the chain's id from the top settings on each call, an endpoint given or not, so a chain id they refuse stops even a call given an endpoint", async () => {
    useStandInChain(standInChain(250n));
    await assert.rejects(
      withSettings({ pulsechain: { chainId: 0 } }, () =>
        getTokenTransferred(TRANSACTION, TOKEN, WALLET, ENDPOINT),
      ),
      /chainId/,
    );
  });

  it("takes the addresses in any case", async () => {
    useStandInChain(standInChain(250n));
    assert.equal(
      await getTokenTransferred(
        TRANSACTION,
        TOKEN.toLowerCase(),
        WALLET.toUpperCase().replace("0X", "0x"),
        ENDPOINT,
      ),
      250,
    );
  });
});

describe("getTokenTransferred, after a read that fails", () => {
  it("lets the program that called it end, after a read that fails", () => {
    const moduleUrl = new URL(
      "../fetch-amount-of-token-transferred.js",
      import.meta.url,
    ).href;
    const code = [
      'import { ethers } from "ethers";',
      `import { getTokenTransferred } from ${JSON.stringify(moduleUrl)};`,
      "ethers.FetchRequest.registerGetUrl(async () => {",
      '  throw new Error("connect ECONNREFUSED");',
      "});",
      "try {",
      `  await getTokenTransferred("0x${"ab".repeat(32)}", "${TOKEN}", "${WALLET}", "${ENDPOINT}");`,
      "} catch {",
      '  console.log("threw");',
      "}",
    ].join("\n");
    const run = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", code],
      {
        cwd: path.join(import.meta.dirname, ".."),
        encoding: "utf8",
        timeout: 5000,
      },
    );
    assert.equal(run.stdout.trim(), "threw");
    assert.equal(run.status, 0);
  });
});
