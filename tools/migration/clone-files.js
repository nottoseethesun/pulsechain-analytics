/**
 * The files of a user's that a clone of the repo kept in its own folders,
 * where no program reads them now.
 * @module tools/migration/clone-files
 *
 * What: a clone of an earlier version kept the user's files beside the
 * shipped defaults: the key store's `config.json` and `api-keys.json` at
 * its top, and each tool's `config.json` in the tool's folder. Every
 * program now reads them from the folder of the user's own files
 * (`lib/own-folder.js`), each at the same path under it.
 *
 * How: nothing runs as this module loads.
 *
 * Fit: crypto-price-fetchers' migration code takes this list
 * (`crypto-price-fetchers/util/migration/files-left-in-clone`): the
 * migrate program moves the files, each program that reads one stops
 * while it is left in the clone (`tools/migration/stop.js`), and the tests
 * hide them (`crypto-price-fetchers/util/migration/clone-files-hidden`).
 * It serves a one-time migration, so it is in `tools/migration/`, apart
 * from `lib/`, whose code lasts.
 */

/**
 * Each file of a user's that a clone kept, by its path from the clone's
 * top folder, which is its path from the folder of the user's own files
 * too.
 */
export const CLONE_FILES = Object.freeze([
  "config.json",
  "api-keys.json",
  "chart-price-ratio/config.json",
  "check-token-balance/config.json",
  "src/for-google-apps/check-token-balance/config.json",
  "summ-link/config.json",
  "summ-sweep/config.json",
]);
