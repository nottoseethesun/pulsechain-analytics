/**
 * Tests of the package the repo publishes on npm, `pulsechain-analytics`:
 * its fields; the commands it gives, one for each program of
 * `bin/end-user/`, each start file opening with the shebang that runs it
 * with Node; the modules it gives a program, the amount a transaction sent,
 * each module of a wallet's history and the rpc call; and the files it ships, which are
 * the start files and those modules, every file of the repo's own they
 * import, the files their code reads (`READ_AT_RUN`), and the docs, each a
 * file git keeps, so no file of the owner's ever ships.
 * @module test/npm-package.test
 *
 * What ships is what `npm pack --dry-run` lists, read from the JSON it
 * prints: npm 12 prints an object of each package packed, by its name,
 * and npm 11 an array of them. `docs/publish-to-npm.md` gives the rules
 * these tests hold the package to.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { KEY_MANAGER_COMMAND } from "../lib/key-manager-command.js";

/** The package's name on npm, the repo's own. */
const PACKAGE = "pulsechain-analytics";

/** The module of the amount a transaction sent, at the repo's top. */
const AMOUNT_MODULE = "fetch-amount-of-token-transferred.js";

/** The folder of a wallet's history, each of whose modules the package gives. */
const HISTORY_FOLDER = "wallet-history";

/** The module of the rpc call: the subpath the package gives it by, and its file. */
const RPC_CALL_MODULE = Object.freeze({
  subpath: "./rpc-call",
  file: "./rpc-call/call.js",
});

/** The files npm ships with every package, whatever `files` names. */
const ALWAYS_SHIPPED = Object.freeze(["LICENSE", "README.md", "package.json"]);

/**
 * The files the shipped code reads as it runs, which no import names: the
 * shipped settings, the Sheets script the runner runs, and its wrapper,
 * which a sheet pastes beside it; the unlock script, which a terminal
 * sources by its path in the package; and the shipped example of the
 * sweep's settings, which the sweep names when the user's are missing.
 */
const READ_AT_RUN = Object.freeze([
  "bin/unlock-api-keys.sh",
  "chart-price-ratio/config-example.json",
  "check-token-balance/config-example.json",
  "config-example.json",
  "src/for-google-apps/check-token-balance/config-example.json",
  "src/for-google-apps/check-token-balance/fetch-amount-of-token-transferred.gs",
  "src/for-google-apps/check-token-balance/wrapper.gs",
  "summ-link/config-example.json",
  "summ-sweep/config-example.json",
]);

/**
 * The files a command's help names for its user to read: the shipped
 * example of the object of farms and staking pools, which the Summ
 * sweep's help names.
 */
const NAMED_BY_HELP = Object.freeze([
  "summ-sweep/farms-and-staking-pools-example.json",
]);

/** The docs the package ships beside its README: each tool's README, and every file of docs/. */
const TOOL_READMES = Object.freeze([
  "chart-price-ratio/README.md",
  "check-token-balance/README.md",
  "src/for-google-apps/check-token-balance/README.md",
  "summ-sweep/README.md",
]);

/** The scripts npm runs as it installs or packs a package. */
const INSTALL_AND_PACK_SCRIPTS = Object.freeze([
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prepack",
  "postpack",
]);

/**
 * The repo's top folder.
 *
 * @returns {string} Its path
 */
function repoTop() {
  return path.resolve(import.meta.dirname, "..");
}

/**
 * The repo's package.json.
 *
 * @returns {object} What it holds
 */
function manifest() {
  return JSON.parse(
    fs.readFileSync(path.join(repoTop(), "package.json"), "utf8"),
  );
}

/**
 * The files git keeps, from the repo's top folder.
 *
 * @param {string} [folder] - Only those in this folder, when named
 * @returns {string[]} Their paths
 */
function keptFiles(folder) {
  const args = ["ls-files", "-z", ...(folder === undefined ? [] : [folder])];
  return execFileSync("git", args, { cwd: repoTop(), encoding: "utf8" })
    .split("\0")
    .filter((file) => file !== "");
}

/**
 * The modules of a wallet's history the package gives, by name.
 *
 * @returns {string[]} Each module's name, such as `blocks`
 */
