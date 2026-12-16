/**
 * Tests of how pulsechain-analytics installs its dependencies, at the top,
 * in `chart-price-ratio/` and in `check-token-balance/`: crypto-price-fetchers
 * from npm, by the same range of its versions in all three, as every other
 * package, and none from git or a url, which npm 12 refuses; no install
 * script for npm 12 to run or skip; the oldest supported major of Node,
 * named alike as a minimum in each package.json's `engines`, in the root
 * entry of each lockfile, and in the `@requires` line of
 * `fetch-amount-of-token-transferred.js`; and the repo's licence, named
 * alike wherever it is named.
 * @module test/dependencies.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The folders that hold a package.json and a lockfile of their own, from the repo's top folder. */
const PACKAGE_FOLDERS = Object.freeze([
  ".",
  "chart-price-ratio",
  "check-token-balance",
]);

/**
 * Reads a package.json.
 *
 * @param {...string} parts - Its folder, from the repo's top folder
 * @returns {Object} Its contents
 */
function readPackage(...parts) {
  return JSON.parse(
    fs.readFileSync(path.join(REPO_TOP, ...parts, "package.json"), "utf8"),
  );
}

/**
 * Reads a package-lock.json.
 *
 * @param {string} folder - Its folder, from the repo's top folder
 * @returns {Object} Its contents
 */
function readLock(folder) {
  return JSON.parse(
    fs.readFileSync(path.join(REPO_TOP, folder, "package-lock.json"), "utf8"),
  );
}

/**
 * The minor version of a 2.x version or a caret range of 2.x versions.
 *
 * @param {string} version - Such as "^2.2.0" or "2.2.0"
 * @returns {(number|null)} Its minor version, or null for any other version or range
 */
function minorOfTwo(version) {
  const match = /^\^?2\.(\d+)\.\d+$/.exec(version);
  return match === null ? null : Number(match[1]);
}

describe("crypto-price-fetchers", () => {
  it("is installed from npm by the same range of its versions at the top, by the ratio chart, which opens the DexTools key with it, and by the balance checker, which checks its days and url with it: from 2.2.0, the first whose runners of actionlint and zizmor try each download three times, each on a connection of its own", () => {
    const range = readPackage().dependencies["crypto-price-fetchers"];
    assert.ok(range.startsWith("^"), `${range} is a caret range`);
    const minor = minorOfTwo(range);
    assert.ok(minor !== null && minor >= 2, `${range} is a range from 2.2.0`);
    for (const folder of PACKAGE_FOLDERS) {
      assert.equal(
        readPackage(folder).dependencies["crypto-price-fetchers"],
        range,
        folder,
      );
      const installed =
        readLock(folder).packages["node_modules/crypto-price-fetchers"].version;
      const installedMinor = minorOfTwo(installed);
      assert.ok(
        installedMinor !== null && installedMinor >= 2,
        `${folder} installs ${installed}`,
      );
    }
  });
});

describe("the dependencies", () => {
  it("each come from the npm registry, by a range of versions, and none from git or a url, which npm 12 refuses to install, in each package.json and each lockfile", () => {
    for (const folder of PACKAGE_FOLDERS) {
      const named = readPackage(folder);
      for (const group of ["dependencies", "devDependencies"]) {
        for (const [name, spec] of Object.entries(named[group] ?? {})) {
          assert.doesNotMatch(
            spec,
            /^(github:|gitlab:|bitbucket:|git\+|git:|git@|https?:|file:)|^[\w.-]+\/[\w.-]+/,
            `${folder}: ${group} → ${name} is ${spec}`,
          );
        }
      }
      for (const [where, entry] of Object.entries(readLock(folder).packages)) {
        if (where === "" || entry.resolved === undefined) continue;
        assert.match(
          entry.resolved,
          /^https:\/\/registry\.npmjs\.org\//,
          `${folder}: ${where}`,
        );
      }
    }
  });

  it("have no install script, so npm 12 skips none and no package.json needs allowScripts", () => {
    for (const folder of PACKAGE_FOLDERS) {
      for (const [where, entry] of Object.entries(readLock(folder).packages)) {
        assert.notEqual(
          entry.hasInstallScript,
          true,
          `${folder}: ${where} has an install script; allow or refuse it in allowScripts`,
        );
      }
      assert.equal(Object.hasOwn(readPackage(folder), "allowScripts"), false);
    }
  });
});

describe("the versions of Node", () => {
  it("are named alike as a minimum in each package.json's engines and each lockfile's root entry, the oldest supported major, and in the @requires line of fetch-amount-of-token-transferred.js", () => {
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
    for (const folder of PACKAGE_FOLDERS) {
      assert.equal(readPackage(folder).engines?.node, named, folder);
      assert.equal(
        readLock(folder).packages[""].engines?.node,
        named,
        `${folder}/package-lock.json`,
      );
    }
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
  it("is the Apache License, version 2.0, in each package.json and lockfile entry for the package that names one, the top's among them, in the README and in LICENSE, which names the repo's contributors", () => {
    for (const folder of PACKAGE_FOLDERS) {
      const lock = readLock(folder);
      for (const named of [
        readPackage(folder).license,
        lock.packages[""].license,
      ]) {
        assert.ok([undefined, "Apache-2.0"].includes(named), folder);
      }
    }
    assert.equal(readPackage().license, "Apache-2.0");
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
