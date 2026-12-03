/**
 * Tests of the ratio chart's command line as it takes its settings
 * (`chart-price-ratio/ratio-command.js`), parsed in the test's thread:
 * the shipped defaults, `config-example.json`, with `config.json` laid
 * over them, the settings' JSON Schema, the parsers made from its kinds
 * of value, the conflict of `--source` with a `useDexToolsOnly` the file
 * sets, the CSV file's path, and the command built when config.json is
 * refused. Settings files of the test's own are written in a temp folder,
 * removed afterwards.
 * @module test/ratio-command.test
 *
 * The runs of the chart itself are in `pulse-token-ratio.test.js` and
 * `pulse-token-ratio-moralis.test.js`.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildRatioCommand,
  laidRatioSettings,
  ratioCommandFrom,
  readOwnRatioSettings,
  readShippedRatioSettings,
} from "../chart-price-ratio/ratio-command.js";

/** The two tokens of a ratio. */
const TOKEN_A = `0x${"a".repeat(40)}`;
const TOKEN_B = `0x${"b".repeat(40)}`;

/**
 * A settings file the chart keeps, parsed.
 *
 * @param {string} name - The file's name, in the chart's folder
 * @returns {Object} Its settings
 */
function chartFile(name) {
  return JSON.parse(
    fs.readFileSync(
      new URL(`../chart-price-ratio/${name}`, import.meta.url),
      "utf8",
    ),
  );
}

/** The chart's shipped defaults. */
const SHIPPED = chartFile("config-example.json");

let folder;

before(() => {
  folder = fs.mkdtempSync(
    path.join(os.tmpdir(), "pulsechain-analytics-ratio-"),
  );
});

