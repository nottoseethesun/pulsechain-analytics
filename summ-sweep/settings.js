/**
 * The Summ sweep's two settings files, each checked against its JSON
 * Schema before the sweep takes a setting.
 * @module summ-sweep/settings
 *
 * What: the chain's facts are under `pulsechain` in the top settings: the
 * shipped defaults, `config-example.json` at the repo's top, which git
 * keeps and which holds every fact, with the user's `config.json` laid
 * over them, fact by fact. The user's settings for the sweep are in
 * `summ-sweep/config.json` (`config-example.json` beside this file shows
 * the shape). The user's two files are in the folder of the user's own
 * files (`lib/own-folder.js`), at those paths, in a clone and a package
 * installed from npm alike, and each problem names a file there by its
 * full path.
 * `readSweepSettings` reads them with crypto-price-fetchers' shared reader
 * of settings files (`crypto-price-fetchers/lib/settings-file`), which
 * every tool of this repo reads its settings with, and holds
 * each to its schema,
 * built from crypto-price-fetchers' kinds of value
 * (`crypto-price-fetchers/lib/settings-schema`), as LP Ranger checks its
 * settings: a file that is not JSON, a setting missing, a key the schema
 * does not name, or a value of the wrong kind stops the sweep, with every
 * problem listed, before it reads the chain. `ownWallets`, `summSymbols`
 * and `csvSymbols` are keyed by addresses, so each takes any address as a
 * key, and refuses a key that is no address.
 *
 * How: every address in the two files, the chain's two contracts and the
 * owner's, may be written in any letter case, a mixed case whose checksum
 * fails among them: crypto-price-fetchers' shared reader puts each in
 * EIP-55's mixed case, as the sweep compares addresses as text, before the
 * schema checks it as an address (`KINDS.address`). The reader refuses an
 * object whose keys name one address twice, in different letter cases,
 * and the schema a list that names one twice (`uniqueItems`); one address
 * in two settings, such as `spamTokens` and `incomeTokens`, is taken.
 * `owner-lists.js` holds each in that case as it reads it.
 *
 * Fit: `command-line.js` calls `readSweepSettings` once the arguments are
 * parsed, and `fetch-amount-of-token-transferred.js`, at the repo's top,
 * reads the chain's id on each call, and its rpc endpoint when a program
 * names none, with `readChainSettings`.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectConfigFileFor } from "crypto-price-fetchers/api-key-store";
import {
  readLaidSettings,
  readSettingsFile,
} from "crypto-price-fetchers/lib/settings-file";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";
import { ownFolder } from "../lib/own-folder.js";

/** A list of addresses in the owner's settings. */
const OWNER_ADDRESSES = Object.freeze({
  type: "array",
  uniqueItems: true,
  items: KINDS.address,
  description: "a list of addresses, each once",
});

/**
 * The JSON Schema of the top settings, as the sweep reads them: the
 * chain's facts under `pulsechain`, a group whose every fact the shipped
 * defaults must hold, and `apiKeys`, which crypto-price-fetchers' key
 * store reads.
 */
export const CHAIN_SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: {
    apiKeys: {
      type: "array",
      uniqueItems: true,
      items: KINDS.text,
      description:
        "a list of the services whose keys the programs send, each once",
    },
    pulsechain: {
      type: "object",
      additionalProperties: false,
      properties: {
        chainId: KINDS.wholeAbove0,
        rpcEndpoint: KINDS.url,
        positionManager: KINDS.address,
        wrappedCoin: KINDS.address,
        spanBlocks: KINDS.wholeAbove0,
        requestSpacingMs: KINDS.waitMs,
        traceSpacingMs: KINDS.waitMs,
        batchSize: KINDS.wholeAbove0,
      },
      description: "the chain's facts",
    },
  },
});

/**
 * The JSON Schema of `summ-sweep/config.json`: the path of the owner's
 * Summ template, required, and his lists, each of which may be left out.
 */
