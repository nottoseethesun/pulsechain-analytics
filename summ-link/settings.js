/**
 * The link tool's settings: the shipped defaults, `config-example.json`,
 * beside this file, with the user's `config.json` laid over them, each
 * checked against its JSON Schema before the tool takes a setting.
 * @module summ-link/settings
 *
 * What: the settings name the address of Summ's transactions page,
 * `transactionsPage`, which every link the tool reads must be to, and
 * every link it writes is to. `config-example.json`, which git keeps,
 * holds the shipped default, so no address is written in the code; the
 * user's `config.json` may name another, as when Summ moves its app.
 *
 * How: crypto-price-fetchers' shared reader of settings files
 * (`crypto-price-fetchers/lib/settings-file`), which every tool of this
 * repo reads its settings with, reads each file and holds it
 * to `LINK_SETTINGS_SCHEMA`, built from crypto-price-fetchers' kinds of
 * value (`crypto-price-fetchers/lib/settings-schema`): a file that is not
 * JSON, a key the schema does not name, or an address that is no http or
 * https url is refused, with every problem listed, as are shipped
 * defaults that leave the address out. The shipped defaults and
 * `config.json` are read apart, so the command line can stop every run on
 * refused shipped defaults, `--help` among them, and every run but
 * `--help` on a refused `config.json`. No `config.json` gives the shipped
 * default. The shipped defaults are read beside this file, and the user's
 * `config.json` at `summ-link/config.json` in the folder of the user's own
 * files (`lib/own-folder.js`), whichever folder the command runs in; a
 * problem names the user's file by its full path.
 *
 * Fit: `summ-link/link-command.js` reads the shipped defaults before its
 * arguments, and lays `config.json` over them before it reads a link or
 * writes one.
 */

import { fileURLToPath } from "node:url";
import {
  laySettings,
  readOwnSettings,
  readShippedSettings,
} from "crypto-price-fetchers/lib/settings-file";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";
import { ownFile } from "../lib/own-folder.js";

/** The link tool's shipped defaults, beside this file, which git keeps. */
const SHIPPED_FILE = fileURLToPath(
  new URL("./config-example.json", import.meta.url),
);

/**
 * The JSON Schema of the link tool's settings: the address of Summ's
 * transactions page, and no other key.
 */
export const LINK_SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: { transactionsPage: KINDS.url },
});

/**
 * Reads the link tool's shipped defaults, which must hold every setting.
 *
 * @param {string} [file] - `config-example.json` beside this file, unless
 *   a test names another
 * @returns {{transactionsPage: string}} The shipped defaults
 * @throws {Error} When the file is missing, cannot be read, is not JSON,
 *   or has a problem the schema finds, the address left out among them,
 *   every problem listed
 */
export function readShippedLinkSettings(file = SHIPPED_FILE) {
  return readShippedSettings({
    shippedFile: file,
    schema: LINK_SETTINGS_SCHEMA,
    shippedName: "summ-link/config-example.json",
  });
}

/**
 * The link tool's settings: the user's `config.json`, when it is there,
 * laid over the shipped defaults.
 *
 * @param {{transactionsPage: string}} shipped - The shipped defaults
 *   (`readShippedLinkSettings`)
 * @param {string} [file] - `summ-link/config.json` in the folder of the
 *   user's own files, unless a test names another
 * @returns {{transactionsPage: string}} The settings
 * @throws {Error} When the file cannot be read, is not JSON, or has a
 *   problem the schema finds, every problem listed
 */
export function linkSettingsFrom(
  shipped,
  file = ownFile("summ-link/config.json"),
) {
  const own = readOwnSettings({
    ownFile: file,
    schema: LINK_SETTINGS_SCHEMA,
    ownName: file,
  });
  return laySettings(shipped, own);
}
