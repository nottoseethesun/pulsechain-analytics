# The Summ Sweep

Finds what of a wallet's moves on PulseChain over a range of days Summ
lacks or holds wrongly, and writes a csv of rows for what Summ lacks,
through crypto-price-fetchers' Summ csv utility, and a report, as json,
of what to fix. Its code is in this folder, and reads the wallet's moves
through `wallet-history/`. How it works is in
[The Summ Sweep](../docs/architecture.md#the-summ-sweep), and the tools
and terms this README names without introducing them are in the repo's
[`docs/glossary.md`](../docs/glossary.md).

IMPORTANT: Use at your own risk as defined in the included file, `../LICENSE`.

## Contents

- [Run](#run)
  - [Usage of summ-sweep.js](#usage-of-summ-sweepjs)
- [Where Its Files Are](#where-its-files-are)
- [Rows the Csv Utility Refuses](#rows-the-csv-utility-refuses)

## Run

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json
```

This sweeps a wallet's October 2026 against two saved pages of Summ's
results: it writes a csv of rows for what Summ lacks and a report, as
json, of what to fix. The Summ sweep reads its settings from the folder
of your own files ([Configure](../README.md#configure)), and each file it is given
from the folder it runs in, here the repo's top folder. Installed from
npm, the command `pca-summ-sweep`, typed in any folder in place of
`npm run summ-sweep --`, does the same, and takes the same flags as
every example below, so the files it names are in that folder:

```bash
pca-summ-sweep --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-results-1.json summ-results-2.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out missing.csv --report report.json
```

It needs four things:

- the owner's settings in `summ-sweep/config.json`, in the folder of
  your own files ([Configure](../README.md#configure));
- the object of farms and staking pools, a json file that
  `--farms-and-staking-pools` names, which Claude builds from the owner's
  log journal and keeps as `summ-sweep/farms-and-staking-pools.json` in
  the folder of your own files: each contract, each of its calls by the
  selector of its function, and `income` or `createdProperty`, the booking
  of what the call pays the wallet, Income, or Created Property, booked as
  Staking Withdrawal, as `summ-sweep/farms-and-staking-pools-example.json`
  in the repo shows. `{}` books no call. Without it, or with one that
  fails its check, the sweep stops before it reads the chain
  ([V2 Pools, Farms and Yields](../docs/architecture.md#v2-pools-farms-and-yields));
- Summ's rows of the wallet on PulseChain over the days the sweep reads,
  and no others: from the start of the first to the end of the last, in
  your time zone ([Your Time Zone](../README.md#your-time-zone)), a span given to
  Summ's connector in its date rules, `after` and `before`, as times in
  milliseconds since 1970. America/Chicago's October 2026 runs from
  2026-10-01 05:00:00 UTC to 2026-11-01 04:59:59 UTC. Work the span out
  before you save the pages, since the sweep says it only once it has
  read them, and the days Summ shows, set to UTC, are UTC's days, not
  your zone's. The sweep takes every row of the pages as one of the span:
  a transaction of the span the pages lack is booked as missing from
  Summ, which, imported, puts it in Summ a second time, and a row from
  outside the span is listed in the report among Summ's legs no chain leg
  matched, or, one you entered by hand, among the rows entered by hand,
  standing for no transaction, and among the rows with a missing price, when Summ marks it
  so, as one the wallet did not send. The page tool's summary gives the
  earliest and latest rows' times, in UTC, to check against the span
  ([summ-pages.js](../README.md#summ-pagesjs-1)). The pages are saved to files a page
  at a time, in a clone in `summ-sweep/input/`, from Summ's connector.
  **From the first page you save until the sweep has run, don't sync the
  wallet in Summ, and don't edit its rows**: don't change one, add one,
  merge some or delete one, by hand or through Summ's connector. Each page
  is a query of its own, asked when it is saved, so a change between two
  pages can shift a row onto a page already saved, and then no saved page
  holds it. The sweep would find that transaction missing from Summ, and
  book it in the csv or ask about it; imported, the csv would put it in
  Summ a second time. The checks of the pages notice such a change only
  when it changes how many rows Summ holds
  ([What the Sweep Reads](../docs/architecture.md#what-the-sweep-reads)).
  A sync after the last page is saved brings transactions the pages lack:
  given that sync's day in `--summ-synced-to`, the sweep would book them
  as missing too.
  The rows include those Summ hides, marked spam, ignored or dust, which
  the connector leaves out unless asked (`includeHidden`): a leg Summ
  holds in a hidden row that the pages leave out is booked again, as one
  Summ lacks. [summ-pages.js](../README.md#summ-pagesjs-1) checks such a set of pages
  and copies it into `summ-sweep/input/`;
- the day of Summ's newest sync of the wallet, which `--summ-synced-to`
  takes, in UTC, the time zone Summ must be set to
  ([Summ's Time Zone](../README.md#summs-time-zone)). The list of syncs of Summ's
  connector gives each sync of the wallet on PulseChain with its date,
  newest first; the last sync its list of accounts gives an account can
  be older than the newest sync of the account's wallet there, so the
  day is read from the list of syncs.
  The sweep takes the sync to have read the wallet's transactions up to
  the start of that day, 00:00:00 UTC
  ([What Every Row of a Transaction Shares](../docs/architecture.md#what-every-row-of-a-transaction-shares)
  says why): a transaction after it counts as not yet read, so its rows
  carry no gas, for Summ's sync to bring, and one Summ lacks that moved
  no token, such as a failed one, gets no row and no question. A span
  read in a zone behind UTC ends in the next UTC day: America/Chicago's
  October 2026 ends at 2026-11-01 04:59:59 UTC, after the start of
  1 November, so all of October counts as read only with a sync of
  2 November or later, as the examples give.

Summ prints some tokens alike: PulseChain's HEX and the HEX bridged from
Ethereum are both `HEX` on its pages. For each token whose symbol in Summ
`summ-sweep/config.json` gives another token too, the sweep also takes
the same query's rows saved again, filtered for that token's currency in
Summ (`txCurrency`), with `--summ-token-results`: the token's contract,
then the files of its pages. Without them, it checks those tokens' legs
by symbol alone, and the report says so. It names too each token the
chain moved that prints as such a symbol but that `summSymbols` does not
list under it, such as a distributor's token that calls itself HEX, for
you to list it there and give its pages
([Tokens Summ Prints Alike](../docs/architecture.md#tokens-summ-prints-alike)).

Summ can also print a token by a symbol of its own, which neither the
token's contract nor `summSymbols` gives it. The sweep then matches the
token's legs left over with Summ's legs left over of such a symbol, by
their amounts, books no row for them, and lists the token in the report
(`symbolSuggestions`), with the entry to list for it in `summSymbols`,
which the run prints as a warning too; once you list it there, its legs
match without the warning. Summ can print one NFT's id after its
collection's symbol, as `BADGE #5`: the sweep reads the symbol without
the id, and matches an NFT's leg only with Summ's leg of its own id
([Legs and the Match](../docs/architecture.md#legs-and-the-match)). An
ERC-404 token, an ERC-20 that also gives a wallet an NFT for each whole
token it holds, is read by its ERC-20 amounts, and the NFTs its own
contract logs are left out
([ERC-404 Tokens](../docs/engineering.md#erc-404-tokens)).

Summ holds a bridge from Ethereum as one Bridge row, under the hash of
the transaction on Ethereum, while the token reaches the wallet on
PulseChain in a transaction of the bridge's, under another hash. The
sweep pairs each such token with Summ's Bridge row of it, made at most
`bridgeWindowHours`, 24 as it ships, before it; it books a token with no
such row as Bridge In, and the report names it, and a Bridge row with
no such token, among its problems
([Bridges from Ethereum](../docs/architecture.md#bridges-from-ethereum)).

The report lists each leg of a V2 pool, a farm or a yield that Summ
books in another category than yours, with the category to set, and each
call that paid the wallet what the object of farms and staking pools
does not book (`errors`), with its transactions, which the run prints as
a warning too. The PLS a call the object books sent and received is
checked against Summ's PLS of it, leaving out the gas, which Summ's pages
print as PLS sent when Summ holds nothing else of the transaction. What your wallets put into a contract
comes back first: of what a call the object books as Income paid from
the contract called, a farm's call among them, the part up to what your
wallets put into that contract and have not had back is a Staking
Withdrawal, and only the rest Income. The sweep counts it from the chain,
the tokens of the wallet and of your `ownWallets`, and the PLS of the
wallet, from the block that made the contract; a payment of both that
Summ holds whole on one leg, even added up with the call's other
payments, is among the fixes, to be set to all that is handed back, and
the rest is an income row in the csv. A farm's withdrawal of which the
count hands back less than the farm's own record states is among the
problems: a stake a router, or a wallet not in your `ownWallets`, put in
is not counted
([V2 Pools, Farms and Yields](../docs/architecture.md#v2-pools-farms-and-yields)).

`--cache` names a folder in which the sweep keeps what it reads of
blocks 1000 or more below the chain's newest, which can no longer
change: the wallet's transactions, the PLS each moved, and the first
block and the token transfers with your wallets of each contract it
counts deposits into. A later sweep reads from the chain only what the
folder lacks of them, sparing the requests and traces that finding and
tracing the wallet's transactions take, the most of a sweep's time for a
wallet that sent many. It still reads the wallet's token transfers and
its PLS from elsewhere, which the folder does not keep. The examples
keep it in `~/.cache/pulsechain-analytics/summ-sweep`,
which the sweep makes when it keeps its first file, and only you can
read. Its files hold your wallets' history, so keep the folder out of
any repo. Without `--cache`, the sweep keeps nothing past its end
([A Wallet's History](../docs/architecture.md#a-wallets-history)).

It writes the csv in `summ-sweep/output/csv/` and the report in
`summ-sweep/output/json/`, as the examples name them. The files hold your
own data, and the repo is public, so git keeps nothing in those folders
but the folders. A file already at either path stops the sweep before it
reads the chain, unless you give `--replace`. While it reads the chain,
which over a year can take hours, it prints on stderr a line as each step
starts, and one of how far a long step has come once a minute, each led
by the time since the run began
([Progress](../docs/architecture.md#progress)). As soon as it has its rows,
it saves them in a file only you can open, in your computer's temp
folder, and says where; the file stays until the computer clears that
folder, as many Linux systems do at each start. As it ends, it prints
its warnings, each line in bold Black on Road Sign Yellow, LP Ranger's
colors of a warning, when its output goes to a terminal: that the last
day ends after the chain's newest block, when it does, each problem and
each error the report lists, each token Summ prints by a symbol your
`summSymbols` does not give it, with the entry to list for it, and the
steps after a refused row.

When crypto-price-fetchers' csv utility refuses a row, the sweep writes
the report but no csv, and prints the steps that write the csv from the
saved rows, without a new sweep:
[Rows the Csv Utility Refuses](#rows-the-csv-utility-refuses) gives them
in full.

### Usage of summ-sweep.js

The same sweep run again after fixing a leg in Summ and saving Summ's
results again, writing over the last run's files:

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json --replace
```

The same sweep with Summ's rows saved again for each HEX, so the sweep
checks which HEX each of Summ's rows holds:

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --summ-token-results 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 summ-sweep/input/summ-results-phex-1.json --summ-token-results 0x57fde0a71132198BBeC939B98976993d8D89D225 summ-sweep/input/summ-results-ehex-1.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json --replace
```

The first 23 days of November, when Summ's newest sync of the wallet
ran on 22 November: the rows of the transactions after 00:00:00 UTC on
that day carry no gas, for Summ's sync to bring:

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-11-01 --end-date 2026-11-23 --summ-synced-to 2026-11-22 --summ-results summ-sweep/input/summ-results-1.json --farms-and-staking-pools ~/.config/pulsechain-analytics/summ-sweep/farms-and-staking-pools.json --cache ~/.cache/pulsechain-analytics/summ-sweep --out summ-sweep/output/csv/missing-1-to-23.csv --report summ-sweep/output/json/report-1-to-23.json
```

[The Summ Sweep](../docs/architecture.md#the-summ-sweep) explains its rules.

## Where Its Files Are

Every file the sweep reads or writes, where the examples keep it, and
the option that names it. The folder of your own files is
`pulsechain-analytics/` in `~/.config`, or in the folder
`XDG_CONFIG_HOME` names ([Configure](../README.md#configure)). A path in
a clone, such as `summ-sweep/input/`, is under the repo's top folder;
installed from npm, the sweep takes each file the options name from the
folder it runs in.

| File | Where the examples keep it | Named by | What it holds |
| --- | --- | --- | --- |
| Your settings | `summ-sweep/config.json` in the folder of your own files | no option: the sweep reads it there | Your own wallets, your spam and income tokens, and each token's symbols in Summ and in a csv ([Configure](../README.md#configure)) |
| The object of farms and staking pools | `summ-sweep/farms-and-staking-pools.json` in the folder of your own files | `--farms-and-staking-pools` | The booking, `income` or `createdProperty`, of what each call of a farm, a staking pool or a mint pays the wallet, by contract, then by the selector of the call's function ([V2 Pools, Farms and Yields](../docs/architecture.md#v2-pools-farms-and-yields)) |
| Summ's saved pages | `summ-sweep/input/` | `--summ-results`, and `--summ-token-results` for a token's own | Summ's rows of the wallet over the days swept, one page to a file ([What the Sweep Reads](../docs/architecture.md#what-the-sweep-reads)) |
| The cache | `~/.cache/pulsechain-analytics/summ-sweep/` | `--cache` | What the sweep read of final blocks, a json file for each thing kept, each name led by the chain's id, 369 for PulseChain, with addresses in small letters: `369-sent-<wallet>.json`, the transactions the wallet sent; `369-flows-<wallet>.json`, the PLS each of them moved; and, for each contract whose call the object books as Income, `369-made-<contract>.json`, the block that made it, and `369-transfers-<contract>.json`, its token transfers with your wallets ([A Wallet's History](../docs/architecture.md#a-wallets-history)) |
| The csv | `summ-sweep/output/csv/` | `--out` | The rows for what Summ lacks, for you to import ([What the Sweep Writes](../docs/architecture.md#what-the-sweep-writes)) |
| The report | `summ-sweep/output/json/` | `--report` | What to fix in Summ, the questions and the problems ([What the Sweep Writes](../docs/architecture.md#what-the-sweep-writes)) |
| The saved rows | `rows.json`, in a folder of its own in the system's temp folder, such as `/tmp/summ-sweep-Ab12Cd/` | no option: the run says where | The csv's rows, from which the csv utility writes the csv without a new sweep ([Rows the Csv Utility Refuses](#rows-the-csv-utility-refuses)) |

Your settings, the object and the cache stay where they are from one
sweep to the next, and of the three the sweep writes only in the cache.
Each of these files holds your own data, so none is in git: the repo's
`input/` and `output/` folders keep nothing but themselves, and the
other files are outside the repo
([Files on Disk](../docs/engineering.md#files-on-disk)).

## Rows the Csv Utility Refuses

crypto-price-fetchers' csv utility checks every row against Summ's rules
before it writes the csv, and writes none while a row breaks one
([The rules](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/summ-csv/README.md#the-rules)).
A row it refuses means a bug: in the sweep, which made the row, or in the
utility, which refused it wrongly. The sweep then writes the report but
no csv, ends with exit code 0, and prints the
steps that write the csv from the rows it saved, without a new sweep,
each command complete with your paths
([Rows the Utility Refuses](../docs/architecture.md#rows-the-utility-refuses)),
such as:

```text
Warning: the csv utility refused 1 of the 4 rows, so no csv was written. The report is written, and every row is saved in /tmp/summ-sweep-Ab12Cd/rows.json.
To write the csv, correct each refused row in /tmp/summ-sweep-Ab12Cd/rows.json, or remove it and add its transaction to Summ by hand, then run this command, in any folder:
node '/home/you/pulsechain-analytics/node_modules/crypto-price-fetchers/bin/summ-csv.js' --rows '/tmp/summ-sweep-Ab12Cd/rows.json' --template '/home/you/summ-template.csv' --out '/home/you/pulsechain-analytics/summ-sweep/output/csv/missing.csv'
If the csv utility refused a row wrongly, fix the utility in crypto-price-fetchers, then run this command in that repo's folder:
npm run summ-csv -- --rows '/tmp/summ-sweep-Ab12Cd/rows.json' --template '/home/you/summ-template.csv' --out '/home/you/pulsechain-analytics/summ-sweep/output/csv/missing.csv'
```

To write the csv:

1. **Keep the saved rows.** They are in your computer's temp folder,
   which many Linux systems empty at each start. To keep them through a
   restart, copy them into `summ-sweep/output/json/`, and use the copy's
   path in the commands below:

   ```bash
   cp /tmp/summ-sweep-Ab12Cd/rows.json summ-sweep/output/json/rows-2026-10.json
   ```

2. **Find each refused row.** The report lists it among its problems,
   under its transaction's hash, as
   `the csv utility refused row 2 of /tmp/summ-sweep-Ab12Cd/rows.json, income of 0 TKN: <the utility's reason>`,
   and the run prints the same as a warning. The saved file is a JSON list
   of the rows, each an object whose keys are the csv's columns
   ([The rows](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/summ-csv/README.md#the-rows)):
   row 2 is the list's second object, counting from 1, and its `id` is
   the hash the report gives. Such a row, whose amount of 0 the utility
   refuses:

   ```json
   {
     "timestamp": 1767225600,
     "type": "income",
     "baseCurrency": "TKN",
     "baseAmount": { "raw": "0", "decimals": 8 },
     "from": "<the address it came from>",
     "to": "<your wallet>",
     "blockchain": "pulsechain",
     "id": "<the transaction's hash>",
     "description": "<what the sweep says of it>",
     "contractAddress": "<the token's contract>"
   }
   ```

3. **Fix each refused row in the saved file**, in a text editor, by the
   utility's reason and what the transaction did, which the rpc call reads
   from the chain ([rpc-call.js](../README.md#rpc-calljs-1)):
   - **A value is wrong:** correct it. An amount is the token's smallest
     units, as digits in text, with the token's decimals: 2.5 TKN, of 8
     decimals, is `"raw": "250000000"`, `"decimals": 8`. A time is whole
     seconds since 1970, in UTC.
   - **The row should not be there,** as for a transfer that moved
     nothing: remove its object, with the comma that parts it from the
     next one, or from the one before when it is the last, so the file
     stays a JSON list.
   - **The row cannot be corrected:** remove it the same way, and add its
     transaction to Summ by hand. A row added by hand has no
     transaction's hash, so a sweep counts it as missing
     ([Legs and the Match](../docs/architecture.md#legs-and-the-match)):
     once the bug is fixed, the next sweep of those days books the
     transaction in its csv, and its report lists your row, for each of
     its legs to be set to Ignore In or Ignore Out once that csv is in
     Summ.
   - **The utility refused it wrongly:** leave the row as it is, and fix
     the utility (step 5).
4. **Write the csv** with the first command the run printed, typed in
   any folder, which runs the sweep's own copy of the utility on the saved
   rows. When it still refuses a row, it says which, as
   `row 2: <the reason>`, writes nothing and ends with exit code 1: fix
   that row too, and run it again. It ends with exit code 0 once it has
   written the csv. A csv already at its `--out` stops it, unless you add
   `--replace`.
5. **When the utility refused a row wrongly,** fix it in a clone of
   crypto-price-fetchers, then run the second command the run printed, in
   that clone's folder, which writes the csv with the fixed utility. The
   sweep's own copy refuses such a row until it installs a release of
   crypto-price-fetchers with the fix.
6. **Import the csv into Summ.**
