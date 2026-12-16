/**
 * The ratio chart's command line, declared with commander: its arguments,
 * its options, whose defaults come from the chart's settings files, and
 * its help.
 * @module chart-price-ratio/ratio-command
 *
 * The settings are the shipped defaults, `config-example.json` in this
 * folder, which git keeps, with `config.json`, beside it, laid over them:
 * a setting in `config.json` takes the place of the same one, and a
 * setting of `dextools` or `moralis` the place of the same one in its
 * group (`laidRatioSettings`). Each file is read with crypto-price-fetchers'
 * shared reader of settings files (`crypto-price-fetchers/lib/settings-file`),
 * which every tool of this repo reads its settings with, and
 * checked against
 * `RATIO_SETTINGS_SCHEMA`, their JSON Schema, built from
 * crypto-price-fetchers' kinds of value
 * (`crypto-price-fetchers/lib/settings-schema`), as LP Ranger checks its
 * settings: a key the schema does not name, or a value of the wrong kind,
 * is refused, with every problem listed, before any default is taken. The
 * shipped defaults must hold every setting (`readShippedRatioSettings`),
 * so no default is written in the code; `config.json` may be missing
 * (`readOwnRatioSettings`).
 *
 * `buildRatioCommand` builds the command anew for each parse, so a test
 * can parse several argument lists. Each typed value is checked as it is
 * parsed, by a parser made from the kind the schema gives the same
 * setting, so a mistake names its argument or option, on stderr, and
 * stops the run, with exit code 1, before GeckoTerminal, Moralis or
 * DexTools is asked anything. Commander refuses two conflicting options
 * only when both are typed, so a hook before the action refuses, with
 * crypto-price-fetchers' `checkConflicts`
 * (`crypto-price-fetchers/lib/option-conflicts`), `--source` beside a
 * `useDexToolsOnly` that config.json sets.
 * A run with `--csv` writes the ratios to `--csv-filename`: by default
 * the settings' `csvFilename`, a path read from this folder, so the file
 * lands in the chart's own `output/csv/` wherever the chart runs, where git
 * keeps nothing but the folder; a path typed on the command line is read
 * from the folder the chart runs in, as any path a command line takes.
 * Either is checked before the run asks anything, with
 * crypto-price-fetchers' `fileToWriteArgument`
 * (`crypto-price-fetchers/lib/file-to-write`): a typed path as commander
 * parses it, and the settings' one, when `--csv` is given, in a hook
 * before the action (`checkSettingsCsvFile`), since commander takes a
 * default as it is, without parsing it. A path that names a folder, or a
 * file in a folder that does not exist or that takes no new file, stops
 * the run with exit code 1.
 * `--help` prints the help on stdout, with exit code 0. The message for an
 * option it does not know names the option alone, without what follows its
 * `=`, which may be a secret, such as an api key typed where none is taken.
 * `ratioCommandFrom` builds the command from the shipped defaults with the
 * settings a function reads laid over them, and when those are refused,
 * builds it from the shipped defaults alone, so `--help` still answers,
 * and stops every other run, before its action, on the settings'
 * problems. `ratioSettings` gathers what was parsed into the run's
 * settings.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { Argument, Command, InvalidArgumentError, Option } from "commander";
import {
  canonicalAddress,
  isEvmAddress,
} from "crypto-price-fetchers/lib/address-styles";
import { fileToWriteArgument } from "crypto-price-fetchers/lib/file-to-write";
import { checkConflicts } from "crypto-price-fetchers/lib/option-conflicts";
import {
  laySettings,
  readOwnSettings,
  readShippedSettings,
} from "crypto-price-fetchers/lib/settings-file";
import {
  asWholeNumber,
  KINDS,
  kindParser,
} from "crypto-price-fetchers/lib/settings-schema";
import { SOURCES } from "./ratio-source.js";

/**
 * The chart's folder, which holds its settings files and its output/csv/,
 * which git ignores but for its `.gitkeep`, the empty file that keeps the
 * folder in the repo.
 */
const CHART_FOLDER = fileURLToPath(new URL(".", import.meta.url));

