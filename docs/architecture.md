# pulsechain-analytics — System Architecture

pulsechain-analytics answers five questions about PulseChain: how much
of a token one transaction sent a wallet, what a wallet held at a past
block or date, how two tokens' prices compare over time, what a wallet
moved over a range of blocks, and what of those moves Summ, the crypto
tax calculator the owner keeps his books in, lacks or holds wrongly.
Every answer comes from a program on Node, the program that runs
JavaScript outside a browser, and the first, the amount a transaction
sent, also comes as a function for Google Sheets, Google's spreadsheet
app, in Apps Script, Google's platform for scripts that run inside its
apps.

Two companion references sit alongside this one:

- [`docs/engineering.md`](engineering.md): the files on disk, the gates,
  the tests and CI, the checks GitHub, the website that hosts the repo,
  runs on each pull request and each push to `main`.
- [`docs/project-commands.md`](project-commands.md): every command,
  those the repo's `package.json` files give npm, Node's package manager,
  to run and those run with `node` or `source`, with its flags.

---

## Table of Contents

- [The Tools](#the-tools)
- [The Amount a Transaction Sent](#the-amount-a-transaction-sent)
- [The Balance Checker](#the-balance-checker)
- [The Ratio Chart](#the-ratio-chart)
- [A Wallet's History](#a-wallets-history)
- [The Summ Sweep](#the-summ-sweep)
  - [What the Sweep Reads](#what-the-sweep-reads)
  - [Legs and the Match](#legs-and-the-match)
    - [Amounts as Summ Prints Them](#amounts-as-summ-prints-them)
    - [Tokens Summ Prints Alike](#tokens-summ-prints-alike)
  - [Withdrawals from Positions](#withdrawals-from-positions)
  - [Rows for What Summ Lacks](#rows-for-what-summ-lacks)
    - [The Rules](#the-rules)
    - [What Every Row of a Transaction Shares](#what-every-row-of-a-transaction-shares)
  - [Rows With a Missing Price](#rows-with-a-missing-price)
  - [What the Sweep Writes](#what-the-sweep-writes)
- [The Saved Pages of Summ's Results](#the-saved-pages-of-summs-results)
- [Links to Summ's Transactions Page](#links-to-summs-transactions-page)
- [Settings Files](#settings-files)
- [Api Keys](#api-keys)
- [crypto-price-fetchers](#crypto-price-fetchers)
- [Technology Choices](#technology-choices)

---

## The Tools

Six tools answer the five questions, and two more, the page tool and the
link tool, ready what the Summ sweep reads. Two of them work out the same
amount, one with ethers, a library for talking to Ethereum-style chains
such as PulseChain, and one as a Sheets script. The programs a reader
runs from a terminal are in `bin/end-user/`: each is a program of its own
or a start file that loads a tool's program from the tool's folder, whose
packages it uses. The Sheets scripts are in `src/for-google-apps/`. Each
command line is declared with commander, the package that parses a
command line, but for `bin/unlock-api-keys.sh`, a shell script that keeps
the password of the api keys for a terminal ([Api Keys](#api-keys)),
whose help is written in it, and each answers `--help` with its options,
examples of its common uses and its exit codes.

| Tool | Where | What it answers |
| ---- | ----- | --------------- |
| The amount a transaction sent, on ethers | `fetch-amount-of-token-transferred.js` | How much of a token one transaction sent a wallet. |
| The same, as a Sheets script | `src/for-google-apps/check-token-balance/`, with its Node version in `bin/end-user/fetch-amount-of-token-transferred.js` | The same, in a sheet's cell, and from Node through the script's Node version. |
| The balance checker | `check-token-balance/`, run by `bin/end-user/check-token-balance.js` | A wallet's balances of tokens, PLS among them, at a block or a date. A package of its own. |
| The ratio chart | `chart-price-ratio/`, run by `bin/end-user/pulse-token-ratio.js` | The ratio of two tokens' prices over time, as a chart in the terminal. A package of its own. |
| A wallet's history | `wallet-history/` | Every token and every PLS a wallet moved over a range of blocks, from the chain alone: functions a program calls, with no command line of their own. |
| The Summ sweep | `summ-sweep/`, run by `bin/end-user/summ-sweep.js`, which `npm run summ-sweep` runs | What Summ lacks or holds wrongly of the tokens a wallet moved over a range of days: the withdrawals from 9mm V3 positions to fix in Summ, a csv of rows for what Summ lacks, and questions for the owner about the legs no rule books. |
| The page tool | `summ-pages/`, run by `bin/end-user/summ-pages.js`, which `npm run summ-pages` runs | Whether the pages of Summ's results saved from one query are whole, a summary of their rows, and copies of them in the Summ sweep's input folder. |
| The link tool | `summ-link/`, run by `bin/end-user/summ-link.js`, which `npm run summ-link` runs | The query a link to Summ's transactions page shows, with the query of Summ's connector that saves its rows, and the link that shows a query. |

The amount a transaction sent, on ethers, and a wallet's history are
also a package on npm, `pulsechain-analytics`, which a program of your
own installs with no clone of the repo:
[`run-programmatically.md`](run-programmatically.md) shows its use, and
[`publish-to-npm.md`](publish-to-npm.md) what it holds and how a version
reaches npm. The other tools run from a clone.

---

## The Amount a Transaction Sent

Two tools work out how much of a token one transaction sent a wallet:
`fetch-amount-of-token-transferred.js`, with ethers, and the Sheets script
`fetch-amount-of-token-transferred.gs`, in Apps Script, with `UrlFetchApp`
and json-rpc. Both read the transaction's own receipt and add up the
token's Transfer events to the wallet in it. A receipt holds that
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
`getTokenTransferredUseCache`, which caches each answer, so a sheet full of
cells stays within the endpoint's rate limits. The wrapper's
`getTokenTransferred` calls it; its `getTokenTransferredNoCache` calls the
function without the cache. Neither catches the library's error, so a
failed read shows in the cell as an error, as it does from the script
itself.

`bin/end-user/fetch-amount-of-token-transferred.js` is the script's Node version:
it runs the `.gs` unchanged, so a fix in
the `.gs` fixes both. It does so through the runner of
crypto-price-fetchers, the owner's repo of code his projects share, which
this repo installs ([crypto-price-fetchers](#crypto-price-fetchers)); the
runner runs an Apps Script file under Node, with Node versions of Apps
Script's services. The tests hold the two copies to the same answers
(`test/helpers/transfer-cases.js`).

---

## The Balance Checker

`check-token-balance/index.js`, which `bin/end-user/check-token-balance.js` loads,
reads a wallet's balance of each token named,
PLS or ERC-20, at a block, or at the start of a UTC date: after the last
block made before that midnight, whose state is the chain's when the day
starts, since a block made at midnight or after holds the day's
transactions. A binary search over the blocks' times finds that block. Its command
line, declared in `balance-command.js`, checks each option as it is parsed,
so a block that is no whole number, a date no calendar has, an address that
is not 0x and 40 hex digits, or an endpoint that is not an http or https
url stops the run, naming the option, before the chain is asked anything.
The endpoint's default is `defaultRpc` in the `config.json` beside
`index.js`, whichever folder the command runs in, else in the shipped
defaults, `config-example.json`, beside it; `settings.js` checks each
file against its JSON Schema (see [Settings Files](#settings-files)).
It holds addresses in EIP-55's mixed case. It reads each balance once and
writes it twice: with commas between the thousands, and again as plain
digits (`format-balance.js`). A balance at a past block needs an archive
node, since other nodes keep only the chain's recent state.

---

## The Ratio Chart

`chart-price-ratio/pulse-token-ratio.js`, which `bin/end-user/pulse-token-ratio.js`
loads, charts the ratio of two tokens' prices, even when no pool holds
both. A run reads its candles, the open,
high, low and close prices of each period, from one of two sources, and
from that one alone:

- GeckoTerminal, a service that lists the pools of decentralized exchanges
  with their prices and candles, and takes no key. Its free api serves
  about the last 184 days of candles.
- Moralis, a service that prices tokens from the same pools, with the
  Moralis api key saved in the repo's key store. A run from Moralis reads
  the last two years of daily candles, unless `moralis.days` in the
  chart's `config.json`, or `--moralis-days`, names another span.

With no Moralis key saved, a run reads GeckoTerminal's candles. With one
saved, it asks at the terminal which to read, Enter taking Moralis, unless
`--source` names one; a run with no terminal to ask at, such as one whose
input is a pipe, stops and names `--source` (`ratio-source.js`).

1. Each token's pool. From GeckoTerminal, `pool-selector.js` looks at the
   token's five most liquid pools (`gecko-terminal.js` asks GeckoTerminal
   through crypto-price-fetchers' client), and takes the most liquid. A new
   pool can be the most liquid, with little history to chart. So if that
   pool's history is less than half the longest among the five, it takes
   the pool with the longest history instead, provided that pool has at
   least a tenth of the top pool's liquidity. From Moralis, `moralis.js`
   lists the pairs that trade the token, through crypto-price-fetchers'
   client, and takes the deepest active pair that lists the token first:
   Moralis's candles of a pair price the token the pair lists first, as in
   HEX / WPLS, which prices HEX. For a token no active pair lists first,
   the chart says to read GeckoTerminal's candles instead, and falls back
   to DexTools (step 3).
2. It fetches each token's candles in its pool at the interval asked,
   hourly, daily, the default, or daily resampled to weeks. A pool holds
   two tokens. GeckoTerminal's candles price the one GeckoTerminal calls
   its base unless a request names the other, so each request names the
   chart's token by its address, whichever side of the pool it is on.
   Moralis names in its answer the token its candles price, and the chart
   checks that it is the chart's token. Both tokens' candles are priced in
   USD, so the ratio of the two is the ratio of the tokens. A source can
   list the candles newest first, as GeckoTerminal does, and the chart
   reads them oldest first. GeckoTerminal makes no candle for a period in
   which nothing traded, so a pool can lack a time the other has: the
   chart divides the two tokens' prices of the same time, at the times
   both pools have, and makes weekly points from the days both pools have,
   so both series' weeks start on one day.
3. When the candles cannot be had, the chart falls back to each token's
   current USD price from DexTools, a third such service, which takes an
   api key: one point. It asks DexTools through crypto-price-fetchers'
   client. The candles cannot be had when the source cannot list a token's
   pools or pairs, or none of a token's most liquid pools at GeckoTerminal,
   up to five, has daily candles, or the chart's candles cannot be read.
   Each request through crypto-price-fetchers' clients has 30 seconds to
   answer in full, and one that runs out of time, or answers with an
   error, fails as a request with no answer does. The history requests of
   a token's most liquid pools at GeckoTerminal, each a pool's daily
   candles, fail the pool lookup only when all of them fail; one that
   fails drops only its pool. With no DexTools key saved, the run ends
   with exit code 1, saying how to save one; when DexTools does not answer
   in time, answers with an error, or gives no price, the run ends with
   exit code 1, printing no ratio.
4. It prints the chart, with labels on both axes, then the last ten
   ratios and the current one, and writes a CSV when asked. asciichart,
   an npm package that draws a line chart in text, draws the chart in 31
   rows, one more than the height of 30 it is given, and works out each
   row's value: the highest ratio on the top row, the lowest on the bottom
   one, and evenly spaced values between. Each row's label is its value,
   with as many digits as keep it apart from the next row's: for a range
   under 0.00001, in scientific notation, so ratios near 1 that differ in
   their sixth decimal still get labels of their own. A series whose
   ratios are all the same is drawn in one row, labelled with the ratio,
   written in full, since asciichart's own number for that row is the
   ratio rounded to a whole number.

The chart spans at least 90 columns: its x-axis spaces four to ten dates
under its columns, each ten characters wide, or sixteen with the hour, and
fewer columns leave them no room. A series of fewer points is drawn wider:
each point takes the same number of columns, and the columns between two
points step from the one's ratio to the other's, so the line joins them
straight (`chartColumns`). One point, a current price, prints no chart.
GeckoTerminal's 184 days of candles make 184 daily points but at most 27
weekly ones; a weekly run from GeckoTerminal says so before its chart.

`pulse-token-ratio.js` reads `config.json` and runs the command line, which
`ratio-command.js` declares with commander, the package that reads a
command line's options and writes its help, with the settings' defaults
from `config.json`. Before it takes a default, `buildRatioCommand` checks
the settings against their JSON Schema, `RATIO_SETTINGS_SCHEMA` (see
[Settings Files](#settings-files)); each option's parser is made from the
kind of value the schema gives the same setting, and a hook before the
action refuses `--source` beside a `useDexToolsOnly` the file sets, which
commander refuses only when both are typed. `ratio-source.js` settles the
source; `ratio-series.js`
fetches the prices and works out the ratios; `ratio-output.js` prints
them. The run ends with exit code 0 when it printed the ratios, and 1 when
it did not: a mistake in the arguments or in `config.json`, no source
chosen, no prices, or a request that failed.

With `--csv`, a run also writes the ratios to a CSV file: by default at
config.json's `csvFilename`, `output/csv/token_ratio.csv`, a path read
from the chart's folder, so the file lands in the chart's own
`output/csv/` wherever the chart runs. That folder holds the owner's
files, so git keeps nothing in it but its `.gitkeep`, the empty file that
keeps it in the repo. A path `--csv-filename` takes is read from the
folder the chart runs in, as any path a command line takes.

Each key is opened from the repo's key store the first time the chart asks
its service (`api-keys.js`), so a run that reads GeckoTerminal's candles
and never falls back asks for no password.

---

## A Wallet's History

Bookkeeping needs everything a wallet moved. An explorer, a website that
shows a chain's blocks and transactions, keeps its list of a wallet's
transactions as a copy its own indexer makes, which nothing holds
to the chain, so `wallet-history/` reads the history from the chain alone,
through an rpc endpoint, in four parts, each a different record the chain
keeps:

1. **Tokens, from the logs** (`transfers.js`). A token contract logs a
   Transfer event naming the sender and receiver of every move, and WPLS
   logs a Deposit or Withdrawal when a wallet wraps or unwraps PLS.
   `walletTransferLogs` searches for those that name the wallet, in spans
   of blocks no wider than the endpoint takes (`blocks.js`). They include
   transfers in transactions the wallet did not send, such as airdrops.
2. **The wallet's transactions, from its nonce** (`sent.js`). The count of
   transactions a wallet has sent rises with each one, whatever it does,
   so `walletSentTransactions` halves every span of blocks whose two ends
   show different counts down to single blocks, and reads those. It finds
   the transactions no log names: one that reverted, one that only
   approved, one that cancelled another.
3. **PLS of the wallet's own transactions, from receipts and traces**
   (`receipts.js`, `coin-flows.js`). PLS moves without a log. A
   transaction's receipt gives its gas, and its value is the PLS it sent;
   a trace, the transaction replayed call by call, shows the PLS a
   contract handed back inside it, such as at the end of a swap into PLS.
   `ownCoinFlows` gives each transaction's gas, PLS sent and handed back,
   and the change those make to the wallet's balance.
4. **PLS from elsewhere, from the balance** (`coin-inflows.js`). PLS also
   arrives from transactions the wallet did not send, from validator
   withdrawals and, for a block's fee recipient, from tips. Only the
   wallet's own transactions can take PLS from it, so
   `walletCoinInflows` halves each span whose change in balance its own
   transactions do not explain, and reads each block left for those
   payments: its trace, its withdrawals, and its tips. A block whose
   payments still do not explain its change is reported, never guessed
   at. A block the endpoint could not trace stops the sweep, with the
   endpoint's error, since the PLS paid in it cannot be read.

`readReceipts` reads each receipt once, and `tokenFacts` asks each token's
contract once for its symbol and decimals. A contract refuses a call with
a revert, or with an error of the EVM, the Ethereum Virtual Machine that
runs a contract's code, such as an invalid opcode, which stops the code;
either way it gives no symbol or no decimals. A decimals answer above
255, more than the uint8 that `decimals()` gives holds, as a contract that
follows no standard can give, counts as no decimals too, so the sweep asks
the owner about the token's legs rather than read them. ethers, the library the
sweep reads the chain with, throws the same kind of error, a
CALL_EXCEPTION, when the endpoint fails the call, so `contract-calls.js`
tells the contract's refusal apart: a revert by its data or its message,
and an error of the EVM by its message, worded as geth, the Ethereum node
program that PulseChain's node, go-pulse, is built from, words it. Any
other error stops the sweep. `summ-sweep/owed.js` reads a position's coins owed the
same way. Every request goes through a
paced provider (`paced-provider.js`), a set time after the one before, as
LP Ranger, the owner's bot that manages his 9mm V3 liquidity positions and
whose coding standards this repo follows, paces its own; requests made
together in one turn go as one
json-rpc batch. The counts and balances at past blocks need an endpoint
that keeps past state, and the traces one that offers the trace methods,
`trace_transaction` and `trace_block`: rpc.pulsechain.com, PulseChain's
own public endpoint, does both. That endpoint limits its trace methods
apart from its other requests
([Trace Queries](engineering.md#trace-queries) says what a trace is and
how it differs from a lookup), so each trace goes as a request of its own
through a trace lane (`trace-lane.js`): it waits for its turn in
the lane, at least the chain's `traceSpacingMs` after the trace before
it, then for its turn in the shared queue, while every other request
keeps the shared spacing.
LP Ranger's wallet report has its own nonce search and pacing, but its
files load LP Ranger's settings as they load, LP Ranger cannot change,
and it is not a dependency of this repo, so `wallet-history/` holds a
second copy of each rather than importing them;
[Share LP Ranger's Code Through a Project of Its Own](roadmap/nice-to-haves/project_share_lp_ranger_code.md)
would leave one copy.

---

## The Summ Sweep

The owner keeps his crypto taxes in Summ, which reads each of his
wallets' transactions itself. Its record of a wallet can lack moves the
chain holds. And it holds a withdrawal from a 9mm V3 position in one of
two ways: as two legs per coin, the principal and the fees apart, or as
one leg per coin, the principal and the fees together, which books the
fees as liquidity removed rather than as income. `summ-sweep/` compares a
wallet's history, read from the chain alone
([A Wallet's History](#a-wallets-history)), with Summ's rows of the
wallet. It says what to fix in Summ, writes rows for
what Summ lacks, and asks the owner about the legs its rules cannot book.
`npm run summ-sweep` runs it (`command-line.js`), and `sweep.js` runs its
steps.

### What the Sweep Reads

A sweep takes a wallet, its first and last day, in UTC, Summ's rows of
the wallet over those days, and the time, in UTC, up to which Summ's sync
has read the wallet's transactions
([Summ's sync](#what-every-row-of-a-transaction-shares) says why). The
command line checks each as it parses it: the wallet must be an address,
each day a date written as YYYY-MM-DD, and the time one written as
YYYY-MM-DD HH:MM:SS. crypto-price-fetchers' `dayStartSeconds`
(`crypto-price-fetchers/lib/calendar-day`) reads each day, and `times.js`
the time; each reads with `Date.parse` and keeps the value only when
writing it back gives the same text, so a date that does not exist, such
as 2026-02-30, is refused rather than moved to a nearby day.
The command line also checks that each file of the saved pages of Summ's
results, described below, exists, with crypto-price-fetchers'
`fileToReadArgument` (`crypto-price-fetchers/lib/file-to-read`), and that the csv's path, `--out`, and
the report's, `--report`, each name no folder, in a folder that exists
and takes a new file ([What the Sweep Writes](#what-the-sweep-writes)):
crypto-price-fetchers' `fileToWriteArgument`
(`crypto-price-fetchers/lib/file-to-write`) checks each, and makes a
file in its folder and removes it, since only a write tells whether a
folder takes one. Then it checks the
options against each other: `--out` and `--report` must name two files,
and the last day, `--end-date`, must not come before the first,
`--start-date`.
A mistake stops the run before it reads anything.

Summ's connector for Claude, through which Claude reads and edits the
owner's records in Summ, returns the rows a page at a time, and the pages
are saved to files, in the examples in `summ-sweep/input/`, beside which
the sweep writes its csv in `summ-sweep/output/csv/` and its report in
`summ-sweep/output/json/`; those files hold the owner's data, so git keeps
nothing in those folders but their `.gitkeep`. The page tool checks a set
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
more rows than it says it returned, two pages that name a different
number of pages or a different total, or rows that do not add up to the
total. Pages saved while Summ's rows changed between them disagree on one
of these, and a row on neither would be booked again as one Summ lacks.
The range of blocks runs from the first block of the first day to the
last block of the last. A range whose first day begins after the chain's
newest block is refused, since the chain holds none of it yet; one whose
last day ends after that block runs up to it, and the run says so, since
a run once the day has ended sweeps the rest. A `--summ-synced-to` after
now is refused, since Summ's sync cannot have reached a time still to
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
`pulsechain`, with the owner's top `config.json`, which git ignores, laid
over them fact by fact: the endpoint, the chain's id, the position
manager, WPLS, the widest span of a log search, the spacing and size of
requests, and the spacing of trace requests. The owner's own
settings are in `summ-sweep/config.json`, which git, the version-control
program that keeps the repo's history, ignores, since the
repo is public: the path of his Summ template; his own wallets, each
with its name; the tokens he counts as
spam, and those he receives as income; and each token's symbols in Summ
and in a csv, where they differ from its contract's own
(`owner-lists.js`). `summ-sweep/config-example.json` shows the shape.
`summ-sweep/settings.js` checks both files against their JSON Schemas
before the sweep takes a setting (see [Settings Files](#settings-files)).
The endpoint must keep past state and offer the trace methods, as for the
history.

### Legs and the Match

A leg is one token in or out of one transaction. `legs.js` makes the
chain's legs from the history's logs: a Transfer of a token, a position's
NFT as a leg of 1, and wrapping or unwrapping PLS as a leg of WPLS. A
transfer from the wallet to itself is two legs, one out and one in. An
ERC-20 Transfer has three topics, the event and the two addresses, and
its amount as one 32-byte word of data; an NFT's has a fourth topic, the
token's id, and its contract gives no decimals, as ERC-721, the standard
for NFTs, defines none. A four-topic Transfer whose contract gives
decimals may be an ERC-20 that puts its amount in a topic, so it gives no
leg, nor does a Transfer log of any other shape, as a contract that
follows neither standard can emit: the sweep reports each among its
problems, with its transaction and why, since the history then holds a
move it cannot read. A
leg's time is its block's: the search for the wallet's transactions has
already read the block of each one the wallet sent, so the sweep reads
only the other blocks the logs name.

Every address the sweep keeps, on a leg, a Summ row or the owner's lists,
is held in EIP-55's mixed case, as LP Ranger holds them: ethers'
`getAddress` writes it that way, whatever case it came in, and the
owner's settings can give an address in any case ethers accepts. One
address then has one spelling, so the sweep's maps and matches find it
by its text. An address taken straight from the chain's answers, such as
a transaction's receiver, is compared without regard to case
(`sameAddress`). Transaction hashes, which carry no checksum, are held in
lower case.

`match.js` makes Summ's legs from its rows: each amount on a row is a leg
in or out. A transfer between two of the owner's wallets is one row
holding both sides, so only the swept wallet's side counts. A row entered
by hand has no hash, so it takes the hash of the transaction at its time,
and, when more than one transaction has that time, of the one with its
amount. PLS is left out of both sides, since gas and PLS moves are the
history's flows of PLS rather than token legs.

A chain leg matches a Summ leg of the same transaction, direction and
token whose amount holds the leg's amount, one leg to one first, then the
chain's legs of one token added up against one Summ leg. A token is known
in Summ by its contract's symbol in capitals, or, where Summ's symbol for
it differs, by the symbols the owner's settings list for it. A token
whose contract gave no decimals matches nothing, since its amount cannot
be read as a figure, and neither does one whose contract gave no symbol
and that the settings leave out. What is left on each
side is a gap: a chain leg Summ lacks, or a Summ leg the chain does not
show.

#### Amounts as Summ Prints Them

The chain holds an amount exactly, as a whole number of the token's
smallest units; Summ keeps amounts as JavaScript numbers, which hold
about 16 significant digits. Summ prints an amount in one of two forms:
as its JavaScript number, or rounded to 10 significant digits, keeping
every digit of its whole part. A step is the gap between a JavaScript
number and the next one up. Each turn of an amount into a JavaScript
number moves it by up to half a step, and Summ's figures sit at most one
step from the amount they stand for, so `amounts.js` matches a figure
within two steps of the chain's amount, or of that amount rounded as
Summ rounds.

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
symbol alone, and the report names that among its problems.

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
   Ranger's, in its bookkeeping tool,
   `util/bookkeeping/coins-in-transaction.js`, since LP Ranger is not a
   dependency of this repo;
   [Share LP Ranger's Code Through a Project of Its Own](roadmap/nice-to-haves/project_share_lp_ranger_code.md)
   would leave one copy.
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

### Rows for What Summ Lacks

What Summ lacks, once the match and the splits are done, is the legs and
parts left over, and the transactions the wallet sent that Summ holds
nothing of and that moved no token. `gaps.js` books them by the rules of
the owner's skill for missing transactions, the written procedure Claude
follows to book a transaction Summ lacks, kept in his private skill files
(`gap-rules.js` holds the rules), and a leg no rule books is a question
for the owner in the report, never a guess.

#### The Rules

The legs of one transaction are booked by what the chain shows it did.
The first rule that fits a leg books it:

1. **A part of a withdrawal from a position**: the principal is Remove
   liquidity, and the fees are Income.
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
3. **Wrapping PLS**: the WPLS in is Swap in; unwrapping, the WPLS out is
   Swap out. The PLS side moves without a log, so it has no row.
4. **A swap**: a transaction the wallet sent in which one asset, a token
   or PLS, went out and one other came in, counting every leg the wallet
   has in it, matched or not, and the PLS it sent and was handed back.
   Each token's legs Summ lacks are added up, in less out: a Buy row when
   more came in, a Sell row when more went out. A transaction with more
   than one asset on a side, such as adding liquidity to a pool of two
   tokens, is no swap here, and its legs go to the other rules.
5. **A token on the owner's list of spam**, coming in: Spam.
6. **A token from or to one of the owner's other wallets**: Receive or
   Send, with the wallet's name in the description.
7. **A token on the owner's list of income tokens**, coming in: Income.

The swap rule looks at the whole transaction, every leg the wallet has
in it, so it is tried on a transaction before the other rules are tried
on its legs. It takes no transaction to the position manager, none with
an NFT and none that wraps or unwraps PLS, so rules 1 to 3 come first in
effect, and a token on the spam list that comes in as a swap's other side
is booked as a Buy, as the owner's skill books the incoming side of a
swap.

Every other leg is a question: a token or an NFT sent to or received
from an address on none of the owner's lists, a token burned or minted
outside a transaction to the position manager, an NFT minted or burned
outside a transaction the wallet sent to the position manager, a transfer
from the wallet to itself, a coin of a collect the sweep could not split,
a coin the position manager paid that no collect in the transaction
accounts for, a swap's token whose legs Summ lacks, in and out, add up to
nothing, and a token whose contract gave no decimals, or no symbol a csv
can carry, which the settings do not give: none, a blank one, or PLS, the
chain's own coin's, which a token can take to pass for the coin and which
the Summ csv utility refuses on a token's row.
The legs of one token, one direction and one NFT id make one row, and the
row says how many legs it adds up.

#### What Every Row of a Transaction Shares

Once the rules have booked a transaction's legs, `gaps.js` gives its rows
three facts about the transaction as a whole:

- **How much of it Summ holds**, in the description: nothing (bucket B);
  only its gas, as an approval (bucket A); or part of it, named by the
  categories Summ gave that part (bucket A).
- **Its gas**: when the wallet sent the transaction and Summ holds nothing
  of it, its gas goes on its first row, and on no other, so Summ counts it
  once. When the transaction has no row, only questions, its questions
  say so.
- **Summ's sync**: the run is given the time up to which Summ's sync has
  read the wallet's transactions (`--summ-synced-to`). The owner gives
  it, since Summ's connector gives an account's last sync as a date
  alone, and Summ's newest row of a wallet is the newest transaction Summ
  holds, which can be older than the point its sync reached. A
  transaction later than that time is one the sync has not read: its rows
  say so, and carry no gas, which that sync brings.

A transaction the wallet sent that Summ holds nothing of and that moved
no token is a Fee row of its gas when it failed, or when it moved no PLS
either, as an approval does. One that moved PLS is a question, since the
sweep writes no rows of PLS, and so is one that created a contract. One
later than the time Summ's sync has reached gets nothing, for that sync
to bring.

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
neither over a file already there without `--replace`:

- **The csv**, of the income rows of the fixes' fees and the rows for
  what Summ lacks, through crypto-price-fetchers' Summ csv utility, the
  one way a csv for Summ is written: it takes the header from the owner's
  template, checks every row against Summ's rules, and writes nothing
  while a row breaks one. A sweep with no rows writes no csv, and with
  `--replace` removes the csv already at its path, whose rows, of the run
  before, may already be in Summ.
- **The report**, as json, written by `report.js`: the fixes, each with
  the ids Summ gave its leg; the legs and parts Summ lacks; the
  questions, each with its legs and the reason no rule books them; Summ's
  legs no chain leg matched; the rows with a missing price
  (`missingPrices`), each with the leg most likely unpriced; the rows
  with a leg Summ holds as the wrong one of two tokens it prints alike
  (`tokenFixes`), and those whose legs only `inspect_transaction` can
  tell apart (`tokenUnsettled`), each with its legs, the tokens the chain
  moved and the tokens whose pages hold it; the problems, each with its
  transaction's hash, or, for legs checked by symbol alone, their symbol;
  and the time given as reached by Summ's sync. Amounts are
  written as decimal text of the token's smallest units, and a question's
  leg also gives its amount in whole tokens with its csv symbol, such as
  `2 TKN`, when the token's decimals and that symbol are known.

Addresses are in EIP-55's mixed case in the report, and in the csv: the
Summ csv utility writes each address in its canonical form.

Before it asks the chain anything, the run checks that no report is in
the way of a run without `--replace`, reads the template's header and
parses Summ's pages. Before it writes either file, it checks both paths,
`--out` only for a run that has rows, and has the utility check the rows,
so a path already taken or a row that breaks one of Summ's rules leaves
both files unwritten. The run ends with exit code
0 when the report was written, and the csv with it when there were rows;
1 when they were not.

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
   (`summ-sweep/summ-results.js`), refuses the set as it would for a
   sweep: a page missing, given twice or past the last, a page holding
   fewer or more rows than its first line says it returned, pages that
   disagree on the number of pages or on Summ's total, and rows that do
   not add up to that total.
2. **The summary** (`--summarize`): the number of rows; of the
   transactions on the chain they belong to, counted by their hashes; of
   the rows entered by hand, whose hash Summ makes up, ending in
   `-manual`; the earliest and latest of the rows' times, whatever order
   the query sorted them in; and the count of each tag Summ writes after a
   row's category, such as `[IGNORED]` on a row Summ hides, and of each
   category, most first and equal counts by name.
3. **The copy** (`--prepare-for-sweep`): each file's bytes, unchanged,
   into `summ-sweep/input/` in the folder the command runs in, the repo's
   top, as `summ-results-<name>-page-<n>.txt`. The name is the set's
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
  asks, since a leg Summ holds in a hidden row that the pages leave out is
  booked again ([What the Sweep Reads](#what-the-sweep-reads)).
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
did not choose. So each settings file is checked against its JSON Schema,
a description in JSON of the keys the file may hold and the kind of value
each takes, before a tool takes a setting, as LP Ranger checks its
settings. crypto-price-fetchers' shared reader of settings files
(`crypto-price-fetchers/lib/settings-file`), which every tool of the
owner's projects reads its settings with, reads a tool's shipped
defaults with its `config.json` laid over them, and each
schema is built from its kinds of value
(`crypto-price-fetchers/lib/settings-schema`), each with the words a
refusal uses, such as "a whole number above 0". Ajv, an npm package that
checks JSON against a schema, checks them on draft 2020-12, strict. An
object of settings refuses a key its schema does not name; the Summ
sweep's `ownWallets`, `summSymbols` and `csvSymbols`, keyed by addresses,
take any address as a key and refuse any other. A file that is not JSON,
a key refused, or a value of the wrong kind stops the run, with every
problem listed, one line each:

```text
config.json → maxCandles must be a whole number above 0; it is 0
config.json → colour is not a setting this tool reads
```

| File | Schema | Read by |
| --- | --- | --- |
| `chart-price-ratio/config.json` | `RATIO_SETTINGS_SCHEMA` (`chart-price-ratio/ratio-command.js`), every setting optional | `buildRatioCommand`, before it takes a default |
| `check-token-balance/config.json`, beside the checker's files | `SETTINGS_SCHEMA` (`check-token-balance/settings.js`): `defaultRpc`, an http or https url | `defaultRpcFrom`; no file gives PulseChain's own endpoint, with a notice |
| The top `config-example.json`, the shipped defaults, and the owner's top `config.json`, or the file `PROJECT_CONFIG_FILE_PATH` names in its place, laid over them | `CHAIN_SETTINGS_SCHEMA` (`summ-sweep/settings.js`): the chain's facts under `pulsechain`, each of which the shipped defaults must hold and `config.json` may set, its two contracts in EIP-55's form, and `apiKeys` | The Summ sweep, `fetch-amount-of-token-transferred.js` on each call for the chain's id, `pulsechain.chainId`, and for its rpc endpoint, `pulsechain.rpcEndpoint`, when no caller names one (`readChainSettings`), and crypto-price-fetchers' key store for `apiKeys` |
| `summ-sweep/config.json` | `OWNER_SETTINGS_SCHEMA` (`summ-sweep/settings.js`): the template's path, required, and the owner's lists, whose addresses may be in any letter case, each put in EIP-55's case as the file is read | The Summ sweep |
| `summ-link/config.json`, beside the link tool's files | `LINK_SETTINGS_SCHEMA` (`summ-link/settings.js`): `transactionsPage`, the address of Summ's transactions page, an http or https url | `linkSettingsFrom`, before the link tool reads a link or writes one; no file gives the shipped address |
| `src/for-google-apps/check-token-balance/config.json` | `CONFIG_SCHEMAS` in `bin/end-user/fetch-amount-of-token-transferred.js`: an http or https url as `config.rpcUrl`, which the script reads each time it is called, and no other field. crypto-price-fetchers' `configSchemaProblems` holds the schema to the script in the tests | The script's Node version, through crypto-price-fetchers' runner, before the script opens |

A command line whose options take their defaults from a settings file
makes each option's parser from the kind the schema gives the same
setting, so a typed value and the file's meet one rule. The ratio chart
and the balance checker read their shipped defaults first. When those
are refused, every run stops on their problems, `--help` among them.
When `config.json` is refused, the two build their command lines from
the shipped defaults alone (`ratioCommandFrom`), so `--help` still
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

Each kind of `config.json` ships with a `config-example.json` beside it,
which git keeps and never ignores: the file's settings with their default
values, so the owner sees every setting a file may hold. No setting's
default is written in a program's code. The ratio chart, the balance
checker and the link tool read their example as their shipped defaults,
which must hold every setting, and lay their `config.json` over it, so
that file needs only the settings that differ (`readShippedRatioSettings`
and `laidRatioSettings` in `chart-price-ratio/ratio-command.js`, whose
`dextools` and `moralis` settings are laid one by one;
`readShippedSettings` in `check-token-balance/settings.js`;
`readShippedLinkSettings` and `linkSettingsFrom` in
`summ-link/settings.js`). Their
`config.json` files are the owner's, which git ignores, and so is the top
`config.json`, laid fact by fact over the top `config-example.json`,
which holds the repo's defaults. The Summ sweep's file holds the owner's own settings, which
git ignores, and its example shows the shape with made-up values. The
Sheets script's Node version's file, which git ignores too, may name
another endpoint; its example holds the endpoint written in the `.gs`.
crypto-price-fetchers' `configExampleProblems`
(`crypto-price-fetchers/lib/repo-checks`), in `test/repo-checks.test.js`,
finds a `config.json` git keeps; a `config.json`, kept by git or named
in the top `.gitignore`, beside which git keeps no `config-example.json`;
and a `config-example.json` git keeps that the ignore rules match.

---

## Api Keys

The keys this repo's programs send are listed in its top
`config-example.json`, under `apiKeys`, which the owner's top
`config.json` may replace: DexTools', for the ratio chart's fallback to current
prices, and Moralis's, for the ratio chart's candles. They are kept in
`api-keys.json` beside it, which git ignores, encrypted with one password,
by crypto-price-fetchers' key store, a module built on LP Ranger's design
for keeping keys:

- `npm run api-keys`, this repo's command for the key store's manager,
  lists the keys, numbered in the services' order of priority, saved or
  not, never showing a key's characters, and saves each key typed once
  its service takes it. While `api-keys.json` holds no order of priority
  that ranks exactly the services `config.json` lists, it then asks for
  one; `npm run api-keys -- rank` changes it.
- `source ./bin/unlock-api-keys.sh`, a script in this repo's `bin/`, asks
  for the password once, checks that it opens the keys saved, and keeps it
  for that terminal in `API_KEYS_PASSWORD`. The script is a copy of
  crypto-price-fetchers', which a test holds it to.
- A program opens the key it needs with that password, or asks for one,
  has the service check the key, and keeps it in memory for the run.

The order of priority is saved in `api-keys.json` in plain text, as
`"priority": ["dextools", "moralis"]`; until one is saved, it is the order
`config.json` lists the services in, DexTools then Moralis. By the owner's
rule, where more than one service with a key can do one job, a program
asks them in that order. DexTools and Moralis do different jobs, a
token's price now and its past candles, so the order changes no run of a
tool here: the ratio chart asks DexTools only when the candles cannot be
had
([section 6](price-determination-rules.md#6-when-the-candles-cannot-be-had-dextools)
of `docs/price-determination-rules.md` says why).

An api key is never a setting in a file git keeps, nor a command-line
argument, which the shell's history would keep.

---

## crypto-price-fetchers

This repo installs [crypto-price-fetchers](https://github.com/nottoseethesun/crypto-price-fetchers)
from npm, as a dependency that `npm install` installs, at the top, in
`chart-price-ratio/` and in `check-token-balance/`. It gives the runner that runs the Sheets script under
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
the Summ sweep's command line the message of what it catches
(`crypto-price-fetchers/lib/message-of`), the lint rules against printing
a secret (`crypto-price-fetchers/eslint-rules/no-secret-logging`) and
against a default made with `||`
(`crypto-price-fetchers/eslint-rules/no-or-default`), the bins
`run-actionlint` and `run-zizmor`, which run actionlint, the checker of
GitHub Actions workflow files, and zizmor, their checker for security
problems, each from its official release, refused unless its SHA-256 and
its program's are the ones crypto-price-fetchers pins, the helpers the
command lines check a day with and end quietly with when their output
closes (`crypto-price-fetchers/lib/calendar-day`, `…/lib/closed-output`),
the checks of a settings file against its JSON Schema and the option
parsers made from the same kinds of value (`…/lib/settings-file`,
`…/lib/settings-schema`), `checkConflicts`, which refuses a typed option
that conflicts with one a settings file sets (`…/lib/option-conflicts`),
`fileToWriteArgument`, with which the Summ sweep checks each file it
writes: no folder, in a folder that exists and takes a new file
(`…/lib/file-to-write`), `fileToReadArgument`, with which it checks each
saved page of Summ's results it reads (`…/lib/file-to-read`), and the
checks
the tests make of each command
line's help and of the repo's tracked files
(`crypto-price-fetchers/lib/command-line-help`, `…/lib/repo-checks`).

The three `package.json` files name the same range of its versions,
`^2.2.0`: 2.2.0 or any later version 2. A test holds them equal, and holds
the range to 2.2.0 or later, the first version whose runners of actionlint
and zizmor try each download three times, each on a connection of its
own. Each `package-lock.json` keeps the version installed, which `npm ci`
installs. A change there reaches this repo in a newer version, once each
lockfile takes it. From the repo's top folder, these set each
`package.json`'s range to start at the newest version on npm, and install
that version, which each lockfile then keeps:

```bash
npm install crypto-price-fetchers@latest
npm install --prefix chart-price-ratio crypto-price-fetchers@latest
npm install --prefix check-token-balance crypto-price-fetchers@latest
```

---

## Technology Choices

- **Node 24 or later**, ES modules, and Node's own test runner.
- **ethers** for the chain, where a program reads it in Node.
- **Apps Script's own services** in the Sheets script, which can import no
  package.
- **asciichart**, a package that draws a line chart in text, for the ratio
  chart; **commander** for the command lines
  of the balance checker, the ratio chart, the Summ sweep, the page tool
  and the link tool.
- **lz-string**, the package of the compression Summ's app writes a
  link's filter in, for the link tool, which reads and writes such links.
