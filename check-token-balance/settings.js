/**
 * The balance checker's settings: the shipped defaults,
 * `config-example.json`, with `config.json` laid over them, both beside
 * this file, each checked against its JSON Schema before the checker takes
 * a setting.
 * @module check-token-balance/settings
 *
 * What: the settings name the rpc endpoint `--rpc` defaults to,
 * `defaultRpc`. `config-example.json`, which git keeps, holds the shipped
 * defaults: every setting, each with its default, so no default is
 * written in the code. A setting in `config.json` takes the place of the
 * same one there. crypto-price-fetchers' `readSettingsFile`
 * (`crypto-price-fetchers/lib/settings-file`) reads each file and holds it
 * to `SETTINGS_SCHEMA`, built from crypto-price-fetchers' kinds of value
 * (`crypto-price-fetchers/lib/settings-schema`), as LP Ranger checks its
 * settings: a file that is not JSON, a key the schema does not name, or a
 * `defaultRpc` that is no http or https url stops the run, with every
 * problem listed, before the chain is asked, as do shipped defaults that
 * leave a setting out. No `config.json` gives the shipped defaults, with
 * a notice. Both files are read beside this file, whichever folder
 * the command runs in, so a run from the repo's top folder never reads the
 * top `config.json`, which holds other tools' settings.
 *
 * Fit: `index.js` reads the shipped defaults, then the endpoint here,
 * before it builds the command.
 */

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { readSettingsFile } from "crypto-price-fetchers/lib/settings-file";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";

/** The shipped defaults, beside this file, which git keeps. */
const SHIPPED_FILE = fileURLToPath(
  new URL("./config-example.json", import.meta.url),
);

/** The balance checker's `config.json`, beside this file. */
const SETTINGS_FILE = fileURLToPath(new URL("./config.json", import.meta.url));

/** The JSON Schema of config.json: the default rpc endpoint, and no other key. */
export const SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: { defaultRpc: KINDS.url },
});

/** The JSON Schema of the shipped defaults: `SETTINGS_SCHEMA`, with every setting required. */
const SHIPPED_SCHEMA = Object.freeze({
  ...SETTINGS_SCHEMA,
  required: Object.keys(SETTINGS_SCHEMA.properties),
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
  return readSettingsFile(file, {
    required: true,
    schema: SHIPPED_SCHEMA,
    name: "check-token-balance/config-example.json",
  });
}

/**
 * The rpc endpoint `--rpc` defaults to: `defaultRpc` in the settings file,
 * once it holds to `SETTINGS_SCHEMA`, else the shipped default.
 *
 * @param {{defaultRpc: string}} shipped - The shipped defaults (`readShippedSettings`)
 * @param {string} [file] - The settings file: `config.json` beside this file, unless a test names another
 * @param {function(string): void} [warn] - Prints the notice that there is no settings file: the console's warning, unless a test reads it
 * @returns {string} The endpoint's url
 * @throws {Error} When the file cannot be read, is not JSON, or has a problem the schema finds, every problem listed
 */
export function defaultRpcFrom(
  shipped,
  file = SETTINGS_FILE,
  warn = (notice) => console.warn(notice),
) {
  if (!fs.existsSync(file)) {
    warn(`No ${file}: --rpc defaults to the shipped default.`);
  }
  const settings = readSettingsFile(file, {
    schema: SETTINGS_SCHEMA,
    name: "check-token-balance/config.json",
  });
  return { ...shipped, ...settings }.defaultRpc;
}
