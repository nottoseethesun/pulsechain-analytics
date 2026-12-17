/**
 * Tests of the balance checker's settings (`check-token-balance/settings.js`):
 * the shipped defaults, `config-example.json`, beside the checker's files,
 * with the user's `config.json`, in the folder of the user's own files,
 * laid over them, each checked against its JSON Schema before the checker
 * takes it.
 * @module test/check-token-balance-settings.test
 *
 * The settings files are written in a temp folder of the test's own,
 * removed afterwards: the user's `config.json` in a folder laid out as the
 * folder of the user's own files, which `XDG_CONFIG_HOME` names for a run
 * (`ownFilesIn`). A run of the checker, through its start file, is handed
 * shipped defaults of the test's own at the path of the committed ones, by
 * crypto-price-fetchers' preload of stand-in settings (`withStandIns`):
 * the committed settings with an endpoint of the test's own, so a run
 * tells the shipped default from one written in the code. A run
 * whose settings the checker takes is given `--block abc`, which the
 * checker refuses as it parses, so it asks no chain; a run whose settings
 * are refused stops before its action, on the file's problems, so it asks
 * no chain either.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  defaultRpcFrom,
  readShippedSettings,
} from "../check-token-balance/settings.js";
import { ownFile } from "../lib/own-folder.js";
import { ownFilesIn, withStandIns } from "./helpers/own-files.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The committed shipped defaults, beside the checker's files. */
const SHIPPED = path.join(
  REPO_TOP,
  "check-token-balance",
  "config-example.json",
);

const TEST_SHIPPED = Object.freeze({
  defaultRpc: "https://shipped.example.com",
});

/** The endpoint of the shipped defaults a run of the checker is handed. */
const STAND_IN_SHIPPED_RPC = "https://rpc.moved.example";

const WALLET = `0x${"5e".repeat(20)}`;

let folder;
let configHome;

before(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "pulsechain-analytics-rpc-"));
  configHome = path.join(folder, "config-home");
});

