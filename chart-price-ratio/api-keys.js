/**
 * The ratio chart's api keys: Moralis's, for a run whose candles come from
 * Moralis, and DexTools', for its fallback to current prices, each saved
 * in the key store, in the folder of the user's own files.
 * @module chart-price-ratio/api-keys
 *
 * A key is no setting and no command-line argument. The key manager,
 * `npm run api-keys` in the repo's top folder or, installed from npm,
 * `pca-api-keys`, saves it, encrypted with the one password of the
 * project's keys, in the key store of crypto-price-fetchers
 * (`crypto-price-fetchers/api-key-store`), whose `api-keys.json` is in the
 * folder of the user's own files (`lib/own-folder.js`). The top folder's
 * `config-example.json` lists the services under `apiKeys`, which the
 * user's `config.json` there may replace. `saveKeyHelp` names the key
 * manager in the form the user types, which the key store words
 * (`keyCommands`).
 *
 * `keySaved` says whether a service's key is saved, without opening it, so
 * the chart can offer Moralis and warn of a missing DexTools key before it
 * asks anything. `openKey` opens one service's key, with the password in
 * `API_KEYS_PASSWORD`, or one typed at a prompt that shows nothing of it,
 * once the service has checked that it takes the key. The chart opens each
 * key the first time it asks that service, so a run that never asks one
 * opens no key of it, and a run that asks neither asks for no password.
 */

import { fileURLToPath } from "node:url";
import {
  hasEncryptedKey,
  keyCommands,
  keyFileFor,
  unlockProjectKeys,
} from "crypto-price-fetchers/api-key-store";
import { KEY_MANAGER_COMMAND } from "../lib/key-manager-command.js";
import { ownFolder } from "../lib/own-folder.js";

/**
 * The repo's top folder, or that of the package installed from npm,
 * whose shipped settings list the keys its programs send, under
 * `apiKeys`.
 */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * What saves a key, for the messages that need it: the key manager, in the
 * form the user types.
 *
 * @returns {string} Such as `To save one, in the project's top folder: npm run api-keys`, or, installed from npm, `To save one: pca-api-keys`
 */
export function saveKeyHelp() {
  const commands = keyCommands(REPO_TOP, KEY_MANAGER_COMMAND);
  const where = commands.where === null ? "" : `, ${commands.where}`;
  return `To save one${where}: ${commands.manage("")}`;
}

/**
 * Says whether a service's key is saved, without opening it.
 *
 * @param {string} service - The service, as the key store names it: 'moralis' or 'dextools'
 * @param {Object<string, string>} [env=process.env] - The environment, for `API_KEYS_FILE_PATH` and `XDG_CONFIG_HOME`
 * @returns {boolean} Whether one is saved
 */
export function keySaved(service, env = process.env) {
  return hasEncryptedKey(keyFileFor(ownFolder(env), env), service);
}

/**
 * Opens a service's key, once the service has checked that it takes it.
 *
 * @param {string} service - The service, as the key store names it: 'moralis' or 'dextools'
 * @param {Object} [options] - What a test replaces (`unlockProjectKeys`): `env`, `ask`, `say`, `checkOptions`
 * @returns {Promise<?string>} The key, or null when none is saved
 * @throws {Error} With `keyRefused` set, when the password does not open it, or the service refuses it
 */
export async function openKey(service, options = {}) {
  const keys = await unlockProjectKeys({
    projectTop: REPO_TOP,
    ownFolder: ownFolder(options.env),
    command: KEY_MANAGER_COMMAND,
    services: [service],
    ...options,
  });
  return keys[service];
}
