/**
 * Tests that hold the repo's tracked files to the owner's rules, by the
 * checks of crypto-price-fetchers (`crypto-price-fetchers/lib/repo-checks`): every EVM address in
 * EIP-55's form, every npm target named in `docs/project-commands.md`,
 * every test file and helper named in `docs/engineering.md`, every link
 * in the docs,
 * and every path in a code span that starts at the doc's own folder,
 * pointing at a file, folder or heading the repo keeps, and a
 * config-example.json beside every config.json, holding what a committed
 * config.json holds. Tests of their own check that git ignores the
 * owner's files in the tools' input/ and output/ folders, each by a
 * `.gitignore` of the folder's own (`ignoredBy`), and another that the
 * README fits the page npm's registry shows for the package.
 * @module test/repo-checks.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  addressesNotInEip55,
  configExampleProblems,
  localReferencesMissing,
  npmTargetsMissingFromDocs,
  testFilesMissingFromDocs,
} from "crypto-price-fetchers/lib/repo-checks";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The characters of a package's README that npm's registry keeps, and
 * so shows on the package's page: the rest is cut off.
 */
const NPM_README_LIMIT = 65_536;

/** Whether git ignores a path, from the repo's top folder. */
const ignored = (place) =>
  spawnSync("git", ["check-ignore", "-q", "--no-index", place], {
    cwd: REPO_TOP,
  }).status === 0;

/**
 * Names the ignore file whose rule decides a path, by its rules alone:
 * git's `check-ignore -v --no-index` prints the file, from the repo's top
 * folder, its line, the rule and the path, and a rule that starts with
 * `!` takes the path back.
 *
 * @param {string} place - The path, from the repo's top folder
 * @returns {?string} The ignore file whose rule ignores the path, or null when no rule ignores it
 */
function ignoredBy(place) {
  const run = spawnSync("git", ["check-ignore", "-v", "--no-index", place], {
    cwd: REPO_TOP,
    encoding: "utf8",
  });
  if (run.status !== 0) return null;
  const [source, , rule] = run.stdout.split("\t")[0].split(":");
  return rule.startsWith("!") ? null : source;
}

describe("the repo's tracked files", () => {
  it("write every EVM address in EIP-55's form", () => {
    assert.deepEqual(addressesNotInEip55(REPO_TOP), []);
  });

  it("name every npm target in docs/project-commands.md", () => {
    assert.deepEqual(
      npmTargetsMissingFromDocs(REPO_TOP, "docs/project-commands.md"),
      [],
    );
  });

  it("name every test file and test helper in docs/engineering.md", () => {
    assert.deepEqual(
      testFilesMissingFromDocs(REPO_TOP, ["docs/engineering.md"]),
      [],
    );
  });

  it("point the docs' links, and the paths that start at a doc's own folder, only at files, folders and headings the repo keeps", () => {
    assert.deepEqual(localReferencesMissing(REPO_TOP), []);
  });

  it("commit no config.json, and ship a config-example.json beside each one the .gitignore names", () => {
    assert.deepEqual(configExampleProblems(REPO_TOP), []);
  });

  it("keep the README within what npm's registry keeps of it, so the package's page on npm shows the whole of it", () => {
    const bytes = fs.statSync(path.join(REPO_TOP, "README.md")).size;
    assert.ok(
      bytes <= NPM_README_LIMIT,
      `README.md is ${bytes} bytes, and npm's page shows only its first ${NPM_README_LIMIT} characters`,
    );
  });
});

describe("the owner's files in the tools' input/ and output/ folders", () => {
  it("git ignores a file written directly in output/, as it does one in output/csv/", () => {
    assert.equal(ignored("summ-sweep/output/csv/x.csv"), true);
    assert.equal(ignored("summ-sweep/output/report.json"), true);
    assert.equal(ignored("chart-price-ratio/output/x.csv"), true);
    assert.equal(ignored("summ-sweep/output/csv/.gitignore"), false);
  });

  it("keeps the owner's files out by a .gitignore in each of their folders, at any depth, not by the repo's top .gitignore, and keeps each such .gitignore", () => {
    for (const [place, ignoreFile] of [
      [
        "summ-sweep/input/summ-results-x-page-1.txt",
        "summ-sweep/input/.gitignore",
      ],
      [
        "summ-sweep/input/locked/summ-results-x-page-1.txt",
        "summ-sweep/input/.gitignore",
      ],
      ["summ-sweep/output/report.json", "summ-sweep/output/.gitignore"],
      ["summ-sweep/output/csv/x.csv", "summ-sweep/output/csv/.gitignore"],
      ["summ-sweep/output/json/x.json", "summ-sweep/output/json/.gitignore"],
      ["chart-price-ratio/output/x.csv", "chart-price-ratio/output/.gitignore"],
      [
        "chart-price-ratio/output/csv/x.csv",
        "chart-price-ratio/output/csv/.gitignore",
      ],
    ])
      assert.deepEqual([place, ignoredBy(place)], [place, ignoreFile]);
    for (const kept of [
      "summ-sweep/input/.gitignore",
      "summ-sweep/output/.gitignore",
      "summ-sweep/output/csv/.gitignore",
      "summ-sweep/output/json/.gitignore",
      "chart-price-ratio/output/.gitignore",
      "chart-price-ratio/output/csv/.gitignore",
    ])
      assert.deepEqual([kept, ignoredBy(kept)], [kept, null]);
  });
});
