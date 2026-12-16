# pulsechain-analytics — Project Commands

Every command of pulsechain-analytics, the owner's tools for questions about
PulseChain, with what each does and what to type. Most run through npm, the
package manager of Node, the program that runs JavaScript outside a
browser, from a `package.json`: those its top `package.json` defines, which
run from the repo's top folder, and the ratio chart's, in
`chart-price-ratio/`. The rest, programs in `bin/end-user/`, the folder
of the programs only an end user runs, and the script in `bin/` that
keeps the password for a terminal, run with `node`, or `source`, at a
terminal, from
the repo's top folder
([Commands Run Without npm](#commands-run-without-npm)). Four of the top folder's commands run tools of
crypto-price-fetchers, the owner's repo of code his projects share, which
this repo installs from npm's registry: `api-keys`, its key manager, which
saves and lists the api keys and saves their order of priority; `lint`,
which runs its `run-actionlint` and `run-zizmor`, the runners of
actionlint, the checker of GitHub Actions workflow files, and of zizmor,
their checker for security problems; and `audit:actionlint` and
`audit:zizmor`, which check those two releases.

Each command runs on both major versions of Node the repo supports: the
newest LTS (long-term support) version, today 26, and the version two
majors before it, today 24.

Companion to [`docs/engineering.md`](engineering.md), which covers how the
gates work. This file covers how to drive them.

---

## Table of Contents

- [Passing Flags](#passing-flags)
- [Api Keys](#api-keys)
- [Bookkeeping](#bookkeeping)
- [Developer Tools](#developer-tools)
- [Test](#test)
- [Commands That Are Usually Not Run Alone](#commands-that-are-usually-not-run-alone)
- [The Tools' Own Packages](#the-tools-own-packages)
- [Commands Run Without npm](#commands-run-without-npm)
- [See Also](#see-also)

---

## Passing Flags

Run with `npm run <name>`; `test` also works without `run`. Flags go after
a `--` separator, which tells npm the rest belongs to the script, as in
the first of these two commands, which replaces the saved key of DexTools,
a service that prices tokens from the pools of decentralized exchanges
([Api Keys](#api-keys)). npm puts them after the script's own words, and
Node's test runner reads its flags only before the file pattern, so the
second, which runs the tests whose names hold `ratio` ([Test](#test)),
runs Node itself:

```sh
npm run api-keys -- set dextools
node --test --test-timeout=60000 --test-name-pattern="ratio" "test/*.test.js"
```

A command that runs one of the repo's command lines passes `--help` on to
it, which then lists its options, examples of its common uses and its exit
codes: `npm run summ-sweep -- --help`.

---

## Api Keys

The api keys the programs send, the ratio chart's, are kept encrypted in
`api-keys.json` by crypto-price-fetchers' key store: DexTools', for the
chart's fallback to current prices, and Moralis's, for its candles, from
Moralis, a service that prices tokens from the pools of decentralized
exchanges. One command runs the store's key manager.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `api-keys` | `set <service>`, `rank`, `check-password`, `--help` | The key manager, crypto-price-fetchers'. Lists each key the project's `apiKeys` names, in the top `config-example.json` or your `config.json` beside it, numbered in the services' order of priority, saved or not, never showing a key's characters, and asks for each one not saved: the key, then the password. Each key is saved, encrypted, once its service takes it. Then, while no order of priority is saved for the services, it asks for one, typed as their numbers, highest priority first, at a question that shows what is typed: Enter alone keeps the order shown, which is the list's, DexTools then Moralis, and an input that ends first saves none, and ends with exit code 1. `set <service>` replaces one key, then asks for an order the same way. `rank` shows the order and saves a new one. `check-password` says, by its exit code, whether the password in `API_KEYS_PASSWORD` opens every key saved; `bin/unlock-api-keys.sh`, the script that keeps the password for a terminal, runs it. | `npm run api-keys` · `npm run api-keys -- set moralis` · `npm run api-keys -- rank` |

`source ./bin/unlock-api-keys.sh`, a script in the repo's `bin/`, keeps the
password for a terminal ([Commands Run Without npm](#commands-run-without-npm)).

---

## Bookkeeping

The owner keeps his crypto taxes in Summ. One command compares a wallet's
history on PulseChain with Summ's rows of it, another checks and copies
the saved pages of those rows it reads, and a third reads and writes
links to Summ's transactions page; `docs/architecture.md` says how
[the sweep](architecture.md#the-summ-sweep),
[the page tool](architecture.md#the-saved-pages-of-summs-results) and
[the link tool](architecture.md#links-to-summs-transactions-page) work.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `summ-sweep` | `--wallet <address>`, `--start-date <day>`, `--end-date <day>`, `--summ-synced-to <time>`, `--summ-results <files...>`, `--out <file>`, `--report <file>`, all required; `--summ-token-results <contract-and-pages...>`, once for each token Summ prints alike with another; `--replace`; `--help` | Sweeps the wallet's history from the first day to the last, each `YYYY-MM-DD` in UTC, against the pages of Summ's results saved to the files named. `--summ-synced-to` is the time, as `"YYYY-MM-DD HH:MM:SS"` in UTC, up to which Summ's sync has read the wallet's transactions: a transaction after it gets no gas, for that sync to bring. `--summ-token-results` names a token's contract, then the files of the same query's pages filtered for that token's currency in Summ, for the report to tell which of the tokens Summ holds on each leg; without it, those tokens' legs are checked by symbol alone, and the report says so. Each option is checked as it is parsed, and then the options against each other: `--out` and `--report` must name two files, `--end-date` no day before `--start-date`'s, and `--summ-token-results` each token's pages once, after its contract. A mistake stops the run before it reads anything. Writes the csv through crypto-price-fetchers' Summ csv utility: the income rows of the withdrawals to fix in Summ, and the rows for what Summ lacks. Writes a report, as json, of the withdrawals to fix, the legs Summ lacks, the questions about the legs no rule books, Summ's legs no chain leg matched, the rows Summ marks with a missing price, the rows with a leg Summ holds as the wrong one of two tokens it prints alike and those whose legs only `inspect_transaction` can tell apart, and the problems found. Checks, before it asks the chain anything, a report already there without `--replace`, the template and the pages, refusing pages that are copies of a set `npm run summ-pages` holds locked, pages replaced while it reads them, and a token's page with a row the main pages lack; checks, before it writes either file, the rows and, for a run that has rows, a csv already there; and writes over neither without `--replace`; a run with `--replace` and no rows removes the csv already at `--out`. Reads the chain's facts from the top `config-example.json`, with your `config.json` beside it laid over them, and your settings from `summ-sweep/config.json`. The example keeps the pages in `summ-sweep/input/`, the csv in `summ-sweep/output/csv/` and the report in `summ-sweep/output/json/`, folders where git keeps nothing but the folder. Exits with 0 when the report was written, and the csv with it when there were rows; 1 when they were not. | `npm run summ-sweep -- --wallet 0x… --start-date 2026-01-01 --end-date 2026-11-20 --summ-synced-to "2026-11-20 06:00:00" --summ-results summ-sweep/input/page-1.txt summ-sweep/input/page-2.txt --out summ-sweep/output/csv/rows.csv --report summ-sweep/output/json/report.json` |
| `summ-pages` | `<files...>`, required; `--check`, `--summarize`, `--prepare-for-sweep`, at least one; `--name <name>` and `--replace`, with `--prepare-for-sweep`, which needs `--name`; `--help` | Does up to three jobs on the pages of Summ's results saved from one query, in this order: `--check` checks that they are whole, as the Summ sweep checks them; `--summarize` gives the number of rows, of the transactions on the chain they belong to and of the rows entered by hand, the earliest and latest of their times, in UTC, and the count of each tag after a row's category and of each category; `--prepare-for-sweep` copies each file, unchanged and readable by its owner alone, into `summ-sweep/input/` as `summ-results-<name>-page-<n>.txt`, and lists the copies as the sweep's `--summ-results` takes them. `--name` takes letters, digits, `.`, `-` and `_`, starting with a letter or a digit. Each file is read once, for every job, and refused as the sweep refuses its pages: a copy of a set that is locked, or a file replaced while it is read. A set the check refuses is neither summed up nor copied, and a copy already there stops the copy, unless `--replace` is given, which also removes the set's copies past its last page. A run holds the set's lock while it copies: another run of the set is refused, and a set a stopped run left locked is copied again only with `--replace`; each run first removes the folders stopped runs left. Exits with 0 when every job asked for was done; 1 when one was not. | `npm run summ-pages -- --check --summarize --prepare-for-sweep --name my-wallet-2026 page-a.txt page-b.txt` |
| `summ-link` | `--decode <link>` or `--encode <filter>`, one of the two; `--sort <order>`, `--count <rows>` and `--page <page>`, with `--encode`; `--help` | `--decode` reads a link to Summ's transactions page and prints its filter, as JSON, the time of each of its date rules, in UTC, the link's order, page size and page, and the query of Summ's connector that saves its rows for the Summ sweep, hidden rows included. `--encode` writes the link that shows a filter, given as JSON in Summ's filter language, with the order, page size and page given. A link to another page, or with no filter, or a filter that is not JSON or is no rule of Summ's filter language, is refused, as are a `--sort` that is not a word of letters and a `--count` or `--page` that is no whole number above 0. Reads the page's address from `summ-link/config-example.json`, with your `summ-link/config.json` laid over it. Exits with 0 when the link was read or written; 1 when it was not. | `npm run summ-link -- --encode '{"type":"after","value":1767225600000}' --sort oldestFirst --count 250` |

---

## Developer Tools

These commands check or fix the form of the code: `lint` runs the checks,
and `format` and `lint:fix` make the fixes the tools can make.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `format` | — | The write pass of Prettier, the package that formats code, over every JavaScript, Sheets script, JSON and YAML file. | `npm run format` |
| `knip:files` | — | The dead-code check: fails on any file nothing reaches. `lint` runs it. | `npm run knip:files` |
| `lint` | — | The linters: ESLint, which checks JavaScript against rules; markdownlint, which checks the form of Markdown files; Prettier in check mode; actionlint, which checks the GitHub Actions workflow files, run from its official release by crypto-price-fetchers' bin `run-actionlint`, which checks the release's SHA-256; zizmor, which checks the workflows for security problems and fails on a finding of high severity, run from its official release by crypto-price-fetchers' bin `run-zizmor`, which checks the release's SHA-256; and knip's check for files nothing uses. husky, the package that runs scripts at the hooks of git, the version-control program, runs it before each commit. | `npm run lint` |
| `lint:fix` | — | ESLint and markdownlint with their fixes, then `format`. | `npm run lint:fix` |

---

## Test

These commands run the gates: the tests and the audits. `check` runs all of
them but `test:lxd`, after the lint, and must pass before a commit and a
push.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `audit:actionlint` | `--help` | Runs `run-actionlint --check`, a bin of crypto-price-fetchers: downloads every archive of the release of actionlint, the checker of GitHub Actions workflow files, that `lint` runs, and fails when one cannot be downloaded or its SHA-256 differs from the one crypto-price-fetchers pins; npm audit does not cover actionlint, which is no npm package. `audit:deps` runs it. | `npm run audit:actionlint` |
| `audit:deps` | — | `npm audit`, npm's check of the installed packages against known vulnerabilities, at the `high` threshold over the packages that ship (`--omit=dev`): the repo's, the ratio chart's and the balance checker's; then `audit:actionlint` and `audit:zizmor`. | `npm run audit:deps` |
| `audit:secrets` | — | secretlint, which looks for keys and credentials in files, across the repo. | `npm run audit:secrets` |
| `audit:security` | — | The security lint, `eslint-security.config.js`: the rules of eslint-plugin-security, against code open to attack, of eslint-plugin-no-secrets, against strings that look like keys, and crypto-price-fetchers' `no-secret-logging`, against printing a name that may hold a secret. | `npm run audit:security` |
| `audit:zizmor` | `--help` | Runs `run-zizmor --check`, a bin of crypto-price-fetchers: downloads every archive of the release of zizmor, the checker of GitHub Actions workflows for security problems, that `lint` runs, and fails when one cannot be downloaded or its SHA-256, or its program's, differs from the one crypto-price-fetchers pins; npm audit does not cover zizmor, which is no npm package. `audit:deps` runs it. | `npm run audit:zizmor` |
| `check` | — | The full gate: `lint`, `test:coverage`, `audit:deps` (with `audit:actionlint` and `audit:zizmor`), `audit:security` and `audit:secrets`, in that order, stopping at the first that fails. | `npm run check` |
| `format:check` | — | Prettier in check mode; fails rather than rewriting. | `npm run format:check` |
| `test` | — | The tests, on Node's test runner. The tests whose names hold some words run as `node --test --test-timeout=60000 --test-name-pattern="api keys" "test/*.test.js"`, since Node reads that flag only before the file pattern. | `npm test` |
| `test:coverage` | — | The same tests with coverage, failing below 80% of lines covered. | `npm run test:coverage` |
| `test:lxd` | — | The system test of the package on npm, `test/system/lxd-package.test.js`, which no other command runs: in fresh Ubuntu containers of LXD, the gate in a copy of the repo, the package npm packs installed in a new project, and the version npm's registry gives installed by `npm install pulsechain-analytics`. It asks services outside the computer and takes many minutes, so it runs only when asked; where LXD cannot run a container, it says why and is skipped ([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)). | `npm run test:lxd` |

`test` and `test:coverage`, and so `check`, pass `--test-timeout=60000`
to Node's test runner: a test or hook still running after a minute
fails, by name, and the rest of its file runs
([Tests](engineering.md#tests)).

---

## Commands That Are Usually Not Run Alone

npm runs this command itself, before another one.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `prelint` | — | Runs before `lint`; installs the husky hooks, so the pre-commit hook is in place once `lint` or `check` has run. It is here rather than in `prepare`, which npm runs each time it packs the repo ([Its Fields](publish-to-npm.md#its-fields)). | automatic |

---

## The Tools' Own Packages

`chart-price-ratio/` and `check-token-balance/` each have a package of
their own: run `npm ci` in the folder before using the tool there. Each
tool runs through its start file in `bin/end-user/`.

| Folder | Command | Description | Example |
| ------ | ------- | ----------- | ------- |
| `chart-price-ratio/` | `start`, `ratio` | Run the ratio chart, through `bin/end-user/pulse-token-ratio.js`. With a Moralis key saved, a run asks which source to read, Moralis or GeckoTerminal, unless `--source` names one. `npm start -- --help` lists its options, each with its default from the shipped defaults in `config-example.json`, with `config.json` laid over them, examples of its common uses, and its exit codes. `--csv` writes the ratios to `output/csv/token_ratio.csv` in `chart-price-ratio/`, where git keeps nothing but the folder, unless `--csv-filename` names another file. | `npm start -- <tokenA> <tokenB> daily` · `npm start -- <tokenA> <tokenB> --source moralis` |

The balance checker has no npm command: it runs with `node`
([Commands Run Without npm](#commands-run-without-npm)).

---

## Commands Run Without npm

These command lines run with `node`, or, for the password script,
`source`, at a terminal, from the repo's top folder: three of the
programs in `bin/end-user/`, and the password script in `bin/`. The
other two programs in `bin/end-user/`, the Summ sweep and the key
manager, run through the npm targets above, `summ-sweep` and `api-keys`.
Each Node command line answers `--help` with its options, examples of its
common uses and its exit codes; [the README's Run](../README.md#run)
shows each at work.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `node bin/end-user/fetch-amount-of-token-transferred.js` | `<transaction> <token> <wallet>`, `--config <file>`, `--verbose`, `--help` | The Node version of the Sheets script in `src/for-google-apps/check-token-balance/`: how much of a token one PulseChain transaction sent a wallet, read from the rpc endpoint the `config.json` beside the script names. From another folder, give the file's path. | `node bin/end-user/fetch-amount-of-token-transferred.js <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>` |
| `node bin/end-user/check-token-balance.js` | `--address <address>`, `--block <block>` or `--date <date>`, `--tokens <tokens>`, `--rpc <url>`, `--help` | The balance checker, whose program is in `check-token-balance/`: a wallet's balance of each token named, PLS as `Pulse_Native_Gas_Token`, at a block or at the start of a day in UTC. | `node bin/end-user/check-token-balance.js --address <wallet> --date 2026-11-01 --tokens Pulse_Native_Gas_Token` |
| `node bin/end-user/pulse-token-ratio.js` | `<tokenA> <tokenB> [interval]` and the options of `start` above | The ratio chart, whose program is in `chart-price-ratio/`, as `npm start` runs it there. | `node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --source geckoterminal` |
| `source ./bin/unlock-api-keys.sh` | `--help` | Asks for the key store's password, showing nothing typed, checks that it opens every key saved, and keeps it in `API_KEYS_PASSWORD` for the terminal, so the programs open their keys without asking. Runs in bash or zsh, and returns 0 when it keeps the password, 1 when it keeps none. `--help`, or `-h`, prints its help, asks nothing and returns 0. | `source ./bin/unlock-api-keys.sh` |

---

## See Also

- [`docs/engineering.md`](engineering.md) — the gates, the tests and CI,
  the checks GitHub Actions runs on each pull request and each push to `main`.
- [`docs/architecture.md`](architecture.md) — how the tools work.
- [`docs/publish-to-npm.md`](publish-to-npm.md) — the package on npm, the
  steps of a release, and the system test `test:lxd` runs.
- [LP Ranger's `docs/claude/CLAUDE-CI.md`](https://github.com/nottoseethesun/lp-ranger/blob/main/docs/claude/CLAUDE-CI.md)
  — the merge protocol of LP Ranger, the owner's bot that manages his 9mm V3
  liquidity positions, which these gates feed.
