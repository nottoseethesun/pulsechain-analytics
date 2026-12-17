#!/usr/bin/env node
/**
 * The api key manager of pulsechain-analytics: `npm run api-keys` in a
 * clone, and the command `pca-api-keys` installed from npm.
 * @module bin/end-user/manage-api-keys
 *
 * What: lists the api keys of the services this project's settings name
 * under `apiKeys`, in its `config-example.json` with the user's
 * `config.json` laid over it (DexTools, for the ratio chart's fallback to
 * current prices, and Moralis, for its candles), numbered in the services'
 * order of priority, each saved or not, never showing their characters,
 * and asks for each one not saved, keeping it encrypted in
 * `api-keys.json`; then, while that file holds no order of priority for
 * those services, it asks for one and saves it there. The user's
 * `config.json` and `api-keys.json` are in the folder of the user's own
 * files (`lib/own-folder.js`).
 * `npm run api-keys -- set <service>` replaces one, `rank` changes the
 * order, and `check-password` is what `bin/unlock-api-keys.sh` runs;
 * `--help` gives the rest, and names both forms.
 *
 * How: this file is the program's one entry point. It sets the run to end
 * with its exit code, and no stack trace, when the program reading its
 * output closes the pipe, and stops while the clone still holds one of
 * the user's files (`tools/migration/stop.js`). The manager is
 * crypto-price-fetchers' (`api-key-store`), run with the repo's top
 * folder, two above this one, as the project's top folder, the folder of
 * the user's own files as its own folder, and the command npm links to it
 * (`lib/key-manager-command.js`), which its help and messages name when it
 * runs from the folder npm installed the package in.
 */

import { fileURLToPath } from "node:url";
import { runKeyManager } from "crypto-price-fetchers/api-key-store";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { KEY_MANAGER_COMMAND } from "../../lib/key-manager-command.js";
import { ownFolder } from "../../lib/own-folder.js";
import { stoppedForFilesLeftInClone } from "../../tools/migration/stop.js";

endQuietlyWhenOutputCloses();
if (stoppedForFilesLeftInClone(process.argv)) process.exitCode = 1;
else
  process.exitCode = await runKeyManager(process.argv, {
    projectTop: fileURLToPath(new URL("../..", import.meta.url)),
    ownFolder: ownFolder(),
    command: KEY_MANAGER_COMMAND,
  });
