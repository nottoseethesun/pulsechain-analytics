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
 */

import { describe, it, after } from "node:test";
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

/** The endpoint the tests name, which the stand-in chain answers for, so a call reads no settings file of the owner's. */
const ENDPOINT = "https://rpc.stand-in.test";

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
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pa-endpoint-"));
    const settings = path.join(folder, "config.json");
    const shipped = JSON.parse(
      fs.readFileSync(path.join(REPO_TOP, "config-example.json"), "utf8"),
    );
    fs.writeFileSync(
      settings,
      JSON.stringify({
        ...shipped,
        pulsechain: {
          ...shipped.pulsechain,
          rpcEndpoint: "https://rpc.moved.example",
        },
      }),
    );
    urls.length = 0;
    /*-
     *  TEST-ONLY change to the process's environment, for this call alone:
     *  the module reads the top settings when it is called, from the file
     *  PROJECT_CONFIG_FILE_PATH names, and the variable is put back after.
     */
    const named = process.env.PROJECT_CONFIG_FILE_PATH;
    process.env.PROJECT_CONFIG_FILE_PATH = settings;
    try {
      await getTokenTransferred(TRANSACTION, TOKEN, WALLET);
    } finally {
      if (named === undefined) delete process.env.PROJECT_CONFIG_FILE_PATH;
      else process.env.PROJECT_CONFIG_FILE_PATH = named;
      fs.rmSync(folder, { recursive: true, force: true });
    }
    assert.deepEqual([...new Set(urls)], ["https://rpc.moved.example"]);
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
