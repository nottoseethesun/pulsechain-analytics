/**
 * The command npm links to the key manager,
 * `bin/end-user/manage-api-keys.js`, as `bin` in `package.json` names it.
 * @module lib/key-manager-command
 *
 * crypto-price-fetchers' key store words its help and its messages for the
 * form a user types (`keyCommands`, `crypto-price-fetchers/api-key-store`):
 * in a clone, `npm run api-keys` in the repo's top folder; installed from
 * npm, this command, typed in any folder. So the key manager and the ratio
 * chart hand it this name. `test/npm-package.test.js` holds it to `bin`.
 */

/** The key manager's command, installed from npm. */
export const KEY_MANAGER_COMMAND = "pca-api-keys";