/** The shipped defaults, which git keeps: every setting, with its default. */
const SHIPPED_FILE = path.join(CHART_FOLDER, "config-example.json");

/** The settings laid over the shipped defaults. */
const OWN_FILE = path.join(CHART_FOLDER, "config.json");

/** The intervals the chart offers: weekly is built from daily candles. */
export const INTERVALS = Object.freeze(["hourly", "daily", "weekly"]);

/**
 * The JSON Schema of config.json: each setting the chart reads, of its
 * kind, every one of which config.json may leave out, for the shipped
 * default, and no other key.
 */
export const RATIO_SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: {
    network: KINDS.text,
    chain: KINDS.text,
    dextools: {
      type: "object",
      additionalProperties: false,
      properties: {
        subscription: KINDS.text,
        host: KINDS.url,
        version: KINDS.text,
      },
      description: "DexTools' plan, address and version",
    },
    moralis: {
      type: "object",
      additionalProperties: false,
      properties: { chain: KINDS.text, days: KINDS.wholeAbove0 },
      description: "Moralis's chain and days",
    },
    csvFilename: KINDS.text,
    interval: {
      enum: [...INTERVALS],
      description: `one of ${INTERVALS.join(", ")}`,
    },
    maxCandles: KINDS.wholeAbove0,
    weeklyResampleDays: KINDS.wholeAbove0,
    useDexToolsOnly: KINDS.bool,
  },
});

/** The settings that are groups of fields, which config.json may give in part. */
const GROUPS = Object.freeze(["dextools", "moralis"]);

/**
 * Reads the shipped defaults, checked against the schema, with every
 * setting required, each of `dextools`' and `moralis`' among them
 * (crypto-price-fetchers' `readShippedSettings`).
 *
 * @param {string} [file] - The shipped defaults: config-example.json in the chart's folder, unless a test names another
 * @returns {Object} The settings
 * @throws {Error} When the file is missing, cannot be read, is not JSON, or has a problem the schema finds, a setting left out among them, every problem listed
 */
export function readShippedRatioSettings(file = SHIPPED_FILE) {
  return readShippedSettings({
    shippedFile: file,
    schema: RATIO_SETTINGS_SCHEMA,
    groups: GROUPS,
    shippedName: "chart-price-ratio/config-example.json",
  });
}

/**
 * Reads the settings laid over the shipped defaults, checked against the
 * schema; a missing file gives none.
 *
 * @param {string} [file] - config.json in the chart's folder, unless a test names another
 * @returns {Object} The settings it sets
 * @throws {Error} When the file cannot be read, is not JSON, or has a problem the schema finds, every problem listed
 */
export function readOwnRatioSettings(file = OWN_FILE) {
  return readOwnSettings({
    ownFile: file,
    schema: RATIO_SETTINGS_SCHEMA,
    ownName: "chart-price-ratio/config.json",
  });
}

/**
 * Lays settings over the shipped defaults: each setting given takes the
 * place of the same one, and each of `dextools`' or `moralis`' the place
 * of the same one in its group.
 *
 * @param {Object} shipped - The shipped defaults (`readShippedRatioSettings`)
 * @param {Object} own - The settings laid over them (`readOwnRatioSettings`)
 * @returns {Object} The settings
 */
export function laidRatioSettings(shipped, own) {
  return laySettings(shipped, own, GROUPS);
}

/**
 * The parsers of the options that take a number, an url or text, made from
 * the kinds config.json's schema gives the same settings.
 */
const PARSE = Object.freeze({
  wholeAbove0: kindParser(KINDS.wholeAbove0, asWholeNumber),
  url: kindParser(KINDS.url),
  text: kindParser(KINDS.text),
});

