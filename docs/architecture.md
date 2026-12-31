# pulsechain-analytics — System Architecture

pulsechain-analytics answers five questions about PulseChain: how much
of a token one transaction sent a wallet, what a wallet held at a past
block or date, how two tokens' prices compare over time, what a wallet
moved over a range of blocks, and what of those moves Summ lacks or
holds wrongly. A question none of those asks, such as one transaction's
receipt or a trace, gets the chain's own answer, to one request of a
method that only reads. Every answer comes from a program on Node, and
the first, the amount a transaction sent, also comes as a function for
Google Sheets, in Apps Script. The tools and terms this doc names without
introducing them are in [`docs/glossary.md`](glossary.md).

Two companion references sit alongside this one:

- [`docs/engineering.md`](engineering.md): the files on disk, the gates,
  the tests and CI.
- [`docs/project-commands.md`](project-commands.md): every command, with
  its flags.

---

## Table of Contents

- [The Tools](#the-tools)
- [The Amount a Transaction Sent](#the-amount-a-transaction-sent)
- [The Balance Checker](#the-balance-checker)
- [The Ratio Chart](#the-ratio-chart)
- [A Wallet's History](#a-wallets-history)
- [The Rpc Call](#the-rpc-call)
- [The Summ Sweep](#the-summ-sweep)
  - [What the Sweep Reads](#what-the-sweep-reads)
  - [Legs and the Match](#legs-and-the-match)
    - [Amounts as Summ Prints Them](#amounts-as-summ-prints-them)
    - [Tokens Summ Prints Alike](#tokens-summ-prints-alike)
  - [Withdrawals from Positions](#withdrawals-from-positions)
  - [V2 Pools, Farms and Yields](#v2-pools-farms-and-yields)
  - [Rows for What Summ Lacks](#rows-for-what-summ-lacks)
    - [The Rules](#the-rules)
    - [What Every Row of a Transaction Shares](#what-every-row-of-a-transaction-shares)
  - [Rows With a Missing Price](#rows-with-a-missing-price)
  - [What the Sweep Writes](#what-the-sweep-writes)
    - [Rows the Utility Refuses](#rows-the-utility-refuses)
    - [Progress](#progress)
- [The Saved Pages of Summ's Results](#the-saved-pages-of-summs-results)
- [Links to Summ's Transactions Page](#links-to-summs-transactions-page)
- [Settings Files](#settings-files)
  - [The Time Zone of the Days](#the-time-zone-of-the-days)
  - [Files Left in a Clone](#files-left-in-a-clone)
- [Api Keys](#api-keys)
- [crypto-price-fetchers](#crypto-price-fetchers)
- [Technology Choices](#technology-choices)

---

## The Tools

Six tools answer the five questions, the rpc call answers one request
for any other, and two more, the page tool and the link tool, ready what
the Summ sweep reads. Two of them work out the same
amount, one with ethers and one as a Sheets script. The programs only an
end user normally runs are in `bin/end-user/`: each is a program of its
own or a start file that loads a tool's program from the tool's folder;
any other program, such as `bin/unlock-api-keys.sh` and the migrate
program, `bin/migrate-to-config-under-home-dir.js`
([Files Left in a Clone](#files-left-in-a-clone)), is elsewhere under
`bin/`. Each start file is its program's one entry point, the only file
whose code runs as it loads. It opens with the shebang
`#!/usr/bin/env node`, so that the command npm makes of it, from `bin`
in `package.json` ([Its Fields](publish-to-npm.md#its-fields)), runs it
with Node; it finds the files it loads from its own path, reads each
path a user gives from the folder it runs in, and writes nothing in the
repo's or the package's folders unless a path a user gives names one,
but for the page tool's copies, which go in `summ-sweep/input/` in the
folder it runs in, for the sweep's `--summ-results`
([The Saved Pages of Summ's Results](#the-saved-pages-of-summs-results)). The Sheets scripts are in `src/for-google-apps/`. Each
command line is declared with commander, but for
`bin/unlock-api-keys.sh`
([The Unlock Script](engineering.md#the-unlock-script)), whose help is
written in it, and each answers `--help` with its options, examples of
its common uses and its exit codes.

| Tool | Where | What it answers |
| ---- | ----- | --------------- |
| The amount a transaction sent, on ethers | `fetch-amount-of-token-transferred.js` | How much of a token one transaction sent a wallet. |
| The same, as a Sheets script | `src/for-google-apps/check-token-balance/`, with its Node version in `bin/end-user/fetch-amount-of-token-transferred.js` | The same, in a sheet's cell, and from Node through the script's Node version. |
| The balance checker | `check-token-balance/`, run by `bin/end-user/check-token-balance.js` | A wallet's balances of tokens, PLS among them, at a block or a date. |
| The ratio chart | `chart-price-ratio/`, run by `bin/end-user/pulse-token-ratio.js` | The ratio of two tokens' prices over time, as a chart in the terminal. |
| A wallet's history | `wallet-history/` | Every token and every PLS a wallet moved over a range of blocks, from the chain alone: functions a program calls, with no command line of their own. |
| The rpc call | `rpc-call/`, run by `bin/end-user/rpc-call.js`, which `npm run rpc-call` runs | The rpc endpoint's answer to one json-rpc request, of a method that only reads: a question no other tool asks, such as one transaction's receipt, a block or a trace. |
| The Summ sweep | `summ-sweep/`, run by `bin/end-user/summ-sweep.js`, which `npm run summ-sweep` runs | What Summ lacks or holds wrongly of the tokens a wallet moved over a range of days: the withdrawals from 9mm V3 positions to fix in Summ, a csv of rows for what Summ lacks, and questions for the owner about the legs no rule books. |
| The page tool | `summ-pages/`, run by `bin/end-user/summ-pages.js`, which `npm run summ-pages` runs | Whether the pages of Summ's results saved from one query are whole, a summary of their rows, and copies of them in the Summ sweep's input folder. |
| The link tool | `summ-link/`, run by `bin/end-user/summ-link.js`, which `npm run summ-link` runs | The query a link to Summ's transactions page shows, with the query of Summ's connector that saves its rows, and the link that shows a query. |

The repo is also a package on npm, `pulsechain-analytics`. It gives
each program of `bin/end-user/` as a command, typed in any folder, named
`pca-` and the start file's name, but the key manager's, `pca-api-keys`
(the README's [Run](../README.md#run) lists each beside its form in a
clone); and it gives a program of your own the amount a transaction
sent, on ethers, a wallet's history and the rpc call, with no clone of
the repo.
[`run-programmatically.md`](run-programmatically.md) shows the modules'
use, and [`publish-to-npm.md`](publish-to-npm.md) what the package holds
and how a version reaches npm.

---

## The Amount a Transaction Sent

Two tools work out how much of a token one transaction sent a wallet:
`fetch-amount-of-token-transferred.js`, with ethers, and the Sheets script
`fetch-amount-of-token-transferred.gs`, in Apps Script, with `UrlFetchApp`
and json-rpc. Both read the transaction's own receipt and add up the
token's moves to the wallet in it, in Transfer events and in the
ERC20Transfer events an ERC-404 token can log its amounts in
([ERC-404 Tokens](engineering.md#erc-404-tokens)). A receipt holds that
transaction's events alone, so another transaction in the same block never
counts. And no archive node is needed, since no past balance is read. A
read that fails throws, so a failure is never taken for an amount. Both
take a token, a wallet or a transaction hash written with spaces around
it, as a cell may hold it, an address in any case, and the amount of a
token of any decimals from 0 to 255.

The owner deploys the Sheets script as a library. A cell cannot call a
library's functions directly, only those of the sheet's own project, so a
sheet reaches them through a wrapper, `wrapper.gs`, pasted into the sheet's
project. The deployed library also has a function the repo's copy lacks,
`getTokenTransferredUseCache`, which caches each answer
([A Note on Caching](../src/for-google-apps/check-token-balance/README.md#a-note-on-caching)
says why). The wrapper's
`getTokenTransferred` calls it; its `getTokenTransferredNoCache` calls the
library's `getTokenTransferred`, which keeps no cache. Neither catches the library's error, so a
failed read shows in the cell as an error, as it does from the script
itself.

`bin/end-user/fetch-amount-of-token-transferred.js` is the script's Node version:
it runs the `.gs` unchanged, so a fix in
the `.gs` fixes both. It does so through crypto-price-fetchers' runner
([crypto-price-fetchers](#crypto-price-fetchers)), which runs an Apps
Script file under Node, with Node versions of Apps Script's services. The tests hold the two copies of the amount's code,
`fetch-amount-of-token-transferred.js` and the `.gs`, to the same answers
(`test/helpers/transfer-cases.js`).

---

## The Balance Checker

`check-token-balance/index.js`, which `bin/end-user/check-token-balance.js` loads,
reads a wallet's balance of each token named,
PLS or ERC-20, at a block, or at the start of a day in a time zone
([The Time Zone of the Days](#the-time-zone-of-the-days)): after the last
block made before that midnight, whose state is the chain's when the day
starts, since a block made at midnight or after holds the day's
transactions. A binary search over the blocks' times finds that block. Its command
line, declared in `balance-command.js`, checks each option as it is parsed,
so a block that is no whole number, a date no calendar has, a time zone
not named in full, an address that is not 0x and 40 hex digits, or an
endpoint that is not an http or https url stops the run, naming the
option, before the chain is asked anything, as does `--time-zone` with
`--block`, since a block reads no day.
The endpoint's default is `defaultRpc` in the user's
`check-token-balance/config.json`, in the folder of the user's own files
([Settings Files](#settings-files)), else in the shipped defaults,
`config-example.json`, beside `index.js`; `settings.js` checks each file
against its JSON Schema.
It holds addresses in EIP-55's mixed case. It reads each balance once and
writes it twice: with commas between the thousands, and again as plain
digits (`format-balance.js`).

---

## The Ratio Chart

`chart-price-ratio/pulse-token-ratio.js`, which `bin/end-user/pulse-token-ratio.js`
loads, charts the ratio of two tokens' prices, even when no pool holds
both. How it decides those prices is the topic of
[`docs/price-determination-rules.md`](price-determination-rules.md): the
source a run reads its candles from, GeckoTerminal or Moralis, the pool
or pair each token is priced in, the times it charts, its fallback to
DexTools' current prices, and each case in which a run stops with no
ratio. This section says which file carries out each step, and how.

1. The source. `ratio-source.js` settles it, asking at the terminal when
   a Moralis key is saved and no option names one
   ([Which Source a Run Reads](price-determination-rules.md#which-source-a-run-reads)).
2. Each token's pool. `pool-selector.js` picks a token's pool from the
   pools `gecko-terminal.js` lists at GeckoTerminal, and `moralis.js` its
   pair at Moralis, each asking through crypto-price-fetchers' client
   ([3. The Pool or Pair Each Token Is Priced In](price-determination-rules.md#3-the-pool-or-pair-each-token-is-priced-in)).
3. The prices. `ratio-series.js` fetches each token's candles in its pool
   at the interval asked, and works out the ratios. A pool holds two
   tokens. GeckoTerminal's candles price the one GeckoTerminal calls its
   base unless a request names the other, so each request names the
   chart's token by its address, whichever side of the pool it is on.
   `moralis.js` checks that Moralis's candles price the chart's token
   ([4. Each Token's Price at a Time](price-determination-rules.md#4-each-tokens-price-at-a-time)).
   A source can list the candles
   newest first, as GeckoTerminal does, and the chart reads them oldest
   first. When the candles cannot be had, `ratio-series.js` asks DexTools
   for each token's current price, through crypto-price-fetchers' client
   ([6. When the Candles Cannot Be Had: DexTools](price-determination-rules.md#6-when-the-candles-cannot-be-had-dextools)).
   A request through crypto-price-fetchers' clients that runs out of its
   time ([crypto-price-fetchers](#crypto-price-fetchers)), or answers with
   an error, fails as a request with no answer does.
4. The output. `ratio-output.js` prints the chart, with labels on both
   axes, then the last ten ratios and the current one, and writes a CSV
   when asked. asciichart draws the chart in 31
   rows, one more than the height of 30 it is given, and works out each
   row's value: the highest ratio on the top row, the lowest on the bottom
   one, and evenly spaced values between. Each row's label is its value,
   with as many digits as keep it apart from the next row's: for a range
   under 0.00001, in scientific notation, so ratios near 1 that differ in
   their sixth decimal still get labels of their own. A series whose
   ratios are all the same is drawn in one row, labelled with the ratio,
   written in full, since asciichart's own number for that row is the
   ratio rounded to a whole number.

The chart draws one column for each point, and spans at least 90
columns: its x-axis spaces four to ten dates under its columns, or one
under each point of a series of two or three, each ten characters wide,
or sixteen with the hour, and fewer columns leave them no room. A series
of fewer than 90 points is drawn wider: each point takes the same number
of columns, and the columns between two points step from the one's ratio
to the other's, so the line joins them straight (`chartColumns`). A single point prints no chart
([5. The Ratio](price-determination-rules.md#5-the-ratio)).
GeckoTerminal's span of daily candles
([2. The Interval and the Span](price-determination-rules.md#2-the-interval-and-the-span))
makes at most one weekly point for each `weeklyResampleDays`
(`--weekly-days`) of its days, rounded up, 27 with the shipped 7, and a
weekly run from GeckoTerminal says so before its chart.

`pulse-token-ratio.js` reads the chart's shipped defaults,
`config-example.json`, beside it, and the user's
`chart-price-ratio/config.json`, in the folder of the user's own files,
each checked against the
JSON Schema `RATIO_SETTINGS_SCHEMA` before any setting is taken
(`readShippedRatioSettings`, `readOwnRatioSettings`; see
[Settings Files](#settings-files)). It runs the command line, which
`ratio-command.js` declares with commander, with the shipped defaults,
`config.json` laid over them, as its options' defaults
(`ratioCommandFrom`), which checks each typed option as
[Settings Files](#settings-files) says. The run ends with exit code 0 when it
printed the ratios, and 1 when it did not, in each case
[7. When the Run Stops With No Ratio](price-determination-rules.md#7-when-the-run-stops-with-no-ratio)
lists, and when the arguments, `config.json` or `config-example.json`
hold a mistake.

With `--csv`, a run also writes the ratios to the CSV file
`--csv-filename` names, a path read from the folder the chart runs in,
as any path a command line takes. The option has no default, and no
setting names the file: installed from npm, the chart's own folder is in
the folder npm installs the package in, which npm empties at each
update. `--csv` without `--csv-filename` stops the run with exit code 1,
in a hook before the action, before it asks anything. The path is
checked as commander parses it, with crypto-price-fetchers'
`fileToWriteArgument` ([crypto-price-fetchers](#crypto-price-fetchers)
says what it refuses), and a path it refuses stops the run with exit
code 1.

`api-keys.js` opens each key from the repo's key store when
[7. When the Run Stops With No Ratio](price-determination-rules.md#7-when-the-run-stops-with-no-ratio)
says a run opens it, so a run that reads GeckoTerminal's candles and
never falls back asks for no password.

---

## A Wallet's History

Bookkeeping needs everything a wallet moved. An explorer's list of a
wallet's transactions is a copy its own indexer makes, which nothing
holds to the chain, so `wallet-history/` reads the history from the chain alone,
through an rpc endpoint, in four parts, each a different record the chain
keeps:

1. **Tokens, from the logs** (`transfers.js`). A token contract logs a
   Transfer event naming the sender and receiver of every move, and WPLS
   logs a Deposit or Withdrawal when a wallet wraps or unwraps PLS. An
   ERC-404 token's contract can log its amounts in an ERC20Transfer
   event instead, of the same shape as an ERC-20's Transfer
   ([ERC-404 Tokens](engineering.md#erc-404-tokens)).
   `walletTransferLogs` searches for those that name the wallet,
   Transfers and ERC20Transfers in the same requests, in spans of blocks
   no wider than the endpoint takes (`blocks.js`). They include transfers
   in transactions the wallet did not send, such as airdrops.
2. **The wallet's transactions, from its nonce** (`sent.js`). The count of
   transactions a wallet has sent rises with each one, whatever it does,
   so `walletSentTransactions` halves every span of blocks whose two ends
   show different counts down to single blocks, and reads those. It finds
   the transactions none of item 1's logs names: one that moved no token,
   such as one that only sent PLS, which moves without a log (item 3), or
   only approved, whose Approval log item 1 does not read; one that
   reverted; and one that cancelled another by sending nothing to the
   wallet itself. Each keeps the selector of the function it called, the
   first 4 bytes of its data, which the block read holds.
3. **PLS of the wallet's own transactions, from receipts and traces**
   (`receipts.js`, `coin-flows.js`). PLS moves without a log. A
   transaction's receipt gives its gas, and its value is the PLS it sent;
   its trace shows the PLS a contract handed back inside it, such as at
   the end of a swap into PLS.
   `ownCoinFlows` gives each transaction's gas, PLS sent and handed back,
   and the change those make to the wallet's balance.
4. **PLS from elsewhere, from the balance** (`coin-inflows.js`). PLS also
   arrives from transactions the wallet did not send, from validator
   withdrawals and, for a block's fee recipient, from tips. Only the
   wallet's own transactions can take PLS from it, so
   `walletCoinInflows` halves each span whose change in balance the
   wallet's own transactions do not explain, and reads each block left for
   those payments: its trace, its withdrawals, and its tips. A block whose
   payments still do not explain its change is reported, never guessed
   at. A block the endpoint could not trace stops the search, which throws
   the endpoint's error, since the PLS paid in it cannot be read.

Over a validator's year, item 4 reads thousands of withdrawals, and can
take hours, so the three searches that work through a range or a list,
`walletTransferLogs`, `ownCoinFlows` and `walletCoinInflows`, each take an
`onProgress` function, which they tell how far they have come:
`walletTransferLogs` after each span, with the span's last block and the
count of logs found so far; `ownCoinFlows` after each transaction, with
how many of how many it has traced; and `walletCoinInflows` as it settles
each span, with the span's last block and the count of payments found so
far. `walletCoinInflows` searches a span's first half before its second,
so it settles the spans in the order of their blocks, and the last block
it settled tells how far through the range it has come. The Summ sweep
prints what they tell, at most once a minute
([What the Sweep Writes](#what-the-sweep-writes)).

A block never changes once the chain has made it final, so the reads
that take longest can keep what they read in a local cache
(`chain-cache.js`), a folder of json files, for a later run to read in
place of the chain. Each file's name leads with the chain's id, 369 for
PulseChain, as each cache of chain data in LP Ranger leads its keys with
the chain, since a wallet or a contract can sit at one address on two
chains; [Where Its Files Are](../summ-sweep/README.md#where-its-files-are)
lists the files. `cachedSentTransactions` and `cachedCoinFlows`
(`cached-reads.js`) give a wallet's transactions and their PLS as
`walletSentTransactions` and `ownCoinFlows` do, searching only the spans
of blocks no file covers and tracing only the transactions no file
holds. A file keeps only what blocks at least 1000 below the chain's
newest hold, about 2 hours and 47 minutes of blocks, since a newer block
can still be replaced; it is written whole beside its place, then renamed
into it, so a run stopped midway leaves it as it was or as it is; and it
holds the version of the cache's files that wrote it, so a change in what
a file holds makes the next run read the chain again. With no folder,
the cache keeps them in memory for one run. Through the same cache,
`creationBlock` (`contract-history.js`) finds the block that made a
contract, by halving the blocks up to one in which it holds code, some 25
requests for its code at past blocks, and `contractTransfers` the moves
of tokens between a contract and a set of wallets, either way, from a
block on, in Transfer or ERC20Transfer logs of an ERC-20's shape
([ERC-404 Tokens](engineering.md#erc-404-tokens)), which the Summ sweep
counts the owner's deposits by
([V2 Pools, Farms and Yields](#v2-pools-farms-and-yields)).

`readReceipts` reads each receipt once, and `tokenFacts` asks each token's
contract once for its symbol and decimals. A contract refuses a call with
a revert, or with an error of the EVM, such as an invalid opcode, which
stops the code; either way it gives no symbol or no decimals. A decimals
answer above 255, more than the uint8 that `decimals()` gives holds, as a
contract that follows no standard can give, counts as no decimals too, so
the Summ sweep asks the owner about the token's legs rather than read
them ([The Rules](#the-rules)).
ethers throws the same kind of error, a CALL_EXCEPTION, when the endpoint
fails the call, so `contract-calls.js` tells the contract's refusal
apart: a revert by its data or its message, and an error of the EVM by
its message, worded as geth words it, since go-pulse is built from geth.
Any other error is thrown. `summ-sweep/owed.js` reads a position's coins owed the
same way. Every request goes through one
paced provider (`paced-provider.js`), the shared queue, which sends each
a set time after the one before, the shared spacing, as LP Ranger paces
its own; requests made together in one turn go as one
json-rpc batch. The counts and balances at past blocks need an endpoint
that keeps past state, and the traces one that offers the trace methods,
`trace_transaction` and `trace_block`, as rpc.pulsechain.com does. That endpoint limits its trace methods
apart from its other requests
([Trace Queries](engineering.md#trace-queries) says what a trace is and
how it differs from a lookup), so each trace goes as a request of its own
through a trace lane (`trace-lane.js`): it waits for its turn in
the lane, at least the lane's spacing after the trace before it went
out, then for its turn in the shared queue, so two traces go out at
least the lane's spacing apart, and no request of any kind follows
another sooner than the shared spacing. Each spacing is its caller's to give: the Summ sweep
gives the shared queue the chain's spacing of requests,
`requestSpacingMs`, and the lane the spacing of trace requests,
`traceSpacingMs`, both among the chain's facts
([What the Sweep Reads](#what-the-sweep-reads)).
The nonce search of `sent.js` and the pacing of `paced-provider.js` are
second copies of LP Ranger's wallet report's;
[Share LP Ranger's Code Through a Project of Its Own](roadmap/nice-to-haves/project_share_lp_ranger_code.md)
says why, and how one copy would be left.

---

## The Rpc Call

A question about the chain that no other tool asks, such as one
transaction's receipt, one block, a trace or one contract call at a past
block, takes one json-rpc request: a method, such as
`eth_getTransactionReceipt`, and its params, a list of values. The rpc
call, `rpc-call/call.js`, sends one and gives the endpoint's answer, as
the endpoint wrote it, numbers in hex. Its command line,
`rpc-call/rpc-command.js`, which `bin/end-user/rpc-call.js` runs, prints
that answer as JSON, and a program imports the call itself as
`pulsechain-analytics/rpc-call`
([Run Programmatically](run-programmatically.md#a-call-to-the-chains-endpoint)).

The call only reads. It sends a method only when its name starts with
`eth_`, `trace_`, `net_`, `web3_`, `txpool_` or `debug_trace`, and none
of the `eth_` methods that send, sign or submit, whose names start with
`eth_send`, `eth_sign` or `eth_submit` (`readOnlyMethod`). Any other
method, such as `personal_sign`, is refused before a request leaves the
computer, as are params that are not a list.

`chainCaller` builds the provider of the chain's endpoint from the
chain's facts, the top settings' `pulsechain`
([Settings Files](#settings-files)): the endpoint, which a caller, or
the command's `--rpc`, may replace; the chain's id, taken from the
settings rather than asked of the endpoint; and the most requests one
batch holds (`wallet-history/chain-provider.js`, with which the Summ
sweep builds its provider too). Its requests go through the paced
provider at the chain's `requestSpacingMs`, and its traces through a
trace lane at `traceSpacingMs`, as a wallet's history paces its own, so
a program that calls in a loop stays within what a public endpoint
serves; a run of the command sends one request. ethers' `send` sends the
method and its params as they are. When the endpoint answers with an
error, ethers throws one that holds the endpoint's error, and the call
throws one that names the method with that error's code and message;
when the endpoint cannot be asked, it throws one that names the endpoint
and the method.

---

## The Summ Sweep

The owner keeps his crypto taxes in Summ, which reads each of his
wallets' transactions itself. Its record of a wallet can lack moves the
chain holds. And it holds a withdrawal from a 9mm V3 position in one of
two ways: as two legs per coin, the principal and the fees apart, or as
one leg per coin, the principal and the fees together, which books the
fees as liquidity removed rather than as income. It can hold every leg
of a deposit into a V2 pool, or of a farm's, under a category the owner
does not book it in. `summ-sweep/` compares a
wallet's history, read from the chain alone
([A Wallet's History](#a-wallets-history)), with Summ's rows of the
wallet. It says what to fix in Summ, writes rows for
what Summ lacks, and asks the owner about the legs its rules cannot book.
`npm run summ-sweep` runs it (`command-line.js`), and `sweep.js` runs its
steps.

### What the Sweep Reads

A sweep takes a wallet, its first and last day, in a time zone
([The Time Zone of the Days](#the-time-zone-of-the-days)), Summ's rows
of the wallet over those days, and the day of Summ's newest sync of the
wallet, in UTC, which `--summ-synced-to` takes
([Summ's sync](#what-every-row-of-a-transaction-shares) says what the
run takes it to mean). The command line checks each as it parses it: the
wallet must be an address, each day, the sync's among them, a date
written as YYYY-MM-DD, and the time zone, `--time-zone`, one named in
full. crypto-price-fetchers' `dayStartSeconds`
(`crypto-price-fetchers/lib/calendar-day`) reads each day, and refuses a
date the calendar does not have, such as 2026-02-30, rather than moving
it to a nearby day: the sync's day as its start in UTC, and the range's
first and last days in their time zone, once the run has read its
settings.
The command line also checks that each file of the saved pages of Summ's
results, described below, exists, with crypto-price-fetchers'
`fileToReadArgument` (`crypto-price-fetchers/lib/file-to-read`), and
checks the csv's path, `--out`, and the report's, `--report`
([What the Sweep Writes](#what-the-sweep-writes)), with
crypto-price-fetchers' `fileToWriteArgument`
([crypto-price-fetchers](#crypto-price-fetchers) says what it refuses).
It checks the
folder of `--cache`, when given, with `cacheFolderRefusal`
(`wallet-history/chain-cache.js`): a folder that can be written in, or a
path where nothing is yet under one, which the cache makes when it keeps
its first file. Then it checks the
options against each other: `--out` and `--report` must name two files,
and the last day, `--end-date`, must not come before the first,
`--start-date`.
A mistake stops the run before it reads anything.

Summ's connector returns the rows a page at a time, and the pages
are saved to files, in the examples in `summ-sweep/input/`
([Files on Disk](engineering.md#files-on-disk) lists the sweep's folders
and what git keeps of them). The sweep takes every row the pages hold
as Summ's, the rows Summ hides among them, so the pages are saved with
the hidden rows ([summ-sweep.js](../summ-sweep/README.md#run) says
why). The page tool checks a set
of saved pages and copies it into `summ-sweep/input/`
([The Saved Pages of Summ's Results](#the-saved-pages-of-summs-results)),
holding the set's lock while it copies. The sweep reads the pages as
the page tool does (`readSavedPages`, `summ-sweep/page-sets.js`): it
notes each file's identity, its device and inode, reads every file,
then refuses pages that are copies of a set with a lock beside them,
one a run is copying or a run stopped before it finished left, which
may mix two sets, and pages that are no longer the file it noted. A
copy puts each page in place as a new file and holds its set's lock
until every page is in place, so a copy that began, ended or was
stopped while the sweep read the pages is found by one of the two
looks, and pages that pass were one set while they were read.
`summ-results.js` reads
the pages, and refuses a set with
a page missing, given twice or past the last, a page holding fewer or
more rows than its first line says it returned, two pages that name a
different number of pages or a different total, or rows that do not add
up to the total. Pages saved while Summ's rows changed between them disagree on one
of these when the change moved Summ's total. A change that kept the
total, such as one row removed and another added, passes every check,
since each compares counts, not rows: a row the change moved off both
pages is then missing from the set, and its legs would be booked again as
ones Summ lacks. So the wallet is neither synced in Summ nor its rows
edited from the first page saved until the sweep has run
([summ-sweep.js](../summ-sweep/README.md#run)).
The range runs from the start of its first day to the start of the day
after its last, both in the range's time zone, which the run says, with
the span in UTC; its blocks run from the first block of the first day to
the last block of the last. The sweep takes every row of the saved pages
as one of the range, and checks no row's time against it, so the pages
must hold the span's rows and no others
([summ-sweep.js](../summ-sweep/README.md#run) says how to save them): a
row from outside it matches no leg, and is listed among Summ's legs no
chain leg matched, or, one entered by hand, among the rows entered by
hand, standing for no transaction, while a transaction of the span the pages lack is
booked as one Summ lacks. A range whose first day begins after the chain's
newest block is refused, since the chain holds none of it yet; one whose
last day ends after that block runs up to it, and the run warns of it as
it ends, since a run once the day has ended sweeps the rest. A `--summ-synced-to` after
today is refused, since Summ's sync cannot have run on a day still to
come.

Besides a row's amounts, `summ-results.js` keeps the value in USD that
Summ prints after each side's amounts, and the codes of the warnings Summ
marks the row with, such as `missingPrice`
([Rows With a Missing Price](#rows-with-a-missing-price)). Summ's pages
print no fee. For each token whose symbol in Summ the owner's settings
give another token too ([Tokens Summ Prints Alike](#tokens-summ-prints-alike)),
the sweep can also take the pages of the same query of Summ's rows,
filtered for that token's currency with Summ's filter `txCurrency`:
`--summ-token-results` names the token's contract, then the files of its
pages, and is given once for each token. The command line refuses a file
given before any contract, a contract with no files after it, and a
token given twice. `summ-results.js` reads each token's pages as it
reads the main pages, and `token-check.js` refuses a row of them that no
row of the main pages holds with the same Transaction IDs, which Summ
never changes: the pages were then saved while Summ's rows changed. Each
of these stops the run before the chain is asked anything.

The chain's facts are in the top `config-example.json`, under
`pulsechain`, with the owner's top `config.json`, in the folder of the
user's own files ([Settings Files](#settings-files)), laid over them
fact by fact: the endpoint, the chain's id, the position
manager, WPLS, the mediator of the bridge from Ethereum and the hours a
bridge may take ([Bridges from Ethereum](#bridges-from-ethereum)), the
widest span of a log search, the spacing and size of
requests, and the spacing of trace requests. The owner's own
settings are in `summ-sweep/config.json`, in that folder, outside the
repo, which is public: the path of his Summ template; his own wallets, each
with its name; the tokens he counts as
spam, and those he receives as income; and each token's symbols in Summ
and in a csv, where they differ from its contract's own
(`owner-lists.js`). `summ-sweep/config-example.json` shows the shape.
`summ-sweep/settings.js` checks both files against their JSON Schemas
before the sweep takes a setting (see [Settings Files](#settings-files)).
The endpoint must keep past state and offer the trace methods, as for the
history.

### Legs and the Match

`legs.js` makes the chain's legs from the history's logs: a Transfer of
a token, or an ERC-404 token's ERC20Transfer, an NFT, such as a
position's, as a leg of 1, and wrapping or unwrapping PLS as a leg of
WPLS. A transfer from the wallet to itself is two legs, one out and one
in. An ERC-20 Transfer has three topics, the event and the two
addresses, and its amount as one 32-byte word of data, as an
ERC20Transfer has; an NFT's has a fourth topic, the token's id, and its
contract gives no decimals, as ERC-721 defines none. By the owner's rule
of 2026-12-30, an ERC-404 token is read by its ERC-20 amounts, and the
NFTs its own contract logs beside them are left out
([ERC-404 Tokens](engineering.md#erc-404-tokens) says how the sweep
tells them apart). Any other four-topic Transfer whose
contract gives decimals may be an ERC-20 that puts its amount in a
topic, so it gives no leg, nor does a log of a move of any other shape,
as a contract that follows no standard can emit: the sweep reports each
among its problems, with its transaction and why, since the history then
holds a move it cannot read. A Transfer of 0
tokens, or a wrap or unwrap of 0,
moves nothing, so it gives no leg and nothing is reported: a transaction
the wallet sent with no other leg is then one that moved no token, whose
gas is a Fee row when Summ holds nothing of it, and one another wallet
sent is nothing of the wallet's. A leg's time is its block's: the search
for the wallet's transactions has already read the block of each one the
wallet sent, so the sweep reads only the other blocks the logs name.

Every address the sweep keeps, on a leg, a Summ row or the owner's lists,
is held in EIP-55's mixed case, as LP Ranger holds them: ethers'
`getAddress` writes it that way from small letters, capitals or EIP-55's
own case, and refuses a mixed case whose checksum fails, as the sweep's
command line refuses such a `--wallet`. The owner's settings can give an
address in any letter case, since their reader puts each in EIP-55's case
first ([Settings Files](#settings-files)). One
address then has one spelling, so the sweep's maps and matches find it
by its text. An address taken straight from the chain's answers, such as
a transaction's receiver, is compared without regard to case
(`sameAddress`). Transaction hashes, which carry no checksum, are held in
lower case.

`match.js` makes Summ's legs from its rows: each amount on a row is a leg
in or out. A transfer between two of the owner's wallets is one row
holding both sides, so only the swept wallet's side counts. A row entered
by hand carries no transaction's hash, only one Summ makes up, ending in
`-manual`. By the owner's rule of 2026-12-22, such a row counts as
missing: the match leaves it out (`rowsEnteredByHand`), so the legs of
the transaction it stands for are booked like any Summ lacks, each of
their rows saying it replaces the row entered by hand, and the report
lists the row (`enteredByHand`), with the `trade` each of its legs is to
be set to once the csv is imported: `ignoreIn` for a leg in, `ignoreOut`
for one out. The transaction it stands for is the one whose legs have
its time, when one transaction does, and, when more than one does, the
only one with a leg of an amount the row holds; a row neither finds
stands for none, and is listed with no hash. PLS is left out of both
sides, since gas and PLS moves are the history's flows of PLS rather than
token legs, but for a transaction whose call the object of farms and
staking pools books: the PLS it sent the contract called, and each
payment of PLS handed back to the wallet in it, are legs of `PLS`, which
match Summ's legs of PLS of that transaction
([V2 Pools, Farms and Yields](#v2-pools-farms-and-yields)). Its gas is no
leg: Summ's pages print no fee on a row, but print the gas of a
transaction they hold nothing else of as an outgoing leg of PLS, on a row
such as an approval or a fee, so of such a transaction Summ's outgoing leg
of PLS whose amount is the transaction's gas, from its receipt, is left
out.

A chain leg matches a Summ leg of the same transaction, direction and
token whose amount holds the leg's amount, one leg to one first, then the
chain's legs of one token added up against one Summ leg. An NFT is a leg
of 1: Summ prints one NFT's quantity as 1 or as 0, either of which
matches it, and the NFTs of one collection that a transaction moved as
one amount, their count, which their legs match once added up. Summ can
print an NFT's id after its collection's symbol, as `BADGE #5`, and an id
after an ERC-404 token's symbol too. By the owner's rule of 2026-12-30,
the id is no part of the symbol: an NFT's leg matches only Summ's leg of
its own id, when Summ prints one, and an ERC-404 token's leg is matched
by its amount alone
([How They Match Summ](engineering.md#how-they-match-summ)). A token is known in
Summ by its contract's symbol in capitals, or, where Summ's symbol for
it differs, by the symbols the owner's settings list for it. A token
whose contract gave no decimals matches nothing, since its amount cannot
be read as a figure, and neither does one whose contract gave no symbol
and that the settings leave out. What is left on each side is a gap: a
chain leg Summ lacks, or a Summ leg the chain does not show, but for a
bridge from Ethereum, whose two sides, under two hashes, the sweep pairs
([Bridges from Ethereum](#bridges-from-ethereum)), and for a token Summ
prints by a symbol the settings do not give it. The legs then left on
both sides are matched once more, as the match pairs them, but with
Summ's legs of a symbol not among the token's (`suggestSymbols`): a
chain leg so matched is one Summ holds by another symbol, so it gets no
row, and the report lists its token as a likely entry for the settings,
with the symbols to list for it, which the owner decides. NFTs and PLS
are not matched so, since an amount of one, or a payment of PLS, is no
evidence that two legs are the same.

#### Amounts as Summ Prints Them

The chain holds an amount exactly, as a whole number of the token's
smallest units; Summ keeps amounts as JavaScript numbers, which hold
about 16 significant digits. Summ prints an amount in one of two forms:
as its JavaScript number, or rounded to 10 significant digits, keeping
every digit of its whole part. A step is the gap between a JavaScript
number and the next one up. Each turn of an amount into a JavaScript
number moves it by up to half a step, and Summ's figures sit at most one
step from the amount they stand for. `amounts.js` turns the chain's
amount into a JavaScript number too, which moves it up to half a step
more, so it matches a figure within two steps of the chain's amount, or
of that amount rounded as Summ rounds.

#### Tokens Summ Prints Alike

Summ's pages give a leg's currency by its symbol alone, and print some
tokens alike: PulseChain's HEX,
`0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39`, and the HEX bridged from
Ethereum, `0x57fde0a71132198BBeC939B98976993d8D89D225`, both as `HEX`.
The owner's settings give such tokens their symbol in common, so a chain
leg of either matches Summ's leg of that symbol and amount, whichever
token Summ holds. `token-check.js` tells which, from each token's pages
([What the Sweep Reads](#what-the-sweep-reads)). Those pages hold the
rows with a leg of the token, each printed whole, so they tell which of
the tokens a row holds, but not which leg is which. For each of Summ's
rows that a chain leg of such a token matched, the tokens whose pages
hold the row are compared with the tokens of the chain's legs matched to
its legs of that symbol:

- **The same one token:** the row passes.
- **The same two or more:** the pages cannot show a row whose legs are
  the wrong way round, so the report lists the row for Claude to read
  each leg's contract with Summ's `inspect_transaction`.
- **Any other difference:** a fix. Summ holds a leg as a token the chain
  did not move in that transaction, or, when no token's pages hold the
  row, as another token of that symbol, such as HEX on Ethereum.

When one of a symbol's tokens has no pages, its legs are checked by
symbol alone, and the report names that among its problems. A token the
chain moved that prints as the symbol but that the owner's settings do
not list under it, a third, such as a distributor's token that calls
itself HEX, has no pages, so the row is compared by the listed tokens
alone: a row of the third token alone passes unless a listed token's
pages hold it, a fix then, and a row of it and a listed token goes to
`inspect_transaction`. The report names each third token among its
problems, with how many legs of it Summ's legs of the symbol matched, for
the owner to list it under the symbol and give its pages.

#### Bridges from Ethereum

PulseChain's bridge from Ethereum carries a token in two transactions,
one on each chain. On Ethereum, the wallet sends the token to the
bridge. On PulseChain, the bridge's validators send a transaction, from
15 to 50 minutes later in the owner's sweeps, in which the bridge's
mediator, `0x4fD0aaa7506f3d9cB8274bdB946Ec42A1b8751Ef`, mints the token
to the wallet, or hands back one of PulseChain's own that went to
Ethereum, and emits a TokensBridged event naming the token, the wallet
and the amount. Summ holds such a bridge as one Bridge row, of the
category `bridge-transfer`, under the Ethereum transaction's hash: its
outgoing side is the wallet's Ethereum account's, and its incoming side
the PulseChain wallet's, at the same address. The match pairs legs
within one transaction, so it leaves the token Summ lacks, under the
PulseChain hash, and the Bridge row's legs, under the Ethereum hash.

`bridges.js` pairs them. A leg in that a TokensBridged event of the
mediator names, with the wallet and the leg's amount, in the receipt the
sweep read of its transaction, is a leg of the bridge. Among the legs
the matches left, each leg of the bridge pairs with the incoming leg of
a Bridge row Summ's legs no leg matched: of the same token and an amount
it holds, as the match reads amounts, made at most the chain's
`bridgeWindowHours`, 24 as it ships, before the leg. The legs are taken
in the order of their times, and each pairs with the earliest such row
not yet paired, as the bridge carries tokens in the order they were
sent, so two bridges of one amount of one token, sent minutes apart,
pair in that order. A pair is no gap: the leg leaves the legs Summ
lacks, and the row's legs, its Ethereum side among them, leave Summ's
legs no leg matched; the report lists the pair.

A leg of the bridge with no pair is booked as Bridge In
([The Rules](#the-rules)), whose description says to check the wallet's
Ethereum account in Summ for the Bridge Out of it, which would hold it
already, and a Bridge row with no pair is named likewise: each is among
the report's problems, which the run prints as warnings
([What the Sweep Writes](#what-the-sweep-writes)). A token on the
owner's list of spam is left to the spam rule, as anyone can bridge a
token to the wallet, and a Bridge row of a transaction the history holds
is the wallet's own on PulseChain, a bridge to Ethereum, whose PulseChain
side the match takes. The sweep reads only the range's blocks, so a
Bridge row made in the last hours of the range can be named for a token
minted after the range ends.

### Withdrawals from Positions

A withdrawal from a 9mm V3 position is two events of the position
manager: DecreaseLiquidity, which moves the principal out of the pool's
liquidity and states its amounts, and Collect, which pays out what the
position is owed, the principal and the fees it earned. The two can come
in the same transaction or in different ones, so the principal a collect
pays out is what the position still owes of its principal: the sum of its
DecreaseLiquidity amounts since its last collect, and what earlier Collect
events left owed (item 2 below); its fees are the rest of what the wallet
received.

1. `liquidity-events.js` reads the position manager's liquidity events
   from the receipt of each transaction the wallet sent to the position
   manager, a receipt the history read already, so no endpoint is asked
   again: IncreaseLiquidity, DecreaseLiquidity and Collect, each with the
   position's NFT id and its two amounts, in the order of the receipt's
   logs. A liquidity event is a log of the position manager's with two
   topics, the event's and the NFT id; its NFT's Transfer and Approval
   carry four, and are passed over. The reading is a second copy of LP
   Ranger's, in its bookkeeping tool;
   [Share LP Ranger's Code Through a Project of Its Own](roadmap/nice-to-haves/project_share_lp_ranger_code.md)
   says why, and how one copy would be left.
2. `positions.js` works out each coin's principal and fees. A pool holds
   two coins, ordered by their contract addresses read as numbers, lowest
   first, so each coin the wallet received is placed on its side by its
   address; as text in EIP-55's mixed case, two addresses can sort the
   other way. The fee comes from what the wallet received, its legs,
   rather than from the Collect event: that event states the amounts the
   position manager asked the pool for, and the pool sends what it owes
   the position, which can be less. A collect it cannot split is
   reported, never guessed at: one of a transaction with more than one
   Collect event, of two positions or of one, one whose coins cannot be
   placed on the two sides, and one whose coins the
   wallet received less of than its principal, or none of. The position
   manager takes off what the position is owed the amounts a Collect event
   names, whoever receives the coins, so the principal those amounts leave
   owed waits for the next collect.
3. `splits.js` sorts each coin with principal into Summ's three cases.
   Summ holds the whole amount on one leg: the leg is a fix, to be set to
   the principal and the category Remove liquidity through Summ's
   connector, and the fee becomes an income row, or, for a token with no
   symbol a csv can carry, a question. A coin with no fee needs only the
   category, so its leg is a fix only when Summ books it as other than
   Remove liquidity. Summ holds the principal
   and the fee as two legs: the coin is reconciled. Summ holds neither:
   both parts are legs Summ lacks. A coin with no principal is all fees:
   its legs are matched, and booked when Summ lacks them, as any other
   leg ([Rows for What Summ Lacks](#rows-for-what-summ-lacks)). When Summ
   holds its whole amount on one leg that it books as other than Income,
   that leg is a fix, with a principal of 0, to be set to Income.

The sweep reads one range of blocks, so a DecreaseLiquidity before the
range does not show in it. The position manager adds what a
DecreaseLiquidity takes out to the coins the position is owed, and a
Collect pays them out, so `owed.js` asks the position manager's
`positions` of each position collected in the range, at the block before
the range, unless the wallet got the position's NFT minted within it.
The first collect in the range of a position owed coins then is reported
as one the sweep cannot split, and its coins Summ lacks become questions,
since part of what it paid may be principal from before the range, as
the owner's skill asks of a collect whose principal is not known. So is
each later collect of the position until the Collect events in the range
have paid out, past the range's own principal, which they pay first, all
it was owed when the range began.

When a pool holds WPLS, the position manager can unwrap it and pay the
wallet PLS inside the transaction, which logs no Transfer. That PLS,
counted as WPLS, places the coins on their sides, but it has no token
leg to match, so the sweep reports it as a problem, whether it holds
principal or fees alone.

### V2 Pools, Farms and Yields

A V2 pool, such as 9mm's V2 pools or PulseX's, holds two coins, and its
share is an ERC-20 token of the pool's own, its LP token
([docs/glossary.md](glossary.md)). A deposit sends the pool both coins,
and the pool mints LP tokens to the depositor; a withdrawal hands the
pool back its LP tokens, which it burns, and it pays out its coins. A
farm takes a token, often a pool's LP token, and pays rewards in another
for the time it holds it, and a staking pool or a mint pays a yield of
its own. The owner books each leg of them, by the owner's log journal and
answers, as the table gives, with the type of its row in a
csv and Summ's category of it, the value its connector sets as a leg's
`trade`:

| What the leg did | Its row | Summ's category |
| --- | --- | --- |
| A coin sent to a V2 pool | Add Liquidity | `addLiquidity` |
| The LP token the pool mints to the wallet | Receive LP Token | `receivingLiquidityProviderToken` |
| The LP token handed back to the pool | Return LP Token | `returningLiquidityProviderToken` |
| A coin the pool pays out | Remove Liquidity | `removeLiquidity` |
| A token sent to a farm | Staking Deposit | `stakingDeposit` |
| The token a farm hands back | Staking Withdrawal | `stakingWithdrawal` |
| A yield, such as a farm's rewards, as Income | Income | `income` |
| A yield, as Created Property | Staking Withdrawal | `stakingWithdrawal` |
| A token or PLS sent in a call that pays a yield | Staking Deposit | `stakingDeposit` |
| What a call booked as Income pays that hands back the owner's deposits | Staking Withdrawal | `stakingWithdrawal` |

A V2 pool pays its fees within the coins it pays out, so all of a
withdrawal's coins are Remove Liquidity, and none is split out as
Income, as a 9mm V3 position's fees are
([Withdrawals from Positions](#withdrawals-from-positions)).

A yield, such as a farm's rewards, the end of a stake or a mint off one,
is Income, taxed as the wallet receives it, or Created Property, taxed
only when it is disposed of, which the owner books as Staking
Withdrawal, as Summ holds the end of a HEX stake, its yield within the
stake handed back. Neither the chain nor the token can say which: one
token can be either, as HDRN minted off a HEX stake is Created Property
while HDRN's staking pays Income. Nor can Summ's categories, as every
staking pool, farm and mint works its own way. The owner's Crypto
Transaction Log Journal, a document kept by hand, marks which,
transaction by transaction. A yield is paid in a call of a contract's,
the function the wallet's transaction called, which the first 4 bytes of
the transaction's data name, its selector, so the journal's mark of one
transaction holds for each of that contract's transactions of that call.

The object of farms and staking pools holds the marks
(`farms-and-staking-pools.js`): each contract, and the booking of what
each of its calls pays the wallet, `income` or `createdProperty`, by the
call's selector, which Claude builds from the journal and keeps up to
date (the owner's decision of 2026-12-30). The sweep is given it as a
json file, by `--farms-and-staking-pools`, or, from a program, as
`sweepWallet`'s `farmsAndStakingPools`, and cannot run without it:
without it, or with one that fails its check, the sweep stops before it
reads the chain. `{}`, which books no call, will do. In a transaction the
wallet sent whose call the object books, the PLS it sent the contract
called, and each payment of PLS handed back to it, are legs too
(`coinLegs`, `sweep.js`), which match Summ's legs of PLS of the
transaction but its gas ([Legs and the Match](#legs-and-the-match)), and
each leg, of a token or of PLS, that no pool or farm
gave a role is the call's: a leg out is a Staking Deposit, and a leg in
is booked as the object books the call, so no such transaction is a
swap. A token the wallet received in a call the object does not book,
that no other rule books, is a question, and the call an error: the
report lists each such call once (`errors`), with its transactions, for
the journal to be read for, and the run prints each as a warning.

What the owner's wallets put into a contract comes back first (the
owner's rule of 2026-12-30). Of what a call the object books as Income
paid the wallet from the contract called, the part up to what the
owner's wallets have put into that contract, and not had back, is a
deposit handed back, a Staking Withdrawal, and only the rest is Income.
The rule holds for a farm's call too (the owner's decision of
2026-12-30), so the count decides what a farm pays in a call booked as
Income, not the farm's Withdraw events (step 2 below).
`deposits.js` counts it from the chain, never from the journal, for each
contract a call booked as Income paid the wallet from in the range, from
the block that made the contract (`creationBlock`). Tokens are counted
from every one of the owner's wallets, the swept one and those of his
settings, by their moves with the contract, in Transfer or ERC20Transfer
logs of an ERC-20's shape (`contractTransfers`;
[ERC-404 Tokens](engineering.md#erc-404-tokens)).
PLS moves without a log, so it is counted from the swept wallet alone,
from the transactions it sent the contract: the PLS each sent, and the
PLS the contract handed back in each (the owner's decision of
2026-12-30). Those before the range are read only when a call booked as
Income paid the wallet PLS in it, and only those sent to such a contract
are traced. What a router or another contract put in for a wallet is not
counted, nor PLS put in by a call inside another contract's. The count
is one for each contract and token, not for each stake in it, which the
chain does not always tell apart: the deposits and payments are taken in
the chain's order, by block, a block's deposits before its payments, then
by place in the block, and each payment takes what is left of the
deposits first. All of it is read through the local cache, which the
sweep keeps in the folder `--cache` names
([A Wallet's History](#a-wallets-history)), so a later sweep reads only
what is new. A payment all of which hands back the deposits is a Staking
Withdrawal, one none of which does stays Income, and one of both is
split (`splits.js`), as a 9mm V3 position's coin is
([Withdrawals from Positions](#withdrawals-from-positions)), the part
handed back in place of the principal, and Staking Withdrawal in place of
Remove liquidity: Summ holding the whole payment on one leg, the leg is a
fix, to be set to the part handed back, as Staking Withdrawal, and the
rest is an income row; Summ holding neither part, both are rows. Summ's
one leg can hold the sum of more than one of the call's legs, as of a
payment made in two transfers of one token: the fix is then of Summ's
whole leg (`stakeSplits`), set to all that its legs hand back, and the
income row holds the rest, so that the two together hold all the call
paid. A leg of Summ's that holds a payment all of which hands back the
deposits, beside one of Income, is fixed the same way, and one that
holds a payment part deposit handed back beside a leg of another kind
is a problem, with no fix. Each fix names the category its principal is
set to (`principalCategory`).

1. `pool-events.js` reads the events of V2 pools and farms from the
   receipt of each transaction the wallet sent, a receipt the history
   read already, so no endpoint is asked again. Each event is known by
   its first topic, the keccak256 of its signature, and by its shape: the
   number of its topics and of the 32-byte words of its data. A pool logs
   Mint for a deposit and Burn for a withdrawal, and with each, Sync,
   which states the coins it holds after it; a Mint or a Burn counts only
   when the same contract logs a Sync too, as every V2 pool does. A Burn
   names the receiver of the coins: the wallet, or a router that passes
   them on, as one does that unwraps the pool's WPLS into PLS, so its
   record names the tokens the pool paid that receiver too. A farm in the
   manner of SushiSwap's MasterChef, which most farms copy, logs Deposit,
   Withdraw, EmergencyWithdraw, which hands the token back and pays no
   rewards, or Harvest, each naming the user, the farm's pool and the
   amount; only those that name the wallet count.
2. `pool-roles.js` gives each of the wallet's legs in such a transaction
   its role. A pool that logged a Mint and minted its LP token to the
   wallet took a deposit: that leg is Receive LP Token, and each leg out
   to the pool is Add Liquidity. A pool that logged a Burn, and to which
   the wallet sent its LP token, paid a withdrawal: that leg is Return LP
   Token, and each leg in from the pool, or from the Burn's receiver of a
   token the pool paid it, is Remove Liquidity. In a transaction the
   wallet sent to a farm that logged an event naming the wallet, each leg
   out to the farm is a Staking Deposit, when the farm logged a Deposit of
   more than 0; the leg in from the farm of the amount a Withdraw or an
   EmergencyWithdraw states is a Staking Withdrawal; and every other leg
   in from the farm is its rewards, booked as the object of farms and
   staking pools books the farm's call, or a question, and the call an
   error, when it does not list the call.
   When no leg in holds a
   withdrawal's amount, as when a farm keeps a fee of it, the withdrawal
   cannot be told from the rewards, so each leg in from the farm is a
   question. But when the object books the farm's call as Income, each
   leg in from the farm is booked by the count of what the owner's
   wallets put into it, which comes back first, as a call's legs are
   (below), the legs that hold its withdrawals taking the count before
   its other legs, as a farm can pay its rewards of the token staked
   before the stake, and none is a question: a leg that holds a
   withdrawal's amount, all of which the count hands back, is a Staking
   Withdrawal from the farm's pool, as its Withdraw states,
   and one of which the count hands back less is booked by the count,
   with a problem that says so, since what came back before counts first,
   and a stake a router or a wallet outside the owner's settings put in is
   not counted. The PLS a router wraps for a deposit, or unwraps and pays out
   for a withdrawal, and any PLS a farm pays in a call the object does not
   book, moves without a log, so the rows give its amount in their
   descriptions, and the csv holds no row for it; the PLS of a call the
   object books has legs of its own. A leg of an NFT, and any leg none of these fits, has no role,
   and goes to the other rules ([The Rules](#the-rules)).
3. `categories.js` checks the category of each leg with a role that Summ
   holds. The match pairs a leg with Summ's leg of the same token,
   direction and amount, whatever Summ's category, so Summ's sync can hold
   every leg of a farm's deposit and book it as a trade of the LP token
   for the reward. Summ's pages print one category for a row, its Action
   Category, and Summ makes a row of the legs of one category, or of a
   group of its own, which its connector lists with the categories:
   `provide-liquidity-trade`, of a deposit's coins and its LP token,
   `remove-liquidity-trade`, of a withdrawal's, and `stake-deposit-group`
   and `stake-withdrawal-group`, of staking. So a role passes its own
   category and its group's. A leg Summ books in any other category is a
   fix (`categoryFixes`), with the category to set, which Claude makes
   through Summ's connector, on the owner's yes. A leg Summ ignores, as
   Ignore In or Ignore Out, is left alone, as ignoring a leg is the
   owner's choice, and so is a leg the sweep asks about, and each of
   Summ's legs that a split's fix sets, or a split's problem holds
   (`stakeSplits`). One of Summ's
   legs that holds the sum of legs of two roles, which no one category
   books, is reported as a problem.

### Rows for What Summ Lacks

What Summ lacks, once the match and the splits are done, is the legs and
parts left over, and the transactions the wallet sent that Summ holds
nothing of and that moved no token. `gaps.js` books them by the rules of
the owner's skill for missing transactions (`gap-rules.js` holds the
rules), and a leg no rule books is a question for the owner in the
report, never a guess.

#### The Rules

The legs of one transaction are booked by what the chain shows it did.
A row needs its token's decimals and a symbol a csv can carry: the
symbol the owner's settings give for the token, or else its contract's,
unless the contract gave none, a blank one, or PLS, which a token can
take to pass for the chain's own coin and which the Summ csv utility
refuses on a token's row; a leg of PLS itself, of a call the object of
farms and staking pools books, takes `PLS`. So a leg of a token that
lacks either is a question before any rule is tried. Of the other legs, the first rule
that fits a leg books it:

1. **A part of a withdrawal from a position**: the principal is Remove
   liquidity, and the fees are Income. **A part of a payment of a call
   the object of farms and staking pools books as Income** that hands
   back the owner's deposits in part: the part handed back is Staking
   Withdrawal, and the rest Income.
2. **A transaction the wallet sent to the position manager**: a token out
   is a deposit, Add liquidity, to the position its IncreaseLiquidity
   event names, or else to the one whose NFT the transaction minted; the
   position's NFT the position manager mints to the wallet is Receive LP
   token, and the one it burns, Return LP token, while an NFT sent or
   received in a transfer goes to the rules below; a coin
   in that a collect with no principal paid is Income, all of it fees.
   The PLS a deposit paid the position manager, less what the manager
   handed back, moves without a log, so the deposit's rows give its amount
   in their descriptions, and the csv holds no row for it.
3. **A leg of a V2 pool, a farm, or a call that pays a yield**, in a
   transaction the wallet sent: the booking of its role
   ([V2 Pools, Farms and Yields](#v2-pools-farms-and-yields)), Add
   Liquidity and Receive LP Token for a deposit into a V2 pool, Return LP
   Token and Remove Liquidity for a withdrawal from one, Staking Deposit
   and Staking Withdrawal for a farm's, and, for a yield, such as a farm's
   rewards, a stake's end or a mint, Income, or Created Property, as
   Staking Withdrawal, as the object of farms and staking pools books the
   call that paid it, with a Staking Deposit for a token or PLS sent in
   the call, and a Staking Withdrawal for what a payment booked as Income
   hands back of the owner's deposits.
4. **Wrapping PLS**: the WPLS in is Swap in; unwrapping, the WPLS out is
   Swap out. The PLS side moves without a log, so it has no row.
5. **A swap**: a transaction the wallet sent in which one asset, a token
   or PLS, went out and one other came in, counting every leg the wallet
   has in it, matched or not, and the PLS it sent and was handed back.
   Each token's legs Summ lacks are added up, in less out: a Buy row when
   more came in, a Sell row when more went out. A transaction with more
   than one asset on a side, such as adding liquidity to a pool of two
   tokens, is no swap here, and its legs go to the other rules.
6. **A token on the owner's list of spam**, coming in: Spam.
7. **A token the bridge from Ethereum brought the wallet** that no
   Bridge row of Summ's pairs with
   ([Bridges from Ethereum](#bridges-from-ethereum)): Bridge In, from
   the zero address for a token the mediator minted, or from the
   mediator for one it handed back, whose description says to check the
   wallet's Ethereum account in Summ for the Bridge Out of it.
8. **A token from or to one of the owner's other wallets**: Receive or
   Send, with the wallet's name in the description.
9. **A token the wallet received in a transaction it sent, whose call
   the object of farms and staking pools does not book**: a question,
   with the call, and the call an error, as only the owner's log journal
   says whether a yield is Income or Created Property.
10. **A token on the owner's list of income tokens**, coming in: Income.
   Rule 9 takes every such token of a transaction the wallet sent, so
   this rule books only those of transactions it did not send.

The swap rule looks at the whole transaction, every leg the wallet has
in it, so it is tried on a transaction before the other rules are tried
on its legs. It takes no transaction to the position manager, none with
a leg of a V2 pool or a farm, none with an NFT and none that wraps or
unwraps PLS, so rules 1 to 4 come first in effect, and a token on the spam list that comes in as a swap's other side
is booked as a Buy, as the owner's skill books the incoming side of a
swap. Nor does it take a transaction with a leg whose token lacks its
decimals or a symbol a csv can carry: that leg is a question, and the
transaction's other legs go through the other rules, so a token on the
spam list that came in is booked as Spam.

Every other leg is a question: a token or an NFT sent to or received
from an address on none of the owner's lists, a token or an NFT burned
or minted outside a transaction the wallet sent to the position manager
or a V2 pool's deposit, a transfer from the wallet to itself, a coin of
a collect the sweep could not split, a coin the position manager paid
that no collect in the transaction accounts for, a token a farm paid
when the sweep cannot tell its withdrawal from its rewards, a farm's
rewards or any token received in a call the object of farms and staking
pools does not book, and a swap's token whose legs Summ lacks, in and
out, add up to nothing.
The legs of one token and one direction make one row, and the row says
how many legs it adds up; the legs of a pool or a farm are kept apart by
their roles, so a farm's withdrawal and its rewards of one token make
two rows. The NFTs of one collection that the
transaction moved in one direction, to or from one address, make one
row, or one question, of their count, as Summ holds such a batch as one
amount; a 9mm V3 position's NFT stays alone, by its id, as each is a
position of its own.

#### What Every Row of a Transaction Shares

Once the rules have booked a transaction's legs, `gaps.js` gives its rows
three facts about the transaction as a whole:

- **How much of it Summ holds**, in the description, by the buckets of
  the owner's skill for missing transactions: nothing (bucket B);
  only its gas, as an approval (bucket A); or part of it, named by the
  categories Summ gave that part (bucket A). A row entered by hand that
  stands for the transaction is no part Summ holds
  ([Legs and the Match](#legs-and-the-match)): the description says this
  row replaces it, its legs to be set to Ignore In or Ignore Out once the
  csv is imported, and a transaction Summ holds only so is bucket D.
- **Its gas**: when the wallet sent the transaction and Summ holds nothing
  of it, or only a row entered by hand, its gas goes on its first row, and
  on no other, so Summ counts it once. When the transaction has no row, only questions, its questions
  say so.
- **Summ's sync**: the run is given the day of Summ's newest sync of the
  wallet (`--summ-synced-to`), a date in UTC, the time zone Summ must be
  set to ([Summ's Time Zone](../README.md#summs-time-zone)). Summ's newest
  row of a wallet is no guide: it is the newest transaction Summ holds,
  which can be older than the point its sync reached. A date says no
  more, so the run takes the start of that day, 00:00:00 UTC, as the
  point the sync is sure to have read the wallet's transactions up to: a
  transaction later than that is one the sync may not have read, so its
  rows say so, and carry no gas, for Summ's sync to bring.

A transaction the wallet sent that Summ holds nothing of and that moved
no token gets nothing when it is later than the start of the day of
Summ's newest sync, for Summ's sync to bring: no row in the csv, and no
question in the report. Since the run counts from the start of that
day, this includes one sent that day before the sync ran; if Summ still
holds nothing of it after a sync on a later day, a sweep of that day
given that sync's day books it or asks about it. Otherwise, one that
created a contract is a question, failed or not; one that failed is a
Fee row of its gas, and so is one that moved no PLS either, as an
approval does; and one that moved PLS is a question, since the sweep
writes rows of PLS only for the calls the object of farms and staking
pools books, whose PLS is made into legs.

### Rows With a Missing Price

Summ marks a row with the warning `missingPrice` when it knows no price
for one of the row's legs, and values that leg at zero. A match of
amounts passes such a row, so `missing-prices.js` lists each, by time,
with the leg most likely unpriced:

- **A side valued at 0:** its amounts.
- **Every side printed has a value:** the fee, which Summ's pages never
  print, with the transaction's gas, from the flows of the wallet's own
  transactions ([A Wallet's History](#a-wallets-history)), when the
  wallet sent it.
- **A side printed with no value:** the leg is unknown.

### What the Sweep Writes

A sweep writes two files, at the paths its command line names, and
neither over a file already there without `--replace`, saves its rows
in a third, in the system's temp folder, and, given `--cache`, keeps
what it read of final blocks in the folder that option names
([A Wallet's History](#a-wallets-history)), whose files hold the
wallets' history, so the folder is kept out of any repo:

- **The csv**, of the income rows of the fixes' fees and the rows for
  what Summ lacks, through crypto-price-fetchers' Summ csv utility, the
  one way a csv for Summ is written: it takes the header from the owner's
  template, checks every row against Summ's rules, and writes nothing
  while a row breaks one. A sweep with no rows writes no csv, nor does one
  with a row the utility refuses
  ([Rows the Utility Refuses](#rows-the-utility-refuses)); either, with
  `--replace`, removes the csv already at its path, whose rows, of the
  run before, may already be in Summ.
- **The report**, as json, written by `report.js`: the fixes, each with
  the ids Summ gave its leg and the category its principal takes
  (`principalCategory`), a 9mm V3 position's with its NFT's id
  (`nftId`), and a payment part deposit handed back with `kind` `stake`,
  the `contract` and the call's `selector`; the legs of V2 pools and farms Summ books in
  the wrong category, and of the calls the object of farms and staking
  pools books (`categoryFixes`), each with its leg, the category
  to set (`trade`), its name in Summ's app (`label`), the description a
  row of it would carry (`booking`) and Summ's leg
  ([V2 Pools, Farms and Yields](#v2-pools-farms-and-yields)); the errors
  (`errors`), each call that paid the wallet what the object of farms and
  staking pools does not book, with what is wrong (`message`), the
  contract, the call's selector and the hashes of its transactions, by
  time; the legs and parts Summ lacks; the
  questions, each with its legs and the reason no rule books them; Summ's
  legs no chain leg matched; the tokens Summ prints by a symbol the
  owner's settings do not give them (`symbolSuggestions`), each with its
  contract (`token`), its contract's symbol or null (`symbol`), the
  symbols Summ printed it by (`printedAs`), the symbols to list for it in
  `summSymbols` (`summSymbols`) and the hashes of its transactions, by
  time ([Legs and the Match](#legs-and-the-match)); the bridges from
  Ethereum (`bridges`), each
  a token the bridge brought the wallet, with its hash, time, token,
  amount and decimals, and the hash, time and leg of the Bridge row it
  pairs with ([Bridges from Ethereum](#bridges-from-ethereum)); the rows
  entered by hand (`enteredByHand`),
  each with the transaction it stands for, or none, and each leg's
  Ignore In or Ignore Out ([Legs and the Match](#legs-and-the-match));
  the rows with a missing price
  (`missingPrices`), each with the leg most likely unpriced; the rows
  with a leg Summ holds as the wrong one of the tokens it prints alike
  (`tokenFixes`), and those whose legs only `inspect_transaction` can
  tell apart (`tokenUnsettled`), each with its legs, the tokens the chain
  moved and the tokens whose pages hold it; the problems, each with its
  transaction's hash, or, for legs checked by symbol alone, their symbol,
  a row the csv utility refused among them; and the start of the day the
  run was given for Summ's newest sync. The
  chain's amounts are written as decimal text of the token's smallest
  units, and a question's leg also gives its amount in whole tokens with
  its csv symbol, such as `2 TKN`, when the token's decimals and that
  symbol are known. A leg of Summ's, in a fix or among those no chain leg
  matched, gives its amount as Summ prints it, in whole tokens
  ([Amounts as Summ Prints Them](#amounts-as-summ-prints-them)).
- **The saved rows**, `rows.json` (`saved-rows.js`), in a folder of its
  own in the system's temp folder, `/tmp` on Linux, named `summ-sweep-`
  and six letters and digits, which only the user can open: every row of
  the run, saved as soon as the sweep has made them, before the utility
  checks them, as json in the form the utility's own command reads with
  `--rows`, each amount as `{raw, decimals}`, with `raw` as decimal text
  of the token's smallest units. The run says where it saved them. A run
  with no rows saves none. The file stays until the computer clears its
  temp folder, as many Linux systems do at each start, so a file to keep
  longer is copied elsewhere. It is the one file the repo's tools write
  where no option names it, by the owner's decision of 2026-12-29: the
  temp folder is the system's, never one npm empties at an update.

Addresses are in EIP-55's mixed case in the report, and in the csv: the
Summ csv utility writes each address in its canonical form.

Before it asks the chain anything, the run checks that neither path is
taken, unless `--replace` is given, even for a run that turns out to have
no rows, which only the sweep can tell, so a file in the way stops the
run before its hours of reading, not after; and it reads the template's
header and parses Summ's pages. So a mistake in an option, a setting or a
page leaves both files unwritten. Once the report is written, the run
prints a summary of what it found and where it saved the rows, then its
warnings on stderr, so none is missed among the lines of its progress:
that the range's last day ends after the chain's newest block, when it
does; each of the report's problems, a line of its own; each of its
errors, and each token Summ prints by a symbol the owner's settings do
not give it, with the entry to list, each followed by the hashes of its
transactions; and, when the utility refused a row, the steps that
follow. Each line of a warning is
in bold Black on Road Sign Yellow, LP Ranger's colors of a warning, when
stderr is a terminal, and plain when it goes to a file or a pipe
(`printWarning`, `lib/terminal-colors.js`,
[Colors](engineering.md#colors)).
The run ends with exit code 0 when the report was written, and with it
the csv, when there were rows, or, when the utility refused a row, the
steps that write the csv from the saved rows; 1 when the report was not
written.

#### Rows the Utility Refuses

The utility refuses a row that breaks one of Summ's rules, such as one
with an amount of zero. A refusal means a bug: in the sweep, which made
the row, or in the utility, which refused it wrongly. A sweep of a year
can read the chain for hours before it has its rows, so a refused row
costs none of that work: the run writes the
report, with each refused row among its problems, by its number in the
saved rows, its transaction's hash, its type, amount and token, and the
utility's reason; it writes no csv, since a csv lacking a row would book
the year without it; and it ends its warnings with one that says so and
gives the steps that write the csv from the saved rows: correct each
refused row in the saved rows, or remove it and add its transaction to
Summ by hand, then run the utility on them with the first command, which
runs the copy of the utility the sweep installs, typed in any folder,
`node '<the sweep's copy of crypto-price-fetchers>/bin/summ-csv.js' --rows '<the saved rows>' --template '<the template>' --out '<the csv>'`;
or, when the utility refused a row wrongly, fix the utility in a clone of
crypto-price-fetchers, and run the same options through its own command,
`npm run summ-csv -- …`, in that clone's folder. Each command is complete,
with the absolute paths of this run, each in single quotes, a quote in it
written as `'\''`, so the shell takes it whole. The run ends with exit
code 0, since its work is kept and the steps finish it.
[Rows the Csv Utility Refuses](../summ-sweep/README.md#rows-the-csv-utility-refuses)
gives the steps in full: how to keep the saved rows through a restart,
find a refused row in them and fix it.

#### Progress

The run prints its progress on stderr, apart from its summary on stdout:
a line as each step starts, and, in the three steps that can take hours,
the search of the logs of the wallet's token transfers, the traces of the
transactions the wallet sent and the search for PLS from elsewhere, a
line of how far the step has come once a minute has passed since the
last line (`progress.js`): the block the search has reached, its share
of the range's blocks and what it has found so far, or how many of the
transactions it has traced. Each line begins with the time since the run
began, in hours, minutes and seconds, such as
`1:02:05 Searching for PLS from elsewhere: at block 23440000, 40% of blocks 22000000 to 25600000, 1131 payments found so far.`
The searches tell their progress through their `onProgress` functions
([A Wallet's History](#a-wallets-history)).

A change in the wallet's balance of PLS that no payment explains stops
the sweep before it matches anything, since a history missing a payment
would be compared as if it were whole.

---

## The Saved Pages of Summ's Results

Claude saves each page of the answer of Summ's connector to a query of a
wallet's transactions as a file, and the Summ sweep reads a set of such
files ([What the Sweep Reads](#what-the-sweep-reads)). Each page is saved
on its own, so a set can lack a page, hold one twice, or mix pages of
two queries. `summ-pages/` (`npm run summ-pages`), the page tool, does
three jobs on a set, each asked for by an option of its own, alone or
together, and run in this order:

1. **The check** (`--check`): `parseSummResults`, the sweep's own reading
   (`summ-sweep/summ-results.js`), refuses the set in each case
   [What the Sweep Reads](#what-the-sweep-reads) lists, as it would for a
   sweep.
2. **The summary** (`--summarize`): the number of rows; of the
   transactions on the chain they belong to, counted by their hashes; of
   the rows entered by hand, whose hash Summ makes up, ending in
   `-manual`; the earliest and latest of the rows' times, whatever order
   the query sorted them in; and the count of each tag Summ writes after a
   row's category, such as `[IGNORED]` on a row Summ hides, and of each
   category, most first and equal counts by name.
3. **The copy** (`--prepare-for-sweep`): each file's bytes, unchanged,
   into `summ-sweep/input/` in the folder the command runs in, as
   `summ-results-<name>-page-<n>.txt`: that folder must hold
   `summ-sweep/input/`, as the repo's top does, where `npm run summ-pages`
   runs the tool, or the copy stops, writing nothing. The name is the set's
   (`--name`), of letters, digits, `.`, `-` and `_`, starting with a letter
   or a digit, so that it holds no folder; the page is the one the file's
   first line gives (`pageCountsOf`). Each copy is readable and writable
   by its owner alone, mode 600, since the pages hold the owner's books,
   and a copy written over is given that mode too. The run lists the
   copies as the sweep's `--summ-results` takes them.

The tool reads each file once, for all three jobs, as the sweep reads
its pages ([What the Sweep Reads](#what-the-sweep-reads)), so the check,
the summary and the copy are of the same bytes, and copies of a locked
set, or a file replaced while it was read, are refused. The summary and
the copy need a whole set, so a set the check refuses
gets neither. The copy writes every file whole into a folder of the
run's own inside `summ-sweep/input/`, then puts each in place in one
step: without `--replace` by a hard link, which fails where a file
already is, and with it by a rename, which replaces the file at once. So
the sweep, or another run, never meets a copy half written, and a copy of
the set already there, or made there meanwhile, is not written over
without `--replace`: the run takes back the copies it put in place that
are still its own, the same file as the one it staged, and leaves no part
of its set (`takeBackCopies`). The run's own folder is removed as the run
ends, however the copy went; a run stopped outright, by Ctrl+C or a kill,
runs no more of its code and leaves it behind, hidden, in
`summ-sweep/input/`. Its name holds the run's process id,
`.summ-pages-<pid>-…`, and each copy first removes every such folder
whose process is no longer running (`removeStoppedRunFolders`).

While it copies, a run holds the set's lock, an empty hidden file beside
the copies named with its process id, `.summ-results-<name>.<pid>.lock`
(`lockPageSet`, `summ-sweep/page-sets.js`). A run makes its own lock
first, with the exclusive flag, which fails where the file is, and then
looks at the set's other locks: one whose process is running, as
`process.kill(pid, 0)` tells, refuses the run, and since each run looks
only after it has made its own, of two runs that start at once at most
one goes on. The lock is given up when the copy is done, or when it
fails having changed nothing. It stays when the run is stopped outright,
or when a copy with `--replace` fails after it has replaced some of the
set's copies, since the set may then mix two sets. A later run of the
set takes over such a lock, whose process has ended, only with
`--replace`, which replaces every copy and removes the set's copies past
its new last page, which an earlier copy of the set with more pages
left. It removes the locks it took over only once its copy has gone
through, so a run that fails having copied nothing leaves the set as
locked as it found it, and the sweep refuses the pages of a set that
has a lock ([What the Sweep Reads](#what-the-sweep-reads)). A process id that
another program has taken since its run stopped makes the lock look
alive for as long as that program runs, so the refusal names the lock's
file, for the owner to remove. A lock's process id is digits alone, so a
lock of a set named like another set's name and a dot, such as `a.1`
beside `a`, is never taken for the other's.

---

## Links to Summ's Transactions Page

Summ's web app shows the owner's transactions on its transactions page,
and the link to that page holds the page's query: `filter`, the rules of
Summ's filter language that pick the rows, the same language Summ's
connector takes; `sort`, the order of the rows; `count`, how many a page
shows; and `page`, which page it is. The owner picks rows in the app and
gives Claude the link, and Claude saves those rows from the connector
for the Summ sweep, so a set of rows passes between the two by its
query. `summ-link/` (`npm run summ-link`), the link tool, does one of two
jobs a run:

- **`--decode`** reads a link into its query (`decodeLink`,
  `summ-link/link.js`) and prints the filter as JSON, the time of each of
  its date rules in UTC, the order, page size and page the link holds,
  and the query of the connector that saves the link's rows for the
  sweep (`connectorQueryOf`): the filter, its order and page size, and
  the hidden rows included, as the owner's skill for missing transactions
  asks and the sweep needs
  ([summ-sweep.js](../summ-sweep/README.md#run) says why).
- **`--encode`** writes the link that shows a filter (`encodeLink`), with
  the order, page size and page `--sort`, `--count` and `--page` give,
  each written only when given, by name in the order the app writes them.

The link's `filter` is the filter's JSON compressed with lz-string, the
compression Summ's app uses, by its `compressToEncodedURIComponent`, and
read back by its `decompressFromEncodedURIComponent`. Its text can hold a
`+`, which a link writes as `%2B`, and which a link that leaves it bare
reads as a space; lz-string reads a space as `+`, so either is read. The
app also writes `rowsPerPageOptions`, the page sizes its menu offers,
which says nothing of the rows, so the tool reads past it and does not
write it. A date rule, `after` or `before`, holds a time in milliseconds
since 1970, and can sit in any rule of the filter, at any depth
(`datesOf`).

A link is refused unless it is to the transactions page the settings
name, the origin and the path alike, a trailing slash aside; holds a
`filter` that decompresses to JSON that is a rule of Summ's filter
language, an object with a `type` that is text; and holds a `count` or a
`page`, when it holds one, that is a whole number above 0. The command
line checks a `--decode` link as it parses the option, naming it, for
all of that but the page it is to (`linkProblem`), which waits for the
settings. It refuses a run that asks for neither job or for both, a `--sort`,
`--count` or `--page` without `--encode`, a filter given to `--encode`
that is not JSON or is no rule, a `--sort` that is not a word of
letters, as Summ's orders are, and a `--count` or `--page` that is no
whole number above 0. The page's address is the link tool's one setting,
`transactionsPage`, in `summ-link/config-example.json`, which the
owner's `summ-link/config.json` can replace, as when Summ moves its app
([Settings Files](#settings-files)).

---

## Settings Files

A tool keeps its settings in a JSON file, and a setting there is a
decision the owner made: a misspelled key a tool passes over, or a value
of the wrong kind it bends to fit, runs the tool on a setting the owner
did not choose. So each settings file is checked against its JSON Schema
before a tool takes a setting, as LP Ranger checks its
settings. crypto-price-fetchers' shared reader of settings files
(`crypto-price-fetchers/lib/settings-file`), which every tool of this
repo reads its settings with, reads a tool's shipped
defaults with its `config.json` laid over them, and each
schema is built from its kinds of value
(`crypto-price-fetchers/lib/settings-schema`), each with the words a
refusal uses, such as "a whole number above 0". Ajv checks them on draft
2020-12, strict. Before the check, the reader puts each EVM address a
file holds, a value or a key, in EIP-55's case (`canonicalAddress`,
`crypto-price-fetchers/lib/address-styles`), so a file may write an
address in any letter case, a mixed case whose checksum fails among
them. An object of settings refuses a key its schema does not name; the
Summ sweep's `ownWallets`, `summSymbols` and `csvSymbols`, keyed by
addresses, take any address as a key and refuse any other, and one
address named twice in different letter cases. The sweep checks the
object of farms and staking pools, keyed by contracts, the same way
([V2 Pools, Farms and Yields](#v2-pools-farms-and-yields)). A file that is not JSON,
a key refused, or a value of the wrong kind stops the run, with every
problem listed, one line each, as the ratio chart prints them for a
`config.json` that sets `maxCandles` to 0 and a key it does not read,
`colour`:

```text
Error: /home/you/.config/pulsechain-analytics/chart-price-ratio/config.json → colour is not a setting this tool reads
/home/you/.config/pulsechain-analytics/chart-price-ratio/config.json → maxCandles must be a whole number above 0; it is 0
```

The user's settings files, the `config.json` files, and the key store's
`api-keys.json` are in the folder of the user's own files, which every
update keeps, for a clone and a package installed from npm alike
(`lib/own-folder.js`): a tool installed from npm runs from the folder npm
installs its package in, which npm empties at each update. The folder is
`pulsechain-analytics/` in the folder `XDG_CONFIG_HOME` names, when that
is an absolute path, or in `~/.config`, as the XDG Base Directory
Specification sets out (crypto-price-fetchers' `settingsFolder`,
`crypto-price-fetchers/lib/home-folders`). Each file is at the path, from
that folder, that its `config-example.json` has from the repo's top
folder, and the table below names it by that path; a message about it
names it by its full path, as above.

| File | Schema | Read by |
| --- | --- | --- |
| `chart-price-ratio/config.json`, laid over the shipped defaults, `chart-price-ratio/config-example.json` | `RATIO_SETTINGS_SCHEMA` (`chart-price-ratio/ratio-command.js`), every setting optional in `config.json` and held by the shipped defaults | `readShippedRatioSettings` and `readOwnRatioSettings`, before the command line is built (`ratioCommandFrom`) |
| `check-token-balance/config.json`, laid over the shipped defaults, `check-token-balance/config-example.json` | `SETTINGS_SCHEMA` (`check-token-balance/settings.js`): `defaultRpc`, an http or https url | `defaultRpcFrom`; without the file, `--rpc` defaults to the shipped default, PulseChain's own endpoint, with a warning ([Colors](engineering.md#colors)) |
| The top `config-example.json`, the shipped defaults, and the owner's top `config.json`, or the file the environment variable `PROJECT_CONFIG_FILE_PATH` names in its place, laid over them | `CHAIN_SETTINGS_SCHEMA` (`summ-sweep/settings.js`): the chain's facts under `pulsechain`, each of which the shipped defaults must hold and `config.json` may set, `apiKeys`, and `timeZone`, a time zone named in full, or null, as the shipped defaults hold it, for the platform's own ([The Time Zone of the Days](#the-time-zone-of-the-days)) | The Summ sweep, the balance checker for `timeZone`, only for a run with `--date` and no `--time-zone`, and for its help (`readTopSettings`), `fetch-amount-of-token-transferred.js` on each call for the chain's id, `pulsechain.chainId`, and for its rpc endpoint, `pulsechain.rpcEndpoint`, when no caller names one (`readChainSettings`), the rpc call, for the chain's facts under `pulsechain`, in each run of its command and for a caller that gives none (`readChainSettings`), the endpoint taken only when neither a caller nor `--rpc` names one, and crypto-price-fetchers' key store for `apiKeys` |
| `summ-sweep/config.json` | `OWNER_SETTINGS_SCHEMA` (`summ-sweep/settings.js`): the template's path, required, and the owner's lists | The Summ sweep |
| `summ-link/config.json`, laid over the shipped defaults, `summ-link/config-example.json` | `LINK_SETTINGS_SCHEMA` (`summ-link/settings.js`): `transactionsPage`, the address of Summ's transactions page, an http or https url | `linkSettingsFrom`, before the link tool reads a link or writes one; without the file, the shipped address is used |
| `src/for-google-apps/check-token-balance/config.json` | `CONFIG_SCHEMAS` in `bin/end-user/fetch-amount-of-token-transferred.js`: an http or https url as `config.rpcUrl`, which the script reads each time it is called, and no other field. crypto-price-fetchers' `configSchemaProblems` holds the schema to the script in the tests: it names every field the script reads each time it is called, and none it reads as it loads | The script's Node version, through crypto-price-fetchers' runner, before the script opens |

A command line whose options take their defaults from a settings file
makes each option's parser from the kind the schema gives the same
setting, so a typed value and the file's meet one rule. The ratio chart
and the balance checker read their shipped defaults first. When those
are refused, every run stops on their problems, `--help` among them.
When `config.json` is refused, the two build their command lines from
the shipped defaults alone (`ratioCommandFrom` in
`chart-price-ratio/ratio-command.js`, `balanceCommand` in
`check-token-balance/index.js`), so `--help` still
answers, and a hook before the action stops any other run on the file's
problems, after commander has named any mistake in the arguments. The
link tool's options take no default from its settings, but it keeps the
same two rules: it reads its shipped defaults before its arguments, so
refused ones stop every run, `--help` among them, and its `config.json`
after them, so a refused one stops every run but `--help`.
Commander refuses
two conflicting options only when both are typed, so the ratio chart
refuses, with crypto-price-fetchers' `checkConflicts`
(`crypto-price-fetchers/lib/option-conflicts`), `--source` beside a
`useDexToolsOnly` its file sets.

Each kind of `config.json` ships with a `config-example.json`, at the
path in the repo that the `config.json` has in the folder of the user's
own files, which git keeps and never ignores: the file's settings with their default
values, so the owner sees every setting a file may hold. No setting's
default is written in a program's code. The ratio chart, the balance
checker, the link tool and the Sheets script's Node version read their
example as their shipped defaults, which must hold every setting, and lay
their `config.json` over it, so that file needs only the settings that
differ (`readShippedRatioSettings` and `laidRatioSettings` in
`chart-price-ratio/ratio-command.js`, whose `dextools` and `moralis`
settings are laid one by one; `readShippedSettings` in
`check-token-balance/settings.js`; `readShippedLinkSettings` and
`linkSettingsFrom` in `summ-link/settings.js`; and crypto-price-fetchers'
runner, to which `bin/end-user/fetch-amount-of-token-transferred.js`
gives its example, `SHIPPED_CONFIG_FILE`). Their
`config.json` files are the owner's, and so is the top
`config.json`, laid fact by fact over the top `config-example.json`,
which holds the repo's defaults. The Summ sweep's file holds the owner's
own settings, and its example shows the shape with made-up values. Git
ignores each `config.json` at its example's side, where a clone from
before the move to the folder of the user's own files kept it. The
Sheets script's Node version's `config.json` may name another endpoint;
its example holds the endpoint written in the `.gs`.
`test/repo-checks.test.js` holds the repo to the rules on which of these
files git keeps, with crypto-price-fetchers' `configExampleProblems`
([Tests](engineering.md#tests)).

### The Time Zone of the Days

The Summ sweep reads its first and last days, and the balance checker
its date, in a time zone, so that a tax year runs by the clock of the
user's legal residence (the owner's decisions of 2026-12-16 and
2026-12-17); [Your Time Zone](../README.md#your-time-zone) says how a
user names it. `daysTimeZone` (`lib/days-time-zone.js`) takes the zone
`--time-zone` names, else `timeZone` in the top settings, else the zone
the platform is set to, which its user sets, read when a run asks for
it. The shipped defaults hold `timeZone` as null, which stands for the
platform's zone, rather than leave it out, since crypto-price-fetchers'
key store, which reads the same top settings for `apiKeys`, refuses a
key in the user's `config.json` that the shipped defaults do not hold.
A zone is named in full, by region and city as the IANA time zone
database names it, such as America/Chicago, or UTC, by
crypto-price-fetchers' rules (`crypto-price-fetchers/lib/time-zone`): a
name Node's copy of the database lists, in any letter case, or a name
with a slash that Node resolves to one, such as US/Central.
`--time-zone`'s parser is made from crypto-price-fetchers' kind of value
`KINDS.timeZone` (`timeZoneOptionParser`, in `lib/days-time-zone.js`),
which the schema checks `timeZone` with too, null aside, so one rule
checks the option and the setting. An abbreviation such as CST
is refused, since it names several clocks, as are the database's names
of no city, such as CET and EST5EDT, and its fixed offsets, such as
Etc/GMT+6; a platform set to such a zone names no zone, so a run that
needs the platform's zone then stops, asking for `--time-zone` or
`timeZone`.

A day's start in a zone is the first second whose date there is the day
(`dayStartSeconds`), and a range of days ends at the start of the day
after its last (`nextDayStartSeconds`), read in the zone, since a day of
a zone with summer time lasts 23 or 25 hours when its clocks change:
America/Chicago's 2026-11-01 runs from 05:00:00 UTC to 05:59:59 UTC on
the day after. Each run says its zone and the span of its days in UTC.
Each help names, beside `--time-zone`, the zone a run takes when the
option is not typed, as x1-validator-analytics' help names its own:
`timeZoneHelp` (`lib/days-time-zone.js`) adds it to the option's
description through commander's `configureHelp`, and commander asks an
option's description only when it shows the help, so the top settings
are read for it only then. Settings that cannot be read leave the zone
unknown, and a run that reads them names their problems. The balance
checker reads the top settings only for a run with `--date` and no
`--time-zone`, and for its help, so a run at a block, which reads no
day, never stops on them. `--summ-synced-to` is a day in UTC, the time zone Summ is
set to ([Summ's Time Zone](../README.md#summs-time-zone)).

### Files Left in a Clone

A clone from before the move to the folder of the user's own files kept
the user's files, the `config.json` files and `api-keys.json`, in its
own folders, where no program reads them now; `CLONE_FILES`, in
`tools/migration/clone-files.js`, lists them. While the clone holds one,
each program of `bin/end-user/` that reads the user's files, every one
but the page tool, which reads none, stops with exit code 1 and names
each file and the program that moves them; a run that asks for a help,
with `-h` or `--help`, goes on, so the help prints; the ratio chart's
and the balance checker's, which show the defaults the user's
`config.json` sets, then show those of a `config.json` in the folder
of the user's own files, or the shipped defaults where it holds none,
never those of a `config.json` left in the clone. Each
start file asks, after `endQuietlyWhenOutputCloses`,
`stoppedForFilesLeftInClone` (`tools/migration/stop.js`), which asks
crypto-price-fetchers' `leftInCloneStop` with the list and the two
folders. The program that moves them,
`node bin/migrate-to-config-under-home-dir.js`, which the package does
not ship, moves each to the same path in the folder of the user's own
files: it copies the file, which keeps its mode, then deletes it from the
clone. When any is there already, it moves none and names each, so the
user keeps the one wanted (crypto-price-fetchers' `runMigration`). The
tests run every program with each file of the list hidden, so a test
passes in a clone that still holds one ([Tests](engineering.md#tests)).

---

## Api Keys

The keys this repo's programs send are listed in its top
`config-example.json`, under `apiKeys`, which the owner's top
`config.json` may replace: DexTools', for the ratio chart's fallback to current
prices, and Moralis's, for the ratio chart's candles. They are kept in
`api-keys.json`, beside that `config.json` in the folder of the user's
own files ([Settings Files](#settings-files)), encrypted with one password,
by crypto-price-fetchers' key store, a module built on LP Ranger's design
for keeping keys:

- `npm run api-keys`, this repo's command for the key store's manager,
  or `pca-api-keys`, installed from npm, saves each key, and asks for an order of priority while
  `api-keys.json` holds none that ranks exactly the services `apiKeys`
  lists ([Api Keys](../README.md#api-keys) in the README shows what it
  lists and asks). The manager's help, and each message of the key
  store that names a key command, names the form the user runs, the
  command installed from npm or the clone's, by the key store's
  `keyCommands`; run from a clone, the manager's help names the
  command installed from npm too, and the ratio chart's message for a key not
  saved takes its words from `keyCommands` (`saveKeyHelp`, in
  `chart-price-ratio/api-keys.js`).
- `bin/unlock-api-keys.sh` keeps the password for a terminal, in
  `API_KEYS_PASSWORD` ([The Unlock Script](engineering.md#the-unlock-script));
  installed from npm, a terminal sources the package's copy by its path.
- A program opens the key it needs with that password, or asks for one,
  has the service check the key, and keeps it in memory for the run.

The order of priority is saved in `api-keys.json` in plain text, as
`"priority": ["dextools", "moralis"]`. By the owner's rule, where more
than one service with a key can do one job, a program asks them in that
order. No program of this repo has two such services for one job, so the
order decides no request: the ratio chart's fallback to DexTools follows
no order
([section 6](price-determination-rules.md#6-when-the-candles-cannot-be-had-dextools)
of `docs/price-determination-rules.md` says why).

An api key is never a setting in a file git keeps, nor a command-line
argument, which the shell's history would keep.

---

## crypto-price-fetchers

This repo installs [crypto-price-fetchers](https://github.com/nottoseethesun/crypto-price-fetchers)
from npm, as a dependency that `npm install` installs. It gives the runner that runs the Sheets script under
Node (`crypto-price-fetchers/apps-script-runner`), the key store
(`crypto-price-fetchers/api-key-store`), the clients the ratio chart asks
GeckoTerminal, Moralis and DexTools through
(`crypto-price-fetchers/dex-prices/geckoterminal`, `…/dex-prices/moralis`,
`…/dex-prices/dextools`), which give each request 30 seconds to answer in
full and send a request refused as too many again after their waits, the
GeckoTerminal client within a budget of requests, the Summ csv utility the
Summ sweep writes its
csv through (`crypto-price-fetchers/summ-csv`), whose `decimalFromRaw`
also writes the amounts of `fetch-amount-of-token-transferred.js` and the
balance checker for any decimals from 0 to 255, as a token's uint8 holds
them, `messageOf`, which gives
the command lines of the Summ sweep, the page tool and the link tool the
message of what they catch (`crypto-price-fetchers/lib/message-of`), the lint rules against printing
a secret (`crypto-price-fetchers/eslint-rules/no-secret-logging`) and
against a default made with `||`
(`crypto-price-fetchers/eslint-rules/no-or-default`), the bins
`run-actionlint` and `run-zizmor`, which run actionlint and zizmor, each
from its official release ([Lint](engineering.md#lint)), the helpers the
command lines check a day and an address with, and end quietly with when
their output closes (`crypto-price-fetchers/lib/calendar-day`,
`…/lib/address-styles`, `…/lib/closed-output`), the rules of a time
zone's name and the zone the platform is set to (`…/lib/time-zone`),
the checks of a settings file against its JSON Schema and the option
parsers made from the same kinds of value (`…/lib/settings-file`,
`…/lib/settings-schema`), `checkConflicts`, which refuses a typed option
that conflicts with one a settings file sets (`…/lib/option-conflicts`),
`fileToWriteArgument`, with which the Summ sweep and the ratio chart
check each file they write: a name that is not empty, in a folder that
exists and takes a new file, which it tells by making a file there and
removing it, since only a write tells whether a folder takes one, and,
where something is already at the path, a file that can be written over,
not a folder, a read-only file or a link that leads nowhere
(`…/lib/file-to-write`), `fileToReadArgument`, with which the Summ sweep and the page tool check
each saved page of Summ's results they read (`…/lib/file-to-read`), the
checks the tests make of each command line's help and of the repo's
tracked files (`crypto-price-fetchers/lib/command-line-help`,
`…/lib/repo-checks`), the preload that hands a program a test starts the
settings files the test gives (`…/lib/stand-in-settings`), the steps
of the package's system test (`…/lib/lxd-system-test`), the folder of
the user's own files (`…/lib/home-folders`), the key store's words for
the key commands, `keyCommands`, and the move of the files a clone kept,
with its stop and the preload that hides them from the tests
(`crypto-price-fetchers/util/migration/files-left-in-clone`,
`…/util/migration/clone-files-hidden`).

`package.json` names a range of its versions, `^2.6.1`: 2.6.1 or any
later version 2. A test holds the range to 2.6.1 or later, the first
version that gives the folder of the user's own files, the move of a
clone's files to it and the key store's words for a command installed
from npm, that refuses a file to write that cannot be written over, and
whose unlock script's help gives the forms installed from npm.
`package-lock.json` keeps the version installed, which `npm ci`
installs. A change in crypto-price-fetchers reaches this repo in a newer
version of it, once the lockfile takes that version. From the repo's top
folder, this sets the range to start at the newest version on npm, and
installs that version, which the lockfile then keeps:

```bash
npm install crypto-price-fetchers@latest
```

---

## Technology Choices

Beside Node's own modules and crypto-price-fetchers
([crypto-price-fetchers](#crypto-price-fetchers)), the tools import the
packages of four outside parties: ethers, asciichart, commander and
lz-string.

- **Node**, on the two major versions [Quick Start](engineering.md#quick-start)
  names, ES modules, and Node's own test runner.
- **ethers** for the chain, where a program reads it in Node. ethers
  6.17.0 names `ws` 8.21.0, which has an advisory of high severity
  (GHSA-37g9-w4hg-h9qr), the level at which the gate's npm audit fails,
  so `overrides` in `package.json` sets the `ws` that ethers uses to
  `^8.23.0`.
- **Apps Script's own services** in the Sheets script, which can import no
  package.
- **asciichart** for the ratio chart; **commander** for every command
  line in JavaScript ([The Tools](#the-tools)).
- **lz-string** for the link tool, which reads and writes the filters of
  Summ's links with it.
