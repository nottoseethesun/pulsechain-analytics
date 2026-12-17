/**
 * The system test of the package, which runs only when asked, with
 * `npm run test:lxd`, and never in the gate: on a fresh Ubuntu in a
 * container of LXD, the gate passes in a copy of the repo after
 * `npm ci`; the package npm packs installs as the commands of the
 * computer, each answering `--help` in a folder of the user's own, the
 * unlock script it installs answering its help, the link tool writing a
 * link there, and none of them writing in the package's folder; and it
 * installs as a dependency of another project, every package from npm's
 * registry and none with an install script waiting on its review, and
 * each module it exports imports there, two of them reading a Transfer
 * event. In a second fresh container, the version npm's registry gives as
 * `latest` installs by `npm install pulsechain-analytics` in a new
 * project, and works there, each of its commands answering `--help`. npm
 * is the major version CI installs.
 * @module test/system/lxd-package.test
 *
 * The steps are crypto-price-fetchers' system test's
 * (`crypto-price-fetchers/lib/lxd-system-test`). LXD runs on Linux alone,
 * for a user it lets run containers. Where it cannot run one, as on
 * macOS, on Windows and on CI's computers, the test prints a line that
 * says so and why, and is skipped. The test of the registry's version
 * prints a line and is skipped, too, while npm's registry has no version
 * of the package. Where the test runs, it takes what a fresh install
 * takes from outside the computer: Ubuntu's image, Node from nodejs.org
 * unless nvm has downloaded it, the packages from npm's registry, and
 * what the gate downloads. So it asks services outside the computer, as
 * no test of the gate does, and its limits are longer than the minute
 * each test of the gate has. `docs/publish-to-npm.md` says when it runs.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  GUEST_USER,
  asUser,
  copyRepo,
  installNode,
  launch,
  lxdNotice,
  lxdUnavailable,
  mustRun,
  newestNode,
  notFromTheRegistry,
  npmMajorOf,
  remove,
} from "crypto-price-fetchers/lib/lxd-system-test";
import { OTHER_WALLET, TOKEN, WALLET } from "../helpers/stand-in-chain.js";

/** The package's name on npm. */
const PACKAGE = "pulsechain-analytics";

/** How long each step of setting a container up may take. */
const SET_UP_LIMIT_MS = 15 * 60_000;

/** How long the gate may take in the container, with the installs before it. */
const GATE_LIMIT_MS = 40 * 60_000;

/** How long an install of the package may take, with the checks after it. */
const INSTALL_LIMIT_MS = 15 * 60_000;

/** How long deleting a container may take. */
const REMOVE_LIMIT_MS = 2 * 60_000;

/** How long `npm view` may take to say whether npm's registry has the package. */
const VIEW_LIMIT_MS = 60_000;

/** The container's user's home. */
const HOME = GUEST_USER.home;

/** The copy of the repo in the container. */
const GUEST_REPO = `${HOME}/pulsechain-analytics`;

/** The folder of the container that the package's archive is packed into. */
const GUEST_PACKS = `${HOME}/packs`;

/** The project of the container's user that npm installs the package in. */
const GUEST_PROJECT = `${HOME}/project`;

/** The folder of the container's user that the commands npm installed run in. */
const GUEST_WORK = `${HOME}/work`;

/** The folder npm installs the package in with `--global`, in the container. */
const GUEST_INSTALLED = `${HOME}/.npm-global/lib/node_modules/${PACKAGE}`;

/** A filter of Summ's, all rows after 1 January 2026, for the link tool to write the link of. */
const LINK_FILTER = '{"type":"after","value":1767225600000}';

/** The whole tokens the made-up Transfer event sends. */
const TOKENS_SENT = 5n;

/**
 * The repo's top folder here.
 *
 * @returns {string} Its path
 */
function repoTop() {
  return path.resolve(import.meta.dirname, "..", "..");
}

/**
 * The repo's package.json.
 *
 * @returns {object} What it holds
 */
function manifest() {
  return JSON.parse(
    fs.readFileSync(path.join(repoTop(), "package.json"), "utf8"),
  );
}

/**
 * The archive `npm pack` makes of the package, in the container.
 *
 * @returns {string} Its path
 */
function guestArchive() {
  const { name, version } = manifest();
  return `${GUEST_PACKS}/${name}-${version}.tgz`;
}

/**
 * Runs a command in the container as its user, and throws when it fails.
 *
 * @param {string} container - The container
 * @param {string[]} command - The command and its arguments
 * @param {{cwd?: string, limitMs: number}} options - The folder it runs in, the user's home unless named, and how long it may take
 * @returns {Promise<string>} What it printed as its output
 */
function asTheUser(container, command, { cwd = HOME, limitMs }) {
  return mustRun(command.join(" "), "lxc", asUser(container, command, cwd), {
    limitMs,
  });
}

