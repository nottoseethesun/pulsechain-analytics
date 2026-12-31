# pulsechain-analytics — Glossary

The programs, packages and services from outside this repo, and the
terms, that pulsechain-analytics' docs and comments use without
introducing them: each is said once, here, in a few words, with a link to
the doc that says more where one does. A help, which a user reads apart
from the docs, introduces in a few words what its reader needs. A part of
this repo, such as the Summ sweep or a wallet's history, is introduced in
the doc that is its home, which [The Tools](architecture.md#the-tools)
lists.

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
  on. Its own **test runner**, `node --test`, runs the tests, and
  measures their **coverage**, the share of the code's lines they run.
  A test file's **hooks**, such as its `before` and `after`, are
  functions the test runner runs before and after the file's tests.
  Node runs
  a file whose name ends in `.mjs` as an **ES module**, which may
  `import` other modules, and `await` outside a function. A **promise**
  is JavaScript's value for a result still to come, such as an answer
  from the network: it settles once the result, or an error, is there,
  and `await` waits for it to settle. A **falsy** value is one that
  JavaScript takes as false in a test: `false`, `null`, `undefined`,
  `NaN`, a zero, such as 0 or `0n`, and an empty text. A **worker
  thread** is a second thread of JavaScript that Node runs beside the
  main one. `node --import <module>` runs a module before the program's
  own code: a **preload**, which can replace what the program then uses,
  such as the global `fetch`.
- **LTS** (long-term support): Node's name for the even-numbered major
  versions it keeps fixing longest, which a project is meant to run on.
- **npm**: Node's package manager. It installs the packages a
  `package.json` names, at the versions its `package-lock.json`, the
  **lockfile**, records, and runs the commands it names, each an **npm
  target**, as `npm run <target>`. The field **`exports`** of a
  `package.json` names the modules a program may import from its
  package. The **npm registry** is the service npm installs packages
  from, and **npm audit** is npm's check of the installed packages
  against the known vulnerabilities the registry lists, each described
  in an **advisory**, with an id and a severity: low, moderate, high or
  critical. A package's
  **install script** is one npm runs as it installs the package: its
  `preinstall`, `install` or `postinstall`
  ([npm 12](engineering.md#npm-12) says which npm 12 runs). A package's
  **bin** is a command it gives: npm links it into the
  `node_modules/.bin/` folder of a project that installs the package,
  where that project's npm targets find it by name, or, at an install
  with **`--global`**, into a folder on the user's path, so it is typed
  in any folder. Such an install puts the package in npm's own folder of
  installed packages, which `npm root --global` prints, and npm empties
  the package's folder at each update. The field
  **`overrides`** of a `package.json` puts a package of the project's
  choosing in place of one deep in its tree of dependencies. npm reads
  the `overrides` of the project in whose folder it installs, and passes
  over those of every package it installs there, so a package's own
  `overrides` never reach a project that installs it.
- **nvm**: an outside party's program that installs versions of Node for
  one user, in a folder of the user's home, and keeps each one it
  downloads.
- **git**: an outside party's version-control program. A **commit**
  records a change, a **branch** is a line of commits, and a **push**
  sends commits to GitHub; a **force push** replaces commits GitHub holds
  rather than adding to them. A **merge commit** joins one branch into
  another and keeps each of its commits, where a **squash** puts them all
  in one new commit. A **hook** is a point at which git runs a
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
  npm trust that workflow, which npm's command **`npm trust`** names.
  **Provenance** is npm's signed, public record
  of the repository, the workflow and the commit a version was built
  from. [`publish-to-npm.md`](publish-to-npm.md) gives this repo's steps.
- **Google Sheets**: Google's spreadsheet app. **Apps Script**: Google's
  platform for scripts that run inside its apps, whose service for web
  requests is **`UrlFetchApp`**. A **Sheets script** is a
  file of Apps Script in this repo, ending in `.gs`. A **library** is an
  Apps Script project deployed so that other projects can add it and
  call its functions, as the owner deploys the Sheets script
  ([Google Sheets](../README.md#google-sheets)).
- **A shell**: the program that reads the commands typed in a terminal.
  **bash** is the one most Linux computers come with; **zsh** is macOS's
  default, which other computers may lack. `bin/unlock-api-keys.sh` is
  sourced in either ([The Unlock Script](engineering.md#the-unlock-script)):
  **`source`** runs a script's commands in the shell itself, rather than
  as a program of its own, so what the script sets stays set there.
  A program hands the shell an **exit code** as it ends: 0 when it did
  what was asked, another number, such as 1, when it did not. It reads
  what is typed, or piped to it, from its standard input, **stdin**, and
  writes its results to its standard output, **stdout**, and its messages, such
  as an error or a log, to its standard error, **stderr**: a terminal
  shows both, and a pipe or a file can take one without the other. A
  program reading from a terminal, as a prompt does, can turn on the
  terminal's **raw mode**, in which the terminal hands the program each
  key as it is typed, and shows nothing typed but what the program
  writes; the program turns it off once it has read. A program also
  starts with **environment variables**, named values, such
  as `API_KEYS_PASSWORD`, which it takes from the program that starts it,
  such as the shell, and hands on to each program it starts, unless it
  gives that one others: `export NAME=value` in a shell sets one for
  every program run from it after.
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
  word up in **Eldamo**, a lexicon of those languages, and speak a text
  with a **neural voice**, a model trained on recordings of a person. The
  caption of the README's banner was put into **Quenya**, an Elvish
  language of Tolkien's, and read aloud with it
  ([The Listening Page](engineering.md#the-listening-page)).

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
  contracts, and writes an address in EIP-55's case. It installs the
  package **ws** for its provider over a WebSocket, a connection held
  open to an rpc endpoint, which no tool here uses
  ([Technology Choices](architecture.md#technology-choices) says why the
  repo sets the version of ws).
- **commander**: parses command lines; each command line here in
  JavaScript is declared with it, so the options its help lists come
  from the declaration the program parses. A **hook** of a command, such
  as the one before its action, is a function commander runs at that
  point.
- **Ajv**, of the ajv-validator project: checks JSON against a JSON
  Schema ([Other Terms](#other-terms)). crypto-price-fetchers' reader of
  settings files runs it ([Settings Files](architecture.md#settings-files)).
- **asciichart**: draws a line chart in a terminal's text; the ratio
  chart draws with it.
- **lz-string**: compresses text into characters a url can carry. Summ's
  app writes the filter of a link to its transactions page so, and the
  link tool reads and writes those filters with it.
- **ESLint**: checks JavaScript against rules;
  **eslint-plugin-security** and **eslint-plugin-no-secrets** add rules
  against code open to attack and against strings that look like keys.
  **Prettier**: formats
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
- **thirdweb**: a company that makes tools for building apps on
  blockchains, whose rpc endpoint for PulseChain, which keeps past state,
  the docs' examples of the balance checker ask.
- **GeckoTerminal**: a service that lists the pools of decentralized
  exchanges, with their prices and candles, and asks for no key.
- **Moralis** and **DexTools**: services that price tokens from the pools
  of decentralized exchanges, each asked with an api key.
  [How the Ratio Chart Decides Its Prices](price-determination-rules.md)
  says what the ratio chart asks each of the three.
- **Summ**: the crypto tax calculator the owner keeps his books in. A
  **sync** of a wallet is one reading by Summ of the wallet's
  transactions into his books.
  **Summ's connector** for Claude gives his records a page at a time,
  and the pages are saved for the Summ sweep
  ([The Summ Sweep](architecture.md#the-summ-sweep)). **Summ's csv
  template** is the csv Summ gives as the form of a file to import; the
  Summ csv utility takes its header from the owner's copy, his **Summ
  template**.
- **An explorer**: a website that shows a chain's blocks and
  transactions, from a copy its own indexer makes. No tool here asks one
  ([A Wallet's History](architecture.md#a-wallets-history)).

---

## Terms of PulseChain

- **PulseChain**: a blockchain built from Ethereum's code, which runs
  Ethereum's virtual machine, the **EVM**, the program that runs a
  contract's code, one **opcode**, a single instruction, at a time: an
  **EVM chain**. **PLS** is its own coin, which pays its transactions'
  gas; its smallest unit is the **wei**, 10^-18 PLS, and a **gwei** is
  10^9 wei. **WPLS**, wrapped PLS, is a token whose contract
  makes one for each PLS paid into it, and pays the PLS back for each one
  returned, so that a contract takes PLS as it takes any token.
- **HEX**, **pTGC** and **808**: tokens on PulseChain that the docs'
  examples name: HEX, at `0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39`;
  pTGC, The Grays Currency, at
  `0x94534EeEe131840b1c0F61847c572228bdfDDE93`; and 808, at
  `0x50F1ca62e6Fb8Adf438ca1F50067AB83670094A6`. A `$` before a token's
  symbol, as in $HEX or $808, marks the symbol, not an amount in
  dollars.
- **Address**: an account's name on an EVM chain, `0x` and 40 hex
  digits. **EIP-55** is the form of an address whose mix of capital and
  small letters is a checksum of it; the repo writes every address so.
- **Block**: a numbered batch of transactions the chain adds, on
  PulseChain one about every 10 seconds. A transaction's **hash** names
  it, `0x` and 64 hex digits. **Gas** is the fee a transaction pays, in
  PLS, for the work it makes the chain do, and its **value** the PLS it
  sends.
- **Validator**: an account that stakes PLS to make the chain's blocks.
  The **beacon chain**, the part of the chain that keeps the validators,
  pays a validator's **withdrawals** to an address in a block, in no
  transaction, in amounts of gwei. Each block names a **fee recipient**,
  which takes the block's **tips**: for each transaction, the gas it used
  times what it paid for each unit above the block's **base fee**.
- **Nonce**: the count of transactions an account has sent, which rises
  with each one it sends.
- **Selector**: the first 4 bytes of the data of a transaction that calls
  a contract, the start of the keccak256 of the signature of the function
  it calls, such as `0xe2bbb158` for `deposit(uint256,uint256)`, by which
  the contract knows the function.
- **Receipt**: what the chain keeps of a transaction once it is in a
  block: whether it succeeded or **reverted**, stopped with every change
  it made undone and its gas still paid; the gas it used; and its
  **logs**, the records contracts write as it runs, each with its data and up to four
  topics a search can match. An **event** is a kind of log a contract
  declares, which its first topic names.
- **ERC-20**: the standard of a token on an EVM chain. Its contract logs
  a **Transfer** event, naming the sender and the receiver, for every
  move of the token, and gives its **decimals**, a **uint8**, a whole
  number from 0 to 255: the chain keeps an
  amount as a whole number of the token's smallest unit, so one token of
  18 decimals is kept as 1 followed by 18 zeros. An **approval** is a
  wallet's call to the contract that lets another address, such as an
  exchange's contract, move up to an amount of the wallet's tokens: the
  contract logs an **Approval** event naming the two, and moves no token.
- **NFT** (non-fungible token): a token of which each one is unique, by
  its id. Its standard, **ERC-721**, gives it no decimals. Its contract
  logs a Transfer event too, and an Approval event, each with the id as a
  third indexed value, the log's fourth topic.
- **ERC-404**: a kind of ERC-20 that also gives a wallet an NFT for each
  whole token it holds: each time the wallet's balance passes a whole
  number of tokens, up or down, the wallet gets an NFT or loses one. Its
  contract gives decimals, and logs the ERC-20 amount of each move,
  either in an ERC-20's Transfer or in an **ERC20Transfer** event of the
  same shape, and an NFT's Transfer is logged for each NFT that moves.
  ERC-404 is no standard Ethereum adopted, so each design's own code says
  which events it logs, and from which contract.
  [ERC-404 Tokens](engineering.md#erc-404-tokens) says how the Summ sweep,
  and the tools that give the amount a transaction sent, read them.
- **Bridge**: contracts on two chains that carry a token from one to the
  other. PulseChain's bridge from Ethereum holds the token sent to it on
  Ethereum, and on PulseChain its **mediator**, the contract that keeps
  its books there, mints a token of its own for it, or hands back one of
  PulseChain's own tokens that went to Ethereum, once the bridge's own
  validators, accounts it trusts to report what happened on Ethereum,
  have sent the transaction that says so
  ([Bridges from Ethereum](architecture.md#bridges-from-ethereum)).
- **Trace**: a transaction replayed call by call by an endpoint, which
  shows the PLS each call sent. Of the **trace methods**,
  `trace_transaction` asks for one transaction's trace, and `trace_block`
  for those of every transaction in a block
  ([Trace Queries](engineering.md#trace-queries)). A contract calls
  another with a **call**, which can send PLS, a **staticcall**, which
  changes nothing, or a **delegatecall**, which runs the other's code on
  the caller's own balance and storage, as a **proxy**, a contract that
  keeps its code in another, does.
- **Past state**: the balances and the contracts' storage the chain held
  at an earlier block. An endpoint that keeps it, an **archive node**,
  answers a read at any past block.
- **rpc endpoint**: the url at which a node of the chain answers
  requests in **json-rpc**, a protocol of requests and answers in JSON,
  such as `eth_getBalance`, which asks for an account's balance at a
  block. A json-rpc **batch** sends several requests as one, and takes
  their answers back together.
- **geth**: Ethereum's node program. **go-pulse**, the node program of
  PulseChain, is built from it.
- **Decentralized exchange**: contracts on a chain in which people swap
  one token for another, from its **pools**: each pool holds two tokens,
  a **pair**, that people swap for each other, and has its own price.
  **9mm** is one on PulseChain, and **Uniswap** one on Ethereum, whose
  **SDK** is the code it publishes for building apps on its pools. In
  9mm's V3 pools, as in Uniswap's, liquidity is held in
  **positions**, each an NFT that its **position manager**, a contract,
  mints; the position manager pays out what a position is owed, its fees
  and the coins withdrawn from it, when its owner collects them. In a
  **V2 pool**, as in Uniswap's version 2, such as 9mm's V2 pools and
  **PulseX**'s, another exchange on PulseChain, the shares are an ERC-20
  token of the pool's own, its **LP token** (the token of a liquidity
  provider), which the pool mints to a depositor, and burns when the
  depositor hands it back for the pool's coins. A **farm** is a contract
  that takes a token, often a pool's LP token, and pays rewards in
  another for the time it holds it. A
  service that lists pools, such as GeckoTerminal or Moralis, calls one
  of a pool's two tokens its **base token** and the other its **quote
  token**.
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
- **XDG Base Directory Specification**: freedesktop.org's standard of the
  folders in a user's home that keep programs' files, which most
  command-line tools on Linux and macOS follow: settings in the folder the
  variable `XDG_CONFIG_HOME` names, or in `~/.config` when it names
  none.
- **Shebang**: a script's first line, `#!` and the program that runs the
  script, such as `#!/usr/bin/env node`, by which the system runs the
  script as a command of its own.
- **Http status**: the number that opens a service's answer to a web
  request and says how the request went: 200 when it went well, 404 when
  what it asks for is not there, 429 when the service refuses it as one
  too many, and 500 or above when the service failed.
- **csv**: a text file of rows, whose values are separated by commas,
  such as the file of rows the Summ sweep writes for Summ to import.
- **Leg**: one token in or out of one transaction, as the chain records
  it or as one of Summ's rows holds it. The Summ sweep matches the chain's
  legs with Summ's ([Legs and the Match](architecture.md#legs-and-the-match)).
- **UTC** (Coordinated Universal Time): the world's time standard, which
  keeps no daylight saving; a **UTC day** is a day as UTC counts it.
- **IANA time zone database** (the tz database): the list of the world's
  time zones, most named in full by a region and a city, such as
  America/Chicago, with the zone's offsets from UTC over the years, its
  daylight saving, or summer time, among them; Node holds a copy. A time
  zone named in full is one named by region and city as Node's copy
  lists it, or another name Node resolves to one, such as US/Central, or
  UTC; its names of no city, such as CET and EST5EDT, and its fixed
  offsets, such as Etc/GMT+6, are refused
  ([The Time Zone of the Days](architecture.md#the-time-zone-of-the-days)).
- **Inode**: the number a file system gives each file; with the
  **device** that holds the file, it names the file whatever path leads
  to it, so a new file put at a path has another, while a file
  rewritten in place keeps its own. A **hard link**
  is one more path to a file already there, which a file system makes
  only where no file is; a **rename** moves a file to another path in one
  step, replacing any file there.
- **Process id** (pid): the number the operating system gives a running
  program, by which another program can ask whether it still runs.
- **Airdrop**: tokens sent to a wallet that did not ask for them, in a
  transaction the wallet did not send.
- **Cyclomatic complexity**: a measure of a function's branching: 1, and
  one more for each branch, such as an `if`, a loop or a `case`.
  ESLint's `complexity` rule caps it.
- **SHA-256**: a function that gives a fingerprint of a file's contents,
  64 hexadecimal digits long, which any change to the file changes.
- **PBKDF2**: a function that makes an encryption key from a password.
  **AES-256-GCM**: the encryption crypto-price-fetchers' key store keeps
  each api key in ([Private Key Security](../README.md#private-key-security)).
- **SPDX**: the standard short names of software licences, such as
  `Apache-2.0`, which the field `license` of a `package.json` takes.
- **Second factor**, of two-factor authentication (2FA): a proof, besides
  the password, that a service asks for at a login or before an action
  it guards, such as npm's approval of a staged version: a code from an
  app, a touch of a security key, or a **passkey**, a sign-in key that a
  device keeps, which gives no code to type.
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
- **hardhat**: an outside party's toolkit for building and testing
  contracts.
- **Claude**: Anthropic's AI assistant. Through Summ's connector it reads
  and edits the owner's records in Summ. A **skill** of Claude's is a
  written procedure it follows for one kind of task: the owner's **skill
  for missing transactions**, kept in his private skill files, books a
  transaction Summ lacks, and the Summ sweep books by its rules
  ([Rows for What Summ Lacks](architecture.md#rows-for-what-summ-lacks)).
