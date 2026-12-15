# pulsechain-analytics — Run Programmatically

How a program of your own uses pulsechain-analytics as a package
installed from npm's registry, the service npm installs packages from:
the install, then one example program for each use, the amount a
transaction sent and a wallet's history. Each example imports only what
the package's `exports`, in its `package.json`, names. The package holds
no tool: the tools run from a clone of the repo, as the README's
[Install](../README.md#install) says, and
[The Package](publish-to-npm.md#the-package) says why.

The README's [Run Programmatically](../README.md#run-programmatically)
links this doc, and [`docs/architecture.md`](architecture.md) says how
[the amount](architecture.md#the-amount-a-transaction-sent) and
[a wallet's history](architecture.md#a-wallets-history) are read from
the chain.

---

## Table of Contents

- [Install](#install)
- [The Amount a Transaction Sent](#the-amount-a-transaction-sent)
- [A Wallet's History](#a-wallets-history)

---

## Install

```bash
npm install pulsechain-analytics
```

The example of a wallet's history also makes a provider of its own with
ethers, the library for talking to Ethereum-style chains that the
package reads the chain with, so a program like it installs ethers too:

```bash
npm install ethers
```

Each example below is a program of its own: save it in a file whose name
ends in `.mjs`, and run it with `node`. A newer version of the package
is taken with `npm install pulsechain-analytics@latest`.

---

## The Amount a Transaction Sent

`getTokenTransferred` reads how much of a token one transaction sent a
wallet from the transaction's receipt, and returns it as a number cut off
at 7 decimal places, or 0 when the transaction sent the wallet none of
the token. It asks the rpc endpoint given as its fourth argument, or
else rpc.pulsechain.com, PulseChain's own public endpoint, which the
package's shipped settings name
([What It Ships](publish-to-npm.md#what-it-ships)). Saved as
`amount.mjs`:

```js
import { getTokenTransferred } from "pulsechain-analytics/fetch-amount-of-token-transferred";

const [transaction, token, wallet, endpoint] = process.argv.slice(2);
const amount = await getTokenTransferred(transaction, token, wallet, endpoint);
console.log(`The transaction sent the wallet ${amount} of the token.`);
```

The HEX a transaction sent a wallet, with `<transaction-hash>` and
`<wallet>` your own:

```bash
node amount.mjs <transaction-hash> 0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39 <wallet>
```

---

## A Wallet's History

The transactions a wallet sent over a range of days, found from its
count of transactions, and the logs that move a token to or from it,
with each token's symbol, all read from the chain alone. Every function
that reads the chain takes a paced provider, which spaces the requests
so that a public endpoint serves them all. The endpoint must keep past
state, as rpc.pulsechain.com does, since the count is read at past
blocks. The spacing, the widest log search and the wrapped coin, WPLS,
are those of the package's shipped settings. Saved as `history.mjs`:

```js
import { JsonRpcProvider, Network } from "ethers";
import { blockAtOrAfter } from "pulsechain-analytics/wallet-history/blocks";
import { pacedProvider } from "pulsechain-analytics/wallet-history/paced-provider";
import { tokenFacts } from "pulsechain-analytics/wallet-history/receipts";
import { walletSentTransactions } from "pulsechain-analytics/wallet-history/sent";
import { walletTransferLogs } from "pulsechain-analytics/wallet-history/transfers";

const [wallet, firstDay, lastDay] = process.argv.slice(2);
const pulsechain = Network.from(369);
const provider = new JsonRpcProvider("https://rpc.pulsechain.com", pulsechain, {
  staticNetwork: pulsechain,
});
const paced = pacedProvider(provider, { spacingMs: 222 });
const dayStart = (day) => Date.parse(`${day}T00:00:00Z`) / 1000;
const newest = await paced.ask("getBlockNumber");
const fromBlock = await blockAtOrAfter(paced, dayStart(firstDay), newest);
const toBlock =
  (await blockAtOrAfter(paced, dayStart(lastDay) + 24 * 60 * 60, newest)) - 1;
const sent = await walletSentTransactions(paced, wallet, fromBlock, toBlock);
const logs = await walletTransferLogs(paced, {
  wallet,
  wrappedCoin: "0xA1077a294dDE1B09bB078844df40758a5D0f9a27",
  fromBlock,
  toBlock,
  spanBlocks: 9000,
});
const tokens = await tokenFacts(paced, logs.map((log) => log.address));
const symbols = [...tokens.values()].map((token) => token.symbol ?? "?");
console.log(`Blocks ${fromBlock} to ${toBlock}: ${sent.length} transactions sent.`);
console.log(`${logs.length} logs moved tokens: ${symbols.join(", ")}.`);
provider.destroy();
```

A wallet's history over the first two days of December 2026, in UTC,
with `<wallet>` your own:

```bash
node history.mjs <wallet> 2026-12-01 2026-12-02
```