/**
 * A program, for `node --eval`, that imports each module the package
 * exports, by the package's name, adds up a made-up Transfer event with
 * two of them, and prints how many modules gave names, and the sum.
 *
 * @returns {string} The program
 */
function importingProgram() {
  const subpaths = Object.keys(manifest().exports)
    .filter((key) => key !== "./package.json")
    .map((key) => key.slice(2));
  const raw = (TOKENS_SENT * 10n ** 18n).toString(16).padStart(64, "0");
  return [
    `const subpaths = ${JSON.stringify(subpaths)};`,
    `const modules = await Promise.all(subpaths.map((subpath) => import("${PACKAGE}/" + subpath)));`,
    "const named = modules.filter((module) => Object.keys(module).length > 0);",
    'const { sumTransfersTo } = modules[subpaths.indexOf("fetch-amount-of-token-transferred")];',
    'const { TRANSFER_TOPIC, addressTopic } = modules[subpaths.indexOf("wallet-history/transfers")];',
    `const log = { address: "${TOKEN}", topics: [TRANSFER_TOPIC, addressTopic("${OTHER_WALLET}"), addressTopic("${WALLET}")], data: "0x${raw}" };`,
    `console.log(named.length, String(sumTransfersTo([log], "${TOKEN}", "${WALLET}")));`,
  ].join(" ");
}

/**
 * What `importingProgram` prints when every module imports.
 *
 * @returns {string} Its output
 */
function importedOutput() {
  const modules = Object.keys(manifest().exports).length - 1;
  return `${modules} ${TOKENS_SENT * 10n ** 18n}\n`;
}

/**
 * Checks the package npm installed in the container's project: every
 * package came from npm's registry, but the package's own archive when
 * it was installed from one; none has an install script waiting on its
 * review; and each module the package exports imports, and works.
 *
 * @param {function(string[]): Promise<string>} user - Runs a command as the container's user, in the project
 * @returns {Promise<void>}
 */
async function checkInstall(user) {
  const lock = JSON.parse(await user(["cat", "package-lock.json"]));
  const archived = `${PACKAGE} from file:`;
  assert.deepEqual(
    notFromTheRegistry(lock).filter((entry) => !entry.startsWith(archived)),
    [],
  );
  assert.match(
    await user(["npm", "install-scripts", "ls"]),
    /No packages with unreviewed install scripts\./,
  );
  const imported = [
    "node",
    "--input-type=module",
    "--eval",
    importingProgram(),
  ];
  assert.equal(await user(imported), importedOutput());
}

/**
 * Checks that each command a package's manifest names answers `--help`
 * with its usage, run in the container by the path a project's
 * `node_modules/.bin` gives it, or by its name on the user's path.
 *
 * @param {function(string[]): Promise<string>} user - Runs a command as the container's user
 * @param {object} installed - The manifest of the package npm installed
 * @param {string} [folder] - The folder of the commands' links, or none for the user's path
 * @returns {Promise<void>}
 */
async function checkCommands(user, installed, folder) {
  for (const command of Object.keys(installed.bin ?? {})) {
    const named = folder === undefined ? command : `${folder}/${command}`;
    assert.match(await user([named, "--help"]), /^Usage: /, command);
  }
}

/**
 * Why the test of the registry's version does not run: LXD cannot run a
 * container here, or npm's registry has no version of the package yet.
 * npm's registry is asked only when LXD can run a container. Any other
 * failure of `npm view` lets the test run, and fail on what it finds.
 *
 * @param {?string} unavailable - Why LXD cannot run a container here, or null when it can
 * @returns {?string} Why not, in a sentence, or null when it runs
 */
function registryTestSkipped(unavailable) {
  if (unavailable !== null) return unavailable;
  const view = spawnSync("npm", ["view", PACKAGE, "version"], {
    encoding: "utf8",
    timeout: VIEW_LIMIT_MS,
  });
  return view.status !== 0 && /\bE404\b/.test(view.stderr)
    ? `npm's registry has no version of ${PACKAGE} yet.`
    : null;
}

/** Why LXD cannot run a container here, or null when it can. */
const UNAVAILABLE = lxdUnavailable();

/** Why the test of the registry's version does not run, or null when it does. */
const REGISTRY_SKIPPED = registryTestSkipped(UNAVAILABLE);

if (UNAVAILABLE !== null) {
  console.log(lxdNotice(`The LXD test of ${PACKAGE}'s package`, UNAVAILABLE));
} else if (REGISTRY_SKIPPED !== null) {
  console.log(
    `The LXD test of the version npm's registry gives does not run: ${REGISTRY_SKIPPED} It runs once the owner has published the first version (docs/publish-to-npm.md).`,
  );
}

