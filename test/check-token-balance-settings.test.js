/**
 * Tests of the balance checker's settings (`check-token-balance/settings.js`):
 * the shipped defaults, `config-example.json`, with `config.json` laid
 * over them, both beside the checker's files, each checked against its
 * JSON Schema before the checker takes it.
 * @module test/check-token-balance-settings.test
 *
 * The settings files are written in a temp folder of the test's own,
 * removed afterwards. Since the checker reads the files beside its own
 * files, a run with a file of the test's is a run of a copy of the
 * checker's files in that folder, whose `node_modules` is a link to the
 * checker's own, and whose config-example.json holds the committed
 * settings with an endpoint of the test's own, so a run tells the shipped
 * default from one written in the code. A run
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

/** The balance checker's folder, and its shipped defaults. */
const CHECKER_FOLDER = fileURLToPath(
  new URL("../check-token-balance/", import.meta.url),
);
const SHIPPED = path.join(CHECKER_FOLDER, "config-example.json");

/** Shipped defaults of the test's own, whose endpoint no code holds. */
const TEST_SHIPPED = Object.freeze({
  defaultRpc: "https://shipped.example.com",
});

/** The copy's shipped default endpoint, which no code holds. */
const COPY_SHIPPED_RPC = "https://rpc.moved.example";

/** A wallet. */
const WALLET = `0x${"5e".repeat(20)}`;

let folder;
let copy;

before(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "pulsechain-analytics-rpc-"));
  copy = path.join(folder, "check-token-balance");
  fs.mkdirSync(copy);
  for (const file of fs.readdirSync(CHECKER_FOLDER)) {
    if (file.endsWith(".js") || file === "package.json") {
      fs.copyFileSync(path.join(CHECKER_FOLDER, file), path.join(copy, file));
    }
  }
  writeCopyShipped();
  fs.symlinkSync(
    path.join(CHECKER_FOLDER, "node_modules"),
    path.join(copy, "node_modules"),
    "dir",
  );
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
 * Runs the copy of the checker with the arguments given, and with a
 * config.json of the text given beside it, or none, from the temp folder.
 *
 * @param {?string} configText - The config.json, or null for none
 * @param {string[]} args - The arguments
 * @returns {{status: number, stdout: string, stderr: string}} How it ended
 */
function runCopy(configText, args) {
  const configFile = path.join(copy, "config.json");
  if (configText === null) fs.rmSync(configFile, { force: true });
  else fs.writeFileSync(configFile, configText);
  return spawnSync(process.execPath, [path.join(copy, "index.js"), ...args], {
    cwd: folder,
    encoding: "utf8",
    timeout: 30_000,
  });
}

/**
 * Runs the copy of the checker on a wallet's PLS at a block, with a
 * config.json of the text given beside it, from the temp folder.
 *
 * @param {string} configText - The config.json
 * @param {string} [block='abc'] - The block, which the checker refuses unless it is a whole number
 * @returns {{status: number, stdout: string, stderr: string}} How it ended
 */
function runWith(configText, block = "abc") {
  return runCopy(configText, [
    "--address",
    WALLET,
    "--tokens",
    "Pulse_Native_Gas_Token",
    "--block",
    block,
  ]);
}

/**
 * Writes the copy's config-example.json: the committed settings, with the
 * copy's own endpoint.
 *
 * @returns {void}
 */
function writeCopyShipped() {
  const committed = JSON.parse(fs.readFileSync(SHIPPED, "utf8"));
  fs.writeFileSync(
    path.join(copy, "config-example.json"),
    JSON.stringify({ ...committed, defaultRpc: COPY_SHIPPED_RPC }),
  );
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
        "check-token-balance/config.json → defaultRPC is not a setting this tool reads",
        "check-token-balance/config.json → defaultRpc must be an http or https url; it is 5",
      ].join("\n"),
    });
  });
});

describe("check-token-balance/index.js, with a config.json it refuses", () => {
  it("reads the config.json beside its files, not the one of the folder it runs in", () => {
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
    assert.match(
      ended.stderr,
      /^Error: check-token-balance\/config\.json → defaultRpc must be an http or https url; it is "rpc\.example\.com"$/m,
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
    const ended = runCopy("{ not json", ["--help"]);
    assert.equal(ended.status, 0, ended.stderr);
    assert.ok(
      ended.stdout.includes(`(default: "${COPY_SHIPPED_RPC}")`),
      ended.stdout,
    );
  });
});

describe("check-token-balance/index.js, on its shipped defaults", () => {
  it("defaults --rpc to config-example.json's endpoint, with a notice, when there is no config.json", () => {
    const ended = runCopy(null, ["--help"]);
    assert.equal(ended.status, 0, ended.stderr);
    assert.ok(
      ended.stdout.includes(`(default: "${COPY_SHIPPED_RPC}")`),
      ended.stdout,
    );
    assert.match(ended.stderr, /--rpc defaults to the shipped default/);
  });

  it("stops every run, --help among them, naming the setting, when config-example.json leaves it out", () => {
    const shippedCopy = path.join(copy, "config-example.json");
    fs.writeFileSync(shippedCopy, "{}");
    try {
      const ended = runCopy(
        JSON.stringify({ defaultRpc: "https://rpc.example.com" }),
        ["--help"],
      );
      assert.equal(ended.status, 1);
      assert.equal(ended.stdout, "");
      assert.equal(
        ended.stderr,
        "Error: check-token-balance/config-example.json → defaultRpc is missing\n",
      );
    } finally {
      writeCopyShipped();
    }
  });
});
