# Share LP Ranger's Code Through a Project of Its Own

> **Status:** Nice-to-have — not a bug. The tools work correctly
> without it: each copy below reads the chain as the code it was copied
> from does.

## What happens now

LP Ranger, the owner's bot that manages his 9mm V3 liquidity positions,
is not a dependency of this repo, by the owner's decision of 2026-12-03:
it is an app, with a dashboard, a server and a bot. Installed as a
package, its release 0.9.12 stops npm's install, since its install script
copies its dashboard's fonts from packages it installs only for its own
development, and its packages bring in hardhat, a toolkit for building
contracts, through those of Uniswap's SDK, with packages npm's audit
finds vulnerabilities of high severity in; LP Ranger's own overrides
remove hardhat from its own install alone, since npm applies a package's
overrides only when that package is the project installed.

A program here runs only code this repo installs
([Dependencies](../../../CLAUDE.md#dependencies)), so the code it needs
from LP Ranger is copied here, each a second copy:

- `summ-sweep/liquidity-events.js` reads the position manager's
  liquidity events, IncreaseLiquidity, DecreaseLiquidity and Collect,
  from a receipt, as `liquidityEvent` does in LP Ranger's bookkeeping
  tool, `util/bookkeeping/coins-in-transaction.js`, at release 0.9.12.
- `wallet-history/sent.js` finds the transactions a wallet sent by its
  nonce, as `walletTransactionsIn` does in LP Ranger's wallet report.
- `wallet-history/paced-provider.js` spaces the requests to an endpoint,
  as LP Ranger's wallet report does.

A fix made to one copy reaches neither LP Ranger nor the other copy.

## Shape of the fix

Break that code out of LP Ranger into a project that LP Ranger and this
repo both install as a dependency. The shared code takes the endpoint
and the contracts it reads as arguments, where LP Ranger's files load
its settings as they load. Each repo then imports the one copy, and this
repo's copies go. The change to LP Ranger is made in LP Ranger itself,
never from this repo.

## To settle first

- Whether the shared code joins crypto-price-fetchers, the owner's repo
  of code his projects share, which this repo installs already, or
  starts a project of its own.
