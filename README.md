# PulseChain Analytics

![PulseChain Gandalf, in grey robes and a pointed hat, stands in the gothic stone vaulted archives of Minas Tirith holding an unrolled parchment scroll covered in glowing ancient runes mixed with streams of digital 0s and 1s in blue, cyan, and magenta. Seeking the true meaning of the results of RPC calls into the ancient deep revealing hidden secrets, he is surrounded by tall shelves of books and scrolls that line the ancient hall, lit by torches and cool moonlight from high windows. After the scene in The Lord of the Rings: The Fellowship of the Ring, in J. R. R. Tolkien's novel (1954) and Peter Jackson's film (2001), in which Gandalf searches the archives of Minas Tirith for Isildur's account of the One Ring. In Quenya, the High-elven tongue of lore, built from the words Tolkien left and a few made after his: Mi Minas Tirith, mi sarna rondo yárë sarmion, tára PulseChaino Olórin (Gandalf), mi sindë vaimar ar halla carpë. Mapas pantaina teccelma, quanta calimë yárë certaron, ar imbi i certar siryar luini, helwë ar carni síri nótion: munta ar min. Yalis hanquentar (RPC) i yára undumello, i apantar muinë nati, ar cesis naitë tëalenta. Hallë palustar parmaron ar teccelmaron pelir se i yára rondossë, ar calmar ar ringa isilmë ter tárë lattini caltar sa. I emma ná ve i nyarna mi "I Túrin i Cormaron: Otornassë i Cormo" (The Lord of the Rings: The Fellowship of the Ring), mi Tolkieno parma (1954) ar mi Peter Jacksono emmar (2001), yassë Olórin cesë Isilduro quenta pá i Erya Corma imíca i yárë sarmi mi Minas Tirith.](./assets/images/pulsechain-gandalf-at-the-archives-of-minas-tirith_1280-640.jpeg "PulseChain Analytics")

*PulseChain Gandalf, in grey robes and a pointed hat, stands in the gothic stone vaulted archives of Minas Tirith holding an unrolled parchment scroll covered in glowing ancient runes mixed with streams of digital 0s and 1s in blue, cyan, and magenta. Seeking the true meaning of the results of RPC calls into the ancient deep revealing hidden secrets, he is surrounded by tall shelves of books and scrolls that line the ancient hall, lit by torches and cool moonlight from high windows. After the scene in The Lord of the Rings: The Fellowship of the Ring, in J. R. R. Tolkien's novel (1954) and Peter Jackson's film (2001), in which Gandalf searches the archives of Minas Tirith for Isildur's account of the One Ring.*

*In Quenya, the High-elven tongue of lore, built from the words Tolkien left and a few made after his: Mi Minas Tirith, mi sarna rondo yárë sarmion, tára PulseChaino Olórin (Gandalf), mi sindë vaimar ar halla carpë. Mapas pantaina teccelma, quanta calimë yárë certaron, ar imbi i certar siryar luini, helwë ar carni síri nótion: munta ar min. Yalis hanquentar (RPC) i yára undumello, i apantar muinë nati, ar cesis naitë tëalenta. Hallë palustar parmaron ar teccelmaron pelir se i yára rondossë, ar calmar ar ringa isilmë ter tárë lattini caltar sa. I emma ná ve i nyarna mi "I Túrin i Cormaron: Otornassë i Cormo" (The Lord of the Rings: The Fellowship of the Ring), mi Tolkieno parma (1954) ar mi Peter Jacksono emmar (2001), yassë Olórin cesë Isilduro quenta pá i Erya Corma imíca i yárë sarmi mi Minas Tirith.*

[Listen to the caption in Quenya, the High-elven tongue of lore](https://nottoseethesun.github.io/pulsechain-analytics/)

[![Lint (JS+Apps Script+MD)](https://img.shields.io/github/actions/workflow/status/nottoseethesun/pulsechain-analytics/ci.yml?branch=main&label=lint)](https://github.com/nottoseethesun/pulsechain-analytics/actions/workflows/ci.yml)
[![Tests (Node 24/26)](https://img.shields.io/github/actions/workflow/status/nottoseethesun/pulsechain-analytics/ci.yml?branch=main&label=tests)](https://github.com/nottoseethesun/pulsechain-analytics/actions/workflows/ci.yml)
[![Security Audit](https://img.shields.io/github/actions/workflow/status/nottoseethesun/pulsechain-analytics/security-audit.yml?branch=main&label=security)](https://github.com/nottoseethesun/pulsechain-analytics/actions/workflows/security-audit.yml)

## Overview

Tools that answer questions about PulseChain:

- how much of a token one transaction sent a wallet, in a cell of Google
  Sheets, or at a terminal;
- what a wallet held at a past block or date (the balance checker,
  `check-token-balance/`);
- how two tokens' prices compare over time, charted in the terminal (the
  ratio chart, `chart-price-ratio/`);
- what of a wallet's moves over a range of days Summ lacks or holds
  wrongly, for the repo's owner, nottoseethesun on GitHub, who keeps his
  books in Summ (the Summ sweep, `summ-sweep/`), reading what the wallet
  moved from the chain alone (`wallet-history/`, the sweep's module, which
  has no command of its own);
- any other question one request to the chain answers, of a method that
  only reads, such as one transaction's receipt, a block's time or a
  trace: the chain's own answer (the rpc call, `rpc-call/`).

[`docs/glossary.md`](docs/glossary.md) is a glossary of the programs,
packages, services and terms this README and the docs name without
introducing them, from Node, Google Sheets and Summ to PulseChain's
receipts, logs and traces, each said in a few words.

The ratio chart is the one tool that decides on prices:
[`docs/price-determination-rules.md`](docs/price-determination-rules.md)
says which prices it charts, where it reads them, and when it charts
none.

The tools run on Node. The first also comes as a script for Google
Sheets, written in Apps Script, so that a sheet's cell can call it. Apps
Script cannot import npm packages, such as ethers. So the script does by
hand what the module at the repo's top folder,
`fetch-amount-of-token-transferred.js`, does with ethers: it asks the
chain's rpc endpoint in json-rpc, through `UrlFetchApp`. The module has
no command; other Node code imports it, and running it does nothing.

### The Scripts

The programs you run at a terminal are in `bin/end-user/`; the Sheets
scripts, which a sheet runs, are in
`src/for-google-apps/check-token-balance/`.
Each has a sub-section below; [Run](#run) shows each at work.

#### fetch-amount-of-token-transferred.gs

The Sheets script: a sheet's cell calls its `getTokenTransferred` for how
much of a token one PulseChain transaction sent a wallet. A sheet adds the
owner's deployed copy as a library, or pastes a copy of the file into its
own Apps Script project ([Google Sheets](#google-sheets)).

#### wrapper.gs

The script a sheet pastes into its own Apps Script project when it adds
the library: a cell can call only the functions of the sheet's own
project, so the wrapper gives the project a function for each library
function a cell calls.

#### fetch-amount-of-token-transferred.js

The Sheets script's Node version: it runs
`fetch-amount-of-token-transferred.gs` itself, unchanged, through
crypto-price-fetchers' runner, which [Install](#install) brings, and
prints what the script's cell would show. It is not the module of the same name at the repo's top folder,
which works out the same amount with ethers and has no command.

#### check-token-balance.js

The balance checker: a wallet's balance of each token named, at a block
or at the start of a day in your time zone. Its code is in `check-token-balance/`,
which this start file loads.

#### pulse-token-ratio.js

The ratio chart: the ratio of two tokens' prices over time, charted in
the terminal. Its code is in `chart-price-ratio/`, which this start file
loads.

#### summ-sweep.js

The Summ sweep: what of a wallet's moves over a range of days Summ lacks
or holds wrongly. Its code is in `summ-sweep/`, which reads the wallet's
moves through `wallet-history/`.

#### summ-pages.js

The page tool: it checks that the pages of Summ's results saved from one
query are whole, sums up their rows, and copies them into the Summ
sweep's input folder. Its code is in `summ-pages/`, which reads the pages
with the sweep's own reader.

#### summ-link.js

The link tool: it reads a link to Summ's transactions page into the
query it shows, which Summ's connector takes, and writes the link of a
query, which shows its rows in Summ's app. Its code is in `summ-link/`.

#### rpc-call.js

The rpc call: it sends one request to the chain's rpc endpoint, of a
method that only reads, such as a transaction's receipt, a block or a
trace, and prints the endpoint's answer. Its code is in `rpc-call/`,
which paces its requests as `wallet-history/` does.

#### manage-api-keys.js

The key manager, crypto-price-fetchers' too: it saves the api keys the
ratio chart sends, encrypted with a password you choose, and the order of
priority of their services ([Api Keys](#api-keys)).

## Table of Contents

- [Overview](#overview)
  - [The Scripts](#the-scripts)
    - [fetch-amount-of-token-transferred.gs](#fetch-amount-of-token-transferredgs)
    - [wrapper.gs](#wrappergs)
    - [fetch-amount-of-token-transferred.js](#fetch-amount-of-token-transferredjs)
    - [check-token-balance.js](#check-token-balancejs)
    - [pulse-token-ratio.js](#pulse-token-ratiojs)
    - [summ-sweep.js](#summ-sweepjs)
    - [summ-pages.js](#summ-pagesjs)
    - [summ-link.js](#summ-linkjs)
    - [rpc-call.js](#rpc-calljs)
    - [manage-api-keys.js](#manage-api-keysjs)
- [Disclaimer](#disclaimer)
- [Screenshot](#screenshot)
- [Prerequisites](#prerequisites)
- [Install](#install)
  - [Node](#node)
  - [Google Sheets](#google-sheets)
    - [Adding the Library](#adding-the-library)
    - [Pasting a Script In](#pasting-a-script-in)
  - [Api Keys](#api-keys)
- [Optional: Verify Download](#optional-verify-download)
- [Update](#update)
- [Uninstall](#uninstall)
- [Run](#run)
  - [fetch-amount-of-token-transferred.gs](#fetch-amount-of-token-transferredgs-1)
    - [Usage of fetch-amount-of-token-transferred.gs](#usage-of-fetch-amount-of-token-transferredgs)
  - [wrapper.gs](#wrappergs-1)
    - [Usage of wrapper.gs](#usage-of-wrappergs)
  - [fetch-amount-of-token-transferred.js](#fetch-amount-of-token-transferredjs-1)
    - [Usage of fetch-amount-of-token-transferred.js](#usage-of-fetch-amount-of-token-transferredjs)
  - [check-token-balance.js](#check-token-balancejs-1)
    - [Usage of check-token-balance.js](#usage-of-check-token-balancejs)
  - [pulse-token-ratio.js](#pulse-token-ratiojs-1)
    - [Usage of pulse-token-ratio.js](#usage-of-pulse-token-ratiojs)
  - [summ-sweep.js](#summ-sweepjs-1)
    - [Usage of summ-sweep.js](#usage-of-summ-sweepjs)
    - [Rows the Csv Utility Refuses](#rows-the-csv-utility-refuses)
  - [summ-pages.js](#summ-pagesjs-1)
    - [Usage of summ-pages.js](#usage-of-summ-pagesjs)
  - [summ-link.js](#summ-linkjs-1)
    - [Usage of summ-link.js](#usage-of-summ-linkjs)
  - [rpc-call.js](#rpc-calljs-1)
    - [Usage of rpc-call.js](#usage-of-rpc-calljs)
  - [manage-api-keys.js](#manage-api-keysjs-1)
    - [Usage of manage-api-keys.js](#usage-of-manage-api-keysjs)
  - [Run Programmatically](#run-programmatically)
- [Configure](#configure)
  - [Your Time Zone](#your-time-zone)
  - [Summ's Time Zone](#summs-time-zone)
- [Lint & Test](#lint--test)
  - [Optional: the Ratio Chart's Questions at a Terminal, by Hand](#optional-the-ratio-charts-questions-at-a-terminal-by-hand)
- [Private Key Security](#private-key-security)
- [Development](#development)
  - [Node Versions of the Sheets Scripts](#node-versions-of-the-sheets-scripts)
  - [Architecture and Engineering References](#architecture-and-engineering-references)
- [License](#license)
- [Road Map](#road-map)
  - [Nice to Have's](#nice-to-haves)
- [Donations](#donations)
- [Contributing](#contributing)
- [More: the owner's other projects](#more)

---

## Disclaimer

USE AT YOUR OWN RISK: this software is provided "as is", without warranty
of any kind, as its [license](LICENSE) says. It has not been formally
audited and may contain bugs. Its answers come from a PulseChain rpc
endpoint and from outside price services, which can be wrong, late or
missing: check an answer before you rely on it, for your taxes or for
anything else.

---

## Screenshot

The ratio chart, charting the daily ratio of $pTGC's price to $HEX's on
PulseChain in the terminal, from GeckoTerminal's candles, as this
command, run from the repo's top folder on 24 November 2026 (UTC),
printed it:

```bash
node bin/end-user/pulse-token-ratio.js 0x94534EeEe131840b1c0F61847c572228bdfDDE93 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 --source geckoterminal
```

The picture leaves out the lines printed before the chart's title, which
name the pools it picked.

![The ratio chart's output: the daily ratio of $pTGC to $HEX, as a line chart in the terminal](chart-price-ratio/pulse-token-ratio-output.png)

---

## Prerequisites

- A terminal, in which the tools and npm run.
- Node 24 or later, from [nodejs.org](https://nodejs.org/), with npm,
  which comes with it. The repo is built and tested with npm 12, on
  Node 24 and 26.
- git, to clone the repo from GitHub; the command-line programs install
  from npm without it ([Node](#node)).
- For the amount a transaction sent in a cell: a Google account and a
  spreadsheet in Google Sheets. Apps Script itself has no versions to
  choose from: every script runs on the current one. When a script stops
  working, [Google's release notes](https://developers.google.com/apps-script/release-notes)
  may say what changed.
- For a balance at a past block: an rpc endpoint that keeps past state,
  such as the default, rpc.pulsechain.com.
- For the Summ sweep: an rpc endpoint that keeps past state and offers
  the trace methods `trace_transaction` and `trace_block`, as the default
  does, and a copy of Summ's csv template.
- Optional: the api keys of the ratio chart ([Api Keys](#api-keys)).

---

## Install

The tools run on two platforms, Node and Google Apps Script, and each
installs its own way. The api keys, each optional, are for the ratio
chart.

### Node

The command-line programs install in either of two ways. The package on
npm gives each as a command, typed in any folder. A clone of the repo
runs each with `node` or through npm, and is the way to change the code.
Both read your settings and keys from the same folder, the folder of
your own files ([Configure](#configure)).

From npm:

```bash
npm install --global pulsechain-analytics
```

`--global` puts the package's seven commands on your path ([Run](#run)
names each). When npm's folder for what it installs with `--global` is
one your user cannot write, as with some installs of Node on Linux, npm
stops with `EACCES`;
[npm's docs](https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally)
say how to give it a folder of your own.

From a clone: clone the repo, then, from its top folder, install the
packages its `package.json` lists, at the versions its
`package-lock.json` keeps:

```bash
git clone https://github.com/nottoseethesun/pulsechain-analytics.git
cd pulsechain-analytics
npm ci
```

Either way installs crypto-price-fetchers from npm, whose parts the tools run
([crypto-price-fetchers](docs/architecture.md#crypto-price-fetchers)
lists them).

### Google Sheets

A sheet can run the Sheets script, `fetch-amount-of-token-transferred.gs`
in `src/for-google-apps/check-token-balance/`, two ways: as a library, the
owner's deployed copy, which keeps each answer in a cache, or as a copy
pasted into the sheet's own project, which keeps no cache;
[Update](#update) says how each takes a newer version. A sheet with a
pasted copy needs no wrapper: its cells call the copy's
`getTokenTransferred`.

#### Adding the Library

A sheet's project adds the library by the script's ID, the part of the
library's URL after `/d/`, before the version number, which the
[README beside the script](src/for-google-apps/check-token-balance/README.md#installation)
gives, with the library's full deployment info.

1. Copy the script's ID from the README beside the script.
2. In the sheet, choose **Extensions → Apps Script**.
3. On the left, click **+** beside **Libraries**, and paste the ID into
   **Script ID**.
4. Click **Look up**, choose the latest version (the highest number),
   keep the identifier `FetchTokenAmountTransferredSA`, which `wrapper.gs`
   calls, and click **Add**.

The project also needs the wrapper, [wrapper.gs](#wrappergs): paste it
into the sheet's project, as [Pasting a Script In](#pasting-a-script-in)
describes, and call the wrapper's functions from cells. You can add
wrappers of your own.

#### Pasting a Script In

A script, such as `wrapper.gs`, or the Sheets script itself in place of
the library, is pasted into the sheet's own project:

1. On GitHub, open the file, and copy it with the **Copy raw file**
   button.
2. In the sheet, choose **Extensions → Apps Script**.
3. Open the project's file `Code.gs`, or make a new one: click **+**
   beside **Files**, choose **Script**, and type its name, to which Apps
   Script adds `.gs`.
4. Select all of the file's code (Ctrl+A, or Cmd+A on a Mac), paste over
   it (Ctrl+V, or Cmd+V), and save (Ctrl+S, or Cmd+S).

### Api Keys

The ratio chart sends two api keys: Moralis's, to read two years of daily
candles from Moralis, and DexTools', to fall back to current prices when
the candles cannot be had. The keys are kept in
`api-keys.json`, in the folder of your own files ([Configure](#configure)),
encrypted with a password you choose, by crypto-price-fetchers' key store
([Private Key Security](#private-key-security)). This repo's
`npm run api-keys` runs the store's key manager. To save the keys, from
the repo's top folder:

```bash
npm run api-keys
```

Installed from npm, the command `pca-api-keys`, typed in any folder,
does the same.

It lists each key the project's `apiKeys` names, in the top
`config-example.json` or your `config.json`, in the folder of your own
files, numbered in the services'
order of priority, saved or not, never showing its characters, and asks
for each one not saved: the key, then the password, showing nothing of
what is typed. The password is typed twice while no key is saved, and
once after that. A program that opens the keys, the key manager among
them, takes the password from the environment variable
`API_KEYS_PASSWORD` when it holds one, and asks for it only when it does
not; [`docs/engineering.md`](docs/engineering.md#the-unlock-script) says
how a terminal can keep it there. Each key is saved only once its service takes it.

Then, while no order of priority is saved for the two services, it asks
for one, showing what is typed, since the order is no secret: their
numbers, highest priority first, such as `2 1` to put Moralis first.
Enter alone keeps the order shown, which until an order is saved is the
one `apiKeys` lists them in, DexTools then Moralis. The order is saved
in `api-keys.json`, and `npm run api-keys -- rank`, or `pca-api-keys rank`,
changes it. The ratio
chart, whose two keys do different jobs, follows no order
([section 6 of How the Ratio Chart Decides Its Prices](docs/price-determination-rules.md#6-when-the-candles-cannot-be-had-dextools)
says why), so the order decides no request here;
[Api Keys](docs/architecture.md#api-keys) gives the rule it is kept for.

---

## Optional: Verify Download

Shows that your clone is at the commit GitHub has, and that the packages
npm installed are the ones the lockfile names.

git names each commit by a hash of its files and its history, so a
commit's name changes when any of its files does, and two clones at
commits of the same name hold the same files. From the repo's top folder,
these print the commit you have and the commit GitHub has for `main`; the
same 40 characters in both mean you hold the code GitHub holds:

```bash
git rev-parse HEAD
git ls-remote https://github.com/nottoseethesun/pulsechain-analytics.git main
```

`npm ci` downloads every package from npm's registry, checks each against
the hash `package-lock.json` keeps for it, its `integrity`, and stops when
one differs. The programs the lint downloads, actionlint and zizmor, are
checked as [Lint](docs/engineering.md#lint) says.

---

## Update

From the repo's top folder, take the newest commit of `main`, then install
the packages its lockfile names:

```bash
git pull
npm ci
```

A clone that ran `npm ci --prefix chart-price-ratio` or
`npm ci --prefix check-token-balance`, as the install of earlier
versions did, also holds `chart-price-ratio/node_modules/` or
`check-token-balance/node_modules/`. git ignores them, so a pull keeps
them, and Node takes a package from the nearest `node_modules/`, so the
two tools would load the old packages there: the ratio chart stops as
it starts, even for `--help`. Delete them once, from the repo's top
folder:

```bash
rm -rf chart-price-ratio/node_modules check-token-balance/node_modules
```

Installed from npm, take the newest version:

```bash
npm install --global pulsechain-analytics@latest
```

The api keys, in `api-keys.json`, and your settings, in the `config.json`
files, are in the folder of your own files, outside the repo's and the
package's folders, so an update leaves them as they are; a clone of an
earlier version that kept them in its own folders moves them with the
migrate program ([Configure](#configure)). A newer version's defaults
reach you through each `config-example.json` but the Summ sweep's, which
it never reads, under the settings your files set. A sheet that added the library runs the version it
chose: to take a newer one, choose it under **Libraries** in the
sheet's Apps Script project. A pasted copy changes only when it is pasted
again.

---

## Uninstall

1. In each sheet that uses the Sheets script, open **Extensions → Apps
   Script**: remove the library under **Libraries**, and delete the
   wrapper, or the pasted copy of the script.
2. In each terminal where `API_KEYS_PASSWORD` holds the password, run
   `unset API_KEYS_PASSWORD`, or close the terminal.
3. From the folder that holds it, delete the repo's folder, and delete
   the folder of your own files ([Configure](#configure)), which holds
   `api-keys.json` and your settings:

   ```bash
   rm -rf pulsechain-analytics
   rm -rf ~/.config/pulsechain-analytics
   ```

   Where `XDG_CONFIG_HOME` names a folder by its full path, the folder of
   your own files is `pulsechain-analytics/` in that folder: delete that
   one in place of `~/.config/pulsechain-analytics`.

   Installed from npm, `npm uninstall --global pulsechain-analytics`
   removes the package and its commands, in place of the first of those
   commands. To retire the keys themselves, revoke them at Moralis and
   DexTools.

---

## Run

The programs you run at a terminal are in `bin/end-user/`, each run
from the repo's top folder, with `node` or through npm, as the examples
below do. Installed from npm ([Node](#node)), each is a command of its
own, typed in any folder, which reads the paths it is given from that
folder:

| In a clone, from its top folder | Installed from npm |
| --- | --- |
| `node bin/end-user/fetch-amount-of-token-transferred.js` | `pca-fetch-amount-of-token-transferred` |
| `node bin/end-user/check-token-balance.js` | `pca-check-token-balance` |
| `node bin/end-user/pulse-token-ratio.js` | `pca-pulse-token-ratio` |
| `npm run summ-sweep --` | `pca-summ-sweep` |
| `npm run summ-pages --` | `pca-summ-pages` |
| `npm run summ-link --` | `pca-summ-link` |
| `npm run rpc-call --` | `pca-rpc-call` |
| `npm run api-keys --` | `pca-api-keys` |

The Sheets scripts are in `src/for-google-apps/check-token-balance/`, and
a sheet runs them once they are added to it
([Google Sheets](#google-sheets)). Each sub-section below covers one:
first an example of how to run it, then what it does, and, under its
Usage, more examples, of the options and cases that take more. Each command line answers `--help` with its options, more
examples and its exit codes, and
[`docs/project-commands.md`](docs/project-commands.md) lists every
command with its flags. `<wallet>` and `<transaction-hash>` stand for
your own. The last sub-section, [Run Programmatically](#run-programmatically),
covers a program of your own that installs the repo's modules from npm.

### fetch-amount-of-token-transferred.gs

```text
=getTokenTransferred(A2, "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39", B2)
```

In a cell, this gives the HEX that the transaction in cell A2 sent the
wallet in cell B2. `getTokenTransferred(transaction, token, wallet)` reads
the transaction's receipt and adds up the token's transfers to the wallet
in it, cut off at 7 decimal places rather than rounded. For an amount of
2^29, 536,870,912 tokens, or more, turning it into a number can round the
7th place. A failed read shows in the cell as an error. With the script
pasted into the sheet's project, a cell calls the copy's
`getTokenTransferred`, which keeps no cache; with the library added, a
cell calls the wrapper's, below, in the same way.

#### Usage of fetch-amount-of-token-transferred.gs

Each row's own token, its contract address in column C, so that one
formula, filled down the column, reads transfers of several tokens:

```text
=getTokenTransferred(A2, C2, B2)
```

The wrapped PLS that one transaction sent one wallet, both typed into the
formula:

```text
=getTokenTransferred("<transaction-hash>", "0xA1077a294dDE1B09bB078844df40758a5D0f9a27", "<wallet>")
```

### wrapper.gs

```text
=getTokenTransferred(A2, "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39", B2)
```

With the library and the wrapper in the sheet's project, this gives the
same amount as above. The wrapper's `getTokenTransferred` asks the
library's caching function, which answers a repeated call from its cache,
and its `getTokenTransferredNoCache` asks without the cache
([A Note on Caching](src/for-google-apps/check-token-balance/README.md#a-note-on-caching)
says why the library caches). A sheet with a pasted copy of the script
has no `getTokenTransferredNoCache`.

#### Usage of wrapper.gs

The same amount as above, asked of the chain each time, without the
cache:

```text
=getTokenTransferredNoCache(A2, "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39", B2)
```

Each row's own token, its contract address in column C, from the cache:

```text
=getTokenTransferred(A2, C2, B2)
```

### fetch-amount-of-token-transferred.js

```bash
node bin/end-user/fetch-amount-of-token-transferred.js <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>
```

This prints how much HEX one transaction sent a wallet, as the Sheets
script's cell would show it, with exit code 0, or the script's message on
stderr, with exit code 1. It asks the rpc
endpoint that your optional
`src/for-google-apps/check-token-balance/config.json`, in the folder of
your own files, names, or else the one the script is written with,
PulseChain's own ([Configure](#configure)). Installed from npm, the
command `pca-fetch-amount-of-token-transferred`, typed in any folder in
place of `node bin/end-user/fetch-amount-of-token-transferred.js`, does
the same, and takes the same arguments and flags as every example below:

```bash
pca-fetch-amount-of-token-transferred <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>
```

#### Usage of fetch-amount-of-token-transferred.js

The same, with the script's log on stderr, which shows each step it took:

```bash
node bin/end-user/fetch-amount-of-token-transferred.js --verbose <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>
```

The same, from the rpc endpoint that a settings file of yours names, in
the shape of `config-example.json` beside the Sheets script:

```bash
node bin/end-user/fetch-amount-of-token-transferred.js --config ~/pulsechain-endpoint.json <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>
```

### check-token-balance.js

```bash
node bin/end-user/check-token-balance.js --address <wallet> --date 2026-11-01 --tokens Pulse_Native_Gas_Token,0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39
```

This prints a wallet's PLS and HEX at the start of 1 November 2026, in
your time zone ([Your Time Zone](#your-time-zone)).
A token is named by its contract address; PLS has no contract, so it is
named `Pulse_Native_Gas_Token`. The balance checker reads its settings
from `check-token-balance/config.json`, in the folder of your own files
([Configure](#configure)). Installed from npm, the command
`pca-check-token-balance`, typed in any folder in place of
`node bin/end-user/check-token-balance.js`, does the same, and takes the
same flags as every example below:

```bash
pca-check-token-balance --address <wallet> --date 2026-11-01 --tokens Pulse_Native_Gas_Token,0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39
```

#### Usage of check-token-balance.js

The same wallet's PLS at one block, from another rpc endpoint that keeps
past state, thirdweb's:

```bash
node bin/end-user/check-token-balance.js --address <wallet> --block 22000000 --tokens Pulse_Native_Gas_Token --rpc https://369.rpc.thirdweb.com
```

The same wallet's wrapped PLS and HEX at the start of 2026, from a node
on this computer that keeps past state:

```bash
node bin/end-user/check-token-balance.js --address <wallet> --date 2026-01-01 --tokens 0xA1077a294dDE1B09bB078844df40758a5D0f9a27,0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 --rpc http://localhost:8545
```

### pulse-token-ratio.js

```bash
node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27
```

This charts the ratio of HEX's price to wrapped PLS's, day by day. The
ratio chart prices each token in USD, from a pool of its own, so no pool
need trade one for the other. It reads the candles of GeckoTerminal,
which takes no key, or of Moralis, which takes one: with a Moralis key
saved, it asks which to read, unless `--source` names one. When the
candles cannot be had, it falls back to each token's current price from
DexTools; with no DexTools key saved, it stops, with exit code 1.
[How the Ratio Chart Decides Its Prices](docs/price-determination-rules.md)
gives each rule, and when a run stops with no ratio. The chart reads its
settings from `chart-price-ratio/config.json`, in the folder of your own
files ([its README](chart-price-ratio/README.md)).
`npm run ratio -- <options>`, from the repo's top folder, runs the same
command line. Installed from npm, the command `pca-pulse-token-ratio`,
typed in any folder in place of `node bin/end-user/pulse-token-ratio.js`,
does the same, and takes the same arguments and flags as every example
below, reading the path of a CSV file from that folder:

```bash
pca-pulse-token-ratio 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27
```

#### Usage of pulse-token-ratio.js

The same ratio hour by hour, also written to a CSV file, which `--csv`
writes and `--csv-filename` names, here
`chart-price-ratio/output/csv/token_ratio.csv`, where git keeps nothing
but the folder:

```bash
node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27 hourly --csv --csv-filename chart-price-ratio/output/csv/token_ratio.csv
```

`--csv` without `--csv-filename` stops the run, with exit code 1, before
it asks a service anything, as does a `--csv-filename` in a folder that
does not exist. Installed from npm, the command runs in a folder of
yours, which holds no `chart-price-ratio/output/csv/`, so name a file in
a folder you have, such as `--csv --csv-filename token_ratio.csv` for
one in the folder the command runs in.

The daily ratio over the last two years, from Moralis, without the
question of the source:

```bash
node bin/end-user/pulse-token-ratio.js 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 0xA1077a294dDE1B09bB078844df40758a5D0f9a27 --source moralis
```

### summ-sweep.js

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json
```

This sweeps a wallet's October 2026 against two saved pages of Summ's
results: it writes a csv of rows for what Summ lacks and a report, as
json, of what to fix. The Summ sweep reads its settings from the folder
of your own files ([Configure](#configure)), and each file it is given
from the folder it runs in, here the repo's top folder. Installed from
npm, the command `pca-summ-sweep`, typed in any folder in place of
`npm run summ-sweep --`, does the same, and takes the same flags as
every example below, so the files it names are in that folder:

```bash
pca-summ-sweep --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-results-1.json summ-results-2.json --out missing.csv --report report.json
```

It needs three things:

- the owner's settings in `summ-sweep/config.json`, in the folder of
  your own files ([Configure](#configure));
- Summ's rows of the wallet on PulseChain over the days the sweep reads,
  and no others: from the start of the first to the end of the last, in
  your time zone ([Your Time Zone](#your-time-zone)), a span given to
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
  ([summ-pages.js](#summ-pagesjs-1)). The pages are saved to files a page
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
  ([What the Sweep Reads](docs/architecture.md#what-the-sweep-reads)).
  A sync after the last page is saved brings transactions the pages lack:
  given that sync's day in `--summ-synced-to`, the sweep would book them
  as missing too.
  The rows include those Summ hides, marked spam, ignored or dust, which
  the connector leaves out unless asked (`includeHidden`): a leg Summ
  holds in a hidden row that the pages leave out is booked again, as one
  Summ lacks. [summ-pages.js](#summ-pagesjs-1) checks such a set of pages
  and copies it into `summ-sweep/input/`;
- the day of Summ's newest sync of the wallet, which `--summ-synced-to`
  takes, in UTC, the time zone Summ must be set to
  ([Summ's Time Zone](#summs-time-zone)). The list of syncs of Summ's
  connector gives each sync of the wallet on PulseChain with its date,
  newest first; the last sync its list of accounts gives an account can
  be older than the newest sync of the account's wallet there, so the
  day is read from the list of syncs.
  The sweep takes the sync to have read the wallet's transactions up to
  the start of that day, 00:00:00 UTC
  ([What Every Row of a Transaction Shares](docs/architecture.md#what-every-row-of-a-transaction-shares)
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
by symbol alone, and the report says so
([Tokens Summ Prints Alike](docs/architecture.md#tokens-summ-prints-alike)).

Summ holds a bridge from Ethereum as one Bridge row, under the hash of
the transaction on Ethereum, while the token reaches the wallet on
PulseChain in a transaction of the bridge's, under another hash. The
sweep pairs each such token with Summ's Bridge row of it, made at most
`bridgeWindowHours`, 24 as it ships, before it; it books a token with no
such row as Bridge In, and the report names it, and a Bridge row with
no such token, among its problems
([Bridges from Ethereum](docs/architecture.md#bridges-from-ethereum)).

It writes the csv in `summ-sweep/output/csv/` and the report in
`summ-sweep/output/json/`, as the examples name them. The files hold your
own data, and the repo is public, so git keeps nothing in those folders
but the folders. A file already at either path stops the sweep before it
reads the chain, unless you give `--replace`. While it reads the chain,
which over a year can take hours, it prints on stderr a line as each step
starts, and one of how far a long step has come once a minute, each led
by the time since the run began
([Progress](docs/architecture.md#progress)). As soon as it has its rows,
it saves them in a file only you can open, in your computer's temp
folder, and says where; the file stays until the computer clears that
folder, as many Linux systems do at each start. As it ends, it prints
its warnings, each line in bold Black on Road Sign Yellow, LP Ranger's
colors of a warning, when its output goes to a terminal: that the last
day ends after the chain's newest block, when it does, each problem the
report lists, and the steps after a refused row.

When crypto-price-fetchers' csv utility refuses a row, the sweep writes
the report but no csv, and prints the steps that write the csv from the
saved rows, without a new sweep:
[Rows the Csv Utility Refuses](#rows-the-csv-utility-refuses) gives them
in full.

#### Usage of summ-sweep.js

The same sweep run again after fixing a leg in Summ and saving Summ's
results again, writing over the last run's files:

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json --replace
```

The same sweep with Summ's rows saved again for each HEX, so the sweep
checks which HEX each of Summ's rows holds:

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-10-01 --end-date 2026-10-31 --summ-synced-to 2026-11-02 --summ-results summ-sweep/input/summ-results-1.json summ-sweep/input/summ-results-2.json --summ-token-results 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 summ-sweep/input/summ-results-phex-1.json --summ-token-results 0x57fde0a71132198BBeC939B98976993d8D89D225 summ-sweep/input/summ-results-ehex-1.json --out summ-sweep/output/csv/missing.csv --report summ-sweep/output/json/report.json --replace
```

The first 23 days of November, when Summ's newest sync of the wallet
ran on 22 November: the rows of the transactions after 00:00:00 UTC on
that day carry no gas, for Summ's sync to bring:

```bash
npm run summ-sweep -- --wallet <wallet> --start-date 2026-11-01 --end-date 2026-11-23 --summ-synced-to 2026-11-22 --summ-results summ-sweep/input/summ-results-1.json --out summ-sweep/output/csv/missing-1-to-23.csv --report summ-sweep/output/json/report-1-to-23.json
```

[The Summ Sweep](docs/architecture.md#the-summ-sweep) explains its rules.

#### Rows the Csv Utility Refuses

crypto-price-fetchers' csv utility checks every row against Summ's rules
before it writes the csv, and writes none while a row breaks one
([The rules](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/summ-csv/README.md#the-rules)).
A row it refuses means a bug: in the sweep, which made the row, or in the
utility, which refused it wrongly. The sweep then writes the report but
no csv, ends with exit code 0, since its work is kept, and prints the
steps that write the csv from the rows it saved, without a new sweep,
each command complete with your paths
([Rows the Utility Refuses](docs/architecture.md#rows-the-utility-refuses)),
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
   restart, copy them into `summ-sweep/output/json/`, where git keeps
   nothing, and put the copy's path in place of the saved file's in the
   commands below:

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
     "baseAmount": {
       "raw": "0",
       "decimals": 8
     },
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
   from the chain ([rpc-call.js](#rpc-calljs-1)):
   - **A value is wrong:** correct it. An amount is the token's smallest
     units, as digits in text, with the token's decimals: 2.5 TKN, of 8
     decimals, is `"raw": "250000000"`, `"decimals": 8`. A time is whole
     seconds since 1970, in UTC.
   - **The row should not be there,** as for a transfer that moved
     nothing: remove its object, with the comma that parts it from the
     next one, or from the one before when it is the last, so the file
     stays a JSON list.
   - **The row cannot be corrected:** remove it the same way, and add its
     transaction to Summ by hand. A row added by hand carries no
     transaction's hash, only one Summ makes up, ending in `-manual`, so a
     sweep counts it as missing
     ([Legs and the Match](docs/architecture.md#legs-and-the-match)):
     once the bug is fixed, the next sweep of those days books the
     transaction in its csv, and its report lists your row, for each of
     its legs to be set to Ignore In or Ignore Out once that csv is in
     Summ.
   - **The utility refused it wrongly:** leave the row as it is, and fix
     the utility (step 5).
4. **Write the csv** with the first command the run printed, typed in
   any folder, which runs the copy of the utility the sweep installed on
   the saved rows. When it still refuses a row, it says which, as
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

### summ-pages.js

```bash
npm run summ-pages -- --check --summarize --prepare-for-sweep --name my-wallet-2026 page-a.txt page-b.txt page-c.txt
```

This checks that three pages of Summ's results, saved from one query of
Summ's connector, are whole, sums up their rows, and copies them into
`summ-sweep/input/` as `summ-results-my-wallet-2026-page-1.txt` to
`summ-results-my-wallet-2026-page-3.txt`, then lists the copies as the
sweep's `--summ-results` takes them. The page tool does three jobs, each
asked for by an option of its own, alone or together:

- `--check`: the pages are whole, as the Summ sweep needs them: none
  missing or given twice, each holding the rows it says it returned, and
  all agreeing on Summ's total, which their rows add up to, though pages
  saved while Summ's rows changed can pass it
  ([summ-sweep.js](#summ-sweepjs-1));
- `--summarize`: the number of rows, of the transactions on the chain
  they belong to and of the rows entered by hand, the earliest and latest
  of their times, and the count of each tag Summ writes after a row's
  category, such as `IGNORED`, and of each category;
- `--prepare-for-sweep`: copies of the files, unchanged and readable by
  you alone, named for the set, `--name`, and their pages, in
  `summ-sweep/input/` in the folder it runs in, which must hold that
  folder, as the repo's top folder does.

Installed from npm, the command `pca-summ-pages`, typed in any folder in
place of `npm run summ-pages --`, does the same, and takes the same
flags as every example below, reading the pages from that folder:

```bash
pca-summ-pages --check --summarize --prepare-for-sweep --name my-wallet-2026 page-a.txt page-b.txt page-c.txt
```

A set the check refuses is neither summed up nor copied. While a run
copies a set, it holds the set's lock: a second run of the set is
refused, and so is the sweep, for the copies of a set that a run stopped
before it finished, until a run with `--replace` copies the set again.

#### Usage of summ-pages.js

The pages checked alone, as just after Claude saves them:

```bash
npm run summ-pages -- --check page-a.txt page-b.txt page-c.txt
```

The pages copied again, over the copies of an earlier run:

```bash
npm run summ-pages -- --prepare-for-sweep --name my-wallet-2026 --replace page-a.txt page-b.txt page-c.txt
```

[The Saved Pages of Summ's Results](docs/architecture.md#the-saved-pages-of-summs-results)
explains how it works.

### summ-link.js

```bash
npm run summ-link -- --decode '<link>'
```

This reads `<link>`, a link that Summ's app gives for its transactions
page, with the rows you picked there, and prints the query it shows: its
filter, in
Summ's filter language, as JSON; the time of each of the filter's date
rules, in UTC; the link's order, page size and page; and the query of
Summ's connector that saves those rows for the Summ sweep, hidden rows
included. The link tool reads Summ's address from
`summ-link/config-example.json`, with your `summ-link/config.json`, in
the folder of your own files, laid over it ([Configure](#configure)).
Installed from npm, the command `pca-summ-link`, typed in any folder in
place of `npm run summ-link --`, does the same, and takes the same flags
as every example below:

```bash
pca-summ-link --decode '<link>'
```

#### Usage of summ-link.js

The link that shows one wallet's rows from 2026 on, oldest first, 250 to
a page, to open in Summ's app:

```bash
npm run summ-link -- --encode '{"type":"and","rules":[{"type":"source","value":["<wallet>"]},{"type":"after","value":1767225600000}]}' --sort oldestFirst --count 250
```

[Links to Summ's Transactions Page](docs/architecture.md#links-to-summs-transactions-page)
explains how it works.

### rpc-call.js

```bash
npm run rpc-call -- eth_getTransactionReceipt '["<transaction-hash>"]'
```

This sends one request to the chain's rpc endpoint: the method, a
json-rpc method that only reads, with its params as one JSON array, `[]`
when left out, and prints the endpoint's answer as JSON, numbers in hex,
so it can go straight into a file or another program. A method that
sends or signs a transaction is refused before anything is sent. It asks
`pulsechain.rpcEndpoint` of the top `config-example.json`, PulseChain's
own endpoint, with your `config.json`, in the folder of your own files,
laid over it ([Configure](#configure)), unless `--rpc` names another.
Installed from npm, the command `pca-rpc-call`, typed in any folder in
place of `npm run rpc-call --`, does the same, and takes the same
arguments and flags as every example below:

```bash
pca-rpc-call eth_getTransactionReceipt '["<transaction-hash>"]'
```

#### Usage of rpc-call.js

A block's time and hash, without its transactions, at block 22,000,000,
`0x14fb180` in hex:

```bash
npm run rpc-call -- eth_getBlockByNumber '["0x14fb180", false]'
```

A transaction's trace, which needs an endpoint that offers the trace
methods, as PulseChain's own does:

```bash
npm run rpc-call -- trace_transaction '["<transaction-hash>"]'
```

[The Rpc Call](docs/architecture.md#the-rpc-call) explains how it works.

### manage-api-keys.js

```bash
npm run api-keys
```

This lists the api keys, asks for each one not saved, and asks for the
services' order of priority while none is saved, as
[Api Keys](#api-keys) describes. Installed from npm, the command
`pca-api-keys`, typed in any folder in place of `npm run api-keys --`,
does the same, and takes the same commands as every example below:

```bash
pca-api-keys
```

#### Usage of manage-api-keys.js

DexTools' saved key replaced, as after DexTools issues a new one:

```bash
npm run api-keys -- set dextools
```

The services' order of priority shown, numbered, and a new one saved,
typed as their numbers, highest priority first, such as `2 1`:

```bash
npm run api-keys -- rank
```

Whether the password in `API_KEYS_PASSWORD` opens every saved key, by
its exit code, 0 when it does; run with no `API_KEYS_PASSWORD` set, it
says so and ends with exit code 1:

```bash
npm run api-keys -- check-password
```

### Run Programmatically

The package on npm, `pulsechain-analytics`, also gives a program of your
own the module of the amount a transaction sent and the modules of a
wallet's history, without a clone of the repo.
[`docs/run-programmatically.md`](docs/run-programmatically.md) shows the
package's use from a program of your own: the install from npm, and an example
program for each use.

---

## Configure

The tools run as they come, but for the Summ sweep, which needs the
owner's settings in `summ-sweep/config.json`, with the path of his Summ
csv template set. A settings file changes how
a tool runs. Each file is JSON, checked against its JSON Schema before the
tool takes any setting: a key the tool does not read, or a value of the wrong kind,
stops the run, with every problem listed, one line each. Your settings
files, the `config.json` files below, and the key store's
`api-keys.json` are in the folder of your own files:
`pulsechain-analytics/` in `~/.config`, or in the folder
`XDG_CONFIG_HOME` names by its full path, for a clone and a package
installed from npm alike, never in the repo's folders. Each has, from that folder,
the path its example has from the repo's top folder.

| File | Read by | Holds |
| ---- | ------- | ----- |
| `config.json`, optional | the key store, the Summ sweep, the balance checker and the module at the repo's top folder, `fetch-amount-of-token-transferred.js` | `apiKeys`, the services whose keys the project keeps, `timeZone`, the time zone the Summ sweep and the balance checker read their days in ([Your Time Zone](#your-time-zone)), and `pulsechain`, the chain's facts: its id, its rpc endpoint, the position manager of 9mm V3, the wrapped coin, the mediator of the bridge from Ethereum and the most hours a bridge may take, which the Summ sweep pairs Summ's Bridge rows by, the widest log search in blocks, the spacing of requests, the most asked in one batch, and the spacing of trace requests, each laid over the shipped defaults in the top `config-example.json` |
| `chart-price-ratio/config.json`, optional | the ratio chart | the default of each of its options, laid over the shipped defaults in `config-example.json` |
| `check-token-balance/config.json`, optional | the balance checker | `defaultRpc`, the rpc endpoint it asks unless `--rpc` names another, laid over the shipped default in `config-example.json` |
| `src/for-google-apps/check-token-balance/config.json`, optional | `bin/end-user/fetch-amount-of-token-transferred.js`, the Sheets script's Node version | `config.rpcUrl`, the rpc endpoint it asks, laid over the shipped default in `config-example.json`, PulseChain's own endpoint, which the script is written with |
| `summ-sweep/config.json` | the Summ sweep | the path of the Summ csv template, the owner's other wallets with their names, the tokens to book as spam and as income, and the symbols Summ and a csv give each token whose symbol differs from its contract's; its example, `summ-sweep/config-example.json` in the repo, shows the shape |
| `summ-link/config.json`, optional | the link tool | `transactionsPage`, the address of Summ's transactions page, which every link it reads must be to and every link it writes is to, laid over the shipped default in `config-example.json` |

Each `config.json` has a `config-example.json` in the repo, which git
keeps, at the path the `config.json` has in the folder of your own
files, holding its settings with their default values, or, for the Summ
sweep's, made-up ones that show the shape. Each `config.json` but the
Summ sweep's is laid over its example, which its tools read as their
shipped defaults: each setting in it takes the place of the same one
there, so it needs only the settings you change, and without it the
tools run on the shipped defaults. To change a setting, copy the example
to the same path in the folder of your own files, edit that setting in
the copy, and delete the ones you leave as they are, so that a newer
version's defaults of those reach you ([Update](#update)), as for the
balance checker, from the repo's top folder, with the folder of your own
files in `~/.config`:

```bash
mkdir -p ~/.config/pulsechain-analytics/check-token-balance
cp check-token-balance/config-example.json ~/.config/pulsechain-analytics/check-token-balance/config.json
```

Installed from npm, the examples are in the package's folder, in the
folder `npm root --global` prints, so the first path of the copy is
`"$(npm root --global)/pulsechain-analytics/check-token-balance/config-example.json"`.
The Summ sweep reads `summ-sweep/config.json` alone, never its example,
and stops without it: copy the example to it, and put your own path and
lists in place of the made-up ones.

A clone of an earlier version kept these files in its own folders, where
no program reads them now. While the clone holds one, each program but
the page tool, which reads none of them, stops, with exit code 1, naming
the file, except for a run that asks for its help. Run, in the clone's
top folder:

```bash
node bin/migrate-to-config-under-home-dir.js
```

It moves each to the same path in the folder of your own files, or none
when any is there already, naming each, so you keep the one you want.
[Settings Files](docs/architecture.md#settings-files) explains the
schemas, and
[Files Left in a Clone](docs/architecture.md#files-left-in-a-clone) the
move.

### Your Time Zone

A tax year runs by the clock of the place of your legal residence, so
the Summ sweep reads its first and last days, `--start-date` and
`--end-date`, and the balance checker its `--date`, as days in a time
zone: the one `--time-zone` names, else `timeZone` in your top
`config.json`, else the zone your computer is set to, which `null`, its
value in the shipped defaults, stands for. A zone is named in full, by
region and city as the IANA time zone database names it, such as
`America/Chicago`, or `UTC`: an abbreviation such as `CST` is refused,
since it names several clocks (US Central, China and Cuba Standard
Time), as are the database's names of no city, such as `CET` and
`EST5EDT`, and its fixed offsets, such as `Etc/GMT+6`. Each run says the
zone it reads its days in, and when they start in UTC, and each tool's
`--help` names, beside `--time-zone`, the zone a run takes when the
option is not given. To read the days in a zone other than your
computer's on every run, set `timeZone` in your top `config.json`, in
the folder of your own files:

```json
{
  "timeZone": "America/Chicago"
}
```

`--summ-synced-to` takes its day in UTC, the time zone Summ must be set
to ([Summ's Time Zone](#summs-time-zone)).

### Summ's Time Zone

The Summ tools give and take every time in UTC, but for the sweep's first
and last days, which it reads in your time zone
([Your Time Zone](#your-time-zone)): the sweep says the span of those
days in UTC, takes the day of Summ's newest sync as a day in UTC, and
writes its csv's times in UTC; the page tool sums up
the rows' times in UTC; and the link tool prints the times of a link's
date rules in UTC. So set Summ's time zone to UTC, in Summ's settings,
before you use the Summ tools with it: the dates and times Summ shows
are then in UTC as well.

---

## Lint & Test

The gate, LP Ranger's, runs the lint, the tests and the security audits,
and must pass before every commit and push. The lint runs ESLint,
markdownlint, Prettier's check, actionlint, zizmor and knip
([Lint](docs/engineering.md#lint)). From the repo's top folder, after the
install of a clone ([Node](#node)):

```bash
npm run lint      # the linters above
npm test          # the tests, on Node's test runner
npm run check     # the whole gate, as CI runs it
```

The tests `npm test` runs ask no outside service: the tools run against
stand-ins on the computer. The system test of the package on npm, which
asks npm's registry, runs only when asked, with `npm run test:lxd`
([The System Test of the Package](docs/publish-to-npm.md#the-system-test-of-the-package)).
The Sheets script also holds test functions that run only in
Apps Script, by hand;
[`docs/engineering.md`](docs/engineering.md#how-the-sheets-script-is-tested)
sets the two kinds apart.

### Optional: the Ratio Chart's Questions at a Terminal, by Hand

At a terminal, the ratio chart asks which source to read when a Moralis
key is saved and no `--source` names one, and the key store then asks
for the password of the keys. Both prompts turn the terminal's raw mode
on: the chart's question then writes back each key typed, and the key
store's password prompt writes back none. The tests run on Node alone, so they answer the questions at a
stand-in terminal (`test/helpers/stand-in-terminal-preload.js`), which
checks that each prompt turns raw mode on and then off, but not what a
real terminal shows. To see that, with a Moralis key saved by
`npm run api-keys`, in a terminal where `API_KEYS_PASSWORD` is not set,
from the repo's top folder:

1. Run
   `node bin/end-user/pulse-token-ratio.js 0x94534EeEe131840b1c0F61847c572228bdfDDE93 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39`.
   It lists the two sources and asks "Which should this run read, 1 or
   2?".
2. Press Enter, which takes Moralis. It asks for the password of the api
   keys; type it: the terminal shows nothing typed, and the chart is
   drawn from Moralis's candles.
3. Run the same command again, and answer 2, which the terminal shows.
   It asks for no password, and the chart is drawn from GeckoTerminal's
   candles.

---

## Private Key Security

No tool here holds a wallet's private key or seed phrase: the tools read
the chain and price services, and write files.

The api keys are kept in `api-keys.json`, in the folder of your own
files ([Configure](#configure)), each encrypted by AES-256-GCM with a key made from your password by
PBKDF2-SHA512 at 600,000 rounds, as LP Ranger keeps its keys. The password
is kept nowhere on disk, and each tool holds the keys only in memory, for
one run. No
tool prints a key's characters, and a key is never a setting in a file nor
a command-line argument.

**A lost password cannot be recovered**, and the keys saved with it cannot
be opened: delete `api-keys.json` and save each key again with
`npm run api-keys`, or `pca-api-keys`, under a new password.

---

## Development

A change to the repo follows the coding standards that
[`docs/engineering.md`](docs/engineering.md) names.

### Node Versions of the Sheets Scripts

A Google Apps Script here can have a Node version in `bin/end-user/`, of
the same name ending in `.js`, such as
[fetch-amount-of-token-transferred.js](#fetch-amount-of-token-transferredjs),
the Node version of
`src/for-google-apps/check-token-balance/fetch-amount-of-token-transferred.gs`
([The Amount a Transaction Sent](docs/architecture.md#the-amount-a-transaction-sent)
says how it runs the script); the
[README beside the script](src/for-google-apps/check-token-balance/README.md)
says how a Node program uses it.

### Architecture and Engineering References

The `docs/` folder holds seven references:

- [`docs/architecture.md`](docs/architecture.md): how the tools work.
- [`docs/price-determination-rules.md`](docs/price-determination-rules.md):
  how the ratio chart decides its prices.
- [`docs/engineering.md`](docs/engineering.md): the files, the gates, the
  tests and CI.
- [`docs/project-commands.md`](docs/project-commands.md): every command,
  with its flags and an example.
- [`docs/run-programmatically.md`](docs/run-programmatically.md): the
  package's use from a program of your own, with an example of each use.
- [`docs/publish-to-npm.md`](docs/publish-to-npm.md): what the package
  on npm holds, how a version of it reaches npm, and the optional system
  test of the package, which runs only when asked.
- [`docs/glossary.md`](docs/glossary.md): a glossary of the programs,
  packages, services and terms the docs use, each in a few words.

`docs/roadmap/nice-to-haves/` holds a page for each nice-to-have of the
[Road Map](#road-map).

---

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) for
the full text.

---

## Road Map

Have no expectation that these items will be done. They are presented
for the purpose of future focus.
[Known Bugs](docs/engineering.md#known-bugs) lists the bugs known.

### Nice to Have's

These are refinements, not bugs: each item below is a change considered
and deliberately deferred.

| Item | Description |
| ---- | ----------- |
| [Share LP Ranger's Code Through a Project of Its Own](docs/roadmap/nice-to-haves/project_share_lp_ranger_code.md) | LP Ranger is not a dependency of this repo, so the Summ sweep reads the position manager's liquidity events with a second copy of LP Ranger's reading, and `wallet-history/` holds second copies of LP Ranger's nonce search and request pacing, and `lib/terminal-colors.js` of the colors of LP Ranger's warning. A project of its own, which both install, would hold one copy. |

---

## Donations

The owner takes donations for his projects at the address in
[LP Ranger's Donations](https://github.com/nottoseethesun/lp-ranger#donations).

---

## Contributing

Fork me on GitHub. Contributions are welcome, and any contribution is
subject to the license in the [LICENSE](LICENSE) file. Bug reports and
ideas go in the
[Issues](https://github.com/nottoseethesun/pulsechain-analytics/issues)
tab. A change must pass `npm run check` ([Lint & Test](#lint--test)).

---

## More

The owner's other projects:

- GitHub: <https://github.com/nottoseethesun?tab=repositories>
- GitLab: <https://gitlab.com/users/nottotouchtheearth/projects>
