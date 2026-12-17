/**
 * The folder of the user's own files, in the user's home: the settings
 * each tool lays over its shipped defaults, and the key store's
 * `config.json` and `api-keys.json`.
 * @module lib/own-folder
 *
 * What: the tools run from a clone of the repo, or from the folder npm
 * installs the package in, which npm empties and fills again at each
 * update. So the files that are the user's are kept apart from either, in
 * the project's folder in the user's home, which an update leaves as it
 * is: `pulsechain-analytics/` in the folder `XDG_CONFIG_HOME` names, or in
 * `~/.config` when it names none. Each file is at the path there that its
 * shipped `config-example.json` has in the repo, such as
 * `check-token-balance/config.json`, and the key store's two files are at
 * its top, as the repo's top `config-example.json` is at the repo's top.
 *
 * How: crypto-price-fetchers' `settingsFolder`
 * (`crypto-price-fetchers/lib/home-folders`) works out the folder from the
 * environment as it is when a function here is called; nothing is worked
 * out as this module loads, and nothing here makes a folder.
 *
 * Fit: each tool's reader of its settings takes its file from `ownFile`;
 * the key manager and the ratio chart hand `ownFolder` to
 * crypto-price-fetchers' key store; the stop of a program while a clone
 * still holds a user's file, and the migrate program, name the folder the
 * files go to (`tools/migration/`).
 */

import path from "node:path";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";

/** The project's name, which its folder in the home folder takes. */
const PROJECT = "pulsechain-analytics";

/**
 * The folder of the user's own files.
 *
 * @param {Object<string, string|undefined>} [environment=process.env] - The variables to read: the process's, unless a test gives others
 * @returns {string} `pulsechain-analytics` in the folder `XDG_CONFIG_HOME` names, or in `~/.config`
 */
export function ownFolder(environment = process.env) {
  return settingsFolder(PROJECT, environment);
}

/**
 * A file of the user's, in the folder of the user's own files.
 *
 * @param {string} file - Its path from that folder, which is the path its shipped defaults have from the repo's top, such as `check-token-balance/config.json`
 * @param {Object<string, string|undefined>} [environment=process.env] - The variables to read: the process's, unless a test gives others
 * @returns {string} The file's full path
 */
export function ownFile(file, environment = process.env) {
  return path.join(ownFolder(environment), file);
}
