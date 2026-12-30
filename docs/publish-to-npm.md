# pulsechain-analytics — Publishing to npm

The package this repo publishes on npm's registry as
`pulsechain-analytics`: what it holds, how a version of it reaches the
registry, and its system test, which runs only when asked. The package
gives each program of `bin/end-user/` as a command, which
`npm install --global pulsechain-analytics` puts on your path
([Node](../README.md#node)), and a program of your own installs it with
`npm install pulsechain-analytics`, with no clone of the repo;
[`run-programmatically.md`](run-programmatically.md) shows the modules'
use. The
package is published as crypto-price-fetchers is: staged by a workflow,
and published once the owner approves it. The tools and terms this doc
names without introducing them, such as staged and trusted publishing,
are in [`docs/glossary.md`](glossary.md).

---

## Table of Contents

- [The Package](#the-package)
  - [Its Fields](#its-fields)
  - [What It Ships](#what-it-ships)
  - [Its Dependencies](#its-dependencies)
- [The Workflow That Stages a Version](#the-workflow-that-stages-a-version)
- [The Setup on npm](#the-setup-on-npm)
- [A Release](#a-release)
- [A Version Taken Back](#a-version-taken-back)
- [The System Test of the Package](#the-system-test-of-the-package)

---

## The Package

The package holds the programs of `bin/end-user/`, each a command, and the modules
a program of your own imports. Each program of `bin/end-user/` is a
command, typed in any folder, named `pca-` and its start file's name,
but the key manager, `pca-api-keys` ([Run](../README.md#run) lists
them). Both Sheets scripts ship as well: the Node version runs
`fetch-amount-of-token-transferred.gs`, and `wrapper.gs` ships beside
it. The modules are the module of the amount a transaction sent,
`fetch-amount-of-token-transferred.js`, the modules of a wallet's
history, `wallet-history/`, and the rpc call, `rpc-call/call.js`, which
a program imports as `pulsechain-analytics/rpc-call`
([The Tools](architecture.md#the-tools)).
The commands read the user's settings files and api keys from the
folder of the user's own files, and each path a user gives from the
folder they run in ([Configure](../README.md#configure)), so a command
needs no clone, and writes nothing in the package's folder, which npm
empties at each update. That is the owner's decision of 2026-12-16.

npm publishes what `npm pack` makes of the repo: an archive of the files
the package ships, with its `package.json`, which says what the package
is and what it needs. Three tests hold the package to the rules below,
`test/npm-package.test.js`, `test/run-programmatically.test.js` and
`test/dependencies.test.js`, and [Tests](engineering.md#tests) says
what each checks.

### Its Fields

These fields of `package.json` say what the package is, and how npm
installs it:

| Field                     | What it holds                                                                                                                                                                                                                  | Why                                                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`                    | `pulsechain-analytics`, the repo's own name, which no package on npm had. `npm view <name>` answers 404 for a name no package has.                                                                                             | The name is the package's address on npm, and the one `npm install` and an import take.                                                                                                          |
| `version`                 | Its version, by semantic versioning, from `1.0.0`.                                                                                                                                                                             | npm refuses a version it has already published ([A Version Taken Back](#a-version-taken-back)).                                                                                                  |
| `description`, `keywords` | What the package is, in a sentence, and the words npm's search finds it by.                                                                                                                                                    | npm's site shows them.                                                                                                                                                                           |
| `repository`              | The repo on GitHub: `{"type": "git", "url": "git+https://github.com/nottoseethesun/pulsechain-analytics.git"}`.                                                                                                                | npm's trust in the workflow that stages a version ([The Setup on npm](#the-setup-on-npm)) takes the repository from it when no other is named, and npm checks a version's provenance against it. |
| `license`                 | `Apache-2.0`, the repo's licence, as SPDX names it.                                                                                                                                                                            | npm's site shows it.                                                                                                                                                                             |
| `engines`                 | `>=24`, the oldest major version of Node the repo supports.                                                                                                                                                                    | npm warns at an install on a Node it does not name.                                                                                                                                              |
| `bin`                     | Each command, by its name, and the start file in `bin/end-user/` it runs, such as `"pca-summ-sweep": "bin/end-user/summ-sweep.js"`; `lib/key-manager-command.js` names the key manager's, which the key store's messages name. | npm links each into the folder of commands on the user's path, at an install with `--global`, or into a project's `node_modules/.bin`.                                                           |
| `exports`                 | Each module a program imports, by a name under the package's, such as `pulsechain-analytics/wallet-history/blocks` for `wallet-history/blocks.js`, and `package.json`.                                                         | Node lets a program import only those, so the package's other files, such as `summ-sweep/settings.js`, can change from one version to the next without breaking a program.                       |
| `files`                   | What the package ships ([What It Ships](#what-it-ships)).                                                                                                                                                                      | Without it, npm ships every file in the repo's folder that the `.gitignore` does not ignore: the tests, the workflows, the tools of the repo's development, and any file git does not keep yet.  |

The package has no `main`, since a program imports each module by its
own name; and no `private`, a field
that makes npm refuse to publish a package. Nor has it a `preinstall`,
`install`, `postinstall` or `prepare` script. npm runs the first three
as it installs a package, so installing this one runs none of its code,
and no project that installs it names it in `allowScripts`. npm runs
`prepare` each time it packs the repo, as the workflow that stages a
version does, and each time `npm ci` installs the repo's packages, so
husky's hooks are installed by `prelint` instead, which npm runs only
before `npm run lint` ([Lint](engineering.md#lint)): packing the repo,
or installing its packages, runs none of its scripts.

### What It Ships

`files` names each file the package ships of the repo's own, one by one,
and a folder only where git keeps every file in it: `bin/end-user/`,
`docs/`, `lib/`, `rpc-call/`, `summ-pages/` and `wallet-history/`. They
are:

- the start files of the commands, the modules a program imports, and
  every file of the repo's own they load;
- the files their code reads as it runs, which no import names: each
  `config-example.json`, the shipped settings; the Sheets script the
  Node version runs, with `wrapper.gs` beside it; and
  `bin/unlock-api-keys.sh`, which a terminal sources by its path in the
  package ([The Unlock Script](engineering.md#the-unlock-script));
- the file a command's help names for its user to read:
  `summ-sweep/farms-and-staking-pools-example.json`, the shape of the
  object of farms and staking pools, which the Summ sweep's help names;
- the docs: `docs/`, and the README of each tool, the Summ sweep's among
  them, and of the Sheets scripts.

The migrate program, `bin/migrate-to-config-under-home-dir.js`, does not
ship, since only a clone holds the files it moves
([Files Left in a Clone](architecture.md#files-left-in-a-clone)).

The modules a program imports ship with the files they read as they run.
`fetch-amount-of-token-transferred.js` reads the chain's id on each call,
and its rpc endpoint when a program names none, from the top
`config-example.json`, through `readChainSettings`, in
`summ-sweep/settings.js` ([Settings Files](architecture.md#settings-files)),
and so does the rpc call, for every fact of the chain when a program
gives none, its endpoint only when a program names no other.
The shipped chain id, 369, and endpoint, rpc.pulsechain.com, hold, unless
the user's `config.json`, in the folder of the user's own files, or the
settings file the environment variable `PROJECT_CONFIG_FILE_PATH` names
in its place, sets others. npm adds
`package.json`, the README and the licence to every package, whatever
`files` says, and never ships `.git`, `node_modules` or
`package-lock.json`.

The `.gitignore` does not narrow what `files` names: a folder in `files`
ships every file in it, the owner's own files that git ignores among
them. So `files` names files one by one, and a folder only where git
keeps every file in it. `test/npm-package.test.js` fails when the
package would ship a file git does not keep, or any file but those
above. `npm pack --dry-run` lists every file the package
would ship, and its size, and publishes nothing.

### Its Dependencies

Each dependency comes from npm's registry, by a range of its versions
([npm 12](engineering.md#npm-12)). npm installs a package's
`dependencies` for whoever installs it, and its `devDependencies` only in
its own working copy, so the code the package ships imports only what
`dependencies` names, which `test/npm-package.test.js` checks:
asciichart, commander, crypto-price-fetchers, ethers and lz-string. The
gate's `npm audit --omit=dev` audits them
([Security Audits](engineering.md#security-audits)). That audit passes
with the repo's override of the `ws` that ethers uses
([Technology Choices](architecture.md#technology-choices)), which does
not reach a program that installs this package from npm
([`overrides`](glossary.md#programs-and-platforms) says why). Such a
program gets the `ws` its ethers names, and its own `npm audit` reports
the advisory Technology Choices names, unless its own `package.json`
overrides `ws` the same way:
`"overrides": {"ethers": {"ws": "^8.23.0"}}`.

No package the package installs has an install script, so a project that
installs it allows none in `allowScripts`;
[the system test](#the-system-test-of-the-package) checks it with
`npm install-scripts ls`.

---

## The Workflow That Stages a Version

`.github/workflows/publish.yml` runs when the owner publishes a release
on GitHub. It stages the release's version on npm, where no one can
install it until the owner approves it. Its job, `stage-on-npm`:

1. checks out the release's commit, keeping no credentials in it
   (`persist-credentials: false`);
2. sets up Node 26, the version `NODE_VERSION` names, with npm's
   registry and no cache (`package-manager-cache: false`), so the package
   is built from what `npm ci` installs, and never from a cache another
   workflow could have written;
3. installs npm 12, the major version `NPM_VERSION` names;
4. stops with an error when the release's tag is not the version
   `package.json` holds;
5. ends with success, staging nothing, when npm has published the version
   already, as `npm view` finds it; `npm view` does not find a version
   that waits staged, and the job's try to stage it again fails;
6. installs the repo's packages with `npm ci`, and runs the gate,
   `npm run check`
   ([The Gate](engineering.md#the-gate-npm-run-check));
7. stages the version with `npm stage publish --provenance`, so npm keeps
   its provenance.

The workflow holds no npm token: it is given no permission by default
(`permissions: {}`), and its job asks for two, to read the repo
(`contents: read`) and to ask GitHub for the token npm's trusted
publishing takes (`id-token: write`). The job runs in the GitHub
environment named `npm`, which npm's trust in the workflow names, so a
token GitHub gives a job outside it is refused. The job stops at 20
minutes (`timeout-minutes`), where the gate takes under two. Each action
it uses is named by its commit, with its release in a comment, as zizmor
asks of every workflow
([CI and Branch Protection](engineering.md#ci-and-branch-protection)).

---

## The Setup on npm

The owner sets the package up once, after the change that readies it
reaches `main`: its release on GitHub first, as for every version (the
owner's rule of 2026-12-17), then its first version on npm, from his
computer, logged in to npm. npm's account must ask for a second factor
at login, which `npm stage approve` and `npm trust` need.

1. Publish the release 1.0.0 on GitHub, its tag `1.0.0` on the commit
   of `main` to be staged. `publish.yml` runs the gate, then fails at
   its step that stages the version, since npm sets a package's trust
   only once the package exists: the workflow, which holds no token, has
   no trust to stage with, and nothing reaches npm.

2. Log in, in a browser that `npm login` opens:

   ```bash
   npm login
   ```

3. Stage the first version, 1.0.0, from a fresh clone of the release's
   tag, in a folder of its own, where `npm ci` and the gate pass, since
   `npm stage publish` packs the working copy as it stands.
   `npm stage publish` stages the version without asking for a second
   factor, and prints its id, as
   `+ pulsechain-analytics@1.0.0 (staged with id <id>)`.
   `npm stage approve`, given that id, asks for the second factor and
   publishes the version. npm sets a package's trust only once the
   package exists, so its first version is staged from the computer, and
   carries no provenance, which npm records only for a version a workflow
   stages or publishes.

   ```bash
   git clone --branch 1.0.0 https://github.com/nottoseethesun/pulsechain-analytics.git pulsechain-analytics-1.0.0
   cd pulsechain-analytics-1.0.0
   npm ci
   npm run check
   npm stage publish
   npm stage approve <stage-id>
   ```

   `--branch 1.0.0` checks out the commit the tag names, so the version
   staged is the release's.

4. With `npm trust`, let `publish.yml`, run in the environment `npm`,
   stage a version, and do nothing more; then list the trust to check
   it:

   ```bash
   npm trust github pulsechain-analytics --file publish.yml --repo nottoseethesun/pulsechain-analytics --env npm --allow-stage-publish --yes
   npm trust list pulsechain-analytics
   ```

   `--allow-stage-publish` without `--allow-publish` lets the workflow
   stage a version and never publish one, and npm keeps one trust for a
   package, so no other workflow or environment is trusted. `--yes`
   takes npm's question of whether to go on as answered.

5. On the package's page on npm's site, in its settings, under
   publishing access, choose "Require two-factor authentication and
   disallow tokens (recommended)", so no token publishes a
   version. Trusted publishing goes on working.

6. Run the release's run of `publish.yml` again, the one that failed at
   step 1: it now finds 1.0.0 on npm, stages nothing, and ends with
   success. `gh run rerun <run-id>`, with the run's id from
   `gh run list --workflow publish.yml`, runs it again, as does **Re-run
   all jobs** on its page in GitHub's Actions.

A command that needs the second factor opens npm's sign-in in the
browser and waits for it only when its input and its output are both a
terminal, so it runs in a terminal of the owner's own, its output
neither piped nor sent to a file: run anywhere else, such as in an
agent's shell, it stops with `EOTP`. One that asks for a one-time
password instead takes it as `--otp=<code>`, which a passkey does not
give.

---

## A Release

Each version after the first reaches npm in two halves: `publish.yml`
stages it, and the owner's approval publishes it.

1. On a branch, the change raises `version` in `package.json` and
   `package-lock.json` by semantic versioning, as from `1.0.0` to
   `1.1.0` for something new, and reaches `main` by
   [the eight steps](engineering.md#the-eight-steps-to-main).
   `npm version minor --no-git-tag-version` raises both, and makes no
   commit or tag of git's.
2. The owner publishes a release on GitHub whose tag is that version,
   with no `v`, such as `1.1.0`.
3. `publish.yml` stages the version, after the gate passes on the
   release's commit.
4. The owner approves it, logged in to npm, by the id `npm stage list`
   gives:

   ```bash
   npm stage list pulsechain-analytics
   npm stage approve <stage-id>
   ```

5. `npm view pulsechain-analytics version` prints the new version, and
   the package's page on npm's site shows its provenance.

---

## A Version Taken Back

`npm deprecate pulsechain-analytics@<version> "<why>"` marks a version
as one not to use: npm shows the message at each install of it, and
still installs it. `npm unpublish pulsechain-analytics@<version>`
deletes the version, within the limits of npm's policy on taking
versions back; its number is never used again, and a package whose every
version is deleted takes no new one for 24 hours. A fix is published as
a new version, and the faulty one deprecated.

---

## The System Test of the Package

`test/system/lxd-package.test.js` tests the package as a project that
takes it would install it, on a computer that has never run the repo. It
runs in containers of LXD, each a fresh Ubuntu 24.04 that runs as a
computer of its own. In
the first, it:

1. installs Node, after libatomic1, a library Node 26's build for Linux
   needs and Ubuntu's image lacks, and npm 12, the major version
   `NPM_VERSION` names in `ci.yml`;
2. copies in the working copy's files, every file git keeps and every new
   one it does not ignore, and packs the package from them;
3. runs `npm ci`, and runs the gate;
4. installs the archive with `--global`, as the commands of the
   computer: in a folder of the user's own, each command must answer
   `--help`, the unlock script in the package npm installed must answer
   its help, and the link tool must write a link, and none of them may
   write in the package's folder;
5. installs the archive in a new project, where every package must come
   from npm's registry, none may have an install script waiting on its
   review, and each module the package exports must import, two of them
   adding up a made-up Transfer event;
6. deletes the container, also when a test fails.

In a second fresh container, a new project runs
`npm install pulsechain-analytics`, which installs the version npm's
registry gives as `latest`, and the test checks it as in step 5, and
runs each of its commands' `--help` from the project's
`node_modules/.bin`. While
npm's registry has no version of the package, that half prints a line
that says so, and is skipped.

The owner's rule: the system test runs only when he asks for it, and
never in the gate. It asks services outside the computer, as no test of
the gate does: Ubuntu's image and packages; the newest release of the
major version of the Node that runs the test, from nodejs.org's list of
releases, taken from nvm's downloads when nvm has made one; the packages
from npm's registry; and what the gate
downloads. And it takes many minutes, so each of its steps has a limit
longer than the minute each test of the gate has. The gate's
pattern of test files leaves it out ([Tests](engineering.md#tests)). It
runs with

```bash
npm run test:lxd
```

Run it before the release of the first version, whose tag fixes the
commit that is staged, and before a release that
changes the files the package ships, its commands, its dependencies, or the versions of
Node and npm the repo is built with. It runs only where LXD can run a
container: on Linux, with LXD installed and set up (`lxd init`), for a
user LXD lets run containers, such as one in the group `lxd`. Elsewhere,
it prints a line that says why it does not run, and is skipped. Its steps
are crypto-price-fetchers' (`crypto-price-fetchers/lib/lxd-system-test`),
which crypto-price-fetchers' own system test runs too.

Its containers are named `pulsechain-analytics-test-<pid>` and
`pulsechain-analytics-registry-test-<pid>`, by the id of the test's
process. A run stopped by hand can leave one running: `lxc list` shows
it, and `lxc delete --force <name>` deletes it.