after(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * Writes a settings file of the test's own, as JSON.
 *
 * @param {string} name - The file's name
 * @param {Object} settings - What it holds
 * @returns {string} Its path
 */
function writeSettings(name, settings) {
  const file = path.join(folder, name);
  fs.writeFileSync(file, JSON.stringify(settings));
  return file;
}

/**
 * Parses an argument list with the command built from settings, in the
 * test's thread.
 *
 * @param {Object} settings - The settings, every one of them
 * @param {string[]} args - The arguments after the two tokens
 * @returns {{options?: Object, code?: string, error?: string}} The options parsed, or the code and message of the refusal
 */
function parse(settings, args = []) {
  return parseWith(buildRatioCommand(settings), args);
}

/**
 * Parses an argument list with a command already built, in the test's
 * thread.
 *
 * @param {import('commander').Command} built - The command
 * @param {string[]} args - The arguments after the two tokens
 * @returns {{options?: Object, code?: string, error?: string}} The options parsed, or the code and message of the refusal
 */
function parseWith(built, args = []) {
  let error = "";
  const command = built
    .exitOverride()
    .configureOutput({
      writeOut: () => {},
      writeErr: (text) => {
        error += text;
      },
    })
    .action(() => {});
  try {
    command.parse(["node", "pulse-token-ratio.js", TOKEN_A, TOKEN_B, ...args]);
  } catch (thrown) {
    return { code: thrown.code, error };
  }
  return { options: command.opts() };
}

/** The ratio chart's folder, from which config.json's csvFilename is read. */
const CHART_FOLDER = fileURLToPath(
  new URL("../chart-price-ratio/", import.meta.url),
);

describe("buildRatioCommand, with the CSV file's path", () => {
  it("writes --csv's file at the shipped csvFilename, read from the chart's folder, in its output/csv/, which git ignores", () => {
    const { options } = parse(SHIPPED);
    assert.equal(
      options.csvFilename,
      path.join(CHART_FOLDER, "output", "csv", "token_ratio.csv"),
    );
    assert.equal(
      spawnSync("git", ["check-ignore", "-q", options.csvFilename], {
        cwd: CHART_FOLDER,
      }).status,
      0,
    );
  });

  it("writes it at config.json's csvFilename, read from the chart's folder, when config.json names one", () => {
    assert.equal(
      parse(laidRatioSettings(SHIPPED, { csvFilename: "output/csv/my.csv" }))
        .options.csvFilename,
      path.join(CHART_FOLDER, "output", "csv", "my.csv"),
    );
  });

  it("takes a typed --csv-filename as it is typed, a path from the folder the chart runs in", () => {
    assert.equal(
      parse(SHIPPED, ["--csv-filename", "ratios.csv"]).options.csvFilename,
      "ratios.csv",
    );
  });
});

describe("the settings files", () => {
  it("read the committed config-example.json, which holds every setting, as the shipped defaults", () => {
    assert.deepEqual(readShippedRatioSettings(), SHIPPED);
  });

  it("refuse shipped defaults that leave a setting out, one of a group's among them, naming each", () => {
    const { maxCandles, ...rest } = SHIPPED;
    assert.equal(typeof maxCandles, "number");
    const file = writeSettings("config-example.json", {
      ...rest,
      dextools: { subscription: "standard", host: SHIPPED.dextools.host },
    });
    assert.throws(() => readShippedRatioSettings(file), {
      message: [
        "chart-price-ratio/config-example.json → maxCandles is missing",
        "chart-price-ratio/config-example.json → dextools.version is missing",
      ].join("\n"),
    });
  });

  it("lay config.json over the shipped defaults, a group's settings one by one", () => {
    const own = readOwnRatioSettings(
      writeSettings("config.json", {
        maxCandles: 500,
        dextools: { subscription: "pro" },
      }),
    );
    assert.deepEqual(laidRatioSettings(SHIPPED, own), {
      ...SHIPPED,
      maxCandles: 500,
      dextools: { ...SHIPPED.dextools, subscription: "pro" },
    });
  });

  it("read a missing config.json as no settings", () => {
    assert.deepEqual(readOwnRatioSettings(path.join(folder, "none.json")), {});
  });
});

describe("buildRatioCommand, with the settings", () => {
  it("takes the settings, the shipped defaults with a config.json it accepts laid over them, as the options' defaults (ratioCommandFrom)", () => {
    const own = readOwnRatioSettings(
      writeSettings("config.json", { maxCandles: 500, moralis: { days: 30 } }),
    );
    const { options } = parseWith(ratioCommandFrom(SHIPPED, () => own));
    assert.equal(options.maxCandles, 500);
    assert.equal(options.moralisDays, 30);
    assert.equal(options.moralisChain, SHIPPED.moralis.chain);
    assert.equal(options.host, SHIPPED.dextools.host);
    assert.equal(options.useDexToolsOnly, SHIPPED.useDexToolsOnly);
  });

  it("refuses a maxCandles of 0 in config.json, as it refuses --max-candles 0", () => {
    const file = writeSettings("config.json", { maxCandles: 0 });
    assert.throws(
      () => readOwnRatioSettings(file),
      /chart-price-ratio\/config\.json → maxCandles must be a whole number above 0; it is 0/,
    );
    assert.equal(
      parse(SHIPPED, ["--max-candles", "0"]).code,
      "commander.invalidArgument",
    );
  });

  it("names every problem in config.json at once, nested settings among them", () => {
    const file = writeSettings("config.json", {
      interval: "monthly",
      dextools: { host: "public-api.dextools.io", plan: "standard" },
      moralis: { days: "730" },
      useDexToolsOnly: "no",
      colour: "green",
    });
    assert.throws(() => readOwnRatioSettings(file), {
      message: [
        "chart-price-ratio/config.json → colour is not a setting this tool reads",
        "chart-price-ratio/config.json → dextools.plan is not a setting this tool reads",
        'chart-price-ratio/config.json → dextools.host must be an http or https url; it is "public-api.dextools.io"',
        'chart-price-ratio/config.json → moralis.days must be a whole number above 0; it is "730"',
        'chart-price-ratio/config.json → interval must be one of hourly, daily, weekly; it is "monthly"',
        'chart-price-ratio/config.json → useDexToolsOnly must be true or false; it is "no"',
      ].join("\n"),
    });
  });

  it("refuses --source when config.json sets useDexToolsOnly, as it refuses the two typed together", () => {
    const fromFile = parse({ ...SHIPPED, useDexToolsOnly: true }, [
      "--source",
      "moralis",
    ]);
    assert.equal(fromFile.code, "commander.conflictingOption");
    assert.match(
      fromFile.error,
      /option '--source <source>' cannot be used with option '--useDexToolsOnly' \(set in config\.json\)/,
    );
    const typed = parse(SHIPPED, ["--source", "moralis", "--useDexToolsOnly"]);
    assert.equal(typed.code, "commander.conflictingOption");
  });

  it("takes --source when config.json leaves useDexToolsOnly false", () => {
    const { options } = parse({ ...SHIPPED, useDexToolsOnly: false }, [
      "--source",
      "moralis",
    ]);
    assert.equal(options.source, "moralis");
  });
});

describe("buildRatioCommand, with text options", () => {
  for (const option of [
    "--csv-filename",
    "--network",
    "--chain",
    "--moralis-chain",
    "--subscription",
    "--version",
  ]) {
    it(`refuses an empty ${option}, naming it`, () => {
      const refused = parse(SHIPPED, [option, ""]);
      assert.equal(refused.code, "commander.invalidArgument");
      assert.ok(refused.error.includes(option), refused.error);
    });
  }
});

describe("ratioCommandFrom, when config.json is refused", () => {
  /**
   * Parses an argument list with the command `ratioCommandFrom` builds from
   * the shipped defaults and a config.json that cannot be read.
   *
   * @param {string[]} args - The arguments
   * @returns {{code: string, error: string, out: string}} How the parse ended, and what it wrote
   */
  function parseRefused(args) {
    let error = "";
    let out = "";
    const command = ratioCommandFrom({ ...SHIPPED, maxCandles: 77 }, () => {
      throw new Error(
        "chart-price-ratio/config.json → maxCandles must be a whole number above 0; it is 0",
      );
    })
      .exitOverride()
      .configureOutput({
        writeOut: (text) => {
          out += text;
        },
        writeErr: (text) => {
          error += text;
        },
      })
      .action(() => {});
    try {
      command.parse(["node", "pulse-token-ratio.js", ...args]);
    } catch (thrown) {
      return { code: thrown.code, error, out };
    }
    return { code: "parsed", error, out };
  }

  it("answers --help with the help, its defaults the shipped ones it is handed", () => {
    const run = parseRefused(["--help"]);
    assert.equal(run.code, "commander.helpDisplayed");
    assert.ok(run.out.includes("(default: 77)"), run.out);
  });

  it("stops a run before its action, on the file's problems", () => {
    const run = parseRefused([TOKEN_A, TOKEN_B]);
    assert.equal(run.code, "commander.error");
    assert.match(run.error, /maxCandles must be a whole number above 0/);
  });

  it("names a mistake in the arguments first", () => {
    const run = parseRefused([TOKEN_A]);
    assert.equal(run.code, "commander.missingArgument");
  });
});
