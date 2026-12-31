# pulsechain-analytics — Run Programmatically

How a program of your own uses pulsechain-analytics as a package
installed from npm's registry: the install, then one example program for
each use, the amount a
transaction sent, a wallet's history and a call to the chain's
endpoint. Each example imports from the
package only what the package's `exports`, in its `package.json`,
names. The package also gives the programs of `bin/end-user/` as
commands, which `npm install --global pulsechain-analytics` installs
from npm ([Node](../README.md#node)), and
[The Package](publish-to-npm.md#the-package) describes.

The README's [Run Programmatically](../README.md#run-programmatically)
links this doc, and [`docs/architecture.md`](architecture.md) says how
[the amount](architecture.md#the-amount-a-transaction-sent) and
[a wallet's history](architecture.md#a-wallets-history) are read from
the chain, and how [the rpc call](architecture.md#the-rpc-call) asks it.
The tools and terms it names without introducing them are in
[`docs/glossary.md`](glossary.md).

---

## Table of Contents

- [Install](#install)
- [The Amount a Transaction Sent](#the-amount-a-transaction-sent)
- [A Wallet's History](#a-wallets-history)
- [A Call to the Chain's Endpoint](#a-call-to-the-chains-endpoint)

---

## Install

In the folder that will hold your program:

```bash
npm install pulsechain-analytics
```

Each example below is a program of its own: save it in that folder, in a
file whose name ends in `.mjs`, and run it with `node`. The ending `.mjs`
tells Node that the file is an ES module
([Node](glossary.md#programs-and-platforms)), which may use `import`, as
the examples do, and `await` outside a function. A newer version of the
package is taken with
`npm install pulsechain-analytics@latest`.

The package's override of `ws`, a package ethers uses, does not reach
your program: [Its Dependencies](publish-to-npm.md#its-dependencies)
says what your own `npm audit` then reports, and the override in your
`package.json` that clears it.

---

## The Amount a Transaction Sent

`getTokenTransferred` reads how much of a token one transaction sent a
wallet from the transaction's receipt, and returns it as a number cut off
at 7 decimal places, or 0 when the transaction sent the wallet none of
the token. For an amount of 2^29, 536,870,912 tokens, or more, turning
it into a number can round the 7th place. It asks the rpc endpoint
given as its fourth argument, or else the one in the chain's settings:
rpc.pulsechain.com as the package ships them, unless the user's
`config.json`, in the folder of the user's own files
([Configure](../README.md#configure)), or a settings file that the
environment variable `PROJECT_CONFIG_FILE_PATH` names in its place, laid
over them, gives another
([What It Ships](publish-to-npm.md#what-it-ships)). It throws, rather
than give an amount, when a read fails, when the endpoint does not find
the transaction, or when that settings file is refused, and, before it
asks the endpoint, when the token or the wallet is not 0x and 40 hex
digits. Saved as `amount.mjs`:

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
so that a public endpoint serves them all. The example builds the
provider it paces with ethers, which the install from npm brought with
the package. The endpoint must keep past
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

A search over a year can take hours, so `walletTransferLogs`,
`ownCoinFlows` and `walletCoinInflows` each also take an `onProgress`
function, which they tell how far they have come
([A Wallet's History](architecture.md#a-wallets-history)). A program
that reads the same blocks again can keep what it read of final blocks
in a local cache, a folder of json files that `chainCache(369, folder)`
opens for PulseChain, whose id, 369, leads each file's name
(`pulsechain-analytics/wallet-history/chain-cache`), and read through
it: `cachedSentTransactions` and `cachedCoinFlows`
(`pulsechain-analytics/wallet-history/cached-reads`) in place of
`walletSentTransactions` and `ownCoinFlows`, and `creationBlock` and
`contractTransfers`
(`pulsechain-analytics/wallet-history/contract-history`) for the block
that made a contract and its token transfers with a set of wallets.
Each is given `finalBlock`, the newest block whose reads the cache may
keep, 1000 below the chain's newest (`FINAL_DEPTH`) or older.

---

## A Call to the Chain's Endpoint

One json-rpc request to the chain's rpc endpoint, of a method that only
reads, such as a transaction's receipt, a block, a trace or a contract
call at a past block, and the endpoint's answer, as the endpoint wrote
it. `chainCaller` builds a caller whose `call(method, params)` sends the
method with its params, a list of values, as json-rpc takes them, and
gives the answer; `readOnlyMethod(method)` says whether it sends a
method. A caller refuses, before any request, a method that sends or
signs a transaction, and params that are not a list. It asks the
endpoint given, or else the one in the chain's settings:
rpc.pulsechain.com as the package ships them, unless the user's
`config.json`, in the folder of the user's own files
([Configure](../README.md#configure)), or a settings file that the
environment variable `PROJECT_CONFIG_FILE_PATH` names in its place, laid
over them, gives another. The chain's id and the spacing of its requests
come from those settings too, and every call of one caller is paced
([The Rpc Call](architecture.md#the-rpc-call)). It throws when the
endpoint answers with an error, naming the method with the error's code
and message, when the endpoint cannot be asked, and when that settings
file is refused. Saved as `call.mjs`:

```js
import { chainCaller } from "pulsechain-analytics/rpc-call";

const [method, params, endpoint] = process.argv.slice(2);
const chain = chainCaller({ rpcEndpoint: endpoint });
const answer = await chain.call(method, JSON.parse(params));
console.log(JSON.stringify(answer, null, 2));
```

A transaction's receipt, from the endpoint in the settings, with
`<transaction-hash>` your own:

```bash
node call.mjs eth_getTransactionReceipt '["<transaction-hash>"]'
```
