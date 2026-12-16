# pulsechain-analytics — Glossary

The programs, packages and services from outside this repo that
pulsechain-analytics' docs name, and the terms they use, each said in a
few words, with a link
to the doc that says more where one does. A part of this repo, such as
the Summ sweep or a wallet's history, is described in the doc that is its
home, which [The Tools](architecture.md#the-tools) lists.

---

## Table of Contents

- [Programs and Platforms](#programs-and-platforms)
- [Packages the Code Uses](#packages-the-code-uses)
- [Services the Tools Ask](#services-the-tools-ask)
- [Terms of PulseChain](#terms-of-pulsechain)
- [Other Terms](#other-terms)

---

## Programs and Platforms

- **Node** (Node.js): an outside party's program that runs JavaScript
  outside a browser. Every tool here runs on it, on the two major
  versions [CI](engineering.md#ci-and-branch-protection) runs the gate
  on. Its own **test runner**, `node --test`, runs the tests. Node runs
  a file whose name ends in `.mjs` as an **ES module**, which may
  `import` other modules.
- **LTS** (long-term support): Node's name for the even-numbered major
  versions it keeps fixing longest, which a project is meant to run on.
- **npm**: Node's package manager. It installs the packages a
  `package.json` names, at the versions its `package-lock.json`, the
  **lockfile**, records, and runs the commands it names, each an **npm
  target**, as `npm run <target>`. The field **`exports`** of a
  `package.json` names the modules a program may import from its
  package. The **npm registry** is the service npm installs packages
  from, and **npm audit** is npm's check of the installed packages
  against the known vulnerabilities the registry lists. A package's
  **install script** is one npm runs as it installs the package: its
  `preinstall`, `install` or `postinstall`
  ([npm 12](engineering.md#npm-12) says which npm 12 runs).
- **nvm**: an outside party's program that installs versions of Node for
  one user, in a folder of the user's home, and keeps each one it
  downloads.
- **git**: an outside party's version-control program. A **commit**
  records a change, a **branch** is a line of commits, and a **push**
  sends commits to GitHub. A **hook** is a point at which git runs a
  script, such as before a commit. A **tag** names one commit, such as a
  version's number.
- **GitHub**: the website that hosts the repo. A **pull request** asks to
  merge a branch into the main branch, `main`. **GitHub Actions** runs
  the repo's **workflows**, the files in `.github/workflows/`. A job may
  run in an **environment**, a name the repo's settings on GitHub define,
  which a service such as npm can require of a job before it trusts it.
  An **action** is code a workflow's step runs, named by its repository
  and a tag or a commit. A **release** is GitHub's page for a tag, with
  its notes, and publishing one can start a workflow. **GitHub Pages**
  serves the files a workflow uploads as a website, the repo's site.
- **gh**: GitHub's command-line program, which opens a pull request,
  waits for its checks, merges it, and lists a branch's workflow runs.
- **Publishing to npm**: putting a version of a package on the npm
  registry, for others to install. **Staged publishing** puts the
  version there unseen until a maintainer of the package approves it
  with a second factor ([Other Terms](#other-terms)). **Trusted
  publishing** lets a GitHub Actions workflow publish or stage a version
  with a short-lived token GitHub gives the run, in place of a token
  stored with the repo: npm takes it because the package's settings on
  npm trust that workflow. **Provenance** is npm's signed, public record
  of the repository, the workflow and the commit a version was built
  from. [`publish-to-npm.md`](publish-to-npm.md) gives this repo's steps.
- **Google Sheets**: Google's spreadsheet app. **Apps Script**: Google's
  platform for scripts that run inside its apps. A **Sheets script** is a
  file of Apps Script in this repo, ending in `.gs`. A **library** is an
  Apps Script project deployed so that other projects can add it and
  call its functions, as the owner deploys the Sheets script
  ([Google Sheets](../README.md#google-sheets)).
- **A shell**: the program that reads the commands typed in a terminal.
  **bash** is the one most Linux computers come with; **zsh** is macOS's
  default, which other computers may lack. `bin/unlock-api-keys.sh` is
  sourced in either ([The Unlock Script](engineering.md#the-unlock-script)).
- **actionlint**: rhysd's program that checks GitHub Actions' workflow
  files, published as one archive for each system. **zizmor**:
  zizmorcore's program that checks the workflows for security problems,
  each with a severity: informational, low, medium or high. The lint runs
  the official release of each through a runner of crypto-price-fetchers
  ([Lint](engineering.md#lint)).
- **LXD**: the manager of system containers on Linux made by Canonical,
  the company that publishes Ubuntu, a distribution of Linux. A container
  runs a whole Linux, launched from an image such as Ubuntu's, apart from
  the computer that runs it; `lxc` is LXD's command line, and `lxd init`
  sets LXD up. The system test of the package runs in its containers
  ([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)).
- **tolkien-language-and-speech-tools**: the owner's repo of tools for
  the languages J. R. R. Tolkien invented for his stories, which look a
  word up in **Eldamo**, a lexicon of those languages, and speak a text.
  It is no dependency of this repo: the caption of the README's banner
  was put into **Quenya**, an Elvish language of Tolkien's, and read
  aloud with it ([The Listening Page](engineering.md#the-listening-page)).

---

## Packages the Code Uses

Each is an npm package, and each but crypto-price-fetchers an outside
party's.

- **crypto-price-fetchers**: the owner's repo of code his projects
  share, which this repo installs from npm. Its parts here include the
  runner of a Sheets script under Node, the key store, the Summ csv
  utility, and the clients of GeckoTerminal, Moralis and DexTools
  ([crypto-price-fetchers](architecture.md#crypto-price-fetchers)).
- **ethers**: a library for EVM chains
  ([Terms of PulseChain](#terms-of-pulsechain)). Its **provider** asks an
  rpc endpoint; through it, ethers reads blocks, receipts, logs and
  contracts, and writes an address in EIP-55's case.
- **commander**: parses command lines; each command line here in
  JavaScript is declared with it, so the options its help lists come
  from the declaration the program parses.
- **Ajv**, of the ajv-validator project: checks JSON against a JSON
  Schema ([Other Terms](#other-terms)). crypto-price-fetchers' reader of
  settings files runs it ([Settings Files](architecture.md#settings-files)).
- **asciichart**: draws a line chart in a terminal's text; the ratio
  chart draws with it.
- **lz-string**: compresses text into characters a url can carry. Summ's
  app writes the filter of a link to its transactions page so, and the
  link tool reads and writes those filters with it.
- **ESLint**: checks JavaScript against rules. **Prettier**: formats
  code. **markdownlint**: checks the form of Markdown files. **knip**:
  finds files nothing uses. **secretlint**: looks for keys and
  credentials in files. **husky**: runs scripts at git's hooks. The gate
  runs them ([Lint](engineering.md#lint),
  [Security Audits](engineering.md#security-audits)).

---

## Services the Tools Ask

- **rpc.pulsechain.com**: PulseChain's own public rpc endpoint, which
  the tools that read the chain ask unless their settings name another.
  It keeps past state and answers the trace methods
  ([Terms of PulseChain](#terms-of-pulsechain)).
- **GeckoTerminal**: a service that lists the pools of decentralized
  exchanges, with their prices and candles, and asks for no key. The
  ratio chart reads its candles from it or from Moralis.
- **Moralis** and **DexTools**: services that price tokens from the pools
  of decentralized exchanges, each asked with an api key. The ratio chart
  can read Moralis's candles, and takes DexTools' current prices as its
  fallback
  ([`price-determination-rules.md`](price-determination-rules.md)).
- **Summ**: the crypto tax calculator the owner keeps his books in.
  **Summ's connector** for Claude gives his records a page at a time,
  and the pages are saved for the Summ sweep
  ([The Summ Sweep](architecture.md#the-summ-sweep)).
- **An explorer**: a website that shows a chain's blocks and
  transactions, from a copy its own indexer makes. No tool here asks one
  ([A Wallet's History](architecture.md#a-wallets-history)).

---

## Terms of PulseChain

- **PulseChain**: a blockchain built from Ethereum's code, which runs
  Ethereum's virtual machine, the **EVM**, the program that runs a
  contract's code: an **EVM chain**. **PLS** is its own coin, which pays
  its transactions' gas. **WPLS**, wrapped PLS, is a token whose contract
  makes one for each PLS paid into it, and pays the PLS back for each one
  returned, so that a contract takes PLS as it takes any token.
- **HEX**: a token on PulseChain, at
  `0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39`, which the docs' examples
  name.
- **Address**: an account's name on an EVM chain, `0x` and 40 hex
  digits. **EIP-55** is the form of an address whose mix of capital and
  small letters is a checksum of it; the repo writes every address so.
- **Block**: a numbered batch of transactions the chain adds, on
  PulseChain one about every 10 seconds. A transaction's **hash** names
  it, `0x` and 64 hex digits. **Gas** is the fee a transaction pays, in
  PLS, for the work it makes the chain do, and its **value** the PLS it
  sends.
- **Nonce**: the count of transactions an account has sent, which rises
  with each one it sends.
- **Receipt**: what the chain keeps of a transaction once it is in a
  block: whether it succeeded, the gas it used, and its **logs**, the
  records contracts write as it runs, each with its data and up to four
  topics a search can match. An **event** is a kind of log a contract
  declares, which its first topic names.
- **ERC-20**: the standard of a token on an EVM chain. Its contract logs
  a **Transfer** event, naming the sender and the receiver, for every
  move of the token, and gives its **decimals**: the chain keeps an
  amount as a whole number of the token's smallest unit, so one token of
  18 decimals is kept as 1 followed by 18 zeros.
- **NFT** (non-fungible token): a token of which each one is unique, by
  its id. Its contract logs a Transfer event too, with the id as a third
  indexed value, the log's fourth topic.
- **Trace**: a transaction replayed call by call by an endpoint, which
  shows the PLS each call sent. Of the **trace methods**,
  `trace_transaction` asks for one transaction's trace, and `trace_block`
  for those of every transaction in a block
  ([Trace Queries](engineering.md#trace-queries)).
- **Past state**: the balances and the contracts' storage the chain held
  at an earlier block. An endpoint that keeps it, an **archive node**,
  answers a read at any past block.
- **rpc endpoint**: the url at which a node of the chain answers
  requests in **json-rpc**, a protocol of requests and answers in JSON,
  such as `eth_getBalance`, which asks for an account's balance at a
  block.
- **Decentralized exchange**: contracts on a chain in which people swap
  one token for another, from its **pools**: each pool holds two tokens,
  a **pair**, that people swap for each other, and has its own price.
  **9mm** is one on PulseChain. In its V3 pools, liquidity is held in
  **positions**, each an NFT that its **position manager**, a contract,
  mints; the position manager pays out what a position is owed, its fees
  and the coins withdrawn from it, when its owner collects them.
- **Candle**: one market's trades over one period, such as an hour or a
  day: the first price (open), the highest (high), the lowest (low), the
  last (close), and how much traded (volume).

---

## Other Terms

- **Api key**: the secret a service gives its customer, sent with each
  request. No character of one is ever shown
  ([Api Keys](../README.md#api-keys)).
- **JSON Schema**: a standard description, in JSON, of the keys a JSON
  file may hold and the kind of value each takes.
- **csv**: a text file of rows, whose values are separated by commas,
  such as the file of rows the Summ sweep writes for Summ to import.
- **UTC** (Coordinated Universal Time): the world's time standard, which
  keeps no daylight saving; a **UTC day** is a day as UTC counts it.
- **SHA-256**: a function that gives a fingerprint of a file's contents,
  64 hexadecimal digits long, which any change to the file changes.
- **Second factor**, of two-factor authentication (2FA): a proof, besides
  the password, that a service asks for at a login or before an action
  it guards, such as npm's approval of a staged version: a code from an
  app, or a touch of a security key.
- **Semantic versioning**: numbering a package's versions with three
  numbers, such as 1.0.0, of which the first rises for a change that
  breaks what uses the package, the second for something new, and the
  third for a fix.
- **CI** (continuous integration): the checks GitHub Actions runs on
  each pull request and each push to `main`
  ([CI and Branch Protection](engineering.md#ci-and-branch-protection)).
- **The gate**: `npm run check`, which runs the lint, the tests and the
  security audits, and must pass before every commit and push
  ([The Gate](engineering.md#the-gate-npm-run-check)).
- **LP Ranger**: the owner's bot that manages his liquidity positions on
  9mm V3; its rules are the coding standards of his projects.