/** What the help says after the options. */
const HELP_AFTER = `
Each option's default comes from chart-price-ratio/: the shipped defaults
in config-example.json, with config.json laid over them. When config.json
is refused, the help shows the shipped defaults, and any other run stops:
on a mistake in its arguments when it has one, else on the file's
problems. When config-example.json is refused, every run stops on its
problems, --help among them.

The candles come from GeckoTerminal, which takes no key, or from Moralis,
which reads two years of daily candles unless --moralis-days names another
span, with the Moralis api key saved, encrypted, in the repo's key store.
With a Moralis key saved, a run asks at the terminal which of the two to
read, Enter taking Moralis, unless --source names one; a run with no
terminal to ask at stops unless --source names one. When the candles
cannot be had, as when the source cannot list a token's pools or pairs,
or gives no candles of them, the chart falls back to DexTools' current
prices, one point, with the DexTools api key saved in the same store.
With no DexTools key saved, or when DexTools gives no price, the run
stops with exit code 1. To save a key, in the repo's top folder:
  npm run api-keys

Examples:
  The ratio of HEX's price to wrapped PLS's, day by day, with the
  settings' defaults, from the repo's top folder:
    $ node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27
  The same ratio hour by hour, also written to
  chart-price-ratio/output/csv/token_ratio.csv, where git keeps nothing but
  the folder:
    $ node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27 hourly --csv
  The first chart, through npm, from chart-price-ratio/:
    $ npm start -- 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27
  The daily ratio over the last two years, from Moralis, without the
  question of the source:
    $ node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27 --source moralis

Exit codes:
  0  the ratios were printed
  1  no ratios were printed: a mistake in the arguments or in a settings file,
     no source chosen, no prices to be had, or a request that failed`;

/**
 * Checks a contract address, as commander parses it, in any letter case,
 * and puts it in its canonical form, EIP-55's case, in which the price
 * clients give the addresses this one is compared with.
 *
 * @param {string} value - The address typed
 * @returns {string} The address, in EIP-55's case
 * @throws {InvalidArgumentError} When it is not 0x and 40 hex digits
 */
function contractAddress(value) {
  if (!isEvmAddress(value)) {
    throw new InvalidArgumentError(
      "Not a contract address, which is 0x and 40 hex digits.",
    );
  }
  return canonicalAddress(value);
}

/**
 * Builds the command line.
 *
 * @param {Object} settings - The settings, every one of them, the options' defaults (`laidRatioSettings`)
 * @returns {import('commander').Command} The command, without its action
 */
export function buildRatioCommand(settings) {
  const { dextools, moralis } = settings;
  return new Command("pulse-token-ratio")
    .description(
      "Charts the ratio of two PulseChain tokens' prices over time, in the terminal: from Moralis's or GeckoTerminal's candles, or, when those cannot be had, from DexTools' current prices.",
    )
    .argument("<tokenA>", "token A's contract address", contractAddress)
    .argument("<tokenB>", "token B's contract address", contractAddress)
    .addArgument(
      new Argument(
        "[interval]",
        "the candles' interval, in place of --interval",
      ).choices(INTERVALS),
    )
    .addOption(
      new Option("--interval <interval>", "the candles' interval")
        .choices(INTERVALS)
        .default(settings.interval),
    )
    .option("--csv", "also write the ratios to a CSV file", false)
    .addOption(
      new Option(
        "--csv-filename <file>",
        "the CSV file, read from the folder the chart runs in",
      )
        .argParser((value) => fileToWriteArgument(PARSE.text(value)))
        .default(
          path.resolve(CHART_FOLDER, settings.csvFilename),
          `the settings' csvFilename, ${settings.csvFilename}, read from chart-price-ratio/`,
        ),
    )
    .addOption(
      new Option(
        "--source <source>",
        "where the candles come from, in place of the question a run asks when a Moralis api key is saved",
      )
        .choices(SOURCES)
        .conflicts("useDexToolsOnly"),
    )
    .option(
      "--useDexToolsOnly",
      "ask DexTools alone, for the current prices",
      settings.useDexToolsOnly,
    )
    .option(
      "--network <network>",
      "GeckoTerminal's name for the network",
      PARSE.text,
      settings.network,
    )
    .option(
      "--chain <chain>",
      "DexTools' name for the chain",
      PARSE.text,
      settings.chain,
    )
    .option(
      "--moralis-chain <chain>",
      "Moralis's id for the chain",
      PARSE.text,
      moralis.chain,
    )
    .option(
      "--moralis-days <number>",
      "the days of daily candles a run reads from Moralis",
      PARSE.wholeAbove0,
      moralis.days,
    )
    .option(
      "--subscription <plan>",
      "the DexTools plan",
      PARSE.text,
      dextools.subscription,
    )
    .option("--host <url>", "DexTools' api address", PARSE.url, dextools.host)
    .option(
      "--version <version>",
      "DexTools' api version",
      PARSE.text,
      dextools.version,
    )
    .option(
      "--max-candles <number>",
      "the most candles to fetch from each pool at GeckoTerminal, and the hours an hourly run reads from Moralis",
      PARSE.wholeAbove0,
      settings.maxCandles,
    )
    .option(
      "--weekly-days <number>",
      "the days in each point of the weekly chart",
      PARSE.wholeAbove0,
      settings.weeklyResampleDays,
    )
    .hook("preAction", (command) => checkConflicts(command, "config.json"))
    .hook("preAction", checkSettingsCsvFile)
    .addHelpText("after", HELP_AFTER)
    .configureOutput({
      outputError: (message, write) =>
        write(message.replace(/'(-[^'=\s]+)=[^']*'/g, "'$1'")),
    });
}