function historyModules() {
  return keptFiles(HISTORY_FOLDER)
    .filter((file) => file.endsWith(".js"))
    .map((file) => path.posix.basename(file, ".js"));
}

/**
 * The paths of the files `npm pack --dry-run` lists for the package,
 * running none of its scripts.
 *
 * @returns {string[]} Each file's path, from the package's top folder
 */
function packedFiles() {
  const printed = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
      cwd: repoTop(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
  );
  const [packed] = Array.isArray(printed) ? printed : Object.values(printed);
  return packed.files.map((file) => file.path);
}

/**
 * What a file of JavaScript imports: each module it names in an import,
 * an `import()` or an export from another module.
 *
 * @param {string} text - The file's text
 * @returns {string[]} Each specifier, as written
 */
function importSpecifiers(text) {
  return [
    ...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)"([^"]+)"/g),
  ].map((match) => match[1]);
}

/**
 * The packages a file of JavaScript imports, by name: each import from a
 * package, but Node's own modules and the repo's own files.
 *
 * @param {string} text - The file's text
 * @returns {string[]} The packages, such as `ethers` or `@scope/name`
 */
function importedPackages(text) {
  return importSpecifiers(text)
    .filter((specifier) => !specifier.startsWith("."))
    .filter((specifier) => !specifier.startsWith("node:"))
    .filter((specifier) => !builtinModules.includes(specifier))
    .map((specifier) =>
      specifier
        .split("/")
        .slice(0, specifier.startsWith("@") ? 2 : 1)
        .join("/"),
    );
}

/**
 * The files of the repo's own that a file of JavaScript imports.
 *
 * @param {string} file - The file, from the repo's top folder
 * @returns {string[]} Each file it imports, from the repo's top folder
 */
function importedFiles(file) {
  const text = fs.readFileSync(path.join(repoTop(), file), "utf8");
  return importSpecifiers(text)
    .filter((specifier) => specifier.startsWith("."))
    .map((specifier) => path.posix.join(path.posix.dirname(file), specifier));
}

/**
 * The files of the repo's own that a set of files loads: the files, and
 * each file of the repo's own any of them imports, as far as the imports
 * go.
 *
 * @param {string[]} files - The files, from the repo's top folder
 * @returns {string[]} Every file they load, from the repo's top folder
 */
function loadedFiles(files) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const imported of importedFiles(file)) visit(imported);
  };
  for (const file of files) visit(file);
  return [...seen];
}

