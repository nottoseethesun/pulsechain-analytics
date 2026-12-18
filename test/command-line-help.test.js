/**
 * Tests that every command line this repo runs answers `--help`, and `-h`,
 * as the repo's CLAUDE.md asks: its options, then examples of its common
 * uses, then its exit codes.
 * @module test/command-line-help.test
 *
 * The checks are crypto-price-fetchers' (`crypto-price-fetchers/lib/command-line-help`),
 * so every repo holds its help to the same rule. Each command line runs in a child process, from the
 * repo's top folder, with no way to the owner's keys, and with the user's
 * settings files, in the folder of the user's own files the tests' preload
 * names, handed to it empty through crypto-price-fetchers' preload of
 * stand-in settings (`NO_OWN_SETTINGS`), named in each command line's
 * own `env`; a help is
 * printed before anything is asked of the chain or a service. `COMMAND_LINES`
 * lists the Summ sweep, its page tool, the link tool, the ratio chart, the balance checker, the Sheets
 * script's Node version, the rpc call, the key manager and its commands, the migrate
 * program, `bin/unlock-api-keys.sh`, which bash runs, and the bins of
 * crypto-price-fetchers the npm targets run: `run-actionlint` and
 * `run-zizmor`, which the lint, `npm run audit:actionlint` and
 * `npm run audit:zizmor` run. A second test holds the list to the repo,
 * so a command line added later is held to the rule too. A third checks
 * that the help of each command `bin` in `package.json` names, run from
 * the clone, names both forms: the command, installed from npm, and the
 * form a clone runs (`BOTH_FORMS`).
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  filesRunBy,
  filesUsingCommander,
  helpIntoClosedPipe,
  helpOf,
  helpProblems,
} from "crypto-price-fetchers/lib/command-line-help";
import { ownFile } from "../lib/own-folder.js";
import { withStandIns } from "./helpers/own-files.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The user's settings files a command line reads empty in their place, in
 * the folder of the user's own files the tests' preload names: the ratio
 * chart's and the balance checker's `config.json`, and the top one, whose
 * `apiKeys` the key store reads and whose chain facts the Summ sweep
 * reads.
 */
const NO_OWN_SETTINGS = Object.freeze({
  [ownFile("chart-price-ratio/config.json")]: "{}",
  [ownFile("check-token-balance/config.json")]: "{}",
  [ownFile("config.json")]: "{}",
});

/**
 * What each command line's help runs with: the stand-in preload, in
 * NODE_OPTIONS after the preloads of this process's, and the files it
 * hands.
 */
const HELP_ENV = Object.freeze(withStandIns(NO_OWN_SETTINGS));

/** crypto-price-fetchers' bins, by name, each with the file it runs, from its package.json. */
const DEPENDENCY_BINS = Object.freeze(
  Object.fromEntries(
    Object.entries(
      JSON.parse(
        fs.readFileSync(
          path.join(
            REPO_TOP,
            "node_modules/crypto-price-fetchers/package.json",
          ),
          "utf8",
        ),
      ).bin,
    ).map(([name, file]) => [
      name,
      `node_modules/crypto-price-fetchers/${file}`,
    ]),
  ),
);

/**
 * Every command line: the file it runs, the program that runs that file,
 * node unless `program` names a shell, and the subcommand, if any, whose
 * help is asked for.
 */
const COMMAND_LINES = Object.freeze(
  [
    { file: "bin/end-user/summ-sweep.js", command: [] },
    { file: "bin/end-user/summ-pages.js", command: [] },
    { file: "bin/end-user/summ-link.js", command: [] },
    { file: "bin/end-user/pulse-token-ratio.js", command: [] },
    { file: "bin/end-user/check-token-balance.js", command: [] },
    { file: "bin/end-user/fetch-amount-of-token-transferred.js", command: [] },
    { file: "bin/end-user/rpc-call.js", command: [] },
    { file: "bin/end-user/manage-api-keys.js", command: [] },
    { file: "bin/end-user/manage-api-keys.js", command: ["set"] },
    { file: "bin/end-user/manage-api-keys.js", command: ["rank"] },
    { file: "bin/end-user/manage-api-keys.js", command: ["check-password"] },
    { file: "bin/migrate-to-config-under-home-dir.js", command: [] },
    { program: "bash", file: "bin/unlock-api-keys.sh", command: [] },
    { file: DEPENDENCY_BINS["run-actionlint"], command: [] },
    { file: DEPENDENCY_BINS["run-zizmor"], command: [] },
  ].map((commandLine) => ({ ...commandLine, env: HELP_ENV })),
);

