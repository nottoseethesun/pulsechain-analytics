/**
 * Tests of how pulsechain-analytics installs crypto-price-fetchers: from
 * GitHub, following its main branch or its latest release, at the top, in
 * `chart-price-ratio/` and in `check-token-balance/` alike, with the
 * versions tool, `npm run github-project-deps`, that switches between the
 * two; and of the repo's licence, named alike wherever it is named.
 * @module test/dependencies.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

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

describe("crypto-price-fetchers", () => {
  it("is installed from GitHub, following its main branch or its latest release", () => {
    assert.match(
      readPackage().dependencies["crypto-price-fetchers"],
      /^github:nottoseethesun\/crypto-price-fetchers#(main|semver:\*)$/,
    );
  });

  it("is installed the same way by the ratio chart, which opens the DexTools key with it", () => {
    assert.equal(
      readPackage("chart-price-ratio").dependencies["crypto-price-fetchers"],
      readPackage().dependencies["crypto-price-fetchers"],
    );
  });

  it("is installed the same way by the balance checker, which checks its days and url with it", () => {
    assert.equal(
      readPackage("check-token-balance").dependencies["crypto-price-fetchers"],
      readPackage().dependencies["crypto-price-fetchers"],
    );
  });

  it("gives the versions tool that npm run github-project-deps runs", () => {
    assert.equal(
      readPackage().scripts["github-project-deps"],
      "github-project-deps",
    );
    const client = fileURLToPath(
      import.meta.resolve("crypto-price-fetchers/dex-prices/geckoterminal"),
    );
    const packageTop = path.join(path.dirname(client), "..");
    assert.ok(
      fs.existsSync(path.join(packageTop, "bin", "github-project-deps.js")),
    );
  });
});

describe("the repo's licence", () => {
  it("is the Apache License, version 2.0, in each package.json and lockfile entry for the package that names one, the top's among them, in the README and in LICENSE, which names the repo's contributors", () => {
    for (const folder of [".", "chart-price-ratio", "check-token-balance"]) {
      const lock = JSON.parse(
        fs.readFileSync(
          path.join(REPO_TOP, folder, "package-lock.json"),
          "utf8",
        ),
      );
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