/**
 * Checks the CSV file a run with `--csv` writes when `--csv-filename` is
 * not typed, the settings' `csvFilename`, as `fileToWriteArgument` checks
 * a typed one: commander takes a default as it is, without parsing it.
 * A file it refuses stops the run, with exit code 1, before the run asks
 * anything.
 *
 * @param {import('commander').Command} command - The command, parsed
 */
function checkSettingsCsvFile(command) {
  const { csv, csvFilename } = command.opts();
  if (!csv || command.getOptionValueSource("csvFilename") !== "default") return;
  try {
    fileToWriteArgument(csvFilename);
  } catch (err) {
    command.error(
      `error: the settings' csvFilename, ${csvFilename}, the CSV --csv writes, is refused. ${err.message}`,
    );
  }
}

/**
 * Builds the command line from the shipped defaults, with the settings
 * `readOwn` gives laid over them. When reading those fails, or the schema
 * refuses them, it builds the command from the shipped defaults alone,
 * with a hook before the action that stops the run, with exit code 1 and
 * every problem listed: `--help` still prints the help, and a mistake in
 * the arguments is still named first.
 *
 * @param {Object} shipped - The shipped defaults (`readShippedRatioSettings`)
 * @param {function(): Object} readOwn - Reads the settings laid over them (`readOwnRatioSettings`)
 * @returns {import('commander').Command} The command, without its action
 */
export function ratioCommandFrom(shipped, readOwn) {
  let own;
  try {
    own = readOwn();
  } catch (err) {
    return buildRatioCommand(shipped).hook("preAction", (command) =>
      command.error(`Error: ${err.message}`),
    );
  }
  return buildRatioCommand(laidRatioSettings(shipped, own));
}

/**
 * Gathers what was parsed into the run's settings.
 *
 * @param {string} tokenA - Token A's address
 * @param {string} tokenB - Token B's address
 * @param {string|undefined} interval - The interval given as an argument, if any
 * @param {Object} options - The options, as commander parsed them
 * @returns {Object} The settings: the tokens, the interval, the CSV, the source asked for, if any, the mode, GeckoTerminal's network, Moralis's chain and days, DexTools' address, plan, version and chain, and the candles to fetch
 */
export function ratioSettings(tokenA, tokenB, interval, options) {
  return {
    tokenA,
    tokenB,
    interval: interval ?? options.interval,
    saveCsv: options.csv,
    csvFilename: options.csvFilename,
    source: options.source,
    useDexToolsOnly: options.useDexToolsOnly,
    network: options.network,
    moralis: { chain: options.moralisChain, days: options.moralisDays },
    maxCandles: options.maxCandles,
    weeklyResampleDays: options.weeklyDays,
    dexTools: {
      host: options.host,
      subscription: options.subscription,
      version: options.version,
      chain: options.chain,
    },
  };
}