/**
 * The modules that declare a command for a command line run from another
 * file, by the file node runs.
 */
const COMMAND_MODULES = Object.freeze({
  "summ-sweep/command-line.js": "bin/end-user/summ-sweep.js",
  "summ-pages/pages-command.js": "bin/end-user/summ-pages.js",
  "summ-link/link-command.js": "bin/end-user/summ-link.js",
  "chart-price-ratio/ratio-command.js": "bin/end-user/pulse-token-ratio.js",
  "check-token-balance/balance-command.js":
    "bin/end-user/check-token-balance.js",
  "rpc-call/rpc-command.js": "bin/end-user/rpc-call.js",
});

describe("every command line's help", () => {
  for (const commandLine of COMMAND_LINES) {
    const name = [commandLine.file, ...commandLine.command].join(" ");
    it(`${name} answers --help with its options, examples of its uses and its exit codes, and -h with the same`, () => {
      const help = helpOf(REPO_TOP, commandLine, "--help");
      assert.deepEqual(helpProblems(help), []);
      assert.deepEqual(helpOf(REPO_TOP, commandLine, "-h"), help);
    });
  }
});

describe("every command line's help into a closed pipe", () => {
  for (const commandLine of COMMAND_LINES) {
    const name = [commandLine.file, ...commandLine.command].join(" ");
    it(`${name} ends quietly, with exit code 0, when the program reading its help has closed the pipe`, async () => {
      assert.deepEqual(await helpIntoClosedPipe(REPO_TOP, commandLine), {
        status: 0,
        stderr: "",
      });
    });
  }
});

describe("the list of command lines", () => {
  it("holds every file an npm target runs, every bin it runs, and every file that declares a command with commander", () => {
    const listed = new Set(COMMAND_LINES.map(({ file }) => file));
    for (const file of filesRunBy(REPO_TOP, ".")) {
      assert.ok(listed.has(path.posix.normalize(file)), `${file} is listed`);
    }
    const scripts = JSON.parse(
      fs.readFileSync(path.join(REPO_TOP, "package.json"), "utf8"),
    ).scripts;
    for (const script of Object.values(scripts)) {
      for (const command of script.split("&&")) {
        const name = command.trim().split(" ")[0];
        const bin = Object.hasOwn(DEPENDENCY_BINS, name)
          ? DEPENDENCY_BINS[name]
          : undefined;
        assert.ok(bin === undefined || listed.has(bin), `${name} is listed`);
      }
    }
    for (const file of filesUsingCommander(REPO_TOP)) {
      assert.ok(
        listed.has(file) || listed.has(COMMAND_MODULES[file]),
        `${file} declares a command; list its command line`,
      );
    }
  });
});

/**
 * The form a clone runs each command in, by the command's start file: the
 * form its help's examples run, which its help names beside the command.
 */
const BOTH_FORMS = Object.freeze({
  "bin/end-user/check-token-balance.js":
    "node bin/end-user/check-token-balance.js",
  "bin/end-user/fetch-amount-of-token-transferred.js":
    "node bin/end-user/fetch-amount-of-token-transferred.js",
  "bin/end-user/manage-api-keys.js": "npm run api-keys --",
  "bin/end-user/pulse-token-ratio.js": "node bin/end-user/pulse-token-ratio.js",
  "bin/end-user/rpc-call.js": "npm run rpc-call --",
  "bin/end-user/summ-link.js": "npm run summ-link --",
  "bin/end-user/summ-pages.js": "npm run summ-pages --",
  "bin/end-user/summ-sweep.js": "npm run summ-sweep --",
});

describe("the helps of the commands the package gives", () => {
  const { bin } = JSON.parse(
    fs.readFileSync(path.join(REPO_TOP, "package.json"), "utf8"),
  );
  for (const [command, file] of Object.entries(bin)) {
    it(`${file}, the command ${command}, names both forms in its help, run from the clone`, () => {
      const help = helpOf(
        REPO_TOP,
        { file, command: [], env: HELP_ENV },
        "--help",
      );
      assert.equal(help.status, 0, help.stderr);
      const words = help.stdout.replace(/\s+/g, " ");
      const sentence = `Installed from npm, the command is ${command}, typed in any folder in place of ${BOTH_FORMS[file]}.`;
      assert.ok(
        words.includes(sentence),
        `${file}: ${sentence}\n${help.stdout}`,
      );
    });
  }
});
