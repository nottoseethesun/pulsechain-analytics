# pulsechain-analytics — Engineering Reference

The files the programs read and write, the trace queries a wallet's
history sends and how they differ from its other queries, how the Summ
sweep and the tools that give the amount a transaction sent read ERC-404
tokens, the gates every change passes, the tests,
and CI: the same gates, run by GitHub Actions
on each pull request and each push to `main`. The programs are this
repo's tools for questions about PulseChain, which
[The Tools](architecture.md#the-tools) introduces. For how the tools
work, see [`docs/architecture.md`](architecture.md); for how the ratio
chart decides its prices, see
[`docs/price-determination-rules.md`](price-determination-rules.md); for
every command, see [`docs/project-commands.md`](project-commands.md);
for the package the repo publishes on npm, the steps of a release and
the package's system test, see [`docs/publish-to-npm.md`](publish-to-npm.md).
The tools and terms this doc names without introducing them are in
[`docs/glossary.md`](glossary.md).

The repo follows the coding standards of LP Ranger: its `CLAUDE.md` and
`docs/claude/`, in
[nottoseethesun/lp-ranger](https://github.com/nottoseethesun/lp-ranger).

---

## Table of Contents

- [Quick Start](#quick-start)
- [Files on Disk](#files-on-disk)
- [The Unlock Script](#the-unlock-script)
  - [Usage](#usage)
  - [In zsh, by Hand](#in-zsh-by-hand)
- [Trace Queries](#trace-queries)
  - [What a Trace Is](#what-a-trace-is)
  - [How a Trace Differs](#how-a-trace-differs)
  - [Where the Wallet History Traces](#where-the-wallet-history-traces)
- [ERC-404 Tokens](#erc-404-tokens)
  - [What Its Contract Logs](#what-its-contract-logs)
  - [How the Wallet History Finds Them](#how-the-wallet-history-finds-them)
  - [How the Sweep Reads Them](#how-the-sweep-reads-them)
  - [How They Match Summ](#how-they-match-summ)
  - [The Amount a Transaction Sent](#the-amount-a-transaction-sent)
- [The Gate: `npm run check`](#the-gate-npm-run-check)
- [Lint](#lint)
- [Tests](#tests)
  - [How the Sheets Script Is Tested](#how-the-sheets-script-is-tested)
- [Security Audits](#security-audits)
- [Dead Code Detection](#dead-code-detection)
- [npm 12](#npm-12)
- [CI and Branch Protection](#ci-and-branch-protection)
  - [The Eight Steps to `main`](#the-eight-steps-to-main)
- [The Listening Page](#the-listening-page)
- [Colors](#colors)
- [Known Bugs](#known-bugs)

---

## Quick Start

The repo supports two major versions of Node: the newest LTS version,
today 26, and the version two majors before it, today 24. Every tool,
every test and every npm command runs on both, and CI runs the gate on
each ([CI and Branch Protection](#ci-and-branch-protection)).

A working copy needs npm 12 ([npm 12](#npm-12) says which versions of
Node it runs on), and the packages its one `package.json` lists. The
keys the ratio chart sends
are optional, and the gate and the tests need none
([Api Keys](architecture.md#api-keys)); crypto-price-fetchers' key store
keeps them. `npm ci` below installs
crypto-price-fetchers from npm, at the version
`package-lock.json` keeps
([crypto-price-fetchers](architecture.md#crypto-price-fetchers) says how
a newer one is taken). `npm run api-keys` runs the key store's manager,
and `npm run check` runs the gate below. From the repo's top folder:

```bash
npm install --global npm@12   # npm 12, over the npm Node comes with, once
npm ci
npm run api-keys     # optional: save the ratio chart's DexTools and Moralis keys, and their order of priority, once
npm run check        # the gate
```

---

## Files on Disk

The programs and their tests read and write these files. Git keeps only
the ones that hold no key and none of the owner's own settings. The
owner's settings and keys, the `config.json` files and `api-keys.json`,
with the file it is written through, are in the folder of the user's own
files, `pulsechain-analytics/` in `~/.config` or in the folder
`XDG_CONFIG_HOME` names (`lib/own-folder.js`), at the path the table
gives; a clone of an earlier version kept them at that path in its own
folders, where git ignores them
([Files Left in a Clone](architecture.md#files-left-in-a-clone)).

| File | In git | What it holds |
| ---- | ------ | ------------- |
| `config.json` | no | The owner's own settings laid over the shipped ones in the top `config-example.json`, which git keeps: the services whose keys the programs send, under `apiKeys`, the time zone the Summ sweep and the balance checker read their days in, under `timeZone`, which the shipped defaults hold as null, for the platform's own ([The Time Zone of the Days](architecture.md#the-time-zone-of-the-days)), and the chain's facts, under `pulsechain`, each fact laid one by one. No key. `PROJECT_CONFIG_FILE_PATH` names another, as the tests of the module of the amount a transaction sent do. |
| `summ-sweep/config.json` | no | The owner's settings for the Summ sweep: the path of the owner's Summ template, the owner's own wallets with their names, the owner's spam and income tokens, and each token's symbols in Summ and in a csv. `summ-sweep/config-example.json`, in the repo, shows the shape, with made-up addresses. |
| `summ-sweep/farms-and-staking-pools.json` | no | The object of farms and staking pools, which Claude builds from the owner's log journal and the sweep reads from the file `--farms-and-staking-pools` names: the booking, `income` or `createdProperty`, of what each call of a staking pool, a farm or a mint pays the wallet, by contract, then by selector ([V2 Pools, Farms and Yields](architecture.md#v2-pools-farms-and-yields)). `summ-sweep/farms-and-staking-pools-example.json`, in the repo, shows the shape, with a made-up contract. |
| `api-keys.json` | no | The keys, each encrypted with the owner's password, and the services' order of priority, in plain text, under `priority`. `api-keys.json.tmp` is the file it is written through. The environment variable `API_KEYS_FILE_PATH` names another in its place, as the tests do. |
| `chart-price-ratio/config.json` | no | The owner's settings of the ratio chart, laid over its shipped defaults in `chart-price-ratio/config-example.json`, when the file is there ([Configuration](../chart-price-ratio/README.md#configuration)). No key. |
| `chart-price-ratio/config-example.json` | yes | The ratio chart's shipped defaults: every setting it reads. |
| `check-token-balance/config.json` | no | The owner's settings of the balance checker, laid over its shipped defaults in `check-token-balance/config-example.json`, when the file is there: the rpc endpoint it reads balances from. |
| `check-token-balance/config-example.json` | yes | The balance checker's shipped defaults: its rpc endpoint. |
| `summ-link/config.json` | no | The owner's address of Summ's transactions page for the link tool, laid over its shipped default in `summ-link/config-example.json`, when the file is there. |
| `summ-link/config-example.json` | yes | The link tool's shipped defaults: the address of Summ's transactions page. |
| `src/for-google-apps/check-token-balance/config.json` | no | The owner's rpc endpoint for the Sheets script's Node version, `config.rpcUrl`, laid over its shipped default in `src/for-google-apps/check-token-balance/config-example.json`, when the file is there. |
| `src/for-google-apps/check-token-balance/config-example.json` | yes | The Node version's shipped default: its rpc endpoint. |
| `assets/readme-banner-caption/`, five JSON files | yes | The files of the caption of the README's banner in Quenya, which no program here reads and the tests do ([The Listening Page](#the-listening-page)). |
| `pages-site/`, two files | yes | The repo's site on GitHub Pages: the page that plays the caption's reading, and the reading ([The Listening Page](#the-listening-page)). |

[Settings Files](architecture.md#settings-files) names the JSON Schema
each settings file is checked against, and what each
`config-example.json` holds.

A tool's `input/` folder holds the owner's files it reads, and its
`output/` folder the files it writes as its final output, in
`output/csv/` and `output/json/`. Intermediate output, a file one tool
writes for another to read in, goes in the folder the other reads, as
the copies of saved pages that
[the page tool](architecture.md#the-saved-pages-of-summs-results) makes
go in `summ-sweep/input/`, where the Summ sweep reads them. Each folder
holds a `.gitignore` of its own, which git keeps there and nothing else:
its rules ignore every other file in the folder, at any depth. An
`output/` folder's takes its folders back (`!*/`), so each kind's
folder, such as `output/csv/`, is kept by a `.gitignore` of its own.
The one file a tool writes where no option names it is the Summ sweep's
saved rows, `rows.json`, in a folder of its own in the system's temp
folder, by the owner's decision of 2026-12-29
([What the Sweep Writes](architecture.md#what-the-sweep-writes)): never
in the repo's folders, nor in the package's, which npm empties at an
update. The Summ sweep's local cache, a folder of json files of the
chain's final blocks, each name led by the chain's id, is written only
in the folder `--cache` names, in the examples
`~/.cache/pulsechain-analytics/summ-sweep`, outside the repo, since its
files hold the wallets' history
([A Wallet's History](architecture.md#a-wallets-history)).
[Where Its Files Are](../summ-sweep/README.md#where-its-files-are) lists
every file the sweep reads or writes, with the option that names it.
npm reads a folder's own `.gitignore`, though not the repo's top one,
for the files of a folder `package.json`'s `files` names, so none of the
owner's files could ship, were such a folder named there. The format
check and the secret scan pass over the folders too:

| Folder | What it holds |
| ------ | ------------- |
| `chart-price-ratio/output/csv/` | The ratio chart's CSV, `token_ratio.csv`, at the path `--csv-filename` names in the examples. |
| `summ-sweep/input/` | The saved pages of Summ's results, and the owner's Summ template, in the examples, and the copies of the pages `npm run summ-pages` makes, with, while it copies a set, the set's lock, `.summ-results-<name>.<pid>.lock`, and its run's own folder, `.summ-pages-<pid>-…`. |
| `summ-sweep/output/csv/`, `summ-sweep/output/json/` | The Summ sweep's csv and report, in the examples. |

[What the Sweep Writes](architecture.md#what-the-sweep-writes) says how
the Summ sweep writes its csv and its report.

---

## The Unlock Script

`bin/unlock-api-keys.sh` asks for the key store's password once, showing
nothing of what is typed, checks that it opens the keys saved, and keeps
it for the terminal in the environment variable `API_KEYS_PASSWORD`, so
the tools, such as the
ratio chart with its Moralis and DexTools keys, open their keys without
asking. It runs in bash or zsh, and with
`source`, since a script run as a program cannot set anything in the
terminal that started it; no program runs it. It is a copy of
crypto-price-fetchers' script, which `test/api-keys.test.js` holds it
to, so a change to it is made there. It finds the repo's top folder, or
that of the package installed from npm, as the one above its own, and runs the key
manager there, at `bin/end-user/manage-api-keys.js`. Its help, which `--help` or `-h`
prints, is written in the script, and a reader of the help that stops
reading ends it quietly. A sourced script sees its caller's arguments,
so it ignores any argument but those two. From the repo's top folder:

```bash
source ./bin/unlock-api-keys.sh
```

### Usage

From any other folder, by the script's path:

```bash
source /path/to/pulsechain-analytics/bin/unlock-api-keys.sh
```

Where the package is installed with `npm install --global`, the script
is in the package's folder, in the folder of installed packages that
`npm root --global` prints, and works from any folder:

```bash
source "$(npm root --global)/pulsechain-analytics/bin/unlock-api-keys.sh"
```

The password kept, then the ratio chart run from Moralis, which opens
the Moralis key without asking for the password:

```bash
source ./bin/unlock-api-keys.sh
node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27 --source moralis
```

Installed from npm, the same:

```bash
source "$(npm root --global)/pulsechain-analytics/bin/unlock-api-keys.sh"
pca-pulse-token-ratio 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27 --source moralis
```

Closing the terminal forgets the password, as does
`unset API_KEYS_PASSWORD`.

### In zsh, by Hand

The script finds the repo's folder by a different line in bash and in
zsh. crypto-price-fetchers' tests source its copy in bash, and, run by
hand, in zsh ([In zsh, by Hand](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/engineering.md#in-zsh-by-hand), in its
`docs/engineering.md`, says how), in the same place beside its key
manager as here; the tests here run only the script's help, in bash: the
automated tests rely on Node and on programs every computer they run on
has, bash, git and the programs a shell script calls, such as cat,
and zsh is not on every such computer (Ubuntu, for example, does not
install it), so, by the owner's rule, its steps are run by hand. To
check this copy in zsh, on a computer with zsh, such as a Mac, start zsh,
and from the repo's top folder:

1. Run `source ./bin/unlock-api-keys.sh --help`. It prints its help, and
   asks nothing.
2. Run `zsh ./bin/unlock-api-keys.sh`, which runs it as a program. It
   says "Run it with source, so it can keep the password in this
   terminal:", and `echo $?` prints 1.
3. Run `cd ~`, then source the script by its whole path, as
   `source /path/to/pulsechain-analytics/bin/unlock-api-keys.sh`. Its
   question names the folder the repo is in, as "Password for the api
   keys of pulsechain-analytics:", which shows that zsh's line found the
   folder. Press Enter alone: it says "No password was typed, so none is
   kept.", and `echo $?` prints 1.
4. Source it again, and type the password of the keys `npm run api-keys`
   saved, which shows nothing typed. It says "API_KEYS_PASSWORD is set
   for this terminal.", and `echo $?` prints 0; a wrong password gives
   "The password is not kept." and 1. With no key saved yet, any password
   is kept, after a line that says no key is saved. Run
   `unset API_KEYS_PASSWORD` to forget it.

---

## Trace Queries

The wallet history (`wallet-history/`, described in
[A Wallet's History](architecture.md#a-wallets-history)) reads what a
wallet moved from the chain alone, by asking an rpc endpoint questions
through PulseChain's json-rpc api. Most of those questions are lookups.
The two trace methods, `trace_transaction` and `trace_block`, work
another way, and an endpoint can treat them apart from the rest.

### What a Trace Is

A lookup reads what the chain keeps: `eth_getBalance` reads an account's
balance at a block, `eth_getLogs` the logs that contracts emitted,
`eth_getTransactionReceipt` a transaction's receipt, with its status, its
gas and its logs, and `eth_getBlockByNumber` a block, with its
transactions and its validator withdrawals. The chain keeps no trace. To
answer `trace_transaction`, the endpoint runs the transaction again, on
the state the chain had just before it, and records each call the
transaction made; to answer `trace_block`, it does so for every
transaction of the block.

Each entry of a trace is one call, with these fields:

- `type`: `call`; `create`, for a contract made; `suicide`, for a
  contract destroyed; or another kind, which the history does not read.
- `action`: who called whom, and the PLS sent, as `value`, in hex. A
  `call`'s kind is its `callType`, and only the kind `call` sends PLS:
  `delegatecall` and `staticcall` send none. A destroyed contract's
  `balance` goes to its `refundAddress`.
- `result`, such as the address of a contract made.
- `traceAddress`, the call's place in the tree of calls: `[]` for the
  transaction's own call, `[0]` for the first call that one made, `[0, 2]`
  for the third call that one made, and so on.
- `error`, when the call failed.
- `transactionHash`, in an answer to `trace_block`: the transaction the
  entry belongs to.

### How a Trace Differs

A trace shows what no lookup does, the PLS that calls inside a
transaction moved, but fewer endpoints answer one, and an endpoint can
limit traces apart from its other requests.

- **What it shows.** PLS moves without a log: a
  contract that sends PLS emits no Transfer event, as a token's contract
  does, and a receipt names none of the PLS its transaction's calls moved.
  So lookups show how much a balance changed, but only a trace shows which
  call paid the wallet, and from whom. A failed call moved nothing, nor
  did any call under it, so the history leaves out each entry with an
  `error` and every entry under it; and a transaction that reverted moved
  nothing but its gas.
- **What the endpoint needs.** The trace methods are not part of
  Ethereum's standard json-rpc api: an endpoint answers them only when its
  node program offers them, as rpc.pulsechain.com does. Running an old
  transaction again needs the state from
  just before it, so tracing it needs an endpoint that keeps past state,
  as a balance at an old block does.
- **How an endpoint limits it.** An endpoint can limit trace requests
  apart from its other requests. rpc.pulsechain.com answers the history's
  other requests at its shared spacing, 222 ms in the Summ sweep, as the
  top `config-example.json` ships `pulsechain.requestSpacingMs`
  ([A Wallet's History](architecture.md#a-wallets-history)), but refuses
  trace requests sent that close together, with http status 429 and
  json-rpc error -32005, "rate limit exceeded for trace and debug
  methods". A json-rpc batch of traces is refused the same way, so each
  trace goes as a request of its own.

### Where the Wallet History Traces

Only two functions of the wallet history send traces, so only they need
an endpoint that offers the trace methods; every other request the
history makes is a lookup.

- `ownCoinFlows` (`wallet-history/coin-flows.js`) traces each transaction
  the wallet sent, with `trace_transaction`, as the Summ sweep asks
  through `cachedCoinFlows` (`wallet-history/cached-reads.js`), which
  traces only the transactions its local cache lacks.
- `walletCoinInflows` (`wallet-history/coin-inflows.js`) traces each
  block whose change in the wallet's balance the transactions the wallet
  sent do not explain, with `trace_block`. Validator withdrawals and the
  tips a block's fee recipient earns are not calls, so no trace shows
  them: `walletCoinInflows` reads those from the block and its receipts.
- Both send their traces through the trace lane
  (`wallet-history/trace-lane.js`), which paces them on their own.
  [A Wallet's History](architecture.md#a-wallets-history) says what each
  trace finds, and how the lane paces them.

---

## ERC-404 Tokens

An ERC-404 token is an ERC-20 that also gives a wallet an NFT for each
whole token it holds ([the glossary](glossary.md#terms-of-pulsechain)).
Each move of such a token is logged as an ERC-20 amount, beside any NFTs
it moves, so the owner's rule of 2026-12-30 has the Summ sweep read the
token by its amounts and leave its NFTs out. This section gives what
the token's contract logs, how the wallet history finds those logs, how
the sweep tells the token's NFTs apart from the moves it reads, how the
token's legs match Summ's, and how the tools that give the amount a
transaction sent read it.

### What Its Contract Logs

One move of an ERC-404 token can log events of two kinds, in the one
transaction:

- **The amount**, in the shape of an ERC-20's Transfer: three topics,
  the event's own and the addresses of the sender and the receiver, and
  the amount, in the token's smallest units, as one 32-byte word of data.
  The event is either Transfer itself or ERC20Transfer, an event of the
  same shape under another name, whose topic is
  `0xe59fdd36d0d223c0c7d996db7ad796880f45e1936cb0bb7ac102e7082e031487`,
  the keccak-256 hash of `ERC20Transfer(address,address,uint256)`.
  ERC-404 is no standard Ethereum adopted, so each contract's own code
  decides which of the two it logs.
- **Each NFT that moves**, in the shape of an ERC-721's Transfer: a
  fourth topic, the NFT's id, and no data. The wallet gets an NFT, or
  loses one, each time its balance passes a whole number of tokens, up
  or down.

The token's contract answers `decimals()`, as an ERC-20's does and an
ERC-721's does not. The NFTs' Transfers come from the token's contract
in some designs, and from a second contract that keeps the NFTs in
others; the sweep leaves out only those the token's contract logs
([How the Sweep Reads Them](#how-the-sweep-reads-them)).

An example, with made-up figures: a wallet that holds no FUR, an ERC-404
token of eight decimals, buys 4.5 FUR. The FUR contract logs one move of
450,000,000 of its smallest units to the wallet, and four NFT Transfers
to the wallet, as its balance passes 1, 2, 3 and 4 tokens, each with an
id of its own.

### How the Wallet History Finds Them

`walletTransferLogs` (`wallet-history/transfers.js`) searches each span
of blocks with three `eth_getLogs` requests:

1. the logs whose first topic is Transfer's or ERC20Transfer's, and
   whose second topic is the wallet, as the sender;
2. the logs whose first topic is either of the two, and whose third
   topic is the wallet, as the receiver;
3. WPLS's Deposit and Withdrawal logs that name the wallet.

A filter can list several values for one topic, any of which a log
matches, so the search takes ERC20Transfers in the same requests as
Transfers: a span takes three requests whether or not it holds an
ERC-404 token. An
ERC-404 token's NFT Transfers name the wallet too, as sender or
receiver, so the answers hold them beside the token's amounts.

### How the Sweep Reads Them

`tokenLegs` (`summ-sweep/legs.js`) reads the wallet's legs from those
logs, and `oddTransferLogs`, in the same file, lists for the report each
log of a move it reads no leg from. A log of a move, a Transfer or an
ERC20Transfer, is read by its shape:

- **A move in an ERC-20's shape**, three topics and one 32-byte word of
  data, is a leg of its amount, read with its contract's decimals.
- **A Transfer of four topics, whose contract gives no decimals**, is an
  NFT's leg of 1.
- **A Transfer of four topics, whose contract gives decimals**, is an
  ERC-404 token's NFT when that contract logged a move of the wallet's in
  an ERC-20's shape in the same transaction. It gives no leg, and the
  report lists nothing of it, since the move beside it holds the amount.
- **Any other log of a move** gives no leg, and the report lists it among
  its problems, under its transaction's hash: a Transfer of four topics
  whose contract gives decimals, with no such move beside it, which may
  be an ERC-20 that puts its amount in a topic, and a Transfer or an
  ERC20Transfer of any other shape, as a contract that follows no
  standard can log. The run prints each as a warning, such as:

  ```text
  Warning: <hash>: a Transfer log of <contract> has 4 topics, as an NFT's Transfer has, but its contract gives decimals, which ERC-721 defines none of, and logged no ERC-20 move of the wallet's in its transaction, as an ERC-404 token's does: it may be an ERC-20 that puts its amount in a topic, so the sweep reads no leg from it
  ```

The sweep ties an NFT to its token only when one contract logged both.
A design whose NFTs a second contract logs gets no such tie: the sweep
reads that contract's four-topic Transfers by the rules above, each as
an NFT's leg of 1 when the contract gives no decimals.
[Legs and the Match](architecture.md#legs-and-the-match) gives the rest
of the rules of legs.

The sweep's two other reads of a token's moves take them by the same
test of an ERC-20's shape, `isErc20Move` (`wallet-history/transfers.js`),
and skip any other log of a move:

- the count of what the owner's wallets put into a contract, which
  decides how much of a yield from it hands back what they put in
  (`contractTransfers`, `wallet-history/contract-history.js`;
  [V2 Pools, Farms and Yields](architecture.md#v2-pools-farms-and-yields));
- the tokens a V2 pool paid a router, which passes them on to the wallet
  (`tokensSent`, `summ-sweep/pool-events.js`).

### How They Match Summ

The token's legs match Summ's legs by their amounts, as any token's do
([Legs and the Match](architecture.md#legs-and-the-match)). Summ's pages
can print an id after an ERC-404 token's symbol, as after an NFT's, such
as `4.5 FUR #1`: the sweep reads the symbol without the id, and compares
the amount, 4.5 FUR, with the chain's. When Summ's leg holds another
amount, such as 4, the count of the NFTs that moved, the two do not
match: the chain's leg is one Summ lacks, which the sweep books by the
rules of [Rows for What Summ Lacks](architecture.md#rows-for-what-summ-lacks),
and the report lists Summ's leg among those no chain leg matched
(`summUnmatched`).

### The Amount a Transaction Sent

`fetch-amount-of-token-transferred.js` and its Sheets script,
`fetch-amount-of-token-transferred.gs`, give the amount of a token one
transaction sent a wallet
([The Amount a Transaction Sent](architecture.md#the-amount-a-transaction-sent)).
Each adds up the token's moves to the wallet in Transfer and
ERC20Transfer events alike, each of three topics (`sumTransfersTo`), so
an ERC-404 token's amount is counted whichever of the two its contract
logs. Neither counts a Transfer of four topics, so the token's NFTs add
nothing to the amount.

---

## The Gate: `npm run check`

`npm run check` runs every gate, in order, and stops at the first that
fails: the lint, the tests with coverage, then the five security audits. It
must pass before every commit and push, and CI runs it on both supported
versions of Node ([CI and Branch Protection](#ci-and-branch-protection)).

---

## Lint

The lint checks each file's form before any test runs: the rules the code
follows, its formatting, the workflows, and files nothing uses.
`npm run lint` runs six tools: four npm packages, and actionlint and
zizmor, programs their authors publish for each system, which the
table's fourth and fifth rows explain:

| Tool | Configured in | What it does, and what it holds the repo to |
| ---- | ------------- | ------------------------------------------- |
| ESLint | `eslint.config.js` | Checks JavaScript against rules: LP Ranger's, with no warning allowed: cyclomatic complexity ≤ 17, ≤ 500 lines of code a file (blank lines and comments not counted), lines ≤ 80 characters but strings, template literals, regular expressions, urls and comments, `===`, no unused name, no `var`, `const` where nothing is reassigned, no `Math.random`, no comment that tells Prettier, the formatter in the row below, to skip code, and every import resolved. It reads the Sheets scripts too, as the paragraph below the table says. And `no-or-default`, crypto-price-fetchers' rule against `a \|\| b` whose value is kept, as a default is, when `b` is no boolean: `\|\|` takes its fallback for every falsy value, so a default is written with `??` or an explicit check. |
| markdownlint | `.markdownlint-cli2.jsonc` | Checks the form of Markdown files, with LP Ranger's settings, over every Markdown file. |
| Prettier | `.prettierrc`, `.prettierignore` | Formats code; in check mode, it fails when its formatting would change any JavaScript, Sheets script, JSON or YAML file. |
| actionlint | crypto-price-fetchers' `actionlint/release.js` | Checks the GitHub Actions workflow files, in `.github/workflows/`, for mistakes in their syntax, their expressions and the shell scripts their steps run. The lint runs the official release of actionlint through `run-actionlint`, a bin of crypto-price-fetchers: the first run downloads the archive for its system, refuses it unless its SHA-256 is the one crypto-price-fetchers pins, and keeps the program in `node_modules/.cache/actionlint/`, which later runs use. |
| zizmor | crypto-price-fetchers' `zizmor/release.js` | Checks the GitHub Actions workflows, and any action the repo defines, for security problems, and fails on a finding of high severity, such as an action named by a tag, which its owner can move to other code, rather than by a commit. The lint runs the official release of zizmor through `run-zizmor`, a bin of crypto-price-fetchers, on the repo's top folder with `--min-severity high`: the first run downloads the archive for its system, refuses it unless its SHA-256 is the one crypto-price-fetchers pins, and keeps the program in `node_modules/.cache/zizmor/`, which later runs use. zizmor runs with `--offline`, so it asks GitHub nothing. |
| knip | `knip.json` | Finds files outside `test/` that nothing imports or runs, and fails on any. See [Dead Code Detection](#dead-code-detection). |

The Sheets scripts are plain scripts, not modules: Apps Script loads them
without imports, with its services as globals. ESLint reads them the same
way. `wrapper.gs` calls the deployed library by the name Apps Script gives
it, which no import declares, so a `/* global */` comment declares it.

husky runs
`npm run lint` before each commit (`.husky/pre-commit`); this repo's `prelint` script installs the
hook each time `npm run lint` runs, so it is in place once `npm run lint`
or `npm run check` has run. It is in `prelint` rather than in `prepare`
([Its Fields](publish-to-npm.md#its-fields) says why). `npm run format` or `npm run lint:fix` fixes
formatting. No rule
is ever switched off in a file, no file is left out of a lint that checks
its kind but `package-lock.json`, which npm writes and
`.prettierignore` keeps from Prettier's check, and a file over 500 lines
is split, not excused.

---

## Tests

The tests are in `test/`, on Node's test runner. They run the tools against
stand-ins for PulseChain, GeckoTerminal, Moralis and DexTools, so they ask
nothing outside the computer. They never read the
owner's key file or password. `npm test` and `npm run test:coverage`
load `test/helpers/no-own-files-preload.js` first (`--import`), which
names, in `XDG_CONFIG_HOME`, a folder of the user's own files that is
never written, and hides each file of the user's that a clone of an
earlier version kept, through crypto-price-fetchers' preload
`CLONE_FILES_HIDDEN_PRELOAD`, which it adds to `NODE_OPTIONS`, and the
variable `CLONE_FILES_HIDDEN`, which `cloneFilesHidden` makes from
`CLONE_FILES`, so every program a test
starts runs as in a clone that holds none, with no settings of the
user's own
([Files Left in a Clone](architecture.md#files-left-in-a-clone)). The one test that asks services outside
the computer, `lxd-package.test.js`, the system test of the package on
npm, is in `test/system/`, which the pattern `npm test` and
`npm run test:coverage` run, `test/*.test.js`, leaves out
([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)
says when it runs).

| Test | What it covers |
| ---- | -------------- |
| `fetch-amount-of-token-transferred.test.js` | The module on ethers, against a stand-in chain, on the cases `transfer-cases.js` holds both copies to, a token or wallet that is not an address, one written with spaces around it or in a mixed case that is not its checksum, a transaction hash with spaces around it, a token of more than 80 decimals, and a move of the token logged as an ERC20Transfer, as an ERC-404 token can, with an NFT's Transfer beside it, among them; the endpoint asked, the one given, or else the one the repo's top settings name, read from the file the environment variable `PROJECT_CONFIG_FILE_PATH` names, which for every test is a file of its own, so none reads the owner's `config.json`; the chain's id read from those settings on each call, so a chain id they refuse stops even a call given an endpoint; and the provider closed after a read that fails, so the program that imported the module ends. |
| `fetch-amount-of-token-transferred-gs.test.js` | The Sheets script, run unchanged under Node, on the same cases; and `wrapper.gs`, against a stand-in of the deployed library, giving its amount and letting its error through. |
| `fetch-amount-of-token-transferred-node-version.test.js` | The Sheets script's Node version, its command line included; its schema of the script's config object held to the script by crypto-price-fetchers' `configSchemaProblems`, and a `config.json` it refuses. |
| `format-balance.test.js` | How the balance checker writes a balance, for a token of any decimals from 0 to 255. |
| `check-token-balance.test.js` | The balance checker: its command line, each option checked as it is parsed, a date kept as the day typed and a time zone spelled as crypto-price-fetchers' list spells it, and a mistake refused, naming its option, before the chain is asked anything, a time zone that is not named in full and `--time-zone` with `--block` among them; its help, naming beside `--time-zone` the zone `--date` is read in when it is not typed: the top `config.json`'s `timeZone`, else the zone the platform is set to, else none, and unknown when the top settings are refused; and the real program, run against a stand-in PulseChain endpoint served on the computer, with an empty `config.json` of the test's own in place of the owner's, on a platform set to UTC unless a test sets another zone: each balance read once at the block given, or at the last block made before the start of the date given, even when the day's first block is nearer that start, the date read in `--time-zone`, else in the top `config.json`'s `timeZone`, else in the zone the platform is set to, the run saying the zone and when the day starts in UTC, then written with commas and plain; a run that needs the platform's zone, on a platform set to none named in full, and a `timeZone` that is no zone named in full, each refused, naming what to fix, before the chain is asked anything; a run at a block, which reads no top `config.json`; and a failed read's exit code. |
| `check-token-balance-settings.test.js` | The balance checker's settings (`check-token-balance/settings.js`): the committed `config-example.json` read as the shipped defaults, and shipped defaults that leave the endpoint out refused, naming it; a `config.json`'s endpoint taken in place of the shipped one, the shipped endpoint for a file that names none and, with a notice, for no file, a key no setting has and an endpoint that is no url refused, listing every problem; and the checker's start file, run with a folder of the user's own files of the test's own and, through crypto-price-fetchers' preload of stand-in settings, a `config-example.json` that names an endpoint of the test's own: a `config.json` there that is not JSON or names no url stopping it with exit code 1, naming the file or the setting, after naming a mistake in an option first, and the `config.json` there read, not the one of the folder it runs in; its help showing the shipped endpoint when `config.json` is refused or missing; and every run, `--help` among them, stopped when `config-example.json` leaves the endpoint out. |
| `ratio-command.test.js` | The ratio chart's command line as it takes its settings, parsed in the test's thread: `--csv-filename`, which has no default and which `--csv` needs, taken as it is typed, and `csvFilename` in `config.json` refused as no setting; the committed `config-example.json` read as the shipped defaults, and shipped defaults that leave a setting out, one of a group's among them, refused; `config.json` laid over them, a group's settings one by one, and a missing one read as none; the settings, with a `config.json` it accepts laid over them, taken as the options' defaults by the command `ratioCommandFrom` builds, a `maxCandles` of 0 and several problems at once, nested settings among them, refused, `--source` refused beside a `useDexToolsOnly` the file sets, as beside a typed one, an empty value refused for each option that takes text, and the command `ratioCommandFrom` builds when `config.json` is refused: its help, with the shipped defaults it is handed, a run stopped on the settings' problems, and a mistake in the arguments named first. |
| `pulse-token-ratio.test.js` | The ratio chart, run as its owner runs it, reading GeckoTerminal's candles, against a stand-in GeckoTerminal, which lists candles newest first and makes none for a day in which nothing traded, as GeckoTerminal does, and a stand-in DexTools, with the DexTools key from a key file of the test's own: its prices, read oldest first, its recent and current ratios, its weekly points, its pairing of the two tokens' prices by time, a token's own prices when it is its pool's quote token, its fallback, its command line, its default interval, its exit codes, a CSV file in a folder that does not exist refused before any service is asked, and one already there that cannot be written over, such as a read-only one, skipped when run as root, who can write a read-only file, `--csv` without `--csv-filename` stopped before any service is asked, a single point printed with no chart, a series of few points drawn with each point widened, and the most points a weekly chart from GeckoTerminal can have, which a weekly run says; and the two test files of the ratio chart passing when a test-name pattern selects none of their tests, and leaving none of their stand-in keys in the temp folder. |
| `ratio-series-and-output.test.js` | The rows' dates, with the hour in an hourly run, and their prices and ratios, a value below a millionth in exponent form rather than as 0 (`ratioRows`, in `chart-price-ratio/ratio-series.js`); and the chart's y-axis (`printRatios`, in `chart-price-ratio/ratio-output.js`): in one column on every row, a series whose ratios are all the same labelled with the ratio, and each row's label its own when the range is under 0.00001. |
| `refused-settings.test.js` | The ratio chart and the balance checker, run whole with a refused settings file handed to them by crypto-price-fetchers' preload of stand-in settings, and the top `config.json` handed to them empty: with a refused `config.json`, each answers `--help` with its help, its defaults the shipped ones, read from a `config-example.json` handed to it with a value of the test's own, and stops any other run, with exit code 1, on the file's problems, and the balance checker names a missing `--block` or `--date` first; with refused shipped defaults, the ratio chart stops every run, `--help` among them. |
| `pulse-token-ratio-moralis.test.js` | The ratio chart reading Moralis's candles, against a stand-in Moralis, GeckoTerminal and DexTools, with the Moralis and DexTools keys from key files of the test's own: the deepest active pair that lists each token first, the two years of daily candles it reads unless `--moralis-days` names another span, its hourly and weekly charts, its fallback to DexTools when Moralis's candles price another token or when no pair lists a token first, and its stop in that case when no DexTools key is saved; and the choice of the source (`ratio-source.js`): the question asked when a Moralis key is saved, Enter taking Moralis, an answer asked again, `--source` in its place, a requested source of null taken as none, the stop with no terminal to ask at, which a run in [DexTools-only mode](price-determination-rules.md#which-source-a-run-reads) does not make, reading DexTools alone though a Moralis key is saved, and `--source` refused with `--useDexToolsOnly` or with no Moralis key saved; and the question answered at a stand-in terminal: Enter taking Moralis, then the password, which the output never shows, each prompt reading in raw mode and leaving it, and 2 taking GeckoTerminal, opening no key. |
| `command-line-help.test.js` | Every command line's help, `--help` and `-h`, and its help into a pipe closed before it is written, which must end with exit code 0 and nothing on stderr, the ratio chart and the balance checker reading an empty `config.json` of the test's own in place of the owner's: the Summ sweep's, the page tool's, the link tool's, the ratio chart's, the balance checker's, the Sheets script's Node version's, the rpc call's and the key manager's, each run through its file in `bin/end-user/`, the migrate program's, `bin/unlock-api-keys.sh`'s, run with bash, and those of the bins of crypto-price-fetchers the npm targets run, `run-actionlint` and `run-zizmor`, each with its options, examples and exit codes, by crypto-price-fetchers' checks (`crypto-price-fetchers/lib/command-line-help`); and that its list holds every command line the repo runs, every bin of crypto-price-fetchers among them; and the help of each command the package gives, run from the clone, naming the command and the clone's form it is typed in place of. |
| `api-keys.test.js` | The keys `config-example.json` lists, read with no `config.json` of the owner's, and with a `config.json` that also names the time zone, `timeZone`, a key the top `config-example.json` holds, while a key it does not hold is refused, the key manager, which saves the api keys and lists them, numbered in their order of priority, and saves that order, and the copy of `bin/unlock-api-keys.sh` ([The Unlock Script](#the-unlock-script)). |
| `files-left-in-clone.test.js` | The files of the user's that a clone of an earlier version kept ([Files Left in a Clone](architecture.md#files-left-in-a-clone)): each program that reads one stopped with exit code 1 while the clone holds it, naming the file and the migrate program, and answering `--help`; the message naming every file the clone holds; the page tool, which reads none, not stopped; the migrate program, run from a copy of its files in a temp folder, moving each file to the same path in a folder of the user's own files of the test's own, keeping its mode, a second run finding none left, and moving none, naming each, when a file is there already; and each file of the list one git ignores at its place in the clone. |
| `repo-checks.test.js` | The repo's tracked files, by crypto-price-fetchers' checks (`crypto-price-fetchers/lib/repo-checks`): every EVM address in EIP-55's form, every npm target named in `docs/project-commands.md`, every test file and helper named in this doc, every link in a doc pointing at a file, folder or heading the repo keeps, and every path in a code span that starts at the doc's own folder, at a file or folder it keeps, no committed `config.json`, a `config-example.json` beside every one the `.gitignore` names, and no `config-example.json` the ignore rules match; that git ignores the owner's files in the tools' `input/` and `output/` folders, at any depth, each by a `.gitignore` of the folder's own and not the repo's top one (`ignoredBy`), but those `.gitignore` files; and the README within the 65,536 characters npm's registry keeps of it, so the package's page on npm shows the whole of it. |
| `dependencies.test.js` | The packages installed from one `package.json` and its lockfile, at the repo's top, and no other `package.json` or lockfile git keeps; crypto-price-fetchers installed from npm by a caret range from 2.6.1, the lockfile installing a version that range takes; every dependency in `package.json`, and every package the lockfile holds, from npm's registry, none from git or a url; no package with an install script, and no `allowScripts`; the oldest supported major of Node named alike as a minimum in `package.json`'s `engines`, in the lockfile's root entry and in the `@requires` line of `fetch-amount-of-token-transferred.js`; and the repo's licence, the Apache License, version 2.0, named alike in `package.json`, the lockfile's root entry, the README and `LICENSE`. |
| `npm-package.test.js` | The package on npm ([The Package](publish-to-npm.md#the-package)): its name, the repo's, and its repository on GitHub, no `private`, no `main`, and no script npm runs as it installs or packs it, husky's hook installed by `prelint`; its commands, one for each program of `bin/end-user/`, named `pca-` and the start file's name but the key manager, `pca-api-keys`, which `lib/key-manager-command.js` names, each start file opening with the shebang; its exports, the amount a transaction sent and each module of a wallet's history, by its path, and the rpc call, by its folder's name, each imported by the package's own name as the repo's own module; the files `npm pack --dry-run` lists, exactly the start files and those modules, every file of the repo's own they load, the files their code reads, the shipped settings, both Sheets scripts and the unlock script among them, and the docs, each a file git keeps; and the code it ships importing no package its `dependencies` do not name. |
| `run-programmatically.test.js` | The examples of [`run-programmatically.md`](run-programmatically.md), which the README's section Run Programmatically links: the install from npm first, of the package alone, one block of JavaScript for each use, importing only the subpaths the package exports and the names those modules export, and no other package but those the package depends on, which its install from npm brings; and the examples of the amount a transaction sent and of a call to the chain's endpoint, each run as pasted in a temp project whose `node_modules` links the package to the repo, against a stand-in chain served on the computer, with no settings file of the owner's to read: one prints the amount, the other the endpoint's answer, after one request. |
| `readme-banner-caption.test.js` | The README's banner and the listening page ([The Listening Page](#the-listening-page)), held to the caption's files in `assets/readme-banner-caption/`: the picture a JPEG file the repo keeps in `assets/images/`; its alt text the caption, which is the gloss's English, the words that introduce the Quenya and the gloss's Quenya; the same caption beneath the picture, in two paragraphs in italics, and then the link, in the words of the page's heading, to the repo's site on GitHub Pages; the page in `pages-site/` showing that caption, its Quenya marked as Quenya, and playing the MP3 file the folder keeps, which holds no other file; and the caption's files themselves, each sentence with its literal reading, each word of the sentences in the record of words and no other, and the names' sounds given for words of the sentences alone. |
| `terminal-colors.test.js` | The colors the command lines print in (`lib/terminal-colors.js`, [Colors](#colors)): a warning in bold Black on Road Sign Yellow, LP Ranger's colors of a warning, for a terminal, and plain for a file or a pipe; and `printWarning`, each line of a warning on a line of its own, colored apart at a terminal, an empty line plain. |
| `warnings-at-a-terminal.test.js` | Every warning the programs print, at a stand-in terminal, in LP Ranger's colors of a warning, a line at a time ([Colors](#colors)): the Summ sweep's, the range cut short, each problem and the steps after a refused row, with its summary and progress plain; the ratio chart's, no DexTools key saved, a pool with no candles and no pool found, with its errors plain; and the balance checker's notice that it has no `config.json`; and no file of the repo's code but the tests calling `console.warn`, which would print one plain. |
| `wallet-history.test.js` | The paced provider, its requests and a function it calls in its turn, the blocks of a range, the logs that name a wallet, an ERC-404 token's ERC20Transfers among them, found by the same searches, the transactions it sent, each with the selector of the function it called, their receipts and its tokens' facts, a decimals answer above 255 taken for none, a revert or an error of the EVM taken as a token's refusal, and an endpoint's error answer, its limit on a call's time among them, stopping the read, against a stand-in chain; and the progress the search of the logs tells after each span, its last block and the logs found so far. |
| `wallet-history-coin.test.js` | The PLS a wallet moved: the calls of a trace that pay it, a call under a delegatecall, as a proxy pays, among them, the flows of its own transactions, a transaction with no receipt read stopping them before its trace is asked for, and the payments from elsewhere its balance reveals, a block's trace read transaction by transaction, and a block the endpoint could not trace stopping the search, against a stand-in chain whose balances are worked out apart from the code tested; the progress each tells, how many of the wallet's transactions are traced, and the search for payments settling its spans in the order of their blocks, the payments found so far never falling; and the trace lane (`traceLane`), each trace asked for on its own, in turns its spacing apart, through the shared queue, and two traces sent at least its spacing apart when a request of the shared queue goes out just before each. |
| `wallet-history-cache.test.js` | The local cache of what a sweep reads of the chain (`wallet-history/chain-cache.js`): a value kept in a file of its folder, bigints and all, no part of a file left, a file another version of the cache wrote read as missing, values kept in memory with no folder, a name of more than small letters, digits and dashes refused, each chain's files kept apart in one folder by the chain's id that leads each name, a chain's id that is no whole number above 0 refused, and a folder that can hold it told from an empty path, a file and a path under one (`cacheFolderRefusal`); the spans of blocks it covers joined, and the parts of a range none covers; and, against a stand-in chain whose requests are counted, a wallet's transactions and their PLS read through it, those of final blocks kept and only the spans and transactions it lacks read again (`wallet-history/cached-reads.js`), and a contract's first block found by its code and kept, an address with no code refused, and its token transfers with the owner's wallets read either way, an NFT's and a stranger's left out, and read again when the wallets change (`wallet-history/contract-history.js`). |
| `rpc-call.test.js` | The rpc call (`rpc-call/call.js`), in the test's thread, against a stand-in chain served on the computer: the methods it sends, those that only read, named `eth_`, `trace_`, `net_`, `web3_`, `txpool_` or `debug_trace`, and none of the `eth_` methods that send, sign or submit, no method of another namespace and nothing that is no method's name (`readOnlyMethod`); a method and its params sent as given, `[]` when none are, and the endpoint's answer given unchanged, a null answer among them; a method that sends or signs, and params that are not an array, refused before any request; the endpoint's error thrown with the method, the error's code and its message, its data left out when the endpoint gives it as null; the endpoint a caller gives asked in place of the chain's; the chain's facts read from the shipped settings when a caller gives none; and its requests sent at least the chain's spacing apart, and its traces at least the spacing of traces apart (`chainCaller`). |
| `rpc-call-command.test.js` | The rpc call's command line, run through its start file, `bin/end-user/rpc-call.js`, in a child process, against a stand-in chain served on the computer, with a top `config.json` of the test's own in place of the owner's: the endpoint's answer printed as JSON indented by two spaces, a null answer as `null`, with exit code 0, from the endpoint `--rpc` names, else from the top settings', `[]` sent when the params are left out; the endpoint's error on stderr, with its code and message, with exit code 1; each with exit code 1 before any request, a method that sends or signs, params that are not one JSON array, an `--rpc` that is not an http or https url, and a top `config.json` its schema refuses; and an endpoint that cannot be reached, named with the method, with exit code 1. |
| `summ-sweep.test.js` | The Summ sweep's reading of Summ's saved pages, each side's value in USD and the codes of a row's warnings among it, pages that disagree on their count or total refused, and pages saved across a change that kept Summ's total taken, a row moved off both missing ([What the Sweep Reads](architecture.md#what-the-sweep-reads)), the legs of a wallet's logs, no leg from a Transfer log of another shape or a four-topic one whose contract gives decimals with no ERC-20 move of that contract in its transaction, and the match of the chain's legs with Summ's, Summ's legs of PLS kept only for the transactions named, all but the outgoing one that is the gas, the NFTs of one collection a transaction moved added up against Summ's count of them, and a later match leaving out the Summ legs an earlier one used. |
| `summ-sweep-amounts.test.js` | The amounts the Summ sweep writes and matches (`summ-sweep/amounts.js`): an amount written as decimal text, of up to 255 decimals, and its match with Summ's figure in both forms Summ prints, every digit of the amount's whole part kept in the rounding, and a figure that is neither form refused. |
| `summ-sweep-positions.test.js` | The split of withdrawals from positions into principal and fees (`splitCollects`): a pool's coins ordered by their addresses as numbers, the collects it refuses to split, one whose coins the wallet received less of than its principal or none of, the principal a Collect event leaves owed carried to the next collect whatever the wallet received, a later collect of a position owed coins when the range began reported while the range's collects have not paid out all it was owed and split once they have, a two-position collect among them, and a transaction that collects twice from one position reported, with what its first Collect paid of what the position was owed kept. |
| `summ-sweep-splits.test.js` | The liquidity events of each transaction to the position manager, read from its receipt (`liquidityRecords`): the case's records from its chain's receipts, and from a receipt a test writes the position manager's liquidity events alone, in the order of the logs, its NFT's Transfer and Approval, its other events and another contract's passed over, its address in any case; the coins paid as PLS handed back apart, with principal or without, a token coin with no principal left to the match, the fee of a coin with no symbol for the csv left to a question, and the fixes of the coins Summ holds whole: one with no principal unless Summ books it as Income, with no row for the csv, one with no fee unless Summ books it as Remove liquidity, and one with principal and fees whatever Summ calls it (`sortSplits`); one split of each of Summ's legs that holds a call's payments part deposit handed back, alone or with the call's other payments, of all it holds, a payment all of which hands back the deposits beside one of Income split too, and a problem, and no split, of Summ's leg that holds such a payment with a leg of another kind (`stakeSplits`); and the coins each position was owed when the range began, read at the block before it, an endpoint's error answer stopping the read (`owedWhenRangeBegan`). |
| `summ-sweep-run.test.js` | The whole sweep, `sweepWallet`, against a stand-in chain: a split Summ holds whole and one it holds in parts, the gaps booked, a question's amount in whole tokens, no block read for its time that the search for the wallet's transactions already read, a withdrawal paid as PLS reported, since the sweep matches PLS only in the calls the object of farms and staking pools books, a collect's coin of fees alone fixed when Summ holds it as Remove liquidity and left when Summ holds it as Income, a position's first collect in the range reported when the position was owed coins as the range began, its coins asked about rather than booked, a Transfer log of a shape no ERC-20 or NFT Transfer has reported and read as no leg, a change of balance no payment explains, and no object of farms and staking pools, or one that fails its check, refused before the chain is asked. |
| `summ-sweep-by-hand.test.js` | The rows entered by hand in Summ, which count as missing by the owner's rule of 2026-12-22: the transaction each stands for, found by its time and, among transactions of one time, by an amount it holds, or none (`rowsEnteredByHand`); the legs of that transaction booked in the csv, each row saying it replaces the row entered by hand, and the row listed, matching no leg (`sweepWallet`); and the report's list of them, with each leg's Ignore In or Ignore Out ([Legs and the Match](architecture.md#legs-and-the-match)). |
| `summ-sweep-zero-transfers.test.js` | The transfers of 0 tokens, which move nothing: no leg from a Transfer of 0, in or out, nor from a wrap or unwrap of 0 (`tokenLegs`); no row for one another wallet sent, and a Fee row of its gas for one the wallet sent itself (`sweepWallet`) ([Legs and the Match](architecture.md#legs-and-the-match)). |
| `summ-sweep-bridges.test.js` | The bridges from Ethereum ([Bridges from Ethereum](architecture.md#bridges-from-ethereum)), through the whole sweep, `sweepWallet`, against a stand-in chain with a made-up bridge whose mediator mints a token to the wallet and names it in a TokensBridged event: a token paired with Summ's Bridge row made within the window before it, neither then a gap, and the report's list of the pair; a token no Bridge row pairs with booked as Bridge In and named among the problems; a row made more than the window before the token, or after it, left unpaired and named among the problems; a row made exactly the window before paired, and two bridges of one amount of one token paired in the order they were sent; no token taken whose TokensBridged event names another wallet, which stays a question, nor one on the owner's list of spam, which is Spam; and no Bridge row taken of a transaction the wallet sent, a bridge to Ethereum. |
| `summ-sweep-command.test.js` | The sweep's command line: the csv written through crypto-price-fetchers' Summ csv utility, and the report, with addresses in EIP-55's mixed case; neither file written when one path is taken, before the chain is read, and the last run's csv removed by a run with `--replace` and no rows; a mistake in an option refused as it is parsed, before anything is read, a missing folder of `--out` or `--report`, a folder of either that takes no new file, shown with `/proc` where there is one, an `--out` or a `--report` that is a folder, a `--report` already there that cannot be written over, such as a read-only one, with `--replace`, skipped when run as root, who can write a read-only file, a missing page of `--summ-results`, and an empty `--out`, `--report` or page of `--summ-results` among them, as are an `--out` and a `--report` that name one file and an `--end-date` before `--start-date`; a `templatePath` that names no file refused before the chain is asked, writing neither file; pages that are copies of a set `npm run summ-pages` holds locked refused before the chain is asked, writing neither file; the top `config.json` laid over the shipped chain's facts fact by fact, shipped defaults that leave a fact out refused, and the chain's facts of the wrong kind, a `requestSpacingMs` Node's timers cannot keep and a `traceSpacingMs` below 0 among them, and one address written twice in different letter cases, as two keys of one object and as two items of one list, refused, every problem listed, before the chain is read; the owner's addresses taken in any letter case, a mixed case whose checksum fails among them, each put in EIP-55's case; the object of farms and staking pools taken from the file `--farms-and-staking-pools` names and from a program, a contract in any letter case and a selector in either, and a selector that is no `0x` and 8 hex digits, a booking but `income` and `createdProperty`, a contract with no calls and no object at all refused, every problem listed; the command line without `--farms-and-staking-pools`, and with a file that fails the object's check, refused before the chain is read, writing no report; the committed top `config-example.json`, `summ-sweep/config-example.json` and `summ-sweep/farms-and-staking-pools-example.json` held to their schemas; and its help, with its exit codes. |
| `summ-sweep-keep-work.test.js` | The sweep's command line keeping its work ([Rows the Utility Refuses](architecture.md#rows-the-utility-refuses)): the rows of a run saved in a temp folder of the test's, from which crypto-price-fetchers' own command writes a csv the same as the run's; given a csv utility that refuses a row, as a bug would, the report written with the refused row among its problems, no csv, exit code 0, the steps printed, and the command they give writing the csv once the utility is right; the last run's csv removed then by a run with `--replace`; a csv already at `--out` refused before the chain is read, even for a run with no rows; and the run's lines of progress on stderr ([Progress](architecture.md#progress)). |
| `summ-sweep-saved-rows.test.js` | The sweep's saved rows (`summ-sweep/saved-rows.js`): each run's rows saved in a folder of its own, which only its user can open, and read back by crypto-price-fetchers' own command, run as the steps give it, paths with quotes and spaces among them; the rows the csv utility refuses, each by its number, with the utility's reason, none when every row passes, and an error that names no row thrown again; the steps' warning and commands, word for word, and a csv written once the refused row is taken out of the saved rows. |
| `summ-sweep-progress.test.js` | The lines of the sweep's progress (`summ-sweep/progress.js`): each step's line, led by the time since the run began in hours, minutes and seconds; a search's block, its share of the range and what it found, and a count's items done, each printed only once a minute has passed since the last line, a step's among them; and `QUIET`, which prints nothing. |
| `summ-sweep-command-range.test.js` | The sweep's command line on the days it is given: a `--summ-synced-to` up to today taken as the start of its day, in UTC, and one after today refused, asking the chain nothing; a range that begins after the chain's newest block refused, writing nothing, while a range whose last day ends after that block is swept up to it, warning of it as the run ends, also when the chain makes a block while the sweep looks up its blocks; the blocks made in the first and the last second of a range taken in, and those made a second outside it left out; and the range's days read in `--time-zone`, else in the top `config.json`'s `timeZone`, else in the zone the platform is set to, the run saying the zone and the days' span in UTC, and the help naming, beside `--time-zone`, the zone a run takes when it is not typed, none on a platform set to none named in full, and unknown when the top settings are refused, a range ending at the start of the day after its last, read in its zone, so a last day of 25 hours when the clocks go back runs to its end, and a run that needs the platform's zone, on a platform set to none named in full, and a `--time-zone` or a `timeZone` that is no zone named in full, each refused, naming what to fix, before the chain is asked anything. |
| `summ-sweep-checks.test.js` | The sweep's checks of what Summ's pages print besides amounts: the rows Summ marks with a missing price, each with the amounts of a side valued at 0, or with the fee and the gas of a transaction the wallet sent when every side printed has a value (`missingPrices`); the tokens that share a symbol in the owner's `summSymbols`, the rows each token's pages hold, known by their Transaction IDs in any order, and a token that shares no symbol or a row of a token's pages the main pages lack refused (`rowsByToken`); a row Summ holds as the other token or as neither fixed, one it holds as the chain's token passed, one holding both left for `inspect_transaction`, a symbol one of whose tokens has no pages checked by symbol alone and named as a problem, and a third token the settings do not list under the symbol passed unless a page holds its row, a row of it and a listed token left for `inspect_transaction`, and named as a problem (`checkTokens`); and, through the command line, the report's lists of both, the problem of legs checked by symbol alone when `--summ-token-results` is left out, printed as a warning on stderr as the run ends, a file before a contract, a contract with no pages and a token named twice refused as the option is parsed, and a token's pages with a row the main pages lack refused before the chain is asked, writing neither file. |
| `summ-sweep-gap-rules.test.js` | The rules that book the legs Summ lacks outside a swap (a position's deposits, with the position's number and the PLS a deposit paid, NFTs the position manager mints or burns, withdrawals and fees; wraps; spam; a token the bridge from Ethereum brought the wallet, minted or handed back, that no Bridge row of Summ's pairs with, as Bridge In; the owner's wallets, a position's NFT sent to one of them among them; income tokens), the NFTs of one collection that one transaction moved, to or from one address, booked as one row of their count, or asked about in one question, while a position's NFTs stay one each, and the question for each leg no rule books, a token whose contract's symbol is blank or PLS among them, unless the owner's settings give it a symbol. |
| `summ-sweep-pools.test.js` | The sweep's V2 pools and farms ([V2 Pools, Farms and Yields](architecture.md#v2-pools-farms-and-yields)): a pool's Mint and Burn read only with its Sync, a Burn with its receiver and the tokens the pool paid it, and a farm's events only when they name the wallet and have their shape (`summ-sweep/pool-events.js`); the roles of a deposit's coins and LP token, with the PLS a router kept for the pool, of a withdrawal's, paid by the pool or through a router of a token the pool paid it, with the PLS it unwrapped, of a farm's deposit and its rewards, Income or Created Property as the object of farms and staking pools books the farm's call, the PLS the farm handed back in it booked by its leg, with no note of PLS the csv holds no row for, and noted when it has no leg, a question naming the farm and the call when it does not list the call, and of a withdrawal told from its rewards of the same token by its amount, an emergency withdrawal named; a question of each leg in from a farm when no leg holds the withdrawal's amount; no role in a transaction the wallet did not send, of a farm's events in one sent elsewhere, or of a pool with no Sync (`summ-sweep/pool-roles.js`); and the rows the gap rules make by the roles: a farm's deposit that paid rewards booked as a Staking Deposit and Income, not as a swap, a deposit's coins and LP token with the gas on the first row, and a withdrawal and rewards of one token as two rows, the rewards as Created Property. |
| `summ-sweep-yields.test.js` | The yields of staking pools, farms and mints, booked by the object of farms and staking pools ([V2 Pools, Farms and Yields](architecture.md#v2-pools-farms-and-yields)): each call that paid the wallet what the object does not book listed once as an error, with its transactions by time, from the roles and the questions alike, and the lines of its warning (`summ-sweep/farms-and-staking-pools.js`); the roles of a call the object books, each token in as the object books the call and each token out a Staking Deposit, and none in a call it does not book, in another call of the same contract or in a transaction with no receipt (`summ-sweep/pool-roles.js`); a farm's rewards and withdrawals in a call the object books as Income booked by the count of the owner's deposits, the withdrawal's leg taking the count before rewards of the same token the farm paid before it, and a withdrawal the farm logged of which the count hands back less listed as a problem (`shortfallProblems`); and the rows the gap rules make of them: what a booked call paid as the object books it and what it sent as a Staking Deposit, not as a swap, a question naming the call of a token received in a call the object does not book, and a token on the list of income tokens booked as Income only in a transaction the wallet did not send. |
| `summ-sweep-deposits.test.js` | The count of what the owner's wallets put into each contract whose call the object of farms and staking pools books as Income (`summ-sweep/deposits.js`): what was put in handed back first, payment by payment in the chain's order, a block's deposits before its payments, apart for each contract and token; the contracts such calls paid the wallet a token or PLS from; and, through the whole sweep against a stand-in chain, deposits of tokens by two of the owner's wallets and of PLS by the swept one before the range, a payment Summ holds whole that is part deposit fixed, with its Income row, a payment of two legs that Summ holds added up on one leg fixed as one, with all the rest as Income, a log of a token's move whose data holds no amount left out of the count, a payment of PLS that is all deposit listed to be set to Staking Withdrawal, the rows of a payment Summ lacks, tokens and PLS, their deposit apart from their Income, the gas Summ holds as an approval taken for no leg, and a second sweep with `--cache`'s folder reading no transaction, code or trace of the final blocks again. |
| `summ-sweep-symbols.test.js` | The symbols by which Summ prints a token, in the match (`summ-sweep/match.js`): an NFT's leg matched with Summ's leg of its collection's symbol and its own id, and with no other id, Summ's leg of its own id before one Summ prints with no id, whatever the order of the logs, and an ERC-20's leg with Summ's leg of its symbol whatever id Summ prints after it; the legs left of a token Summ prints by a symbol the owner's list does not give it paired by amount, with the entry to list for it (`suggestSymbols`), and a leg of another amount, an NFT's, one of PLS and Summ's leg of a symbol the list gives left; the warning's words (`suggestionLines`); and, through the whole sweep against a stand-in chain, no row for such a token's leg Summ holds, and the entry in the report's `symbolSuggestions`. |
| `summ-sweep-erc404.test.js` | The reading of an ERC-404 token (`summ-sweep/legs.js`): an ERC20Transfer or an ERC-20's Transfer read as the token's leg, and no leg and no problem from its NFTs beside it; its NFT in a transaction in which the contract logged no ERC-20 move of the wallet's kept as a problem; an ERC20Transfer of another shape, beside one of its own shape, read as no leg and listed; and, through the whole sweep against a stand-in chain, its ERC20Transfer found, its amount matched with Summ's leg whatever id Summ prints after the symbol, and nothing reported of its NFTs; and, in the sweep's other reads of the chain, its stake by ERC20Transfer counted among the deposits, so its payment back is a Staking Withdrawal, and its coin a V2 pool paid a router Remove Liquidity. |
| `summ-sweep-categories.test.js` | The check of the categories of the legs of pools and farms Summ holds (`summ-sweep/categories.js`): each leg of a farm's deposit Summ holds as a trade listed with the category to set, its rewards' Income or Staking Withdrawal as the object of farms and staking pools books the farm's call; a leg held in its own category, in its group's, or ignored, passed, and one the sweep asks about, as the rewards of a call the object does not book, not checked; and one of Summ's legs holding legs of two roles a problem; and, through the whole sweep against a stand-in chain, a V2 deposit Summ lacks written as its rows and a farm's deposit Summ holds as a trade listed in the report's `categoryFixes`, and the farm's call, when the object does not book its rewards, listed once in the report's `errors`, the rewards' category left unchecked. |
| `summ-sweep-gaps.test.js` | The rows of swaps, of tokens and of PLS, with only what Summ lacks; how much of a transaction Summ holds; where its gas goes; a transaction later than the start of the day of Summ's newest sync, and one at that very start; and the Fee rows and questions of transactions that moved no token. |
| `summ-pages.test.js` | The page tool (`summ-pages/`): the counts of a saved page's first line, read from its text or the connector's json, and a file that is no page refused (`pageCountsOf`); the summary of a set's rows, its transactions counted by their hashes apart from the rows entered by hand, its tags and categories most first and equal counts by name, and the earliest and latest times of rows given out of order, and of a set with no rows; the names a set's copies can take; the copy of each page's bytes, in page order, named for the set and its page and readable by its owner alone, the copies a run put in place taken back when a copy of the set is in the way, and only while each is still the run's own file, a copy another run put there since left alone (`takeBackCopies`), a copy that cannot go in place for another reason, a folder of its name, stopping the run with the file system's error, no folder of the run's own left behind, the copy written over with `--replace` given mode 600 too, and nothing written into a missing folder; and its command line: its help, each job alone and the three together, in order, with the copies listed as the sweep's `--summ-results` takes them, a set copied again with `--replace` over the copies of an earlier run, which a run without it leaves alone, the set's copies past its new last page removed, copies of a locked set refused as the sweep refuses them, before any job, and each file read once, so the copy holds the bytes checked though a file changes after it is read, and a run asking for no job, a `--prepare-for-sweep` without `--name`, and a `--name` or `--replace` without it refused before a page is read, as are a set the check refuses, before any summary or copy, a refused name and a missing file. |
| `summ-page-sets.test.js` | The sets of saved pages the page tool copies for the sweep (`summ-sweep/page-sets.js`), through the copy itself: a set's name read back from a copy's file name and from no other, a process taken for running when it can be signalled or belongs to another user and an ended one for stopped, a set another live run holds locked refused, its lock left alone and named for removal by hand, a lock of a set named like another's name and a dot left alone, the set's copies past its new last page removed by a copy with `--replace`, a set a stopped run left locked refused without `--replace` and its lock taken over with it, the lock kept when a copy with `--replace` fails after replacing some copies, so the sweep refuses the set, until a later run with `--replace` goes through, a stopped run's lock kept when a copy with `--replace` that takes it over fails having copied nothing, so the sweep still refuses the set, and given up once a copy goes through, a lock an earlier copy of the process left kept likewise, the folders stopped runs left, named as a run names its own, removed as a run copies and on their own, and a running process's left alone; and the reading of saved pages (`readSavedPages`): each file's bytes, in the order given, of files that are no copies and of copies of a set with no lock, and pages refused when one was replaced while they were read, naming it, or when their set's copy began while they were read, by the lock found after. |
| `summ-link.test.js` | The link tool (`summ-link/`): a link of Summ's app read into its filter, order, page size and page, past the page sizes its menu offers, a filter whose compressed text holds a `+` read whether the link writes it as `%2B` or leaves it bare, the page's address taken with a trailing slash, and what is no link, a link to another page, a link with no filter, a filter that does not decompress, among them one lz-string throws on, is not JSON or is no rule, and a `count` or `page` that is no whole number above 0 refused (`decodeLink`); a link written with its settings in the app's order, each only when given, a `+` written as `%2B`, and read back by `decodeLink` (`encodeLink`); the date rules of a filter at any depth, the rules it takes, and the query of Summ's connector, hidden rows included and the page left out; the committed `config-example.json` read as the shipped defaults, a `config.json` laid over them, and a `config.json` with no url and a key the tool does not read, and shipped defaults that leave the address out, refused, every problem listed (`readShippedLinkSettings`, `linkSettingsFrom`); and its command line: its help, a link decoded, a filter encoded at the address its settings give, a run with neither job or both, an option of `--encode` without it, and a filter, order or number it cannot take refused, every run, `--help` among them, stopped on refused shipped defaults, every run but `--help` on a refused `config.json`, a link decoded at the address a `config.json` gives and one to the shipped address then refused, the help's example, `--encode` and `--decode` at the address a shipped `config-example.json` names in place of the committed one, and a `--decode` link it cannot read refused as the option is parsed, naming it, before a `config.json` is read. |

`test/helpers/` holds the stand-ins:

- `stand-in-chain.js`: a PulseChain rpc endpoint held in memory, with
  options for the other cases: a failed read, a transaction it doesn't
  know, more Transfer events in the receipt, or ERC20Transfers, another transfer in the same
  block, or a token of other decimals. It takes a receipt's hash as a node
  does, refusing one that is not 0x and 64 hex digits. `standInChainFetch`
  hands it the Node version's requests.
- `transfer-cases.js`: the cases both copies of `getTokenTransferred` are
  tested on, so the two give the same answers.
- `ethers-stand-in.js`: routes ethers' http requests to a stand-in chain,
  keeping each request's url for a test that checks the endpoint asked.
- `served-chain.js`: serves a stand-in chain over http on the computer,
  for a program that asks an rpc endpoint by its url, such as one a test
  starts in a child process, and logs each request's method and the time
  it came in, so a test can tell what a run asked, and how far apart.
- `sheets-script.js`: runs a Sheets script in the test's thread with the
  runner's services, its `UrlFetchApp` answering from a stand-in chain.
- `stand-in-web-preload.js`: a preload for `node --import` that replaces
  `fetch` in a program a test starts with answers from a file the test
  writes, each for a url or for every url that starts with a text, and
  logs each request without any key.
- `ratio-chart.js`: runs the ratio chart in a child process with that
  preload, and with the owner's `config.json` files, its own and the top
  one, handed to it empty through crypto-price-fetchers' preload of
  stand-in settings, and builds GeckoTerminal's, Moralis's and DexTools' answers,
  among them a pool whose base token is not the chart's token
  (`quoteSideAnswers`) and a deeper pair at Moralis that lists a token
  second (`moralisAnswers`). `runChartInTerminal` runs the chart at a
  stand-in terminal, with the preload below, and types each reply once
  its prompt shows.
- `stand-in-terminal-preload.js`: a preload for `node --import` that makes
  the stdin and stderr of a program a test starts, two pipes, a stand-in
  terminal, where the ratio chart asks its questions and a program's
  warnings show in their colors: it sets `isTTY` on both, and gives stdin
  a `setRawMode` that logs each turn of raw mode on or off to the file the
  environment variable `STAND_IN_TERMINAL_LOG` names, so a test can tell
  that each prompt read in raw mode and left it.
- `known-bug.js`: declares a known-bug test.
- crypto-price-fetchers' preload of stand-in settings
  (`crypto-price-fetchers/lib/stand-in-settings`): hands a program a test
  starts the settings files a test gives, each by its full path, in the
  folder of the user's own files or beside the tool's code, the user's
  `config.json` files empty among them, or a tool's `config-example.json`
  with a value of the test's own.
- `no-own-files-preload.js`: the preload `npm test` and
  `npm run test:coverage` load first, which names a folder of the user's
  own files that is never written and hides the files a clone of an
  earlier version kept, as the start of this section says.
- `own-files.js`: writes the user's files a test gives in the folder of
  the user's own files under an `XDG_CONFIG_HOME` of the test's own
  (`ownFilesIn`), and adds crypto-price-fetchers' preload of stand-in
  settings to the environment of a program a test starts
  (`withStandIns`).
- `stand-in-wallet-chain.js`: a PulseChain endpoint held in memory for
  `wallet-history/`, built from the blocks a test describes: their
  transactions, logs, payments inside them, withdrawals and fee
  recipient. It answers block, log, count, balance, code, receipt, trace
  and contract requests, a contract's code from the block the test says
  made it, and the position manager's `positions` among them, with
  the coins owed a test gives, takes an address in any case, refuses a log
  search wider than its limit, counts every request, and records the block
  each contract call asks at. Its balances come from the description, not
  from the code tested.
- `summ-pages.js`: writes pages of Summ's results in the form Summ's
  connector returns them, a hidden row's tag after its category, each
  side's value in USD and a row's warnings among them, for the Summ sweep
  and the page tool to read.
- `summ-pages-case.js`: the made-up sets of saved pages the page tool's
  tests and the tests of the sets' lock copy, with a repo top to copy them
  into, and the names and processes of the sets' locks.
- `summ-sweep-case.js`: the made-up wallet history the Summ sweep's tests
  sweep: its stand-in chain, whose receipts hold the position manager's
  events of its withdrawals, written with each event's topic as a
  constant of its own, the records of those events, Summ's rows of it,
  the time the tests give the sweep as the point Summ's sync has read up
  to, the header of Summ's csv
  template, one of Summ's rows and one of the chain's legs, each with
  the values a test sets, and the temp folders the tests make and
  remove.
- `summ-gaps.js`: builds the legs, transactions and Summ rows the tests
  of the gap rules book, and runs `rowsForGaps` on them, with the roles
  of the legs in V2 pools and farms a test gives.
- `pool-logs.js`: builds the logs of V2 pools' and farms' events as a
  receipt holds them, each event's topic written as a constant of its
  own, and the made-up pool, farm, staking pool and tokens they name; the
  selectors of the made-up calls, an object of farms and staking pools
  that books some of them, and the wallet histories the tests of the
  roles build of the logs and give `poolRoles`.
- `summ-sweep-command-run.js`: runs the Summ sweep's command line as its
  tests do, on a repo top in a temp folder of its own, which holds the
  sweep's settings files, the shipped and the user's, and an object of
  farms and staking pools that books no call, `{}`, which each run names,
  with the stand-in chain of `summ-sweep-case.js` and Summ's page written
  by `summ-pages.js`; the repo top is also the folder the sweep saves its
  rows in, in place of the system's temp folder, and the clock of its
  progress stands at 0, so its lines of progress, kept apart from the
  rest of stderr, are the same at each run; its stderr stands in for a
  terminal when a test asks; `buggyCsvText`, a stand-in for the csv
  utility with a bug, which refuses the second row; and `runPrinted`,
  which runs a command the sweep prints, `node <file> <arguments>`, with
  the node that runs the tests.

`npm run test:coverage` fails below 80% of lines covered. Code written to
check something goes into the tests, so it is kept and run again rather
than written again.

`npm test` and `npm run test:coverage` pass `--test-timeout=60000` to
Node's test runner, so a test or hook still running after a minute fails,
by name, and the rest of its file runs: on Node 24 and 26, a test whose
promise never settles would otherwise keep its file running until the
run is stopped. The limit is per test, a minute, as in LP Ranger; the
slowest test today takes up to about 4 seconds, on a computer and
on CI. It cannot end a test that
waits for a child process synchronously, as `spawnSync` does, which holds
its file's thread, nor a test file that leaves a timer running, whose
process never exits: [CI and Branch Protection](#ci-and-branch-protection)
says how CI ends those, and a run on a computer waits until it is
stopped. `--test-force-exit`, which would end such a file, is left out,
since it would hide the timer left running.

### How the Sheets Script Is Tested

`src/for-google-apps/check-token-balance/` holds a Sheets script,
`fetch-amount-of-token-transferred.gs`, and `wrapper.gs`, which a sheet
uses to call it. A Sheets script runs on Google's servers, which no test
can reach. Two separate sets of tests check it.

**The Node tests** run the real `.gs` file, unchanged, against the stand-in
chain, in two ways:

- `fetch-amount-of-token-transferred-gs.test.js` runs it in the test's own
  thread (`test/helpers/sheets-script.js`). Its `UrlFetchApp.fetch` answers
  at once from the stand-in chain, so nothing waits.
- `fetch-amount-of-token-transferred-node-version.test.js` runs it through
  its Node version, in crypto-price-fetchers' runner
  ([The Amount a Transaction Sent](architecture.md#the-amount-a-transaction-sent)).
  In Apps Script, `UrlFetchApp.fetch` holds the script until the response
  arrives, while Node's `fetch` returns a promise. So the runner runs the
  script in a worker thread, which waits on each request while the main
  thread does it
  ([why](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/engineering.md#the-node-tests)).

**The Apps Script tests** are functions the owner runs by hand, from the
Apps Script editor, against the real rpc endpoint: `testGetTokenTransferred`
in the script, and `testGetTokenTransferred` and
`testGetTokenTransferredNoCache` in `wrapper.gs`. The wrapper's tests call
the deployed library, its caching function included. That function is not
in the repo, so no Node test runs it; a Node test runs the wrapper itself
against a stand-in library, and checks that it lets the library's error
through.

---

## Security Audits

Five audits look for security problems: in the packages the repo
installs, through npm audit; in the release of actionlint the lint
runs, and in that of zizmor; in the code, through ESLint with security
rules; and in the text of the repo's files, through secretlint.

| Command | What it runs | What it catches |
| ------- | ------------ | --------------- |
| `npm run audit:deps` | `npm audit --audit-level=high --omit=dev`, then `npm run audit:actionlint` and `npm run audit:zizmor` | Known vulnerabilities, of high severity or worse, in the packages that ship; then what the next two rows say. |
| `npm run audit:actionlint` | `run-actionlint --check`: downloads every archive of the actionlint release crypto-price-fetchers pins | An archive that cannot be downloaded, or whose SHA-256, or its program's, differs from the one pinned. npm audit does not cover actionlint, which is no npm package; the lint makes the same check on the one archive it runs. |
| `npm run audit:zizmor` | `run-zizmor --check`: downloads every archive of the zizmor release crypto-price-fetchers pins | An archive that cannot be downloaded, or whose SHA-256, or its program's, differs from the one pinned. npm audit does not cover zizmor, which is no npm package; the lint makes the same check on the one archive it runs. |
| `npm run audit:security` | ESLint with `eslint-security.config.js` | Code open to attack (eslint-plugin-security), strings that look like keys (eslint-plugin-no-secrets), and printing a name that may hold a secret (`no-secret-logging`, from crypto-price-fetchers). |
| `npm run audit:secrets` | secretlint, with `.secretlintrc.json` and `.secretlintignore` | Keys and credentials in any file but those `.secretlintignore` names, `package-lock.json`, which npm writes, among them. |

The security lint follows LP Ranger's: no warning allowed, with
`detect-non-literal-fs-filename` and `detect-object-injection` off.

---

## Dead Code Detection

A file nothing in the repo uses is dead code. knip finds such a file: it
follows the imports from each entry point, a file that a program or a test
starts from, and reports any file it never reaches. `npm run knip:files`
fails on one, as in LP Ranger. The tools are started by their paths rather
than imported, so `knip.json` names them as entry points, with the
security config and the tests; knip takes each module the package on npm
exports, as `exports` in `package.json` names it, as an entry point too. knip's plugin for Node's test runner,
which `npm test` runs, also takes every file under `test/` as an entry
point, so knip reports no file there, `test/helpers/known-bug.js` among
them, which only `test/known-bugs.test.js` imports, and nothing while no
bug is known. Unused exports are not gated.

---

## npm 12

The repo is built with npm 12, whose defaults limit what an install
fetches and runs, as npm 12.0.0's release notes list. An install fetches
no dependency from git or from a url (`allow-git` and `allow-remote` are
`none`), so every dependency, crypto-price-fetchers
among them, comes from npm's registry, by a range of versions
(`test/dependencies.test.js` holds them to it). And it runs no
dependency's install script, its `preinstall`,
`install` or `postinstall`, unless `allowScripts`, in `package.json`,
names the package; `npm install-scripts ls`
lists each installed package whose script `allowScripts` does not name.
No package the repo installs has an install script, so its
`package.json` has no `allowScripts`.

npm 12 runs on Node 24 from 24.15, and on Node 26. Node 24 and 26 come
with npm 11, so a working copy installs npm 12 over it once, as
[Quick Start](#quick-start) does, and each job of CI that runs npm
installs it after setting up Node: the major version `NPM_VERSION` names
at the top of its workflow. zizmor reports that step, of low severity, as
a package installed outside a lockfile; the lint fails only on a finding
of high severity ([Lint](#lint)). A newer major version of npm changes
`NPM_VERSION` in `ci.yml`, `security-audit.yml` and `publish.yml`, and
the docs.

---

## CI and Branch Protection

CI runs the gate again on GitHub, so a change reaches `main` only after it
passes there too. Two workflows run on every push to `main`, every pull
request to `main`, and by hand:

| Workflow | Job | Runs |
| -------- | --- | ---- |
| `ci.yml` | check-latest-nodejs-lts (Node 26), check-oldest-nodejs-supported (Node 24) | `npm run check`, after installing npm 12, then the repo's packages. |
| `security-audit.yml` | Dependency Audit, Security Lint, Secret Scan | Each audit as a job of its own, after installing npm 12, then the repo's packages; Dependency Audit runs `npm run audit:deps`, so the checks of actionlint's and zizmor's archives with it. |

The two checks of `ci.yml` are named for their roles, not their Node
versions, so moving to newer versions renames no check: it changes the
two `node-version` values in `ci.yml`, `NODE_VERSION` in
`security-audit.yml` and `publish.yml`, `engines` in `package.json`,
which names the oldest supported major as a minimum, and in
`package-lock.json`, which `npm install` copies it to, the `@requires` line of
`fetch-amount-of-token-transferred.js`, the Installation and
Requirements in `chart-price-ratio/pulse-token-ratio.js`'s doc block,
and the docs. Each of the two checks stops at 20 minutes
(`timeout-minutes`), where it takes under two, which ends a hang
no test's time limit can ([Tests](#tests)).

`main` is protected: a change reaches it only by a pull request whose five
checks, those five jobs, have passed. Force pushes and deletion are
refused. Merges are merge commits, never squashed, and no branch is
deleted. A change takes
[the eight steps to `main`](#the-eight-steps-to-main) to get there.

A third workflow, `pages.yml`, deploys the repo's site on GitHub Pages on
every push to `main`, and by hand; it is no check of a pull request
([The Listening Page](#the-listening-page)). A fourth, `publish.yml`,
stages a version of the package on npm when the owner publishes a
release on GitHub, and is no check of a pull request either
([The Workflow That Stages a Version](publish-to-npm.md#the-workflow-that-stages-a-version)).

The four workflows name each action they run by the commit of one of
its releases, with the release in a comment, as
`actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6.1.0`: the
owner of an action can move a tag, such as `v6`, to other code, while a
commit's name is a hash of its files, so it always names the same code.
zizmor, in the lint, fails on an action named by a tag ([Lint](#lint)).

### The Eight Steps to `main`

A change goes from a branch of its own to `main` in eight steps. They are
LP Ranger's, copied from its `docs/claude/CLAUDE-CI.md` as of its commit
`acfe6f7`, with this repo's gate and checks in place of LP Ranger's, and
a `git checkout main` before step 7's pull, which LP Ranger's step 7
lacks: a change that skipped step 3 is still on its branch, where
`git pull origin main` alone would merge `main` into the branch. Their
principle: GitHub is shared, so a failure is caught on this computer, and
none ever shows there. Steps 6 and 8 use `gh`.

| Step | What | Command or action |
| ---- | ---- | ----------------- |
| 1 | Make the change on a branch of its own | Never commit on `main`. |
| 2 | Run the gate on the branch | `npm run check` ([The Gate](#the-gate-npm-run-check)). |
| 3 | Check the branch merged into `main`, here, only with the owner's word, asked each time | `git checkout main && git merge <branch>`, then `npm run check`, which shows that the merged result passes before anything reaches GitHub. |
| 4 | Undo that merge | `git reset --hard origin/main`, which puts `main` back as GitHub holds it. |
| 5 | Push the branch to GitHub | `git push -u origin <branch>`. CI does not run on the push of a branch; it runs on the pull request of step 6. |
| 6 | Open the pull request, and merge it on GitHub | `gh pr create`, then `gh pr checks <number> --watch`, which waits for the five checks, then `gh pr merge <number> --merge`: never squashed, and the branch never deleted. |
| 7 | Bring `main` here | `git checkout main`, then `git pull origin main`. |
| 8 | Check `main`'s CI | `gh run list -b main -L 3`: the runs of `ci.yml`, `security-audit.yml` and `pages.yml` on the merge commit passed, before new work starts. |

Step 2 catches a problem before it reaches anything shared. Steps 3 and 4
catch a conflict, or a failure of the merged result, here, then put
`main` back, so the checks of step 6 do not fail. Step 3 is the one step
that needs the owner's word, each time: it is the only step that leaves
the branch before the pull request is merged, and LP Ranger's rules
forbid checking out `main` until the
owner says so
([Git & CI](https://github.com/nottoseethesun/lp-ranger/blob/main/docs/claude/CLAUDE-BEST-PRACTICES.md#git--ci)).
From outside, `git checkout main && git merge` cannot be told from a
merge, so the question says that step 4 puts `main` back. Without the
owner's word, the change goes on to step 5, and the checks of step 6
carry the risk step 3 would have taken. Step 6 merges through a pull
request, never a push to `main`, so that branch protection holds the
merge to its five checks: check-latest-nodejs-lts,
check-oldest-nodejs-supported, Dependency Audit, Security Lint and
Secret Scan.

The rules of the steps:

- Never push to `main`. A change reaches it by a pull request on GitHub.
- Never commit on `main`. A change is made on its branch first.
- Format before a commit: `npm run format` runs Prettier over every file
  it formats, then `npm run check` runs again. Prettier can lengthen a
  file past the lint's limit of 500 lines, so formatting first keeps
  that count true. The `npm run lint` that husky runs before each commit
  checks the format and never rewrites it, so a file not formatted stops
  the commit, rather than changing under a check that has passed.
- Never skip the gate: `npm run check` runs before every push.
- Never merge a branch whose checks failed: `gh pr checks <number> --watch`
  shows the five passed before `gh pr merge` runs.
- Never delete a branch: `gh pr merge` runs without `--delete-branch`. A
  branch costs nothing and keeps its history.

---

## The Listening Page

The README's banner gives its caption twice, in English and in Quenya,
and the link beneath the caption opens a page that plays a spoken reading
of the Quenya. That page is the repo's site on GitHub Pages, at
<https://nottoseethesun.github.io/pulsechain-analytics/>. The reading has
a page of its own because GitHub's page for an audio file kept in a repo
has no player: it hands the file over as a download.

The Quenya, its reading and the page were made with
[tolkien-language-and-speech-tools](https://github.com/nottoseethesun/tolkien-language-and-speech-tools),
whose docs give the method of the translation and the steps of a
reading. It is no dependency
of this repo, and no program here reads what it made. Its tools are run
from a clone of it, on the caption's files, which this repo keeps, and
what they write is kept here too:

| Folder | What it holds |
| ------ | ------------- |
| `assets/readme-banner-caption/` | The caption's files, which the tools take. `caption.gloss.json` holds the caption's sentences in Quenya, in order, each with a literal reading in English and the part of the English caption it renders; what stands in round brackets there is a name, a title or a year kept as it is written elsewhere, which the reading leaves out. `caption.words.json` is the record of every word of those sentences: its dictionary form in Eldamo, Eldamo's mark for how far the word is attested, the ending it carries, a source, and a note where the word stands for another of the English. `caption.names.json` gives the sounds of the names not spelt by Quenya's rules. `caption.reading.json` holds the figures of the reading: its pace, its pauses and its loudness. `caption.page.json` holds the words of the page that are not the caption's: its heading, its introduction, the note on the voice and the voice's credit, the words that introduce the Quenya, and the reading's file name. |
| `pages-site/` | The site, as the tools wrote it: `index.html`, the page, and `readme-banner-caption_quenya-language.mp3`, the reading. The page's heading is the words of the README's link. A player follows, which plays the reading when its play button is pressed. Beneath it are the caption in Quenya and in English, and the sources of the Quenya's words and of the voice. |

The caption's words are written in three places that must agree: the
README, the gloss and the page. `test/readme-banner-caption.test.js`
holds the README and the page to the gloss ([Tests](#tests)), so a change
to one of the three alone fails the gate. A change to the caption is made
in this order:

1. The sentences of `caption.gloss.json` are changed, and the record in
   `caption.words.json` with them, by the method the tools' docs give.
2. The README's picture and the two paragraphs beneath it are given the
   new words.
3. The reading and the page are made again, by the two commands below,
   run from the top folder of a clone of the tools' repo that stands
   beside this repo.

```bash
npm run tlst-spoken-reading -- --language quenya --figures ../pulsechain-analytics/assets/readme-banner-caption/caption.reading.json --gloss ../pulsechain-analytics/assets/readme-banner-caption/caption.gloss.json --exceptions ../pulsechain-analytics/assets/readme-banner-caption/caption.names.json --out ../pulsechain-analytics/pages-site/readme-banner-caption_quenya-language.mp3
npm run tlst-listening-page -- --language quenya --page ../pulsechain-analytics/assets/readme-banner-caption/caption.page.json --gloss ../pulsechain-analytics/assets/readme-banner-caption/caption.gloss.json --reading ../pulsechain-analytics/pages-site/readme-banner-caption_quenya-language.mp3 --out ../pulsechain-analytics/pages-site
```

The first command speaks the gloss's sentences with a neural voice, and
writes the reading. It needs
the voice and the outside programs that the tools' README names. The
second writes the page, with the caption's words in it, beside the
reading. Neither file of `pages-site/` is changed by hand.

`pages.yml`, a workflow of GitHub Actions, deploys the site on every push
to `main`, and when it is run by hand:

| Job | Runs |
| --- | ---- |
| upload-pages-site | Uploads `pages-site/` for Pages, as the repo keeps it: the workflow builds nothing. |
| deploy-pages-site | Deploys that upload to GitHub Pages, once the upload job has finished. It is the one job given the rights a deploy asks for, and it is skipped on any branch but `main`. |

Two settings of the repo on GitHub go with the workflow: Pages takes its
site from a workflow, and the environment the deploy runs in,
`github-pages`, takes a deploy from `main` alone.

---

## Colors

The repo names its colors rather than give their codes, by the owner's
rule and LP Ranger's: a code, such as `#FFCC00`, cannot be read at a
glance, and a name, such as Road Sign Yellow, can. The rule comes from LP
Ranger's coding standards, at its release 1.0.1: the rule of color name
comments, in its `docs/claude/memory/feedback_css_rules.md`, and the
named colors of its log, in `src/lib/log.js`.

- **In CSS**, a color is one of CSS's named colors, such as `black`, or
  is made from them, as `color-mix(in srgb, black 65%, white)` makes a
  gray. The listening page's grays are made so
  ([The Listening Page](#the-listening-page)): Black mixed into White,
  the share of Black setting how dark each is.
- **In a terminal**, a color is an ANSI escape of the color's decimal
  red, green and blue, as a terminal reads no CSS. Each color is a
  constant named for it, with its name, in capitals, and its hex code in
  the comment beside it, and each escape is built from those names,
  never written with a raw code. Each color is written once, so it is
  changed in one place.

`lib/terminal-colors.js` holds the terminal's colors: Black (`#000000`)
and Road Sign Yellow (`#FFCC00`), and `warningText`, which gives a line
in bold Black on Road Sign Yellow, the colors in which LP Ranger prints
the one warning its operator must not scroll past
(`src/bot/rpc-endpoints-exhausted.js`), when the line goes to a
terminal, and plain when it goes to a file or a pipe. LP Ranger colors
the other lines of its log by their tag, the part of the program that
wrote them, not by whether they warn, so that is its one warning's
colors.

Every warning a program of the repo prints goes through `printWarning`,
by the owner's rule of 2026-12-29, which prints each of its lines in
those colors at a terminal, each line's escapes ended before its
newline, since a terminal that scrolls while a background color is set
can fill the whole new line with it, and an empty line plain. So the
Summ sweep prints its warnings
([What the Sweep Writes](architecture.md#what-the-sweep-writes)), the
ratio chart its warnings of a source that failed and of no DexTools key
saved, and the balance checker its notice that it has no `config.json`.
An error, which stops a program, prints plain, as do the other lines.
`warnings-at-a-terminal.test.js` runs each program at a stand-in terminal
to hold them to it, and refuses `console.warn` in the repo's code, which
would print a warning plain. The
colors and the warning's style are a second copy of LP Ranger's, as LP
Ranger is no dependency of the repo
([Share LP Ranger's Code Through a Project of Its Own](roadmap/nice-to-haves/project_share_lp_ranger_code.md)).
LP Ranger's other colors are those of its dashboard and of its own log's
tags, which the repo has no use for.

---

## Known Bugs

A known bug is recorded as a test declared with `knownBug`
(`test/helpers/known-bug.js`), which passes while the bug is present and
fails once it is gone, so the record cannot go stale. The repo's
[`CLAUDE.md`](../CLAUDE.md#known-bugs) gives the steps: where a known
bug's test goes, and how its fix moves it.

None is known.
