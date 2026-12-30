/**
 * The balance checker's settings: the shipped defaults,
 * `config-example.json`, beside this file, with the user's `config.json`
 * laid over them, each checked against its JSON Schema before the checker
 * takes a setting.
 * @module check-token-balance/settings
 *
 * What: the settings name the rpc endpoint `--rpc` defaults to,
 * `defaultRpc`. `config-example.json`, which git keeps, holds the shipped
 * defaults: every setting, each with its default, so no default is
 * written in the code. A setting in `config.json` takes the place of the
 * same one there. crypto-price-fetchers' shared reader of settings files
 * (`crypto-price-fetchers/lib/settings-file`), which every tool of this
 * repo reads its settings with, reads each file and holds it
 * to `SETTINGS_SCHEMA`, built from crypto-price-fetchers' kinds of value
 * (`crypto-price-fetchers/lib/settings-schema`), as LP Ranger checks its
 * settings: a file that is not JSON, a key the schema does not name, or a
 * `defaultRpc` that is no http or https url stops the run, with every
 * problem listed, before the chain is asked, as do shipped defaults that
 * leave a setting out. No `config.json` gives the shipped defaults, with
 * a notice. The shipped defaults are read beside this file, and the
 * user's `config.json` at `check-token-balance/config.json` in the folder
 * of the user's own files (`lib/own-folder.js`), whichever folder the
 * command runs in, in a clone and a package installed from npm alike; a
 * problem names the user's file by its full path.
 *
 * Fit: `index.js` reads the shipped defaults, then the endpoint here,
 * before it builds the command.
 */

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ownFile } from "../lib/own-folder.js";
import { printWarning } from "../lib/terminal-colors.js";
import {
  laySettings,
  readOwnSettings,
  readShippedSettings as readShippedFile,
} from "crypto-price-fetchers/lib/settings-file";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";

/** The shipped defaults, beside this file, which git keeps. */
const SHIPPED_FILE = fileURLToPath(
  new URL("./config-example.json", import.meta.url),
);

/** The JSON Schema of config.json: the default rpc endpoint, and no other key. */
export const SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: { defaultRpc: KINDS.url },
});

/**
 * Reads the shipped defaults, checked against the schema, with every
 * setting required.
 *
 * @param {string} [file] - The shipped defaults: `config-example.json` beside this file, unless a test names another
 * @returns {{defaultRpc: string}} The settings
 * @throws {Error} When the file is missing, cannot be read, is not JSON, or has a problem the schema finds, a setting left out among them, every problem listed
 */
export function readShippedSettings(file = SHIPPED_FILE) {
  return readShippedFile({
    shippedFile: file,
    schema: SETTINGS_SCHEMA,
    shippedName: "check-token-balance/config-example.json",
  });
}

/**
 * The rpc endpoint `--rpc` defaults to: `defaultRpc` in the settings file,
 * once it holds to `SETTINGS_SCHEMA`, else the shipped default.
 *
 * @param {{defaultRpc: string}} shipped - The shipped defaults (`readShippedSettings`)
 * @param {string} [file] - The settings file: `check-token-balance/config.json` in the folder of the user's own files, unless a test names another
 * @param {function(string): void} [warn] - Prints the notice that there is no settings file: as a warning on stderr (`printWarning`), unless a test reads it
 * @returns {string} The endpoint's url
 * @throws {Error} When the file cannot be read, is not JSON, or has a problem the schema finds, every problem listed
 */
export function defaultRpcFrom(
  shipped,
  file = ownFile("check-token-balance/config.json"),
  warn = (notice) => printWarning(notice),
) {
  if (!fs.existsSync(file)) {
    warn(`No ${file}: --rpc defaults to the shipped default.`);
  }
  const settings = readOwnSettings({
    ownFile: file,
    schema: SETTINGS_SCHEMA,
    ownName: file,
  });
  return laySettings(shipped, settings).defaultRpc;
}
