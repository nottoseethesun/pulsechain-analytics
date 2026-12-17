/**
 * Tests of the move of the user's files out of a clone's folders
 * (`tools/migration/`): each program that reads a user's file stops while
 * the clone holds one, naming it and the migrate program, and a run that
 * asks for a help goes on; the migrate program moves each file to the
 * same path in the folder of the user's own files, keeping its mode, and
 * a second run finds none left; and git ignores each file of the list at
 * its place in the clone, so one left there is never committed.
 * @module test/files-left-in-clone.test
 *
 * Each program runs in a child process, from the repo's top folder, with
 * the environment of the tests' preload: the folder of the user's own
 * files is one of the tests' own, and every file of the list is hidden
 * from the program, as in a clone that holds none, but the one a test
 * stands in at its path in the clone, through crypto-price-fetchers'
 * preload of stand-in settings, loaded after the hiding one
 * (`withStandIns`). No test writes in the clone's folders. The migrate
 * program is run from a copy of its files in a temp folder, laid out as a
 * clone, with the repo's packages linked in, so it moves only the test's
 * own files, never the owner's.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MIGRATE_COMMAND } from "crypto-price-fetchers/util/migration/files-left-in-clone";
import { ownFolder } from "../lib/own-folder.js";
import { CLONE_FILES } from "../tools/migration/clone-files.js";
import { withStandIns } from "./helpers/own-files.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * Each program that reads a user's file, by its start file, with a file
 * of the list it reads.
 */
const PROGRAMS = Object.freeze({
  "bin/end-user/check-token-balance.js": "check-token-balance/config.json",
  "bin/end-user/fetch-amount-of-token-transferred.js":
    "src/for-google-apps/check-token-balance/config.json",
  "bin/end-user/manage-api-keys.js": "api-keys.json",
  "bin/end-user/pulse-token-ratio.js": "chart-price-ratio/config.json",
  "bin/end-user/summ-link.js": "summ-link/config.json",
  "bin/end-user/summ-sweep.js": "summ-sweep/config.json",
});

/** The temp folders the tests made, removed after them. */
const made = [];

