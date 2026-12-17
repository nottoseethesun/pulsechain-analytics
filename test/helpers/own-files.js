/**
 * The user's own files that a test hands a program it runs: written in a
 * temp folder of the test's own, which `XDG_CONFIG_HOME` names, or stood
 * in at their paths by crypto-price-fetchers' preload of stand-in
 * settings.
 * @module test/helpers/own-files
 *
 * What: every program reads the user's files from the folder of the
 * user's own files (`lib/own-folder.js`), which the tests' preload sets to
 * a folder of the tests' own that holds none
 * (`test/helpers/no-own-files-preload.js`). `ownFilesIn` writes a test's
 * own files into a temp folder, laid out as the folder of the user's own
 * files, and gives the `XDG_CONFIG_HOME` that names it. `withStandIns`
 * gives the environment that stands files in at their paths: a file a
 * program finds beside its code, such as its shipped defaults, or a file
 * of a user's left in the clone, which a test of the stop stands in at its
 * hidden path. It adds the stand-in preload to the hiding one that
 * `NODE_OPTIONS` loads, after it, so a stand-in is found.
 *
 * How: nothing runs as this module loads.
 */

import fs from "node:fs";
import path from "node:path";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";
import { ownFolder } from "../../lib/own-folder.js";

/**
 * Writes a test's own files into a temp folder, laid out as the folder of
 * the user's own files.
 *
 * @param {string} configHome - The test's temp folder, for `XDG_CONFIG_HOME` to name
 * @param {Object<string, string>} files - Each file's text, by its path in the folder of the user's own files, such as `check-token-balance/config.json`
 * @returns {{XDG_CONFIG_HOME: string}} The variable, to lay into a run's environment
 */
export function ownFilesIn(configHome, files) {
  const own = ownFolder({ XDG_CONFIG_HOME: configHome });
  for (const [file, text] of Object.entries(files)) {
    const at = path.join(own, file);
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.writeFileSync(at, text);
  }
  return { XDG_CONFIG_HOME: configHome };
}

/**
 * The environment that stands files in at their paths for a run of node:
 * `NODE_OPTIONS` with the stand-in preload after the preloads this
 * process's `NODE_OPTIONS` loads, and the stand-ins' variable.
 *
 * @param {Object<string, string>} files - Each file's text, by its full path
 * @returns {{NODE_OPTIONS: string, STAND_IN_SETTINGS: string}} The variables, to lay into a run's environment
 */
export function withStandIns(files) {
  return {
    NODE_OPTIONS: [
      process.env.NODE_OPTIONS,
      `--import=${STAND_IN_SETTINGS_PRELOAD}`,
    ]
      .filter(Boolean)
      .join(" "),
    ...standInSettings(files),
  };
}
