/**
 * The preload of every test of the gate, which `npm test` and
 * `npm run test:coverage` load with `node --import`: it hands each test,
 * and each program a test starts, a folder of the user's own files of the
 * tests' own, which holds no file, and hides the user's files that a clone
 * may still hold in its own folders, as the owner's may, so that no test
 * reads a file of the owner's.
 * @module test/helpers/no-own-files-preload
 *
 * What: every program reads the user's settings and keys from the folder
 * of the user's own files (`lib/own-folder.js`), in the folder
 * `XDG_CONFIG_HOME` names, and stops while the clone holds one of them
 * (`tools/migration/stop.js`). This preload names, in `XDG_CONFIG_HOME`, a
 * folder of the tests' own that no test writes and that does not exist,
 * so every reader finds no file of the user's. It hides the clone's files
 * of the list (`tools/migration/clone-files.js`) from the test's own
 * process, and, through `NODE_OPTIONS`, from each program a test starts
 * with this process's environment, with crypto-price-fetchers' preload
 * (`crypto-price-fetchers/util/migration/clone-files-hidden`).
 *
 * How: it sets the variables, then loads the hiding preload, which reads
 * its list as it loads. A test that hands a program a file of its own at
 * the path of a user's file loads crypto-price-fetchers' preload of
 * stand-in settings after the hiding one (`test/helpers/own-files.js`).
 */

import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  CLONE_FILES_HIDDEN_PRELOAD,
  cloneFilesHidden,
} from "crypto-price-fetchers/util/migration/clone-files-hidden";
import { CLONE_FILES } from "../../tools/migration/clone-files.js";

/** The flag that loads the hiding preload in a program a test starts. */
const HIDING = `--import=${CLONE_FILES_HIDDEN_PRELOAD}`;

process.env.XDG_CONFIG_HOME = path.join(
  os.tmpdir(),
  "pulsechain-analytics-test-no-own-files",
);
Object.assign(
  process.env,
  cloneFilesHidden(
    fileURLToPath(new URL("../..", import.meta.url)),
    CLONE_FILES,
  ),
);
if (!(process.env.NODE_OPTIONS ?? "").includes(HIDING))
  process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, HIDING]
    .filter(Boolean)
    .join(" ");
await import(pathToFileURL(CLONE_FILES_HIDDEN_PRELOAD).href);
