# pulsechain-analytics — Project Commands

Every command of pulsechain-analytics, with what each does and what to
type. Most run through npm, from the targets the repo's `package.json`
defines, which run from the repo's top folder. The rest, programs in
`bin/end-user/` ([The Tools](architecture.md#the-tools)), the migrate
program and `bin/unlock-api-keys.sh`, run with `node`, or `source`, at a
terminal, from the repo's top folder
([Commands Run Without npm](#commands-run-without-npm)). Installed from
npm ([Node](../README.md#node)), the package gives each program of
`bin/end-user/` as a command of its own, typed in any folder, which the
program's row names. Four of the npm targets run tools of
crypto-price-fetchers, which this repo
installs from npm's registry: `api-keys`, its key manager, which saves
and lists the api keys and saves their order of priority; `lint`, which
runs its `run-actionlint` and `run-zizmor`, the runners of actionlint and
zizmor; and `audit:actionlint` and `audit:zizmor`, which check those two
releases. The tools and terms this doc names without introducing them
are in [`docs/glossary.md`](glossary.md).

Each command runs on both major versions of Node the repo supports
([Quick Start](engineering.md#quick-start)).

Companion to [`docs/engineering.md`](engineering.md), which covers how the
gates work. This file covers how to drive them.

---

## Table of Contents

- [Passing Flags](#passing-flags)
- [Api Keys](#api-keys)
- [Bookkeeping](#bookkeeping)
- [The Ratio Chart](#the-ratio-chart)
- [The Chain's Endpoint](#the-chains-endpoint)
- [Developer Tools](#developer-tools)
- [Test](#test)
- [Commands That Are Usually Not Run Alone](#commands-that-are-usually-not-run-alone)
- [Commands Run Without npm](#commands-run-without-npm)
- [See Also](#see-also)

---

## Passing Flags

Run with `npm run <name>`; `test` also works without `run`. Flags go after
a `--` separator, which tells npm the rest belongs to the script, as in
the first of these two commands, which replaces the saved key of DexTools
([Api Keys](#api-keys)). npm puts them after the script's own words, and
Node's test runner reads its flags only before the file pattern, so the
second, which runs the tests whose names hold `ratio` ([Test](#test)),
runs Node itself, with the preload `npm test` loads
([Tests](engineering.md#tests) says what it does):

```sh
npm run api-keys -- set dextools
node --test --test-timeout=60000 --import ./test/helpers/no-own-files-preload.js --test-name-pattern="ratio" "test/*.test.js"
```

A command that runs one of the repo's command lines passes `--help` on to
it, which then lists its options, examples of its common uses and its exit
codes: `npm run summ-sweep -- --help`. A command installed from npm
takes its flags with no `--`, since no npm runs it:
`pca-api-keys set dextools`, `pca-summ-sweep --help`.

---

## Api Keys

The api keys the programs send, the ratio chart's, are kept encrypted in
`api-keys.json`, in the folder of your own files
([Configure](../README.md#configure)), by crypto-price-fetchers' key store
([Api Keys](architecture.md#api-keys)). One command runs the store's key
manager.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `api-keys` | `set <service>`, `rank`, `check-password`, `--help` | The key manager, crypto-price-fetchers'. Lists each key the project's `apiKeys` names, in the top `config-example.json` or your `config.json`, in the folder of your own files, numbered in the services' order of priority, saved or not, never showing a key's characters, and asks for each one not saved: the key, then the password. Each key is saved, encrypted, once its service takes it. Then, while no order of priority is saved for the services, it asks for one, typed as their numbers, highest priority first, at a question that shows what is typed: Enter alone keeps the order shown, which is the list's, DexTools then Moralis, and an input that ends first saves none, and ends with exit code 1. `set <service>` replaces one key, then asks for an order the same way. `rank` shows the order and saves a new one. `check-password` says, by its exit code, whether the password in `API_KEYS_PASSWORD` opens every key saved; `bin/unlock-api-keys.sh` runs it. Installed from npm, the command `pca-api-keys`, typed in any folder, takes the same flags. | `npm run api-keys` · `npm run api-keys -- set moralis` · `npm run api-keys -- rank` · installed from npm: `pca-api-keys set moralis` |

`source ./bin/unlock-api-keys.sh` keeps the password for a terminal
([Commands Run Without npm](#commands-run-without-npm)).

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
| `summ-sweep` | `--wallet <address>`, `--start-date <day>`, `--end-date <day>`, `--summ-synced-to <day>`, `--summ-results <files...>`, `--farms-and-staking-pools <file>`, `--out <file>`, `--report <file>`, all required; `--time-zone <zone>`; `--summ-token-results <contract-and-pages...>`, once for each token Summ prints alike with another; `--cache <folder>`; `--replace`; `--help` | Sweeps the wallet's history from the first day to the last, each `YYYY-MM-DD`, read in the time zone `--time-zone` names, such as `America/Chicago`, else in your top `config.json`'s `timeZone`, else in the zone your computer is set to ([Your Time Zone](../README.md#your-time-zone)), against the pages of Summ's results saved to the files named; it says the zone and the span of the days in UTC, whose rows, and no others, the pages must hold, worked out before they are saved ([summ-sweep.js](../summ-sweep/README.md#run)). `--summ-synced-to` is the day of Summ's newest sync of the wallet, as `YYYY-MM-DD`: the sweep takes the sync to have read the wallet's transactions up to its start, 00:00:00 UTC, and a transaction after that gets no gas, for Summ's sync to bring. `--summ-token-results` names a token's contract, then the files of the same query's pages filtered for that token's currency in Summ, for the sweep to check which of the tokens each of Summ's rows holds; without it, those tokens' legs are checked by symbol alone, and the report says so. Each option is checked as it is parsed, and then the options against each other: `--out` and `--report` must name two files, `--end-date` no day before `--start-date`'s, and `--summ-token-results` each token's pages once, after its contract. A mistake stops the run before it reads anything. Writes the csv through crypto-price-fetchers' Summ csv utility: the income rows of the withdrawals to fix in Summ, and the rows for what Summ lacks. Pairs each token the bridge from Ethereum brought the wallet with Summ's Bridge row of it, made at most the top settings' `bridgeWindowHours` before it, and books one with no such row as Bridge In ([Bridges from Ethereum](architecture.md#bridges-from-ethereum)). Books the legs of a deposit into a V2 pool, a withdrawal from one and a farm's by their roles, and checks the category of each such leg Summ holds. Books each yield, of a staking pool, a farm or a mint, as Income or Created Property, as the object of farms and staking pools that `--farms-and-staking-pools` names books the call that paid it, and a token or PLS sent in such a call as a Staking Deposit, matching the PLS such a call sent and received with Summ's PLS of it; books what a call booked as Income paid from the contract called, up to what your wallets put into that contract and have not had back, as a Staking Withdrawal, which comes back first, and only the rest as Income, splitting a payment of both; asks about a token received in any other call the wallet sent, that no other rule books, and lists the call as an error; and, without the object, or with one that fails its check, stops before it reads the chain ([V2 Pools, Farms and Yields](architecture.md#v2-pools-farms-and-yields)). `--cache` names a folder in which the run keeps what it reads of blocks 1000 or more below the chain's newest, which can no longer change: the wallet's transactions, the PLS each moved, and each such contract's first block and token transfers with your wallets, so a later run reads from the chain only what the folder lacks; without it, the run keeps nothing past its end ([A Wallet's History](architecture.md#a-wallets-history)). Writes a report, as json, of the withdrawals and the payments part deposit handed back to fix, the legs of pools, farms and yields Summ books in the wrong category, each with the category to set, the errors, each call that paid the wallet what the object does not book, to look up in the owner's log journal, the legs Summ lacks, the questions about the legs no rule books, Summ's legs no chain leg matched, the bridges paired, the rows Summ marks with a missing price, the rows with a leg Summ holds as the wrong one of two tokens it prints alike and those whose legs only `inspect_transaction` can tell apart, and the problems found. Checks, before it asks the chain anything, a csv or report already there without `--replace`, the template and the pages, refusing pages that are copies of a set `npm run summ-pages` holds locked, pages replaced while it reads them, and a token's page with a row the main pages lack; and writes over neither file without `--replace`. While it reads the chain, prints on stderr a line as each step starts, and one of how far a long step has come once a minute, each led by the time since the run began ([Progress](architecture.md#progress)). Saves its rows, as soon as it has them, as `rows.json` in a folder of its own in the system's temp folder, which only you can open, in the form the csv utility reads with `--rows`, and says where. When the csv utility refuses a row, writes the report, naming the row among its problems, and no csv, and prints the steps, each command complete, that write the csv from the saved rows ([Rows the Csv Utility Refuses](../summ-sweep/README.md#rows-the-csv-utility-refuses) gives them in full); a run with `--replace` that writes no csv removes the csv already at `--out`. Once the report is written, prints its warnings on stderr, each line in bold Black on Road Sign Yellow, LP Ranger's colors of a warning, when stderr is a terminal ([Colors](engineering.md#colors)): that the last day ends after the chain's newest block, up to which it swept, each problem, each error, with its transactions, and the steps after a refused row. Reads the chain's facts and the time zone from the top `config-example.json`, with your `config.json`, in the folder of your own files, laid over them, and your settings from `summ-sweep/config.json` there; each file it is given, from the folder it runs in. The example keeps the pages in `summ-sweep/input/`, the csv in `summ-sweep/output/csv/` and the report in `summ-sweep/output/json/`, folders where git keeps nothing but the folder. Exits with 0 when the report was written, and with it the csv, when there were rows, or, when the csv utility refused a row, the steps that write the csv from the saved rows; 1 when the report was not written. Installed from npm, the command `pca-summ-sweep`, typed in any folder, takes the same flags. | `npm run summ-sweep -- --wallet 0x… --start-date 2026-01-01 --end-date 2026-11-20 --summ-synced-to 2026-11-20 --summ-results summ-sweep/input/page-1.txt summ-sweep/input/page-2.txt --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/rows.csv --report summ-sweep/output/json/report.json` · installed from npm: `pca-summ-sweep --wallet 0x… --start-date 2026-01-01 --end-date 2026-11-20 --summ-synced-to 2026-11-20 --summ-results page-1.txt page-2.txt --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out rows.csv --report report.json` |
| `summ-pages` | `<files...>`, required; `--check`, `--summarize`, `--prepare-for-sweep`, at least one; `--name <name>` and `--replace`, with `--prepare-for-sweep`, which needs `--name`; `--help` | Does up to three jobs on the pages of Summ's results saved from one query, in this order: `--check` checks that they are whole, as the Summ sweep checks them; `--summarize` gives the number of rows, of the transactions on the chain they belong to and of the rows entered by hand, the earliest and latest of their times, in UTC, and the count of each tag after a row's category and of each category; `--prepare-for-sweep` copies each file, unchanged and readable by its owner alone, into `summ-sweep/input/` in the folder it runs in, which must hold that folder, as the repo's top folder does, as `summ-results-<name>-page-<n>.txt`, and lists the copies as the sweep's `--summ-results` takes them. `--name` takes letters, digits, `.`, `-` and `_`, starting with a letter or a digit. Each file is read once, for every job, and refused as the sweep refuses its pages: a copy of a set that is locked, or a file replaced while it is read. A set the check refuses is neither summed up nor copied, and a copy already there stops the copy, unless `--replace` is given, which also removes the set's copies past its last page. A run holds the set's lock while it copies: another run of the set is refused, and a set a stopped run left locked is copied again only with `--replace`; each run first removes the folders stopped runs left. Exits with 0 when every job asked for was done; 1 when one was not. Installed from npm, the command `pca-summ-pages`, typed in any folder, takes the same flags. | `npm run summ-pages -- --check --summarize --prepare-for-sweep --name my-wallet-2026 page-a.txt page-b.txt` · installed from npm: `pca-summ-pages --check page-a.txt page-b.txt` |
| `summ-link` | `--decode <link>` or `--encode <filter>`, one of the two; `--sort <order>`, `--count <rows>` and `--page <page>`, with `--encode`; `--help` | `--decode` reads a link to Summ's transactions page and prints its filter, as JSON, the time of each of its date rules, in UTC, the link's order, page size and page, and the query of Summ's connector that saves its rows for the Summ sweep, hidden rows included. `--encode` writes the link that shows a filter, given as JSON in Summ's filter language, with the order, page size and page given. A link to another page, or with no filter, or a filter that is not JSON or is no rule of Summ's filter language, is refused, as are a `--sort` that is not a word of letters and a `--count` or `--page` that is no whole number above 0. Reads the page's address from `summ-link/config-example.json`, with your `summ-link/config.json`, in the folder of your own files, laid over it. Exits with 0 when the link was read or written; 1 when it was not. Installed from npm, the command `pca-summ-link`, typed in any folder, takes the same flags. | `npm run summ-link -- --encode '{"type":"after","value":1767225600000}' --sort oldestFirst --count 250` · installed from npm: `pca-summ-link --decode '<link>'` |

---

## The Ratio Chart

One command runs the ratio chart, which charts the ratio of two tokens'
prices over time in the terminal
([The Ratio Chart](architecture.md#the-ratio-chart) says how it works).

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `ratio` | `<tokenA> <tokenB>`, required; `[interval]` or `--interval <interval>`; `--source <source>`; `--csv`, which needs `--csv-filename <file>`; `--useDexToolsOnly`; `--network <network>`, `--chain <chain>`, `--moralis-chain <chain>`, `--moralis-days <number>`, `--subscription <plan>`, `--host <url>`, `--version <version>`, `--max-candles <number>`, `--weekly-days <number>`; `--help` | Runs the ratio chart, `bin/end-user/pulse-token-ratio.js`. With a Moralis key saved, a run asks which source to read, Moralis or GeckoTerminal, unless `--source` names one. `npm run ratio -- --help` lists its options, each with its default from the shipped defaults in `chart-price-ratio/config-example.json`, with your `chart-price-ratio/config.json`, in the folder of your own files, laid over them, examples of its common uses, and its exit codes. `--csv` also writes the ratios to the CSV file `--csv-filename` names, read from the folder the chart runs in; `--csv` without it stops the run before it asks a service anything. Installed from npm, the command `pca-pulse-token-ratio`, typed in any folder, takes the same flags. | `npm run ratio -- <tokenA> <tokenB> daily` · `npm run ratio -- <tokenA> <tokenB> hourly --csv --csv-filename chart-price-ratio/output/csv/token_ratio.csv` · installed from npm: `pca-pulse-token-ratio <tokenA> <tokenB> --source moralis` |

---

## The Chain's Endpoint

One command sends one json-rpc request to the chain's rpc endpoint, of a
method that only reads, and prints the endpoint's answer
([The Rpc Call](architecture.md#the-rpc-call) says how it works).

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `rpc-call` | `<method>`, required; `[params]`; `--rpc <url>`; `--help` | The rpc call: sends `<method>`, a json-rpc method that only reads, such as `eth_getTransactionReceipt`, with `[params]`, its params as one JSON array, `[]` when left out, and prints the endpoint's answer as JSON, numbers in hex. A method that sends or signs a transaction, params that are not one JSON array, and an `--rpc` that is not an http or https url are refused before any request. Asks `pulsechain.rpcEndpoint` in the top `config-example.json`, with your `config.json`, in the folder of your own files, laid over it, unless `--rpc` names another endpoint. Exits with 0 when the answer was printed; 1 when an argument was refused, a settings file was refused, the endpoint answered with an error, or it could not be reached. Installed from npm, the command `pca-rpc-call`, typed in any folder, takes the same arguments and flags. | `npm run rpc-call -- eth_getTransactionReceipt '["<transaction-hash>"]'` · installed from npm: `pca-rpc-call eth_blockNumber` |

---

## Developer Tools

These commands check or fix the form of the code: `lint` runs the checks,
and `format` and `lint:fix` make the fixes the tools can make.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `format` | — | The write pass of Prettier over every JavaScript, Sheets script, JSON and YAML file. | `npm run format` |
| `knip:files` | — | The dead-code check: fails on any file nothing reaches. `lint` runs it. | `npm run knip:files` |
| `lint` | — | The linters ([Lint](engineering.md#lint)): ESLint; markdownlint; Prettier in check mode; actionlint, run from its official release by crypto-price-fetchers' bin `run-actionlint`, which checks the release's SHA-256; zizmor, which fails on a finding of high severity, run from its official release by crypto-price-fetchers' bin `run-zizmor`, which checks the release's SHA-256; and knip's check for files nothing uses. husky runs it before each commit. | `npm run lint` |
| `lint:fix` | — | ESLint and markdownlint with their fixes, then `format`. | `npm run lint:fix` |

---

## Test

These commands run the gates: the tests and the audits. `check`, the
full gate, must pass before a commit and a push; its row says what it
runs, and `test:lxd` runs only when asked.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `audit:actionlint` | `--help` | Runs `run-actionlint --check`, a bin of crypto-price-fetchers: downloads every archive of the release of actionlint that `lint` runs, and fails when one cannot be downloaded or its SHA-256, or its program's, differs from the one crypto-price-fetchers pins; npm audit does not cover actionlint, which is no npm package. `audit:deps` runs it. | `npm run audit:actionlint` |
| `audit:deps` | — | `npm audit`, at the `high` threshold over the packages that ship (`--omit=dev`); then `audit:actionlint` and `audit:zizmor`. | `npm run audit:deps` |
| `audit:secrets` | — | secretlint, across the repo. | `npm run audit:secrets` |
| `audit:security` | — | The security lint, `eslint-security.config.js`: the rules of eslint-plugin-security, against code open to attack, of eslint-plugin-no-secrets, against strings that look like keys, and crypto-price-fetchers' `no-secret-logging`, against printing a name that may hold a secret. | `npm run audit:security` |
| `audit:zizmor` | `--help` | Runs `run-zizmor --check`, a bin of crypto-price-fetchers: downloads every archive of the release of zizmor that `lint` runs, and fails when one cannot be downloaded or its SHA-256, or its program's, differs from the one crypto-price-fetchers pins; npm audit does not cover zizmor, which is no npm package. `audit:deps` runs it. | `npm run audit:zizmor` |
| `check` | — | The full gate: `lint`, `test:coverage`, `audit:deps` (with `audit:actionlint` and `audit:zizmor`), `audit:security` and `audit:secrets`, in that order, stopping at the first that fails. | `npm run check` |
| `format:check` | — | Prettier in check mode; fails rather than rewriting. | `npm run format:check` |
| `test` | — | The tests, on Node's test runner, with the preload `test/helpers/no-own-files-preload.js`, which gives them a folder of the user's own files of their own and hides the files a clone of an earlier version may hold ([Tests](engineering.md#tests)). [Passing Flags](#passing-flags) shows how to run the tests whose names hold some words. | `npm test` |
| `test:coverage` | — | The same tests with coverage, failing below 80% of lines covered. | `npm run test:coverage` |
| `test:lxd` | — | The system test of the package on npm, `test/system/lxd-package.test.js`, which no other command runs: in fresh Ubuntu containers of LXD, the gate in a copy of the repo, the package npm packs installed in a new project, and the version npm's registry gives installed by `npm install pulsechain-analytics`. It asks services outside the computer and takes many minutes, so it runs only when asked; where LXD cannot run a container, it says why and is skipped ([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)). | `npm run test:lxd` |

`test` and `test:coverage`, and so `check`, pass `--test-timeout=60000`
to Node's test runner ([Tests](engineering.md#tests) says what it
ends).

---

## Commands That Are Usually Not Run Alone

npm runs this command itself, before another one.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `prelint` | — | Runs before `lint`; installs the husky hooks, so the pre-commit hook is in place once `lint` or `check` has run. It is here rather than in `prepare` ([Its Fields](publish-to-npm.md#its-fields) says why). | automatic |

---

## Commands Run Without npm

These command lines run with `node`, or, for `bin/unlock-api-keys.sh`,
`source`, at a terminal, from the repo's top folder: three of the
programs in `bin/end-user/`, the migrate program and
`bin/unlock-api-keys.sh`. The other five programs in `bin/end-user/`,
the Summ sweep, the page tool, the link tool, the rpc call and the key
manager, run through the npm targets above, `summ-sweep`, `summ-pages`,
`summ-link`, `rpc-call` and `api-keys`. Of the three, the ratio chart also runs through
`ratio`; the other two have no npm target.
Each Node command line answers `--help` with its options, examples of its
common uses and its exit codes; [the README's Run](../README.md#run)
shows each at work.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `node bin/end-user/fetch-amount-of-token-transferred.js` | `<transaction> <token> <wallet>`, `--config <file>`, `--verbose`, `--help` | The Node version of the Sheets script in `src/for-google-apps/check-token-balance/`: how much of a token one PulseChain transaction sent a wallet, read from the rpc endpoint that the file `--config` names, read from the folder the command runs in, or else your `src/for-google-apps/check-token-balance/config.json`, in the folder of your own files, lays over the shipped default in `config-example.json` beside the script ([Configure](../README.md#configure)). Installed from npm, the command `pca-fetch-amount-of-token-transferred`, typed in any folder, takes the same flags. | `node bin/end-user/fetch-amount-of-token-transferred.js <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>` · installed from npm: `pca-fetch-amount-of-token-transferred <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>` |
| `node bin/end-user/check-token-balance.js` | `--address <address>`, `--block <block>` or `--date <date>`, `--time-zone <zone>` with `--date`, `--tokens <tokens>`, `--rpc <url>`, `--help` | The balance checker, whose program is in `check-token-balance/`: a wallet's balance of each token named, PLS as `Pulse_Native_Gas_Token`, at a block or at the start of a day, read in the time zone `--time-zone` names, else in your top `config.json`'s `timeZone`, else in the zone your computer is set to ([Your Time Zone](../README.md#your-time-zone)); it says the zone and when the day starts in UTC. `--rpc` defaults to `defaultRpc` in the shipped `check-token-balance/config-example.json`, with your `check-token-balance/config.json`, in the folder of your own files, laid over it. Installed from npm, the command `pca-check-token-balance`, typed in any folder, takes the same flags. | `node bin/end-user/check-token-balance.js --address <wallet> --date 2026-11-01 --tokens Pulse_Native_Gas_Token` · installed from npm: `pca-check-token-balance --address <wallet> --date 2026-11-01 --tokens Pulse_Native_Gas_Token` |
| `node bin/end-user/pulse-token-ratio.js` | `<tokenA> <tokenB> [interval]` and the options of `ratio` above | The ratio chart, whose program is in `chart-price-ratio/`, as `npm run ratio` runs it. Installed from npm, the command `pca-pulse-token-ratio`, typed in any folder, takes the same flags. | `node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --source geckoterminal` · installed from npm: `pca-pulse-token-ratio <tokenA> <tokenB> --source geckoterminal` |
| `node bin/migrate-to-config-under-home-dir.js` | `--help` | Moves each file of yours that a clone of an earlier version kept in its own folders, the `config.json` files and `api-keys.json`, to the same path in the folder of your own files, where the programs read them now, naming each; when any of them is there already, it moves none, and names each, so you keep the one you want. While the clone holds one, every program that reads them stops, but for a run that asks for its help ([Configure](../README.md#configure)). The package on npm does not ship it. Exits with 0 when the files were moved, or none was left; 1 when a file was there already, so none was moved, or a move failed. | `node bin/migrate-to-config-under-home-dir.js` |
| `source ./bin/unlock-api-keys.sh` | `--help` | Keeps the key store's password for the terminal, in `API_KEYS_PASSWORD` ([The Unlock Script](engineering.md#the-unlock-script)). Returns 0 when it keeps the password, 1 when it keeps none. `--help`, or `-h`, prints its help, asks nothing and returns 0. Installed from npm, a terminal sources the package's copy by its path. | `source ./bin/unlock-api-keys.sh` · installed from npm: `source "$(npm root --global)/pulsechain-analytics/bin/unlock-api-keys.sh"` |

---

## See Also

- [`docs/engineering.md`](engineering.md) — the gates, the tests and CI.
- [`docs/architecture.md`](architecture.md) — how the tools work.
- [`docs/publish-to-npm.md`](publish-to-npm.md) — the package on npm, the
  steps of a release, and the system test `test:lxd` runs.
- [The Eight Steps to `main`](engineering.md#the-eight-steps-to-main) —
  how a change reaches `main`: LP Ranger's merge protocol, copied with the
  changes that section names.
