# Share LP Ranger's Code Through a Project of Its Own

> **Status:** Nice-to-have — not a bug. The tools work correctly
> without it: each copy below reads the chain as the code it was copied
> from does.

The tools and terms this page names without introducing them, such as LP
Ranger, hardhat, Uniswap's SDK, npm's overrides and crypto-price-fetchers,
are in [`docs/glossary.md`](../../glossary.md).

## What happens now

LP Ranger is not a dependency of this repo, by the owner's decision of
2026-12-03: it is an app, with a dashboard, a server and a bot. Installed
as a package, its release 0.9.12 has an install script that fails, since
it copies its dashboard's fonts from packages LP Ranger installs only for
its own development: npm 12 runs that script only when `allowScripts`
names LP Ranger ([npm 12](../../engineering.md#npm-12)), and its failure
then stops the install. Left unnamed, the script is skipped and the
install goes through, but `test/dependencies.test.js` then fails: it
refuses every installed package that has an install script
([Tests](../../engineering.md#tests)). And its packages bring in hardhat
through those
of Uniswap's SDK, with packages npm's audit finds vulnerabilities of high
severity in; LP Ranger's own overrides remove hardhat from its own install
alone, not from a project that installs LP Ranger
([`overrides`](../../glossary.md#programs-and-platforms) says why).

A program here runs only code this repo installs
([Dependencies](../../../CLAUDE.md#dependencies)), so the code it needs
from LP Ranger is copied here, each a second copy:

- `summ-sweep/liquidity-events.js` reads the position manager's
  liquidity events, IncreaseLiquidity, DecreaseLiquidity and Collect,
  from a receipt, as `liquidityEvent` does in LP Ranger's bookkeeping
  tool, `util/bookkeeping/coins-in-transaction.js`, at release 0.9.12.
- `wallet-history/sent.js` finds the transactions a wallet sent by its
  nonce, as `walletTransactionsIn` does in LP Ranger's wallet report,
  `util/bookkeeping/coins-in-transactions-on-wallet/chain.js`, at release
  0.9.11.
- `wallet-history/paced-provider.js` spaces the requests to an endpoint,
  as `pacedProvider` does in the same file, at the same release.
- `lib/terminal-colors.js` holds the colors of a warning, bold Black on
  Road Sign Yellow, as LP Ranger's `src/bot/rpc-endpoints-exhausted.js`
  prints its warning, at release 1.0.1
  ([Colors](../../engineering.md#colors)).

A fix made to either copy, LP Ranger's or this repo's, does not reach the
other.

## Shape of the fix

Break that code out of LP Ranger into a project that LP Ranger and this
repo both install as a dependency. The shared code takes the endpoint
and the contracts it reads as arguments, where LP Ranger's files load
its settings as they load. Each repo then imports the one copy, and this
repo's copies go. The change to LP Ranger is made in LP Ranger itself,
never from this repo.

## To settle first

- Whether the shared code joins crypto-price-fetchers, which this repo
  installs already, or starts a project of its own.