after(() => {
  for (const folder of made)
    fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * Runs a program from the repo's top folder, with files of the list stood
 * in at their paths in the clone.
 *
 * @param {string} startFile - The program's start file, from the repo's top folder
 * @param {string[]} files - The files of the list to stand in, each by its path from the top folder
 * @param {string[]} args - The arguments
 * @returns {import('node:child_process').SpawnSyncReturns<string>} The run
 */
function runWithFilesLeft(startFile, files, args) {
  const standIns = Object.fromEntries(
    files.map((file) => [path.join(REPO_TOP, file), "{}"]),
  );
  const env = { ...process.env, ...withStandIns(standIns) };
  delete env.API_KEYS_PASSWORD;
  return spawnSync(process.execPath, [startFile, ...args], {
    cwd: REPO_TOP,
    env,
    encoding: "utf8",
    timeout: 30_000,
  });
}

describe("each program that reads a user's file, while the clone holds one", () => {
  for (const [startFile, file] of Object.entries(PROGRAMS)) {
    it(`${startFile} stops with exit code 1, naming ${file} and the migrate program, and answers --help`, () => {
      const stopped = runWithFilesLeft(startFile, [file], []);
      assert.equal(stopped.status, 1, stopped.stderr);
      assert.equal(stopped.stdout, "");
      assert.equal(
        stopped.stderr,
        `Error: ${path.join(REPO_TOP, file)} is no longer read: the programs read your files from ${ownFolder()}. Run ${MIGRATE_COMMAND} in the clone's top folder to move them there.\n`,
      );

      const help = runWithFilesLeft(startFile, [file], ["--help"]);
      assert.equal(help.status, 0, help.stderr);
      assert.match(help.stdout, /^Usage: /);
    });
  }

  it("names every file of the list the clone holds", () => {
    const stopped = runWithFilesLeft("bin/end-user/summ-link.js", CLONE_FILES, [
      "--decode",
      "x",
    ]);
    assert.equal(stopped.status, 1);
    assert.ok(
      stopped.stderr.startsWith(
        `Error: ${CLONE_FILES.map((file) => path.join(REPO_TOP, file)).join(", ")} are no longer read: `,
      ),
      stopped.stderr,
    );
  });
});

describe("the page tool, which reads no file of the user's", () => {
  it("does not stop while the clone holds one", () => {
    const run = runWithFilesLeft("bin/end-user/summ-pages.js", CLONE_FILES, [
      "--check",
      path.join(REPO_TOP, "no-such-page.txt"),
    ]);
    assert.doesNotMatch(run.stderr, /no longer read/);
  });
});

/**
 * A temp folder laid out as a clone that holds the migrate program and
 * the modules it loads, copied from the repo, with the repo's packages
 * linked in as its `node_modules`.
 *
 * @returns {string} The folder
 */
function cloneWithMigrateProgram() {
  const top = fs.mkdtempSync(
    path.join(os.tmpdir(), "pulsechain-analytics-test-clone-"),
  );
  made.push(top);
  for (const file of [
    "package.json",
    "bin/migrate-to-config-under-home-dir.js",
    "lib/own-folder.js",
    "tools/migration/clone-files.js",
  ]) {
    fs.mkdirSync(path.dirname(path.join(top, file)), { recursive: true });
    fs.copyFileSync(path.join(REPO_TOP, file), path.join(top, file));
  }
  fs.symlinkSync(
    path.join(REPO_TOP, "node_modules"),
    path.join(top, "node_modules"),
    "dir",
  );
  return top;
}

/**
 * Runs the migrate program of a clone, from its top folder, with a folder
 * of the user's own files of the test's own.
 *
 * @param {string} top - The clone's top folder
 * @param {string} configHome - The folder `XDG_CONFIG_HOME` names
 * @returns {import('node:child_process').SpawnSyncReturns<string>} The run
 */
function migrate(top, configHome) {
  return spawnSync(
    process.execPath,
    ["bin/migrate-to-config-under-home-dir.js"],
    {
      cwd: top,
      env: { ...process.env, XDG_CONFIG_HOME: configHome },
      encoding: "utf8",
      timeout: 30_000,
    },
  );
}

describe("bin/migrate-to-config-under-home-dir.js", () => {
  it("moves each file of the list a clone holds to the same path in the folder of the user's own files, keeping its mode, and a second run finds none left", () => {
    const top = cloneWithMigrateProgram();
    const configHome = path.join(top, "config-home");
    const own = ownFolder({ XDG_CONFIG_HOME: configHome });
    const keys = path.join(top, "api-keys.json");
    const chart = path.join(top, "chart-price-ratio", "config.json");
    fs.writeFileSync(keys, '{"made":"up"}', { mode: 0o600 });
    fs.mkdirSync(path.dirname(chart));
    fs.writeFileSync(chart, '{"interval":"hourly"}');

    const first = migrate(top, configHome);

    assert.equal(first.status, 0, first.stderr);
    assert.equal(
      first.stdout,
      [
        `Moved ${keys} to ${path.join(own, "api-keys.json")}`,
        `Moved ${chart} to ${path.join(own, "chart-price-ratio", "config.json")}`,
        "",
      ].join("\n"),
    );
    assert.equal(fs.existsSync(keys), false);
    assert.equal(fs.existsSync(chart), false);
    assert.equal(
      fs.readFileSync(path.join(own, "api-keys.json"), "utf8"),
      '{"made":"up"}',
    );
    assert.equal(
      fs.statSync(path.join(own, "api-keys.json")).mode & 0o777,
      0o600,
    );

    const second = migrate(top, configHome);

    assert.equal(second.status, 0, second.stderr);
    assert.equal(
      second.stdout,
      "No file of yours is left in the clone's folders.\n",
    );
  });

  it("moves none, naming each, when a file is in the folder of the user's own files already", () => {
    const top = cloneWithMigrateProgram();
    const configHome = path.join(top, "config-home");
    const own = ownFolder({ XDG_CONFIG_HOME: configHome });
    fs.writeFileSync(path.join(top, "config.json"), "{}");
    fs.mkdirSync(own, { recursive: true });
    fs.writeFileSync(path.join(own, "config.json"), "{}");

    const run = migrate(top, configHome);

    assert.equal(run.status, 1);
    assert.equal(
      run.stderr,
      `Error: ${path.join(own, "config.json")} is there already, so ${path.join(top, "config.json")} stays.\nNo file was moved.\n`,
    );
    assert.equal(fs.existsSync(path.join(top, "config.json")), true);
  });
});

describe("the list of the user's files a clone kept", () => {
  it("names only files git ignores at their places in the clone, so one left there is never committed", () => {
    for (const file of CLONE_FILES) {
      assert.equal(
        spawnSync("git", ["check-ignore", "-q", "--no-index", file], {
          cwd: REPO_TOP,
        }).status,
        0,
        `${file} is ignored`,
      );
    }
  });
});
