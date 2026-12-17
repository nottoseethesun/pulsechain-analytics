/**
 * The stop of a program while the clone it runs from still holds one of
 * the user's files, which no program reads there now.
 * @module tools/migration/stop
 *
 * What: a clone of an earlier version kept the user's settings and keys
 * in its own folders (`tools/migration/clone-files.js`). Each program now
 * reads them from the folder of the user's own files
 * (`lib/own-folder.js`), so a run that went on would leave the user's
 * settings unread without a word. It stops before it starts instead,
 * naming each file left and the program that moves them,
 * `node bin/migrate-to-config-under-home-dir.js`. A run that asks for a
 * help goes on, so the help prints: the ratio chart's and the balance
 * checker's then show the defaults of a `config.json` in the folder of
 * the user's own files, or the shipped defaults where it holds none,
 * never those of a `config.json` left in the clone. A package installed from npm never
 * holds such a file, so no run of it stops.
 *
 * How: crypto-price-fetchers' `leftInCloneStop`
 * (`crypto-price-fetchers/util/migration/files-left-in-clone`) checks the
 * clone's top folder, two above this file, for every file of the list,
 * when it is called; nothing runs as this module loads.
 *
 * Fit: each start file in `bin/end-user/` of a program that reads a
 * user's file calls `stoppedForFilesLeftInClone` after
 * `endQuietlyWhenOutputCloses` and before it starts the program. The page
 * tool, which reads no file of the user's, does not.
 */

import { fileURLToPath } from "node:url";
import { leftInCloneStop } from "crypto-price-fetchers/util/migration/files-left-in-clone";
import { ownFolder } from "../../lib/own-folder.js";
import { CLONE_FILES } from "./clone-files.js";

/**
 * The clone's top folder, or that of the package installed from npm.
 *
 * @returns {string} The folder two above this file
 */
function cloneTop() {
  return fileURLToPath(new URL("../..", import.meta.url));
}

/**
 * Stops a run while the clone holds one of the user's files: says why on
 * stderr, naming each file left and the migrate program.
 *
 * @param {string[]} [argv=process.argv] - The run's arguments, shaped as `process.argv`
 * @param {Object<string, string|undefined>} [environment=process.env] - The variables to read, for the folder of the user's own files
 * @param {{write: function(string): *}} [stderr=process.stderr] - Where the problem is written
 * @returns {boolean} Whether the run is stopped: false when no file is left, or the run asks for a help
 */
export function stoppedForFilesLeftInClone(
  argv = process.argv,
  environment = process.env,
  stderr = process.stderr,
) {
  const left = leftInCloneStop(
    argv,
    cloneTop(),
    CLONE_FILES,
    ownFolder(environment),
  );
  if (left === null) return false;
  stderr.write(`Error: ${left}\n`);
  return true;
}
