/**
 * Tests that every warning the repo's programs print shows at a terminal
 * in LP Ranger's colors of a warning, bold Black on Road Sign Yellow, a
 * line at a time, and everything else they print as it is
 * (`printWarning`, `lib/terminal-colors.js`), by the owner's rule of
 * 2026-12-29: the Summ sweep's warnings, the ratio chart's and the balance
 * checker's, each program run at a stand-in terminal; and that no file of
 * the repo's code prints a warning another way, with `console.warn`.
 * @module test/warnings-at-a-terminal.test
 *
 * The sweep runs in the test's thread, through
 * `helpers/summ-sweep-command-run.js`, with a stderr whose `isTTY` is
 * true. The chart and the checker run in a child process, whose stderr
 * the preload `helpers/stand-in-terminal-preload.js` makes a stand-in
 * terminal. A line is in the warning's colors when the escapes
 * `warningText` puts around a line of a warning are around it, so the
 * tests hold no code of a color.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { warningText } from "../lib/terminal-colors.js";
import {
  geckoAnswers,
  runChartInTerminal,
  TOKEN_A,
  TOKEN_B,
} from "./helpers/ratio-chart.js";
import {
  argsFor,
  buggyCsvText,
  repo,
  runOn,
} from "./helpers/summ-sweep-command-run.js";
import { removeTempFolders } from "./helpers/summ-sweep-case.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The balance checker's start file. */
const CHECKER = path.join(
  REPO_TOP,
  "bin",
  "end-user",
  "check-token-balance.js",
);

/** The preload that makes a child's stdin and stderr a stand-in terminal. */
const TERMINAL_PRELOAD = fileURLToPath(
  new URL("./helpers/stand-in-terminal-preload.js", import.meta.url),
);

/** The escapes before and after a line of a warning at a terminal. */
const [ON, OFF] = warningText("\0", { isTTY: true }).split("\0");

/**
 * Whether a line is in the warning's colors.
 *
 * @param {string} line - The line, without its newline
 * @returns {boolean} Whether the warning's escapes are around it
 */
function themed(line) {
  return (
    line.length > ON.length + OFF.length &&
    line.startsWith(ON) &&
    line.endsWith(OFF)
  );
}

/**
 * A line in the warning's colors, without them.
 *
 * @param {string} line - The line
 * @returns {string} Its text
 */
function plainOf(line) {
  return line.slice(ON.length, line.length - OFF.length);
}

let folder;

before(() => {
  folder = fs.mkdtempSync(
    path.join(os.tmpdir(), "pulsechain-analytics-test-warnings-"),
  );
});

after(() => {
  removeTempFolders();
  if (typeof folder === "string")
    fs.rmSync(folder, { recursive: true, force: true });
});

describe("the Summ sweep at a terminal", () => {
  it("prints every warning in LP Ranger's colors of a warning, a line at a time: the range cut short, each problem and the steps after a refused row; and its summary and progress as they are", async () => {
    const top = repo();
    const run = await runOn(top, argsFor(top, { "--end-date": "2026-11-30" }), {
      csvText: buggyCsvText,
      terminal: true,
    });

    assert.equal(run.code, 0, run.err);
    const lines = run.err.trimEnd().split("\n");
    assert.ok(lines.every(themed), run.err);
    const plain = lines.map(plainOf);
    assert.match(
      plain[0],
      /^Warning: --end-date's day, 2026-11-30, ends after the chain's newest block, /,
    );
    assert.ok(
      plain.slice(1, -5).every((line) => line.startsWith("Warning: 0x")),
      run.err,
    );
    assert.match(plain.at(-6), /: the csv utility refused row 2 of /);
    assert.match(
      plain.at(-5),
      /^Warning: the csv utility refused 1 of the 4 rows, /,
    );
    assert.match(
      plain.at(-4),
      /^To write the csv, correct each refused row in /,
    );
    assert.match(
      plain.at(-3),
      /^node '.+' --rows '.+' --template '.+' --out '.+'$/,
    );
    assert.match(plain.at(-2), /^If the csv utility refused a row wrongly, /);
    assert.match(plain.at(-1), /^npm run summ-csv -- --rows '.+'$/);
    assert.ok(run.progress.length > 0);
    assert.ok(!run.out.includes(ON), run.out);
  });
});

describe("the ratio chart at a terminal", () => {
  it("prints each warning in LP Ranger's colors of a warning, a line at a time: no DexTools key saved, a pool with no candles and no pool found; and its errors as they are", async () => {
    const none = Array.from({ length: 100 }, () => null);
    const run = await runChartInTerminal([TOKEN_A, TOKEN_B, "daily"], {
      answers: geckoAnswers(none, none),
      keyFile: path.join(folder, "no-api-keys.json"),
      replies: [],
    });

    assert.equal(run.status, 1, run.output);
    const lines = run.output.split("\n");
    const warnings = lines.filter(themed).map(plainOf);
    assert.deepEqual(warnings.slice(0, 2), [
      "⚠️  No DexTools API key is saved.",
      "   → Fallback to current prices will not be available if the candles cannot be had.",
    ]);
    assert.match(warnings[2], /^ {3}→ To save one, /);
    assert.equal(
      warnings[3],
      "   → Get a key at: https://developers.dextools.io/",
    );
    assert.ok(
      warnings.some((line) =>
        /^Skipping pool \S+: no historical data$/.test(line),
      ),
      run.output,
    );
    assert.ok(
      warnings.includes(
        "GeckoTerminal pool discovery failed: No pools with historical data found",
      ),
      run.output,
    );
    assert.ok(
      lines.includes(
        "Cannot fall back to current prices: No DexTools API key is saved.",
      ),
      run.output,
    );
  });
});

describe("the balance checker at a terminal", () => {
  it("prints its notice that it has no config.json in LP Ranger's colors of a warning", () => {
    const env = { ...process.env, XDG_CONFIG_HOME: folder };
    delete env.API_KEYS_PASSWORD;
    const ended = spawnSync(
      process.execPath,
      ["--import", TERMINAL_PRELOAD, CHECKER, "--help"],
      { cwd: folder, env, encoding: "utf8", timeout: 30_000 },
    );

    assert.equal(ended.status, 0, ended.stderr);
    const lines = ended.stderr.trimEnd().split("\n");
    assert.equal(lines.length, 1, ended.stderr);
    assert.ok(themed(lines[0]), ended.stderr);
    assert.equal(
      plainOf(lines[0]),
      `No ${path.join(folder, "pulsechain-analytics", "check-token-balance", "config.json")}: --rpc defaults to the shipped default.`,
    );
  });
});

describe("the repo's code", () => {
  it("prints no warning but through printWarning: no file of it, the tests aside, calls console.warn, which prints one plain", () => {
    // The Sheets scripts, `.gs`, are left out: they run in Apps Script,
    // whose console writes to its log, not to a terminal
    const listed = spawnSync(
      "git",
      ["ls-files", "-z", "--", "*.js", "*.mjs", "*.cjs"],
      { cwd: REPO_TOP, encoding: "utf8" },
    );
    assert.equal(listed.status, 0, listed.stderr);
    const code = listed.stdout
      .split("\0")
      .filter((file) => file !== "" && !file.startsWith("test/"));
    assert.ok(code.includes("lib/terminal-colors.js"), listed.stdout);
    const calling = code.filter((file) =>
      fs
        .readFileSync(path.join(REPO_TOP, file), "utf8")
        .includes("console.warn("),
    );
    assert.deepEqual(calling, []);
  });
});