export const OWNER_SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["templatePath"],
  properties: {
    templatePath: KINDS.text,
    ownWallets: {
      type: "object",
      propertyNames: KINDS.address,
      additionalProperties: KINDS.text,
      description: "each wallet's name in Summ, by its address",
    },
    spamTokens: OWNER_ADDRESSES,
    incomeTokens: OWNER_ADDRESSES,
    summSymbols: {
      type: "object",
      propertyNames: KINDS.address,
      additionalProperties: {
        type: "array",
        minItems: 1,
        uniqueItems: true,
        items: KINDS.text,
        description: "a list of one or more symbols, each once",
      },
      description: "each token's symbols in Summ, by its contract",
    },
    csvSymbols: {
      type: "object",
      propertyNames: KINDS.address,
      additionalProperties: KINDS.text,
      description: "each token's symbol in a csv, by its contract",
    },
  },
});

/**
 * Reads a settings file the sweep cannot run without, once it holds to its
 * schema.
 *
 * @param {string} file - The file
 * @param {string} name - The file's name in a problem, from the repo's top
 * @param {Object} schema - Its schema
 * @param {string} missing - What to say when it is not there
 * @returns {Object} The settings
 * @throws {Error} When it is missing, cannot be read, is not JSON, or has a problem the schema finds, every problem listed
 */
function requiredSettings(file, name, schema, missing) {
  if (!fs.existsSync(file)) throw new Error(missing);
  return readSettingsFile(file, {
    required: true,
    schema,
    name,
  });
}

/**
 * The folders the settings are read from, each the real one unless a test
 * names another.
 *
 * @typedef {Object} SettingsFolders
 * @property {string} [shippedTop] - The folder of the shipped `config-example.json` and `summ-sweep/config-example.json`: the repo's top folder, or that of the package installed from npm, which holds this file's folder
 * @property {string} [own] - The folder of the user's own files, whose `config.json` and `summ-sweep/config.json` are read (`lib/own-folder.js`)
 * @property {Object<string, string|undefined>} [env=process.env] - The environment, for `XDG_CONFIG_HOME` and `PROJECT_CONFIG_FILE_PATH`
 */

/**
 * The repo's top folder, or that of the package installed from npm,
 * which holds the shipped defaults.
 *
 * @returns {string} The folder above this file's
 */
function packageTop() {
  return fileURLToPath(new URL("..", import.meta.url));
}

/**
 * Reads the chain's facts: `pulsechain` in the top `config-example.json`,
 * with the user's `config.json`, in the folder of the user's own files,
 * laid over it, fact by fact, or the file the environment variable
 * `PROJECT_CONFIG_FILE_PATH` names in its place, as a test names one of its
 * own (crypto-price-fetchers' `projectConfigFileFor`, which its key store
 * reads by too).
 *
 * @param {SettingsFolders} [folders] - The folders, and the environment
 * @returns {Object} The chain's facts, such as `rpcEndpoint`, PulseChain's rpc endpoint
 * @throws {Error} When the shipped defaults are missing or leave a fact out, a file cannot be read or is not JSON, or has a problem its schema finds, every problem listed
 */
export function readChainSettings(folders = {}) {
  const env = folders.env ?? process.env;
  const ownFile = projectConfigFileFor(folders.own ?? ownFolder(env), env);
  return readLaidSettings({
    shippedFile: path.join(
      folders.shippedTop ?? packageTop(),
      "config-example.json",
    ),
    ownFile,
    schema: CHAIN_SETTINGS_SCHEMA,
    groups: ["pulsechain"],
    shippedName: "config-example.json",
    ownName: ownFile,
  }).pulsechain;
}

/**
 * Reads the chain's facts and the user's settings for the sweep.
 *
 * @param {SettingsFolders} [folders] - The folders, and the environment
 * @returns {{chain: Object, owner: Object, ownerFile: string}} The chain's facts, from the top settings' `pulsechain` (`readChainSettings`), the user's settings, and the file they were read from
 * @throws {Error} When the shipped defaults or `summ-sweep/config.json` are missing, or a file cannot be read, is not JSON, or has a problem its schema finds, every problem listed
 */
export function readSweepSettings(folders = {}) {
  const own = folders.own ?? ownFolder(folders.env ?? process.env);
  const chain = readChainSettings({ ...folders, own });
  const ownerFile = path.join(own, "summ-sweep", "config.json");
  const example = path.join(
    folders.shippedTop ?? packageTop(),
    "summ-sweep",
    "config-example.json",
  );
  const owner = requiredSettings(
    ownerFile,
    ownerFile,
    OWNER_SETTINGS_SCHEMA,
    `${ownerFile} is missing: copy ${example} to it and fill it in`,
  );
  return { chain, owner, ownerFile };
}
