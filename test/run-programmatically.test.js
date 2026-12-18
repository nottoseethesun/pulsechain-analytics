/**
 * Tests of the examples of the package's use from a program, in
 * `docs/run-programmatically.md`, which the README's section Run
 * Programmatically links: each use has one block of JavaScript, which
 * imports from the package only the subpaths its `exports` names, and
 * only the names those modules export, and no other package but those the
 * package depends on, which the doc's install from npm, of the package
 * alone, brings; and the examples of the amount a transaction sent and of
 * a call to the chain's endpoint run as pasted, against a stand-in chain
 * served on the computer (`helpers/served-chain.js`): one prints the
 * amount, the other the endpoint's answer, after one request.
 * @module test/run-programmatically.test
 *
 * An example runs in a temp folder of its own, whose `node_modules` holds
 * the package as a link to the repo, so the example imports the package
 * by its name, through its `exports`, as a project that installed it from
 * npm does. It runs with `PROJECT_CONFIG_FILE_PATH` naming a file that is
 * not there, so it could read no `config.json` of the owner's, and with
 * no `API_KEYS_PASSWORD`. The example of a wallet's history asks
 * rpc.pulsechain.com, so it does not run: the test of the imports holds
 * it to the package's exports.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  standInChain,
  TOKEN,
  TRANSACTION,
  WALLET,
} from "./helpers/stand-in-chain.js";
import { servedChain } from "./helpers/served-chain.js";

/** The repo's top folder. */
const REPO_TOP = path.resolve(import.meta.dirname, "..");

/** The package's name, which the examples import it by. */
const PACKAGE = "pulsechain-analytics";

/** How long an example may run, in milliseconds. */
const RUN_LIMIT_MS = 30_000;

/** The doc of the package's use from a program, from the repo's top folder. */
const DOC = "docs/run-programmatically.md";

/** The doc's sections that show no use: its contents, and the install. */
const NOT_USES = Object.freeze(["Table of Contents", "Install"]);

/** The temp folders the tests made, which `after` removes. */
const madeFolders = [];