describe(
  "the package, on a fresh Ubuntu in a container of LXD",
  {
    skip: UNAVAILABLE ?? false,
  },
  () => {
    const container = `${PACKAGE}-test-${process.pid}`;

    before(
      async () => {
        const limitMs = SET_UP_LIMIT_MS;
        const user = (command, cwd) =>
          asTheUser(container, command, { cwd, limitMs });
        await launch(container, limitMs);
        const version = await newestNode(process.versions.node.split(".")[0]);
        const npmMajor = npmMajorOf(repoTop());
        await installNode(container, { version, npmMajor, limitMs });
        const guestFolder = GUEST_REPO;
        await copyRepo(container, { repoTop: repoTop(), guestFolder, limitMs });
        await user(["mkdir", "-p", GUEST_PACKS]);
        const pack = [
          "npm",
          "pack",
          "--ignore-scripts",
          "--pack-destination",
          GUEST_PACKS,
        ];
        await user(pack, GUEST_REPO);
      },
      { timeout: 4 * SET_UP_LIMIT_MS },
    );

    after(() => remove(container), { timeout: REMOVE_LIMIT_MS });

    it(
      "passes the gate, npm run check, in a copy of the repo, after npm ci",
      { timeout: GATE_LIMIT_MS },
      async () => {
        const options = { cwd: GUEST_REPO, limitMs: GATE_LIMIT_MS };
        await asTheUser(container, ["npm", "ci"], options);
        await asTheUser(container, ["npm", "run", "check"], options);
      },
    );

    it(
      "installs from the archive npm packs as the commands of the computer, each answering --help in a folder of the user's own, the unlock script it installs answering its help, the link tool writing a link there, and none writing in the package's folder",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const limitMs = INSTALL_LIMIT_MS;
        const user = (command, cwd = GUEST_WORK) =>
          asTheUser(container, command, { cwd, limitMs });
        await user(["mkdir", "-p", GUEST_WORK], HOME);
        await user(["npm", "install", "--global", guestArchive()]);
        const listing = ["find", GUEST_INSTALLED, "-printf", "%P %s %T@\\n"];
        const before = await user(listing);
        await checkCommands(user, manifest());
        const unlock = `source "$(npm root --global)/${PACKAGE}/bin/unlock-api-keys.sh"`;
        assert.match(
          await user(["bash", "-c", `${unlock} --help`]),
          /^Usage: source /,
        );
        assert.match(
          await user(["pca-summ-link", "--encode", LINK_FILTER]),
          /^https:\/\/\S+\?\S*filter=\S+\n$/,
        );
        assert.equal(await user(listing), before);
      },
    );

    it(
      "installs from the archive npm packs as a dependency of another project, every package from npm's registry and none with an install script waiting on its review, and each module it exports imports there and works",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const options = { cwd: GUEST_PROJECT, limitMs: INSTALL_LIMIT_MS };
        const user = (command) => asTheUser(container, command, options);
        await asTheUser(container, ["mkdir", "-p", GUEST_PROJECT], {
          limitMs: INSTALL_LIMIT_MS,
        });
        await user(["npm", "init", "-y"]);
        await user(["npm", "install", guestArchive()]);
        await checkInstall(user);
      },
    );
  },
);

describe(
  `the package npm's registry gives, installed by npm install ${PACKAGE} in a new project, on a fresh Ubuntu in a container of LXD`,
  {
    skip: REGISTRY_SKIPPED ?? false,
  },
  () => {
    const container = `${PACKAGE}-registry-test-${process.pid}`;

    before(
      async () => {
        const limitMs = SET_UP_LIMIT_MS;
        await launch(container, limitMs);
        const version = await newestNode(process.versions.node.split(".")[0]);
        const npmMajor = npmMajorOf(repoTop());
        await installNode(container, { version, npmMajor, limitMs });
      },
      { timeout: 3 * SET_UP_LIMIT_MS },
    );

    after(() => remove(container), { timeout: REMOVE_LIMIT_MS });

    it(
      "installs the registry's latest version, every package from npm's registry and none with an install script waiting on its review, each module it exports importing there and working, and each of its commands answering --help",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const options = { cwd: GUEST_PROJECT, limitMs: INSTALL_LIMIT_MS };
        const user = (command) => asTheUser(container, command, options);
        await asTheUser(container, ["mkdir", "-p", GUEST_PROJECT], {
          limitMs: INSTALL_LIMIT_MS,
        });
        await user(["npm", "init", "-y"]);
        await user(["npm", "install", PACKAGE]);
        const latest = await user(["npm", "view", PACKAGE, "version"]);
        const installed = JSON.parse(
          await user(["cat", `node_modules/${PACKAGE}/package.json`]),
        );
        assert.equal(installed.version, latest.trim());
        await checkInstall(user);
        await checkCommands(
          user,
          installed,
          `${GUEST_PROJECT}/node_modules/.bin`,
        );
      },
    );
  },
);
