# pulsechain-analytics — notes for Claude

## Conventions

Follow the coding standards of LP Ranger, the owner's bot that manages his
9mm V3 liquidity positions: its `CLAUDE.md` and everything under
`docs/claude/`, in [nottoseethesun/lp-ranger](https://github.com/nottoseethesun/lp-ranger).
Read them, and never change anything in LP Ranger. To see a local clone of
its GitHub repository, `lp-ranger`, look under `~/code/`.

The repo's programs run on Node, the program that runs JavaScript outside a
browser; npm, Node's package manager, installs their packages and runs the
commands `package.json` names; git, the version-control program, keeps the
repo's history, on GitHub, the website that hosts it.

Work in this repo, never in a copy of it. Code written to check something goes
into the tests, so that later sessions reuse it instead of writing it again.

**Never show any character of an api key once it is entered**: not in a
reply, a log line, an error message, a test's output, or a listing.

The Sheets scripts in `src/for-google-apps/`, scripts for Google Sheets,
Google's spreadsheet app, written in Apps Script, Google's platform for
scripts that run inside its apps, change only here. The owner pastes them
into Apps Script and deploys them as a library. The deployed library has
a function this repo's copy lacks, `getTokenTransferredUseCache`, which
`wrapper.gs` calls.

## Dependencies

A program here runs only code this repo installs, the owner's rule for
all his projects: every package it imports and every program it runs is
this repo's own or a dependency one of its `package.json` files lists,
which `npm ci` installs. No setting, path or environment variable names
another project's checkout, or any folder outside the repo, for its code
to be run or imported. Code needed from a project that is not a
dependency is copied here, though LP Ranger's rules otherwise forbid a
second copy: the copy's JSDoc names the file and the release it copies,
and a nice-to-have is filed, a page in `docs/roadmap/nice-to-haves/` and
a row in the README's Nice to Have's table, to break the code out into a
project both install. LP Ranger is not a dependency, by the owner's
decision of 2026-12-03, as an app too complex to install as a package;
its second copies here, and why, are in
[Share LP Ranger's Code Through a Project of Its Own](docs/roadmap/nice-to-haves/project_share_lp_ranger_code.md).

## Where things are

The programs a reader runs from a terminal are in `bin/`. Those only an
end user normally runs are in `bin/end-user/`, the owner's rule: the
Summ sweep, its page tool, the link tool, the Sheets script's Node version, a start file for each tool
with a package of its own, `check-token-balance.js` and
`pulse-token-ratio.js`, which loads the tool's program from its folder,
and the key manager. Any other program goes anywhere under `bin/` but
there: `bin/` itself holds `unlock-api-keys.sh`, which a terminal
sources rather than runs. Each tool's code and packages
stay in its own folder, and the Sheets scripts are in
`src/for-google-apps/`. The Summ sweep reads its settings from the
folder it runs in, the repo's top; the ratio chart, the balance checker
and the link tool read the `config.json` in their own folders, and the Sheets
script's Node version the one beside the `.gs`.

A tool that reads the owner's own files takes them from its `input/`
folder, and writes its results in its `output/` folder, in a folder for
each kind of file: `output/csv/` for csv files and `output/json/` for
json. The ratio chart has `output/csv/`; the Summ sweep has `input/`, for
the saved pages of Summ's results, `output/csv/` and `output/json/`. Git
keeps each such folder by its `.gitkeep`, an empty file, and ignores
everything else in it, as the format check and the secret scan do. A
file a tool writes when no option names one goes in its own `output/`
folder, wherever it runs: the ratio chart's CSV, at config.json's
`csvFilename`, a path read from the chart's folder. A test names its own
files, in temp folders, so it never writes in those folders.

## Node versions of the Sheets scripts

`bin/end-user/fetch-amount-of-token-transferred.js` is the Node version of
`src/for-google-apps/check-token-balance/fetch-amount-of-token-transferred.gs`.
It runs the `.gs` unchanged, through
the runner of crypto-price-fetchers, the owner's repo of code his projects
share, which this repo installs (below); the runner
(`crypto-price-fetchers/apps-script-runner`) runs an Apps Script file under
Node. The Node version never copies the script's
logic, since LP Ranger's rules forbid a second copy. A fix belongs in the
`.gs`, where it fixes both. `wrapper.gs` gets no Node version: it exists only
because a sheet reaches a library's functions through a wrapper.

A change to the runner reaches this repo in a newer version of
crypto-price-fetchers, once the lockfiles take that version (see
crypto-price-fetchers, below). The Node version reads its rpc
endpoint, the json-rpc api of the PulseChain node it asks, from the
`config.json` beside the `.gs`, which git ignores; `config-example.json`
there shows the shape.

The module of the same name at the repo's top folder,
`fetch-amount-of-token-transferred.js`, works out the same amount with
ethers, a library for talking to Ethereum-style chains, in code of its own;
other code imports its `getTokenTransferred`, and running it does nothing.

## Keys

No api key is committed. The keys the programs send, as the top
`config.json` lists them under `apiKeys`, are those of the ratio chart,
which charts the ratio of two tokens' prices in the terminal: DexTools',
for its fallback to current prices, and Moralis's, for its candles.
DexTools and Moralis are services that price tokens from the pools of
decentralized exchanges. The keys are kept in `api-keys.json` at the
repo's top, which git ignores, encrypted with one password the owner
types, by crypto-price-fetchers' key store
(`crypto-price-fetchers/api-key-store`). `npm run api-keys` runs its
manager (`bin/end-user/manage-api-keys.js`), and `source ./bin/unlock-api-keys.sh`,
a script in `bin/`, keeps the password for a terminal in
`API_KEYS_PASSWORD`. `bin/unlock-api-keys.sh` is a copy of
crypto-price-fetchers', which a test holds it to; a change to it is made
there. The ratio chart opens each key the first time it asks that service
(`chart-price-ratio/api-keys.js`). A key is never a setting in a file git
keeps, nor a command-line argument. A test names a key file of its own,
never the owner's, and passes no `API_KEYS_PASSWORD` it did not set.

The manager also saves the services' order of priority in
`api-keys.json`, under `priority`, which `npm run api-keys -- rank`
changes; until one is saved, it is `config.json`'s order. The owner's
rule: wherever more than one service with a key can do one job, the code
asks them in that order. DexTools and Moralis do different jobs, a price
now and past candles, so the ratio chart's fallback to DexTools follows no
order, by the owner's decision of 2026-11-27: ranking DexTools first would
change what the chart shows, not only which service answers
(`docs/price-determination-rules.md`, section 6).

## crypto-price-fetchers

The top `package.json`, `chart-price-ratio/package.json` and
`check-token-balance/package.json` install crypto-price-fetchers from
npm, by the same range of its versions in all three; each
`package-lock.json` keeps the version installed, and
[crypto-price-fetchers](docs/architecture.md#crypto-price-fetchers) says
how a newer one is taken. No dependency comes from git or a url, which
npm 12 refuses (the owner's rule); `test/dependencies.test.js` holds the
repo to both. A package that imports a package lists it itself: the top lists commander,
which the Summ sweep and the Sheets script's Node version declare their
command lines with, rather than reach the copy crypto-price-fetchers
installs.

The command lines check a day with crypto-price-fetchers' `dayStartSeconds`
(`crypto-price-fetchers/lib/calendar-day`), which refuses a day the
calendar does not have, and an url or a number with a parser made from
its kinds of value (`crypto-price-fetchers/lib/settings-schema`), the
kinds the settings files' schemas give the same settings (Settings,
below), as commander parses them; the Summ sweep checks each file it
writes with its `fileToWriteArgument`
(`crypto-price-fetchers/lib/file-to-write`): no folder, in a folder that
exists and takes a new file, which it tells by making one there and
removing it, and each saved page of Summ's results it reads with its
`fileToReadArgument` (`crypto-price-fetchers/lib/file-to-read`): a file
that exists; each entry point calls its `endQuietlyWhenOutputCloses`
(`crypto-price-fetchers/lib/closed-output`) before it starts, so a command
line whose output is piped into a program that stops reading, such as
`head`, ends with its exit code and no stack trace. The help test checks
that of each command line, and `test/repo-checks.test.js` holds the
tracked files to its repo checks (`crypto-price-fetchers/lib/repo-checks`):
every EVM address in EIP-55's form, every npm target named in
`docs/project-commands.md`, every test file and helper named in the
docs, every link in a doc pointing at a file, folder or heading the repo keeps, and every path in a code span that starts at the doc's own folder, with `.` or `..` as its first part, at a file or folder it keeps, no
committed `config.json`, and a `config-example.json` beside every one
the `.gitignore` names.

The Summ sweep, which compares a wallet's history with its records in
Summ (below), writes what its command line catches through
crypto-price-fetchers' `messageOf` (`crypto-price-fetchers/lib/message-of`);
this repo keeps no copy of it.

The ratio chart asks GeckoTerminal, a service that lists the pools of
decentralized exchanges with their prices and candles, Moralis and
DexTools through crypto-price-fetchers' clients
(`crypto-price-fetchers/dex-prices/geckoterminal`, `…/moralis`,
`…/dextools`), which `chart-price-ratio/gecko-terminal.js`,
`chart-price-ratio/moralis.js` and `chart-price-ratio/ratio-series.js`
shape for the chart; this repo keeps no client of its own for any of the
three. A run reads its candles from GeckoTerminal or from Moralis, never
from both; with a Moralis key saved it asks at the terminal which, unless
`--source` names one (`chart-price-ratio/ratio-source.js`), and DexTools
stays the fallback of either. Moralis's candles of a pair price the token
the pair lists first, so a run from Moralis reads, for each token, the
deepest active pair that lists it first.

## Settings

Each settings file in JSON is checked against its JSON Schema, a
description in JSON of the keys the file may hold and the kind of value
each takes, before a tool takes a setting, as LP Ranger checks its
settings: crypto-price-fetchers' shared reader of settings files
(`crypto-price-fetchers/lib/settings-file`), which every tool of the
owner's projects reads its settings with, keeping no copy of its steps
(the owner's rule), reads the file, and each
schema is built from its kinds of value
(`crypto-price-fetchers/lib/settings-schema`), checked by Ajv, an npm
package that checks JSON against a schema, on draft 2020-12, strict. An
object of settings refuses a key its schema does not name; the Summ
sweep's `ownWallets`, `summSymbols` and `csvSymbols`, keyed by addresses,
take any address as a key and refuse any other. A file that is not JSON,
a key refused, or a value of the wrong kind stops the run, with every
problem listed, one line each; a value is refused, never corrected. The
schemas:

- `chart-price-ratio/config.json`: `RATIO_SETTINGS_SCHEMA`, which
  `buildRatioCommand` (`chart-price-ratio/ratio-command.js`) checks before
  it takes a default. Commander refuses two conflicting options only when
  both are typed, so a hook before the action refuses, with
  crypto-price-fetchers' `checkConflicts`
  (`crypto-price-fetchers/lib/option-conflicts`), `--source` beside a
  `useDexToolsOnly` the file sets.
- `check-token-balance/config.json`, read beside the checker's files, so a
  run from the top folder never reads the top `config.json`:
  `check-token-balance/settings.js`.
- The top `config-example.json`'s `pulsechain`, with the owner's top
  `config.json` laid over it fact by fact, and `summ-sweep/config.json`:
  `summ-sweep/settings.js`, whose `readChainSettings` also gives
  `fetch-amount-of-token-transferred.js`, on each call, the chain's id
  and, when the caller names none, its rpc endpoint, so neither is
  written in its code.
- `summ-link/config.json`, read beside the link tool's files:
  `LINK_SETTINGS_SCHEMA` in `summ-link/settings.js`, the address of
  Summ's transactions page.
- The Sheets script's Node version's `config.json`: `CONFIG_SCHEMAS` in
  `bin/end-user/fetch-amount-of-token-transferred.js`,
  an http or https url as `config.rpcUrl` and no other field, which
  crypto-price-fetchers' runner checks before the script opens. The
  runner's `configSchemaProblems`, which the Node version's tests run,
  holds the schema to the script: it names every field the script reads
  each time it is called, and none it reads as it loads.

No setting's default is written in a program's code, the owner's rule:
the ratio chart, the balance checker and the link tool read their
`config-example.json` as their shipped defaults, which must hold every
setting, and lay their `config.json` over them. When the shipped
defaults are refused, every run stops, `--help` among them. When
`config.json` is refused, the ratio chart and the balance checker build
their command lines from the shipped defaults alone
(`ratioCommandFrom`), so `--help` still answers, and a hook before the
action stops any other run on the file's problems; the link tool, whose
options take no default from its settings, reads its `config.json`
only after its arguments, to the same end.

A schema names only the keys its file is read for; a key is added to one
with the owner's go-ahead.

Each kind of `config.json` ships with a `config-example.json` beside it,
which git keeps and never ignores, and which holds the file's settings
with their default values. The owner's rule is that no `config.json` is
committed: each is the owner's, which git ignores, the top one among
them. The Summ sweep's example shows
the shape of the owner's own settings with made-up values. The Sheets
script's Node version's example holds the endpoint written in the `.gs`.
The repo checks (crypto-price-fetchers, above) find a committed
`config.json`, and a `config.json` the `.gitignore` names with no example
beside it. No test reads the owner's `config.json`.

## Docs

`docs/architecture.md` says how the tools work,
`docs/price-determination-rules.md` how the ratio chart decides its
prices, `docs/engineering.md`
covers the files, the gates, the tests and CI (the gates, run by GitHub
Actions on each pull request and each push to `main`),
`docs/project-commands.md` lists every command, those npm runs and those
run with `node` or `source`, as LP Ranger's `docs/` does,
`docs/publish-to-npm.md` says what the package on npm holds and how a
version reaches npm, `docs/run-programmatically.md` shows the
package's use from a program, and `docs/glossary.md` is a glossary of
the outside programs, packages and services the docs name, and of their
terms. A change keeps them true.

Every doc passes the owner's documentation audit: it tells no story of an
old bug, leads every topic and sub-topic with the context it needs,
explains with facts rather than adjectives, leaves out no step in the
logic of an explanation, introduces each tool once, and keeps each fact
in one home.
crypto-price-fetchers' `docs/claude/CLAUDE-DOC-AUDIT.md`
([on GitHub](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/claude/CLAUDE-DOC-AUDIT.md))
gives the audit in full: each rule with examples, how to check a doc
and its JSDoc against the code, how to write a fix, and the loop of
fresh readers that checks a big rewrite. Four of its rules decide how an
audit runs and where a text says what:

- **An audit is led by the code** (its sections 1 and 6). An audit looks
  first for code bugs, each with a known-bug test
  ([Known bugs](#known-bugs)). It reports a text only for a wrong fact, a
  missing turning point, or a passage that would mislead. It leaves
  wording alone unless the owner asks for an English audit.
- **Each tool is introduced once** (section 2). A tool is anything a
  reader runs or a program uses: an `npm run` command, a bin, a script, a
  package or an outside service. A basic tool or term, such as git, npm,
  Node or an outside service, is introduced only in the project's
  `docs/glossary.md`, and a part of the project in its home doc. A
  tool's introduction starts from the big picture, gives a few words of
  context or a scenario where the tool is used, says which codebase it
  comes from, and says what it does in precise words. A help, or a help
  page a user sees alone, introduces what its reader needs in a few
  words.
- **Each fact has one home** (section 2). A fact lives in one text, and
  the others link to its heading. The homes: the README for a user's
  steps; `docs/architecture.md` for how the parts work;
  `docs/engineering.md` for the files, the gate, the tests and CI;
  `docs/project-commands.md` for command syntax; `docs/glossary.md` for
  tools and terms; a topic's own doc, such as
  `docs/price-determination-rules.md`, for that topic; and `CLAUDE.md`
  for rules, with links, and no fact a doc holds.
- **The fresh-reader loop is for big rewrites** (section 8). It checks a
  new doc, a rewrite of a whole section or more, or an audit report that
  rewrites text at that scale. A report of code fixes with tests, and of
  short corrections of facts, skips it: the editor checks each finding,
  makes the fixes with their tests, and runs
  [the gate](#gates-and-ci).

## Command lines

Every command line in this repo answers `--help`, and `-h`, with all it
takes and how to use it: each option and argument with what it does, then
examples of its common uses, each a full command and what it does, and its
exit codes. An npm target that runs one passes the flag through, as
`npm run <target> -- --help`. Each is declared with commander, the package
that parses command lines, so the options its help lists come from the
declaration the program parses; the examples and exit codes go in the
help's closing text (`addHelpText("after", …)`). `bin/unlock-api-keys.sh`, the copy of crypto-price-fetchers' script that a terminal sources, is the one command line not in JavaScript: the help it answers is written in it, a reader of that help that stops reading ends it quietly, it ignores any argument but `-h` and `--help`, since a sourced script sees its caller's arguments, and the help test runs it with bash; `docs/engineering.md` gives the steps that check it in zsh, by hand, since the automated tests rely on Node and on programs every computer they run on has, bash, git and the programs a shell script calls, such as cat, and zsh is not on every such computer. No README names `bin/unlock-api-keys.sh`, the owner's rule: `docs/engineering.md` describes it, once.
`docs/project-commands.md` lists every npm target, including those
that run other tools, such as `lint` and `check`, and every command line
run with `node`, each with its flags and an example. LP Ranger's rules do
not yet ask for the examples; this repo does.

## Gates and CI

`npm run check` is the one gate, LP Ranger's: the lint (ESLint, which checks
JavaScript against rules, here LP Ranger's and crypto-price-fetchers'
`no-or-default`, which refuses a default made with `||`; markdownlint, which checks the
form of Markdown files; Prettier, which formats code; actionlint, which
checks the GitHub Actions workflow files, run from its official release by
crypto-price-fetchers' bin `run-actionlint`, which refuses an archive whose
SHA-256 differs from the one it pins; zizmor, which checks the workflows
for security problems and fails on a finding of high severity, run from
its official release by crypto-price-fetchers' bin `run-zizmor`, which
refuses an archive the same way; and knip, which finds files nothing
uses), the tests with at least 80% of lines covered and a minute's time limit on each (`--test-timeout=60000`), and the security
audits (npm audit, npm's check of the installed packages against known
vulnerabilities, for the three packages, with `run-actionlint --check` and
`run-zizmor --check`, which check every archive of those releases; the security lint in
`eslint-security.config.js` with crypto-price-fetchers' `no-secret-logging`,
a rule that refuses printing a name that may hold a secret; and secretlint,
which looks for keys and credentials in files). It must pass before a commit
and a push; husky, the package that runs scripts at git's hooks, runs
`npm run lint` before each commit. CI runs `npm run check` on both supported
versions of Node (below), in `ci.yml`, each run stopped at 20 minutes (`timeout-minutes`), and each audit as a job of its own
(`security-audit.yml`), after installing the three packages. The repo is
built with npm 12, which each of those jobs installs over the npm its
Node bundles, and a dependency's install script runs only when
`allowScripts` names it ([npm 12](docs/engineering.md#npm-12)). `main` is
protected: those five checks must pass on a pull request, never squashed,
and no branch is deleted. A change reaches `main` by
[the eight steps](docs/engineering.md#the-eight-steps-to-main), LP
Ranger's, copied with this repo's gate and checks; when LP Ranger's
`docs/claude/CLAUDE-CI.md` changes, the copy is brought up to date by
hand.

## Supported versions of Node

The repo supports two major versions of Node: the newest LTS (long-term
support) version, today 26, and the version two majors before it, today 24.
Every tool, every test and every npm command, each a target a `package.json`
names (`docs/project-commands.md` lists them), runs on both. `engines` in
`package.json` names only the oldest supported major as a minimum, `>=24`,
raised to a minor version, such as `>=24.15`, only when the code needs what
that version added; no file pins or requires one exact version of Node.

CI runs the gate on each, as two checks named for their roles, never for
their versions: `check-latest-nodejs-lts` and
`check-oldest-nodejs-supported`, in `ci.yml`. Moving to newer versions
changes the two `node-version` values there, `NODE_VERSION` in
`security-audit.yml` and `publish.yml`, `engines` and the docs, but never
a check's or a file's name, so `main`'s required checks stay as they are.

## The Package on npm

The repo is published on npm as `pulsechain-analytics`: its modules
alone, the amount a transaction sent and a wallet's history, which a
program imports by the subpaths `exports` names, and no command; the
tools run from a clone (the owner's decision of 2026-12-15).
`docs/publish-to-npm.md` holds the facts; the rules:

- `files` names the files the package ships one by one, and a folder
  only where git keeps every file in it, since the `.gitignore` does not
  narrow `files`, so no file of the owner's ships;
  `test/npm-package.test.js` holds the package to it.
- The code the package ships imports only what the top `dependencies`
  names.
- `package.json` has no `preinstall`, `install`, `postinstall` or
  `prepare` script; `prelint` installs husky's hook.
- A version reaches npm only by
  [A Release](docs/publish-to-npm.md#a-release): `publish.yml` stages it
  for a release whose tag is the version, and the owner approves it with
  his second factor. The first, 1.0.0, he stages from his own computer
  ([The Setup on npm](docs/publish-to-npm.md#the-setup-on-npm)).
- The system test of the package, `test/system/lxd-package.test.js`,
  asks services outside the computer and takes many minutes, so it runs
  only when the owner asks for it, with `npm run test:lxd`, and never in
  the gate (the owner's rule of 2026-12-15).

## Tests

The tests are in `test/`, on Node's own test runner. They ask no outside
service; the one that does, the system test of the package in
`test/system/`, runs only when asked
([The Package on npm](#the-package-on-npm)).

```bash
npm ci
npm ci --prefix chart-price-ratio
npm ci --prefix check-token-balance
npm run check
```

They cover `fetch-amount-of-token-transferred.js`, its Sheets twin, which
runs unchanged under Node, the twin's Node version, the balance checker
(its command line, declared in `check-token-balance/balance-command.js`,
its reads against a stand-in endpoint, and how it writes a balance), the
ratio chart, its command line (declared with
commander, the package that reads a command line's options, in
`chart-price-ratio/ratio-command.js`) included, the api keys, a wallet's
history read from the chain alone (`wallet-history/`, below), the
Summ sweep (`summ-sweep/`), its page tool (`summ-pages/`), the link
tool (`summ-link/`), the package on npm (`npm-package.test.js`), and the
examples of its use from a program (`run-programmatically.test.js`). The
Sheets script also has test functions that the owner runs by hand in Apps
Script; `docs/engineering.md` sets the two kinds apart. `test/helpers/`
holds the stand-ins:

- `stand-in-chain.js` is a PulseChain rpc endpoint held in memory, with
  options for the other cases: a failed read, a transaction it doesn't know,
  more Transfer events in the receipt, another transfer in the same block,
  or a token of other decimals. `standInChainFetch` hands it the requests
  of the Node version.
- `transfer-cases.js` lists the cases both copies of `getTokenTransferred` are
  tested on, so the two give the same answers.
- `ethers-stand-in.js` routes ethers' http requests to a stand-in chain.
- `sheets-script.js` runs a Sheets script in the test's thread with the
  runner's services, its `UrlFetchApp` answering from a stand-in chain.
- `stand-in-web-preload.js` replaces `fetch` in a program a test starts,
  with answers from a file the test writes; `ratio-chart.js` runs the ratio
  chart with it, against a stand-in GeckoTerminal, Moralis and DexTools,
  and with `stand-in-terminal-preload.js`, to answer its questions as at
  the owner's terminal.
- `stand-in-terminal-preload.js` makes the stdin and stderr of a program
  a test starts, two pipes, a stand-in terminal: it marks both a terminal
  and gives stdin a raw mode, each turn of which it logs, so a test can
  tell that each prompt read in raw mode and left it.
- `known-bug.js` declares a known-bug test, described below.
- crypto-price-fetchers' preload of stand-in settings
  (`crypto-price-fetchers/lib/stand-in-settings`) hands a program a test
  starts the owner's settings files empty, or the test's own text for
  them, since each tool reads the settings files beside its own files, so
  no test reads the owner's `config.json`.
- `stand-in-wallet-chain.js` is a PulseChain endpoint held in memory for
  `wallet-history/`, built from blocks a test describes, with the coins
  each position was owed for the position manager's `positions`. It works
  out balances from the description, never through the code tested,
  refuses a log search wider than its limit, counts every request, and
  records the block each contract call asks at.
- `summ-pages.js` writes pages of Summ's results as Summ's connector
  returns them, for the sweep and its page tool.
- `summ-pages-case.js` is the made-up sets of saved pages the page tool's
  tests and the tests of the sets' lock copy.
- `summ-sweep-case.js` is the made-up wallet history the Summ sweep's tests
  sweep: its chain, whose receipts hold the position manager's events of
  its withdrawals, the records of those events, Summ's rows, the header
  of Summ's csv template, and temp folders. The tests hold no amount, id, name or
  address from the owner's own books, since the repo is public.
- `summ-gaps.js` builds the legs and transactions the tests of the gap
  rules book, and runs `rowsForGaps` on them.
- `summ-sweep-command-run.js` runs the Summ sweep's command line on a repo
  top in a temp folder, with the stand-in chain and a saved page of Summ's
  results.

## A wallet's history

`wallet-history/` reads what a wallet moved from the chain alone: tokens
from the logs, its transactions from its nonce, PLS from receipts, traces
and its balance. The explorer, the website that shows PulseChain's blocks
and transactions, is never asked: its lists are a copy its own
indexer makes, which nothing holds to the chain. Its nonce search and request
pacing are second copies of LP Ranger's wallet report's, since those files
load LP Ranger's settings as they load, LP Ranger is never changed, and it
is not a dependency ([Dependencies](#dependencies)).
Counts and balances at past blocks need an endpoint that keeps past state,
and traces one that offers the trace methods, `trace_transaction` and
`trace_block`, as rpc.pulsechain.com, PulseChain's own public endpoint,
does.

## The Summ sweep

`summ-sweep/` (`npm run summ-sweep`) compares a wallet's history with
its records in Summ, the owner's crypto tax calculator, saved a page at a
time from Summ's connector for Claude. It writes a csv of rows for what
Summ lacks, booked by the rules of the owner's skill for missing
transactions, the procedure in his private skill files (`gap-rules.js`,
`gaps.js`), and a report of the withdrawals from 9mm V3 positions to fix
in Summ and the questions for the legs no rule books. Claude makes the
fixes through Summ's connector, and puts the questions to the owner.

The owner gives the time up to which Summ's sync has read the wallet's
transactions (`--summ-synced-to`), since Summ's connector gives an
account's last sync as a date alone; a transaction after that time gets
no gas, for the sync to bring. Addresses are held in EIP-55's mixed case,
as LP Ranger holds them, and compared as text; the Summ csv utility writes
them so too.

**Every csv file for Summ is written by crypto-price-fetchers' Summ csv
utility** (`crypto-price-fetchers/summ-csv`), as the sweep writes its csv:
never by a script written for the occasion. The owner's rule.

The sweep reads each withdrawal's liquidity events from the receipts it
read for the history, with `summ-sweep/liquidity-events.js`, a second
copy of the reading in LP Ranger's
`util/bookkeeping/coins-in-transaction.js`
([Dependencies](#dependencies)). A position
owed coins when the range began, as the position manager's `positions`
shows at the block before it (`summ-sweep/owed.js`), may pay principal
from before the range in its first collect within it: that collect is
reported, never split, and its coins Summ lacks become questions, and so
is each later collect until the range's Collect events have paid out all
it was owed then. The
chain's facts are in the top `config-example.json`, under `pulsechain`,
with the owner's top `config.json` laid over them; the owner's
settings (his template's path, his own wallets,
his spam and income tokens, each token's symbols in Summ and in a csv) are
in `summ-sweep/config.json`, which git ignores; `config-example.json`
beside it shows the shape.

## Known bugs

None is known. When one is found, it gets a test in
`test/known-bugs.test.js`, declared with `knownBug`, so the test passes while
the bug is present. The bug's fix makes its test fail; declare that test with
`it` instead, in the same change, among the tests of the code it is about.