after(() => {
  for (const folder of madeFolders.splice(0))
    fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * The text of a file of the repo.
 *
 * @param {string} file - Its path, from the repo's top folder
 * @returns {string} Its text
 */
function repoText(file) {
  return fs.readFileSync(path.join(REPO_TOP, file), "utf8");
}

/**
 * Each use the doc shows, by its section's heading, with the blocks of
 * JavaScript it holds.
 *
 * @returns {Map<string, string[]>} Each heading, with the code of each block under it
 */
function examples() {
  const found = new Map();
  for (const part of repoText(DOC).split("\n## ").slice(1)) {
    const [heading] = part.split("\n");
    if (NOT_USES.includes(heading)) continue;
    const blocks = [...part.matchAll(/```js\n([\s\S]*?)```/g)].map(
      (match) => match[1],
    );
    found.set(heading, blocks);
  }
  return found;
}

/**
 * The packages the doc's install installs, from its `npm install` lines.
 *
 * @returns {string[]} Each package's name
 */
function installedPackages() {
  const install = repoText(DOC).split("\n## Install\n")[1].split("\n## ")[0];
  return [...install.matchAll(/^npm install (\S+)$/gm)].map(
    (match) => match[1],
  );
}

/**
 * The imports of a block of code: each with the module it names and the
 * names it takes, `default` for a default import, and a named import by
 * its name in the module, before any `as`.
 *
 * @param {string} code - The code
 * @returns {Array<{specifier: string, names: string[]}>} Each import
 */
function imports(code) {
  return [...code.matchAll(/^import ([^;]+?) from "([^"]+)";$/gm)].map(
    ([, clause, specifier]) => {
      const braces = clause.indexOf("{");
      const named =
        braces < 0
          ? []
          : clause
              .slice(braces + 1, clause.indexOf("}"))
              .split(",")
              .map((name) => name.trim().split(/\s+as\s+/)[0])
              .filter((name) => name !== "");
      const first = clause.split(",")[0].trim();
      const byDefault = first.startsWith("{") ? [] : ["default"];
      return { specifier, names: [...byDefault, ...named] };
    },
  );
}

/**
 * A temp folder whose `node_modules` holds the package, as a link to the
 * repo, with the example saved in it as `example.mjs`.
 *
 * @param {string} code - The example's code
 * @returns {string} The folder
 */
function projectWith(code) {
  const folder = fs.mkdtempSync(
    path.join(os.tmpdir(), "run-programmatically-"),
  );
  madeFolders.push(folder);
  fs.mkdirSync(path.join(folder, "node_modules"));
  fs.symlinkSync(REPO_TOP, path.join(folder, "node_modules", PACKAGE), "dir");
  fs.writeFileSync(path.join(folder, "example.mjs"), code);
  return folder;
}

/**
 * Runs an example with Node in its folder, outside any test runner's
 * environment, without blocking, so a stand-in served by this process
 * answers it.
 *
 * @param {string} folder - The example's folder
 * @param {string[]} args - The example's arguments
 * @returns {Promise<{status: ?number, stdout: string, stderr: string}>} How it ended, and what it printed
 */
function runExample(folder, args) {
  const env = {
    ...process.env,
    PROJECT_CONFIG_FILE_PATH: path.join(folder, "no-config.json"),
  };
  delete env.NODE_TEST_CONTEXT;
  delete env.API_KEYS_PASSWORD;
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["example.mjs", ...args], {
      cwd: folder,
      env,
      timeout: RUN_LIMIT_MS,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

describe("the examples of the package's use from a program", () => {
  it("are in the doc that the README's section Run Programmatically links", () => {
    const readme = repoText("README.md");
    const start = readme.indexOf("\n### Run Programmatically\n");
    assert.ok(start >= 0, "the README has no section Run Programmatically");
    const section = readme.slice(start, readme.indexOf("\n## ", start + 1));
    assert.ok(section.includes(`](${DOC})`), section);
  });

  it("open with the install from npm, of the package alone, and give each use one block of JavaScript, which imports from the package", () => {
    assert.deepEqual(installedPackages(), [PACKAGE]);
    const uses = examples();
    assert.deepEqual(
      [...uses.keys()],
      [
        "The Amount a Transaction Sent",
        "A Wallet's History",
        "A Call to the Chain's Endpoint",
      ],
    );
    for (const [heading, blocks] of uses) {
      assert.equal(blocks.length, 1, heading);
      assert.ok(
        imports(blocks[0]).some(({ specifier }) =>
          specifier.startsWith(`${PACKAGE}/`),
        ),
        heading,
      );
    }
  });

  it("import only the subpaths the package exports, only names those modules export, and no other package but those the package depends on, which its install from npm brings", async () => {
    const { dependencies, exports: exported } = JSON.parse(
      repoText("package.json"),
    );
    for (const [heading, [code]] of examples()) {
      for (const { specifier, names } of imports(code)) {
        if (!specifier.startsWith(`${PACKAGE}/`)) {
          assert.ok(
            Object.hasOwn(dependencies, specifier),
            `${heading}: ${specifier}`,
          );
          continue;
        }
        const subpath = `.${specifier.slice(PACKAGE.length)}`;
        assert.ok(Object.hasOwn(exported, subpath), `${heading}: ${subpath}`);
        const module = await import(specifier);
        for (const name of names)
          assert.ok(
            Object.hasOwn(module, name),
            `${heading}: ${specifier} exports no ${name}`,
          );
      }
    }
  });

  it("read, as pasted, the amount a transaction sent a wallet, from the endpoint given", async () => {
    const [code] = examples().get("The Amount a Transaction Sent");
    const folder = projectWith(code);
    const endpoint = await servedChain(standInChain(5n));
    try {
      const run = await runExample(folder, [
        TRANSACTION,
        TOKEN,
        WALLET,
        endpoint.url,
      ]);
      assert.equal(run.stderr, "");
      assert.equal(run.status, 0);
      assert.equal(
        run.stdout,
        "The transaction sent the wallet 5 of the token.\n",
      );
    } finally {
      await endpoint.close();
    }
  });

  it("send, as pasted, one json-rpc request to the endpoint given, and print its answer", async () => {
    const [code] = examples().get("A Call to the Chain's Endpoint");
    const folder = projectWith(code);
    const chain = standInChain(5n);
    const endpoint = await servedChain(chain);
    try {
      const run = await runExample(folder, [
        "eth_getTransactionReceipt",
        JSON.stringify([TRANSACTION]),
        endpoint.url,
      ]);
      assert.equal(run.stderr, "");
      assert.equal(run.status, 0);
      const { result } = chain.answer({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getTransactionReceipt",
        params: [TRANSACTION],
      });
      assert.equal(run.stdout, `${JSON.stringify(result, null, 2)}\n`);
      assert.deepEqual(
        endpoint.requests.map(({ method }) => method),
        ["eth_getTransactionReceipt"],
      );
    } finally {
      await endpoint.close();
    }
  });
});