after(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * Writes a config.json of the text given in the temp folder.
 *
 * @param {string} text - The file's text
 * @returns {string} Its path
 */
function writeConfig(text) {
  const file = path.join(folder, "config.json");
  fs.writeFileSync(file, text);
  return file;
}

/**
 * The user's config.json of the checker, in the test's folder of the
 * user's own files.
 *
 * @returns {string} Its path
 */
function ownConfigFile() {
  return ownFile("check-token-balance/config.json", {
    XDG_CONFIG_HOME: configHome,
  });
}

/**
 * The shipped defaults a run is handed: the committed settings, with the
 * test's own endpoint.
 *
 * @returns {string} Their text
 */
function standInShipped() {
  const committed = JSON.parse(fs.readFileSync(SHIPPED, "utf8"));
  return JSON.stringify({ ...committed, defaultRpc: STAND_IN_SHIPPED_RPC });
}

/**
 * Runs the checker, through its start file, from the temp folder, with
 * the arguments given, a config.json of the text given in the test's
 * folder of the user's own files, or none, and the shipped defaults given.
 *
 * @param {?string} configText - The user's config.json, or null for none
 * @param {string[]} args - The arguments
 * @param {string} [shippedText] - The shipped defaults: the committed ones, with the test's own endpoint, unless a test gives others
 * @returns {{status: number, stdout: string, stderr: string}} How it ended
 */
function runChecker(configText, args, shippedText = standInShipped()) {
  if (configText === null) fs.rmSync(ownConfigFile(), { force: true });
  else
    ownFilesIn(configHome, { "check-token-balance/config.json": configText });
  return spawnSync(
    process.execPath,
    [path.join(REPO_TOP, "bin", "end-user", "check-token-balance.js"), ...args],
    {
      cwd: folder,
      env: {
        ...process.env,
        XDG_CONFIG_HOME: configHome,
        ...withStandIns({ [SHIPPED]: shippedText }),
      },
      encoding: "utf8",
      timeout: 30_000,
    },
  );
}

/**
 * Runs the checker on a wallet's PLS at a block, with a config.json of the
 * text given in the test's folder of the user's own files.
 *
 * @param {string} configText - The config.json
 * @param {string} [block='abc'] - The block, which the checker refuses unless it is a whole number
 * @returns {{status: number, stdout: string, stderr: string}} How it ended
 */
function runWith(configText, block = "abc") {
  return runChecker(configText, [
    "--address",
    WALLET,
    "--tokens",
    "Pulse_Native_Gas_Token",
    "--block",
    block,
  ]);
}

describe("readShippedSettings", () => {
  it("reads the committed config-example.json, which holds every setting", () => {
    assert.deepEqual(
      readShippedSettings(),
      JSON.parse(fs.readFileSync(SHIPPED, "utf8")),
    );
  });

  it("refuses shipped defaults that leave a setting out, naming it", () => {
    const file = path.join(folder, "config-example.json");
    fs.writeFileSync(file, "{}");
    assert.throws(() => readShippedSettings(file), {
      message:
        "check-token-balance/config-example.json → defaultRpc is missing",
    });
  });
});

describe("defaultRpcFrom", () => {
  it("takes config.json's endpoint, in place of the shipped one", () => {
    assert.equal(
      defaultRpcFrom(
        TEST_SHIPPED,
        writeConfig(JSON.stringify({ defaultRpc: "https://rpc.example.com" })),
      ),
      "https://rpc.example.com",
    );
  });

  it("gives the shipped default for a config.json that names none", () => {
    assert.equal(
      defaultRpcFrom(TEST_SHIPPED, writeConfig("{}")),
      TEST_SHIPPED.defaultRpc,
    );
  });

  it("gives the shipped default, with a notice, when there is no config.json", () => {
    const notices = [];
    assert.equal(
      defaultRpcFrom(TEST_SHIPPED, path.join(folder, "none.json"), (notice) =>
        notices.push(notice),
      ),
      TEST_SHIPPED.defaultRpc,
    );
    assert.equal(notices.length, 1);
    assert.match(
      notices[0],
      /none\.json: --rpc defaults to the shipped default/,
    );
  });

  it("refuses a key the schema does not name, listing it with the endpoint's problem", () => {
    const file = writeConfig(
      JSON.stringify({ defaultRPC: "https://rpc.example.com", defaultRpc: 5 }),
    );
    assert.throws(() => defaultRpcFrom(TEST_SHIPPED, file), {
      message: [
        `${file} → defaultRPC is not a setting this tool reads`,
        `${file} → defaultRpc must be an http or https url; it is 5`,
      ].join("\n"),
    });
  });
});

describe("check-token-balance/index.js, with a config.json it refuses", () => {
  it("reads the config.json in the folder of the user's own files, not the one of the folder it runs in", () => {
    fs.writeFileSync(path.join(folder, "config.json"), "{ not json");
    const ended = runWith(
      JSON.stringify({ defaultRpc: "https://rpc.example.com" }),
    );
    assert.equal(ended.status, 1);
    assert.doesNotMatch(ended.stderr, /not valid JSON/);
    assert.match(ended.stderr, /--block/);
  });

  it("stops with exit code 1, naming the file, when config.json is not JSON", () => {
    const ended = runWith('{ defaultRpc: "https://rpc.example.com" }', "1");
    assert.equal(ended.status, 1);
    assert.match(ended.stderr, /^Error: \S*config\.json is not valid JSON: /m);
    assert.doesNotMatch(ended.stderr, /--block/);
  });

  it("stops with exit code 1, naming the setting, when defaultRpc is not an http or https url", () => {
    const ended = runWith(
      JSON.stringify({ defaultRpc: "rpc.example.com" }),
      "1",
    );
    assert.equal(ended.status, 1);
    assert.ok(
      ended.stderr
        .split("\n")
        .includes(
          `Error: ${ownConfigFile()} → defaultRpc must be an http or https url; it is "rpc.example.com"`,
        ),
      ended.stderr,
    );
    assert.doesNotMatch(ended.stderr, /--block/);
  });

  it("names a mistake in an option first, when config.json is refused too", () => {
    const ended = runWith(JSON.stringify({ defaultRpc: "rpc.example.com" }));
    assert.equal(ended.status, 1);
    assert.match(ended.stderr, /--block/);
    assert.doesNotMatch(ended.stderr, /defaultRpc/);
  });

  it("shows the shipped default, read from config-example.json, in --help", () => {
    const ended = runChecker("{ not json", ["--help"]);
    assert.equal(ended.status, 0, ended.stderr);
    assert.ok(
      ended.stdout.includes(`(default: "${STAND_IN_SHIPPED_RPC}")`),
      ended.stdout,
    );
  });
});

describe("check-token-balance/index.js, on its shipped defaults", () => {
  it("defaults --rpc to config-example.json's endpoint, with a notice, when there is no config.json", () => {
    const ended = runChecker(null, ["--help"]);
    assert.equal(ended.status, 0, ended.stderr);
    assert.ok(
      ended.stdout.includes(`(default: "${STAND_IN_SHIPPED_RPC}")`),
      ended.stdout,
    );
    assert.match(ended.stderr, /--rpc defaults to the shipped default/);
  });

  it("stops every run, --help among them, naming the setting, when config-example.json leaves it out", () => {
    const ended = runChecker(
      JSON.stringify({ defaultRpc: "https://rpc.example.com" }),
      ["--help"],
      "{}",
    );
    assert.equal(ended.status, 1);
    assert.equal(ended.stdout, "");
    assert.equal(
      ended.stderr,
      "Error: check-token-balance/config-example.json → defaultRpc is missing\n",
    );
  });
});