describe("the package on npm", () => {
  it("is public, named for the repo, which its repository field names on GitHub", () => {
    const named = manifest();
    assert.equal(named.name, PACKAGE);
    assert.equal(Object.hasOwn(named, "private"), false);
    assert.deepEqual(named.repository, {
      type: "git",
      url: "git+https://github.com/nottoseethesun/pulsechain-analytics.git",
    });
    assert.match(named.version, /^\d+\.\d+\.\d+$/);
  });

  it("gives a command for each program of bin/end-user/, named pca- and the start file's name, but the key manager, named as its own module says", () => {
    const { bin, main } = manifest();
    assert.equal(main, undefined);
    const programs = fs
      .readdirSync(path.join(repoTop(), "bin", "end-user"))
      .filter((name) => name.endsWith(".js"));
    assert.deepEqual(
      Object.entries(bin).sort(),
      programs
        .map((name) => [
          name === "manage-api-keys.js"
            ? KEY_MANAGER_COMMAND
            : `pca-${path.basename(name, ".js")}`,
          `bin/end-user/${name}`,
        ])
        .sort(),
    );
  });

  it("opens each command's start file with the shebang, so that the command npm makes of it runs it with Node", () => {
    for (const file of Object.values(manifest().bin)) {
      const text = fs.readFileSync(path.join(repoTop(), file), "utf8");
      assert.ok(text.startsWith("#!/usr/bin/env node\n"), file);
    }
  });

  it("has no script npm runs as it installs or packs the package, so installing it runs none of its code: husky's hook is installed by prelint, in a working copy", () => {
    const { scripts } = manifest();
    for (const script of INSTALL_AND_PACK_SCRIPTS)
      assert.equal(Object.hasOwn(scripts, script), false, script);
    assert.equal(scripts.prelint, "husky");
  });

  it("gives a program the amount a transaction sent and each module of a wallet's history, by its path, the rpc call, by its folder's name, and package.json; the package's name imports the repo's own module", async () => {
    const { exports } = manifest();
    const modules = [
      AMOUNT_MODULE.replace(/\.js$/, ""),
      ...historyModules().map((name) => `${HISTORY_FOLDER}/${name}`),
    ];
    assert.deepEqual(
      Object.keys(exports).sort(),
      [
        ...modules.map((name) => `./${name}`),
        RPC_CALL_MODULE.subpath,
        "./package.json",
      ].sort(),
    );
    assert.equal(exports["./package.json"], "./package.json");
    for (const name of modules) {
      assert.equal(exports[`./${name}`], `./${name}.js`);
      assert.equal(
        await import(`${PACKAGE}/${name}`),
        await import(pathToFileURL(path.join(repoTop(), `${name}.js`)).href),
        name,
      );
    }
    assert.equal(exports[RPC_CALL_MODULE.subpath], RPC_CALL_MODULE.file);
    assert.equal(
      await import(`${PACKAGE}/${RPC_CALL_MODULE.subpath.slice(2)}`),
      await import(
        pathToFileURL(path.join(repoTop(), RPC_CALL_MODULE.file)).href
      ),
    );
  });

  it("ships the start files of its commands and the modules it gives, every file of the repo's own they load, the files their code reads, and the docs, and nothing else: no test, workflow, tool of the repo's development or file of the owner's", () => {
    const { bin, exports } = manifest();
    const shipped = new Set([
      ...ALWAYS_SHIPPED,
      ...loadedFiles([
        ...Object.values(bin),
        ...Object.values(exports)
          .filter((file) => file.endsWith(".js"))
          .map((file) => path.posix.normalize(file)),
      ]),
      ...READ_AT_RUN,
      ...NAMED_BY_HELP,
      ...TOOL_READMES,
      ...keptFiles("docs"),
    ]);
    assert.deepEqual(packedFiles().sort(), [...shipped].sort());
  });

  it("ships only files git keeps, so no file of the owner's, which git ignores, such as a config.json or api-keys.json, can ship", () => {
    const kept = new Set(keptFiles());
    for (const file of packedFiles()) assert.ok(kept.has(file), file);
  });

  it("ships every file of the repo's own that the code it ships imports", () => {
    const files = packedFiles();
    for (const file of files.filter((name) => name.endsWith(".js")))
      for (const imported of importedFiles(file))
        assert.ok(
          files.includes(imported),
          `${file} imports ${imported}, which the package does not ship`,
        );
  });

  it("imports, in the code it ships, no package but those its dependencies name, since npm installs no development package for those who install it", () => {
    const { dependencies } = manifest();
    for (const file of packedFiles().filter((name) => name.endsWith(".js"))) {
      const text = fs.readFileSync(path.join(repoTop(), file), "utf8");
      for (const name of importedPackages(text))
        assert.ok(
          Object.hasOwn(dependencies, name),
          `${file} imports ${name}, which the dependencies do not name`,
        );
    }
  });

  it("finds the packages and the repo's own files a file imports, and leaves out Node's modules", () => {
    const text = [
      'import fs from "node:fs";',
      'import path from "path";',
      'import { ethers } from "ethers";',
      'import { decimalFromRaw } from "crypto-price-fetchers/summ-csv";',
      'import { parse } from "@scope/name/part";',
      'import { readChainSettings } from "./summ-sweep/settings.js";',
      'export { spansOf } from "./blocks.js";',
      'const lazy = await import("lz-string");',
      'import "./side-effect.js";',
    ].join("\n");
    assert.deepEqual(importedPackages(text), [
      "ethers",
      "crypto-price-fetchers",
      "@scope/name",
      "lz-string",
    ]);
    assert.deepEqual(
      importSpecifiers(text).filter((specifier) => specifier.startsWith(".")),
      ["./summ-sweep/settings.js", "./blocks.js", "./side-effect.js"],
    );
  });
});
