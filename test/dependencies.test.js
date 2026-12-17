/**
 * Tests of how pulsechain-analytics installs its dependencies, from its
 * one `package.json`, at the repo's top: crypto-price-fetchers from npm, by
 * a caret range from the first version the repo needs, as every other
 * package, and none from git or a url, which npm 12 refuses; no install
 * script for npm 12 to run or skip; the oldest supported major of Node,
 * named alike as a minimum in `package.json`'s `engines`, in the root
 * entry of the lockfile, and in the `@requires` line of
 * `fetch-amount-of-token-transferred.js`; and the repo's licence, named
 * alike wherever it is named.
 * @module test/dependencies.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * Reads the repo's package.json.
 *
 * @returns {Object} Its contents
 */
function readPackage() {
  return JSON.parse(
    fs.readFileSync(path.join(REPO_TOP, "package.json"), "utf8"),
  );
}

/**
 * Reads the repo's package-lock.json.
 *
 * @returns {Object} Its contents
 */
function readLock() {
  return JSON.parse(
    fs.readFileSync(path.join(REPO_TOP, "package-lock.json"), "utf8"),
  );
}

/**
 * The minor and patch numbers of a 2.x version or a caret range of 2.x
 * versions.
 *
 * @param {string} version - Such as "^2.6.1" or "2.6.1"
 * @returns {?number[]} Its minor and patch numbers, or null for any other version or range
 */
function minorAndPatchOfTwo(version) {
  const match = /^\^?2\.(\d+)\.(\d+)$/.exec(version);
  return match === null ? null : [Number(match[1]), Number(match[2])];
}

/**
 * Whether a 2.x version is a given one or later, by their minor and patch
 * numbers.
 *
 * @param {number[]} version - Its minor and patch numbers
 * @param {number[]} least - Those of the version it must be, or come after
 * @returns {boolean} True when it is that version or a later one
 */
function reaches([minor, patch], [leastMinor, leastPatch]) {
  return minor > leastMinor || (minor === leastMinor && patch >= leastPatch);
}

describe("the packages", () => {
  it("are installed from one package.json and its lockfile, at the repo's top, since npm installs no tool folder's own dependencies for a user of the package", () => {
    const files = execFileSync(
      "git",
      [
        "ls-files",
        "--",
        "package.json",
        "package-lock.json",
        "**/package.json",
        "**/package-lock.json",
      ],
      { cwd: REPO_TOP, encoding: "utf8" },
    )
      .split("\n")
      .filter(Boolean);
    assert.deepEqual(files.sort(), ["package-lock.json", "package.json"]);
  });
});

describe("crypto-price-fetchers", () => {
  it("is installed from npm by a caret range from 2.6.1, the first that gives the folder of the user's own files, the move of a clone's files to it and the key store's own folder and command, refuses a file to write that cannot be written over, and has an unlock script whose help gives its forms installed from npm, and the lockfile installs a version that range takes", () => {
    const range = readPackage().dependencies["crypto-price-fetchers"];
    assert.ok(range.startsWith("^"), `${range} is a caret range`);
    const from = minorAndPatchOfTwo(range);
    assert.ok(
      from !== null && reaches(from, [6, 1]),
      `${range} is a range from 2.6.1`,
    );
    const installed =
      readLock().packages["node_modules/crypto-price-fetchers"].version;
    const version = minorAndPatchOfTwo(installed);
    assert.ok(
      version !== null && reaches(version, from),
      `the lockfile installs ${installed}`,
    );
  });
});

describe("the dependencies", () => {
  it("each come from the npm registry, by a range of versions, and none from git or a url, which npm 12 refuses to install, in package.json and the lockfile", () => {
    const named = readPackage();
    for (const group of ["dependencies", "devDependencies"]) {
      for (const [name, spec] of Object.entries(named[group] ?? {})) {
        assert.doesNotMatch(
          spec,
          /^(github:|gitlab:|bitbucket:|git\+|git:|git@|https?:|file:)|^[\w.-]+\/[\w.-]+/,
          `${group} → ${name} is ${spec}`,
        );
      }
    }
    for (const [where, entry] of Object.entries(readLock().packages)) {
      if (where === "" || entry.resolved === undefined) continue;
      assert.match(entry.resolved, /^https:\/\/registry\.npmjs\.org\//, where);
    }
  });

  it("have no install script, so npm 12 skips none and package.json needs no allowScripts", () => {
    for (const [where, entry] of Object.entries(readLock().packages)) {
      assert.notEqual(
        entry.hasInstallScript,
        true,
        `${where} has an install script; allow or refuse it in allowScripts`,
      );
    }
    assert.equal(Object.hasOwn(readPackage(), "allowScripts"), false);
  });
});

describe("the versions of Node", () => {
  it("are named alike as a minimum in package.json's engines and the lockfile's root entry, the oldest supported major, and in the @requires line of fetch-amount-of-token-transferred.js", () => {
    const named = readPackage().engines?.node;
    const match = /^>=(\d+)$/.exec(named) ?? /^>=(\d+)\.\d+$/.exec(named);
    assert.notEqual(match, null, `engines names ${named}`);
    const ci = fs.readFileSync(
      path.join(REPO_TOP, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    const oldest =
      /- check: check-oldest-nodejs-supported\n\s+node-version: "(\d+)"/.exec(
        ci,
      );
    assert.notEqual(
      oldest,
      null,
      "ci.yml names no node-version for check-oldest-nodejs-supported",
    );
    assert.equal(
      match[1],
      oldest[1],
      "engines' minimum is the major ci.yml's check-oldest-nodejs-supported runs",
    );
    assert.equal(readLock().packages[""].engines?.node, named);
    const module = fs.readFileSync(
      path.join(REPO_TOP, "fetch-amount-of-token-transferred.js"),
      "utf8",
    );
    assert.ok(
      module.includes(`\n * @requires Node ${match[1]} or later,`),
      `fetch-amount-of-token-transferred.js has no line "@requires Node ${match[1]} or later,"`,
    );
  });
});

describe("the repo's licence", () => {
  it("is the Apache License, version 2.0, in package.json, the lockfile's root entry, the README and LICENSE, which names the repo's contributors", () => {
    assert.equal(readPackage().license, "Apache-2.0");
    assert.equal(readLock().packages[""].license, "Apache-2.0");
    const readme = fs.readFileSync(path.join(REPO_TOP, "README.md"), "utf8");
    assert.match(
      readme,
      /\nLicensed under the Apache License, Version 2\.0\. See \[LICENSE\]\(LICENSE\)/,
    );
    const licence = fs.readFileSync(path.join(REPO_TOP, "LICENSE"), "utf8");
    assert.match(
      licence,
      /^\s*Apache License\n\s*Version 2\.0, January 2004\n/,
    );
    assert.equal(
      licence.includes("Copyright 2025 pulsechain-analytics Contributors"),
      true,
    );
  });
});
