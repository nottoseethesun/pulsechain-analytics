# PulseChain Token Ratio Chart

A tool, on Node, that charts the ratio of two PulseChain tokens' prices
(token A / token B) in the terminal, even when no pool trades one for the
other. It prices each token in USD, from a pool of its own, so the ratio
of the two prices needs no pool between them. The tools and terms this README names without introducing
them are in the repo's [`docs/glossary.md`](../docs/glossary.md).

A run reads its prices from the candles of one of two sources, and from
that one alone, unless DexTools-only mode, `--useDexToolsOnly` or
`useDexToolsOnly` in your `config.json`, has it read none and take each
token's current price from DexTools:

- **GeckoTerminal**, which needs no api key. Its free api serves about
  the last 184 days of candles.
- **Moralis**, with a Moralis api key: the last two years of daily
  candles, unless `--moralis-days` names another span.

`--source` names the source, and stops the run when it names Moralis
with no Moralis key saved, or in DexTools-only mode. Without it, a run with no Moralis key saved
reads GeckoTerminal's candles, and one with a key saved asks which to
read, Enter taking Moralis. The chart asks both through the clients of
crypto-price-fetchers. When the candles cannot be had, as when the source
cannot list a token's pools or pairs, or gives no candles of them, the
chart falls back to each token's current price from **DexTools**, which
takes an api key: one point, the ratio now, which draws no chart. When
it cannot fall back either, the run stops with exit code 1 and prints no
ratio
([7. When the Run Stops With No Ratio](../docs/price-determination-rules.md#7-when-the-run-stops-with-no-ratio)
lists each case).
[How the Ratio Chart Decides Its Prices](../docs/price-determination-rules.md)
gives each rule.

IMPORTANT: Use at your own risk as defined in the included file, `../LICENSE`.

## Features

What the chart does, in brief. The file header of `pulse-token-ratio.js`
gives the details.

- **Pool choice:** for each token, one pool at GeckoTerminal, or one pair
  at Moralis, picked by the rules of
  [3. The Pool or Pair Each Token Is Priced In](../docs/price-determination-rules.md#3-the-pool-or-pair-each-token-is-priced-in).
- **Names:** it shows each token's name, symbol and contract address.
- **Y-axis:** it spans the lowest ratio to the highest, with no two labels
  the same.
- **X-axis:** dates, or dates with the hour, each under the column it
  labels. Every time the chart prints or writes is in UTC
  ([Pools and Candles](../docs/price-determination-rules.md#pools-and-candles)).
- **Intervals:** hourly, daily, the default, or weekly. A weekly point
  spans `weeklyResampleDays` days, 7 as shipped, or the days
  `--weekly-days` names. At 7, GeckoTerminal's 184 days of candles make
  184 daily points but at most 27 weekly ones, and Moralis's two years
  about 730 daily points and 105 weekly ones.
- **Pairing:** each ratio divides the two tokens' prices of the same time,
  at the times both pools have a candle for, since GeckoTerminal makes no
  candle for a period in which nothing traded.
- **CSV:** it writes the ratios to the CSV file `--csv-filename` names,
  when `--csv` asks.
- **DexTools fallback:** it needs a saved DexTools key. Without one, the
  chart says so in a warning, in bold Black on Road Sign Yellow, LP
  Ranger's colors of a warning, at a terminal, as it prints each of its
  warnings ([Colors](../docs/engineering.md#colors)), and charts from its
  source of candles alone.

## Pre-requisites

Node 24 or later, from nodejs.org or a version manager (a Linux
distribution's own `nodejs` package can be older).

## Installation

npm installs the chart as the command `pca-pulse-token-ratio`, with the
repo's other commands:

```bash
npm install --global pulsechain-analytics
```

Or git copies the repo from GitHub, and npm installs its packages, in
its top folder:

```bash
git clone https://github.com/nottoseethesun/pulsechain-analytics.git
cd pulsechain-analytics
npm ci
```

`npm ci` installs what the chart needs, at the versions
`package-lock.json` keeps, crypto-price-fetchers among
it, for its key store and its GeckoTerminal, Moralis and DexTools clients. Which versions of
crypto-price-fetchers the chart takes, and how a newer one is taken, are
in the repo's
[`docs/architecture.md`](../docs/architecture.md#crypto-price-fetchers).

## Configuration

`config-example.json`, beside this README, holds the shipped defaults,
every setting with its default, which the chart reads first. Each setting
in your `chart-price-ratio/config.json`, in the folder of your own files
([Configure](../README.md#configure)), takes the place of the same one,
and each of `dextools` or `moralis` the place of the same one in its
group, so `config.json` needs only the settings you change.

`moralis.chain` is Moralis's id for PulseChain, and `moralis.days` the
days of daily candles a run reads from Moralis. No setting names the CSV
file: `--csv-filename` does, a path read from the folder the chart runs
in, and `--csv` without it stops the run before it asks any service,
with exit code 1. A path `--csv-filename` takes that names a folder, or
a file in a folder that does not exist or takes no new file, stops the
run the same way, also in a run without `--csv`.

The file is checked against its JSON Schema, `RATIO_SETTINGS_SCHEMA` in
`ratio-command.js`, before any setting is taken: a key the schema does not
name, such as a misspelled one, or a value of the wrong kind, such as a
`maxCandles` of 0, stops the run, with every problem listed. A typed option
meets the rule its setting meets here.

### API keys

A Moralis API key lets a run read two years of daily candles from Moralis,
and a DexTools API key enables the current-price fallback when the candles
cannot be had. A key is no setting and no command-line argument: save it
encrypted, with a password you choose, in the folder of your own files,
with crypto-price-fetchers' key manager, which the repo's
`npm run api-keys` runs, from its top folder:

```bash
npm run api-keys
```

Installed from npm, the command `pca-api-keys`, typed in any folder,
does the same.

The chart opens each key the first time it asks that service, with the
password, from the environment variable `API_KEYS_PASSWORD` when it holds
one, or else asked for. A run that reads
GeckoTerminal's candles and never falls back asks for no password. The
repo's [Api Keys](../README.md#api-keys) gives the key manager's
questions, and the order of priority it saves, which the chart does not
follow.

## Run

```bash
node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB>
```

Run from the repo's top folder, this charts the daily ratio of two
tokens, the default. The chart runs through its start file,
`bin/end-user/pulse-token-ratio.js`, after `npm ci` in the repo's top
folder. It reads its settings whichever folder it runs in:
`config-example.json`, here, with any `chart-price-ratio/config.json` of
yours laid over it ([Configuration](#configuration)).
`npm run ratio -- <options>`, from the repo's top folder, runs the same
command line. `node bin/end-user/pulse-token-ratio.js --help` lists every
option, each with its default from those settings, examples of its common
uses, and the exit codes: 0 when the ratios were printed, 1 when they
were not. Installed from npm, the command `pca-pulse-token-ratio`, typed
in any folder in place of `node bin/end-user/pulse-token-ratio.js`, does
the same, and takes the same arguments and flags as every example below:

```bash
pca-pulse-token-ratio <tokenA> <tokenB>
```

### Usage of pulse-token-ratio.js

The chart draws one column for each point, and spans at least 90
columns, so its x-axis has room to space its dates. A series of two to
89 points is drawn with each point widened over several columns, the
points joined by straight lines; a single point draws no chart
([5. The Ratio](../docs/price-determination-rules.md#5-the-ratio)). A
weekly run from GeckoTerminal says first how many points its chart can
show at most ([Features](#features)).

#### Example with $808 and $pTGC

`node bin/end-user/pulse-token-ratio.js 0x50F1ca62e6Fb8Adf438ca1F50067AB83670094A6 0x94534EeEe131840b1c0F61847c572228bdfDDE93`

#### Specify Interval

```bash
node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --interval=hourly
node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --interval=weekly
```

#### Export to CSV

The ratios also written to `output/csv/token_ratio.csv`, in this folder,
where git keeps nothing but the folder, which `--csv-filename` names
from the repo's top folder:

`node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --interval=daily --csv --csv-filename chart-price-ratio/output/csv/token_ratio.csv`

Installed from npm, the same, writing `token_ratio.csv` in the folder
the command runs in:

`pca-pulse-token-ratio <tokenA> <tokenB> --interval=daily --csv --csv-filename token_ratio.csv`

#### Choose the source without the question

```bash
node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --source moralis
node bin/end-user/pulse-token-ratio.js <tokenA> <tokenB> --source geckoterminal
```

Outside DexTools-only mode, a run with a Moralis key saved and no
terminal to ask at, such as one whose input is a pipe, stops unless
`--source` names one.

## Output Example

The daily ratio of $pTGC to $HEX on PulseChain, from GeckoTerminal's
candles, as this command, run from the repo's top folder on 24 November
2026 (UTC), printed it:

```bash
node bin/end-user/pulse-token-ratio.js 0x94534EeEe131840b1c0F61847c572228bdfDDE93 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 --source geckoterminal
```

The picture leaves out the lines printed before the chart's title, which
name the pools it picked.

![The ratio chart's output: the daily ratio of $pTGC to $HEX, as a line chart in the terminal](pulse-token-ratio-output.png)

## Contributing

See the info on Contributing at `../README.md`.
