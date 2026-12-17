/**
 * Tests of the ratio chart and the balance checker run whole, through
 * their start files in `bin/end-user/`, in child processes, when a
 * settings file is refused. When their `config.json` is, `--help` still
 * gives the help, with the shipped defaults, and any other run stops on
 * the file's problems; when their shipped defaults, `config-example.json`,
 * are, every run stops on that file's problems, `--help` among them.
 * @module test/refused-settings.test
 *
 * Each tool reads its shipped defaults beside its own files, and the
 * user's `config.json` in the folder of the user's own files, which the
 * tests' preload names, so the test hands it a refused one through
 * crypto-price-fetchers' preload of stand-in settings
 * (`crypto-price-fetchers/lib/stand-in-settings`), never by writing the
 * file, and hands it the top `config.json`, whose `apiKeys` the key store
 * reads, empty, in place of the user's. Each run has a key file of its own
 * and no `API_KEYS_PASSWORD`.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";
import { ownFile } from "../lib/own-folder.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * Runs a command line with settings files standing in with text the test
 * gives, and the top `config.json` empty: a `config-example.json` at its
 * path in the repo, and a `config.json` at its path in the folder of the
 * user's own files.
 *
 * @param {string} script - The command line, from the repo's top folder
 * @param {Object<string, string>} standIns - Each settings file, by its path from the repo's top folder, or from the folder of the user's own files, with the text it is to give
 * @param {string[]} args - The arguments
 * @returns {import('node:child_process').SpawnSyncReturns<string>} The run
 */
function runWithSettings(script, standIns, args) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pa-refused-"));
  const files = { "config.json": "{}", ...standIns };
  const env = {
    ...process.env,
    API_KEYS_FILE_PATH: path.join(folder, "no-api-keys.json"),
    ...standInSettings(
      Object.fromEntries(
        Object.entries(files).map(([file, text]) => [
          file.endsWith("config-example.json")
            ? path.join(REPO_TOP, file)
            : ownFile(file),
          text,
        ]),
      ),
    ),
  };
  delete env.API_KEYS_PASSWORD;
  try {
    return spawnSync(
      process.execPath,
      [
        "--import",
        STAND_IN_SETTINGS_PRELOAD,
        path.join(REPO_TOP, script),
        ...args,
      ],
      { env, cwd: folder, encoding: "utf8", timeout: 30000 },
    );
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/**
 * A tool's shipped defaults, as committed.
 *
 * @param {string} file - The file, from the repo's top folder
 * @returns {Object} Its settings
 */
function shipped(file) {
  return JSON.parse(fs.readFileSync(path.join(REPO_TOP, file), "utf8"));
}

/** Two tokens' contracts, for a ratio. */
const TOKENS = [
  "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39",
  "0xA1077a294dDE1B09bB078844df40758a5D0f9a27",
];

describe("the ratio chart, with config.json refused", () => {
  const refused = JSON.stringify({ maxCandles: 0 });
  const run = (args, standIns = {}) =>
    runWithSettings(
      "bin/end-user/pulse-token-ratio.js",
      { "chart-price-ratio/config.json": refused, ...standIns },
      args,
    );

  it("answers --help with its help, its defaults the shipped ones, read from config-example.json", () => {
    const moved = {
      ...shipped("chart-price-ratio/config-example.json"),
      maxCandles: 77,
    };
    const help = run(["--help"], {
      "chart-price-ratio/config-example.json": JSON.stringify(moved),
    });
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /^Usage: pulse-token-ratio/);
    assert.ok(help.stdout.includes("(default: 77)"), help.stdout);
  });

  it("stops any other run, with exit code 1, on the file's problems", () => {
    const stopped = run(TOKENS);
    assert.equal(stopped.status, 1);
    assert.match(
      stopped.stderr,
      /config\.json → maxCandles must be a whole number above 0; it is 0/,
    );
  });
});

describe("the ratio chart, with its shipped defaults refused", () => {
  it("stops every run, --help among them, on the file's problems", () => {
    const { maxCandles, ...rest } = shipped(
      "chart-price-ratio/config-example.json",
    );
    assert.equal(typeof maxCandles, "number");
    const help = runWithSettings(
      "bin/end-user/pulse-token-ratio.js",
      { "chart-price-ratio/config-example.json": JSON.stringify(rest) },
      ["--help"],
    );
    assert.equal(help.status, 1);
    assert.equal(help.stdout, "");
    assert.equal(
      help.stderr,
      "Error: chart-price-ratio/config-example.json → maxCandles is missing\n",
    );
  });
});

describe("the balance checker, with config.json refused", () => {
  const refused = JSON.stringify({ defaultRpc: "not an url" });
  const run = (args, standIns = {}) =>
    runWithSettings(
      "bin/end-user/check-token-balance.js",
      { "check-token-balance/config.json": refused, ...standIns },
      args,
    );

  it("answers --help with its help, its default the shipped one, read from config-example.json", () => {
    const moved = {
      ...shipped("check-token-balance/config-example.json"),
      defaultRpc: "https://rpc.moved.example",
    };
    const help = run(["--help"], {
      "check-token-balance/config-example.json": JSON.stringify(moved),
    });
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /^Usage: check-token-balance/);
    assert.ok(
      help.stdout.includes('(default: "https://rpc.moved.example")'),
      help.stdout,
    );
  });

  it("stops any other run, with exit code 1, on the file's problems", () => {
    const stopped = run([
      "--address",
      TOKENS[0],
      "--block",
      "1",
      "--tokens",
      "Pulse_Native_Gas_Token",
    ]);
    assert.equal(stopped.status, 1);
    assert.match(
      stopped.stderr,
      /check-token-balance\/config\.json → defaultRpc must be an http or https url/,
    );
  });

  it("names a missing --block or --date before the file's problems", () => {
    const stopped = run([
      "--address",
      TOKENS[0],
      "--tokens",
      "Pulse_Native_Gas_Token",
    ]);
    assert.equal(stopped.status, 1);
    assert.match(stopped.stderr, /give --block or --date/);
    assert.doesNotMatch(stopped.stderr, /defaultRpc/);
  });
});
