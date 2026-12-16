/**
 * Tests of the bugs known, each declared with `knownBug`, so it passes
 * while its bug is present and fails once the bug is fixed
 * (`test/helpers/known-bug.js`).
 * @module test/known-bugs.test
 *
 * The ratio chart takes `--csv-filename` as any text, and writes the CSV
 * only after it has asked its services and printed the ratios, so a file
 * it cannot write, such as one in a folder that does not exist, stops the
 * run only then, with exit code 1 and the file system's error. The Summ
 * sweep checks each file it writes as commander parses it, with
 * crypto-price-fetchers' `fileToWriteArgument`. Each run of the chart is
 * in a temp folder of its own, against stand-in answers, with a key file
 * of its own and no `API_KEYS_PASSWORD` (`test/helpers/ratio-chart.js`).
 *
 * The ratio chart's two test files save stand-in keys in a temp folder in
 * a `before`, and remove them in an `after`. Under a test-name pattern
 * that selects none of their tests, Node's test runner runs the `after`
 * without waiting for the `before`, so the keys stay. The test runs the
 * two files under such a pattern with a temp folder of its own as
 * `TMPDIR`, the folder Node's `os.tmpdir()` gives, and no
 * `API_KEYS_PASSWORD`, and removes that folder afterwards.
 */

import { describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { knownBug } from "./helpers/known-bug.js";
import {
  CLOSES_A,
  CLOSES_B,
  geckoAnswers,
  runChart,
  TOKEN_A,
  TOKEN_B,
} from "./helpers/ratio-chart.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

describe("the ratio chart's --csv-filename", () => {
  knownBug(
    "refuses a file in a folder that does not exist as commander parses it, before any service is asked",
    () => {
      const run = runChart(
        [
          TOKEN_A,
          TOKEN_B,
          "daily",
          "--csv",
          "--csv-filename",
          "no-such-folder/ratios.csv",
        ],
        { answers: geckoAnswers(CLOSES_A, CLOSES_B) },
      );
      assert.equal(run.status, 1);
      assert.deepEqual(run.requests, []);
      assert.match(run.stderr, /--csv-filename/);
    },
  );
});

describe("the ratio chart's test files, run under a test-name pattern that selects none of their tests", () => {
  knownBug("leave none of their stand-in keys in the temp folder", () => {
    const tmp = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-analytics-test-tmpdir-"),
    );
    try {
      const env = Object.fromEntries(
        Object.entries(process.env).filter(
          ([name]) =>
            ![
              "NODE_TEST_CONTEXT",
              "NODE_V8_COVERAGE",
              "API_KEYS_PASSWORD",
            ].includes(name),
        ),
      );
      const run = spawnSync(
        process.execPath,
        [
          "--test",
          "--test-timeout=60000",
          "--test-name-pattern=a name no test has",
          "test/pulse-token-ratio.test.js",
          "test/pulse-token-ratio-moralis.test.js",
        ],
        { cwd: REPO_TOP, encoding: "utf8", env: { ...env, TMPDIR: tmp } },
      );
      if (run.status !== 0)
        throw new Error(`The two test files failed: ${run.stdout}`);
      assert.deepEqual(fs.readdirSync(tmp), []);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
