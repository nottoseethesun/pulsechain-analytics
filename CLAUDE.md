# pulsechain-analytics — notes for Claude

The rules an agent follows in this repo, each with a link to the doc that
holds the facts it rests on. This file states no fact a doc holds
([One Home for Each Fact](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/claude/CLAUDE-DOC-AUDIT.md#one-home-for-each-fact)):
read the doc a rule links before acting on it. The repo's parts this file
names, such as the Summ sweep, the ratio chart and the Sheets script's
Node version, are introduced in [The Tools](docs/architecture.md#the-tools),
and the basic tools and terms in [docs/glossary.md](docs/glossary.md).

## Where the Facts Are

| Topic | Its home |
| --- | --- |
| What each tool does for its user: install, run, configure | [README.md](README.md), and each tool's README: [chart-price-ratio/](chart-price-ratio/README.md), [check-token-balance/](check-token-balance/README.md), [src/for-google-apps/check-token-balance/](src/for-google-apps/check-token-balance/README.md), [summ-sweep/](summ-sweep/README.md) |
| How the parts work and fit | [docs/architecture.md](docs/architecture.md) |
| How the ratio chart decides its prices | [docs/price-determination-rules.md](docs/price-determination-rules.md) |
| The files, the trace queries, how the Summ sweep and the tools that give the amount a transaction sent read ERC-404 tokens, the gate, the tests and CI | [docs/engineering.md](docs/engineering.md) |
| Every command, with its flags and an example | [docs/project-commands.md](docs/project-commands.md) |
| The package on npm: what it holds, how a version reaches npm, its system test | [docs/publish-to-npm.md](docs/publish-to-npm.md) |
| The package's use from a program of your own, with an example of each use | [docs/run-programmatically.md](docs/run-programmatically.md) |
| The basic tools and terms | [docs/glossary.md](docs/glossary.md) |
| The changes considered and deferred | [Road Map](README.md#road-map), and a page for each in [docs/roadmap/nice-to-haves/](docs/roadmap/nice-to-haves/project_share_lp_ranger_code.md) |
| The documentation audit | crypto-price-fetchers' [docs/claude/CLAUDE-DOC-AUDIT.md](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/claude/CLAUDE-DOC-AUDIT.md) |

## Conventions

- Follow LP Ranger's coding standards: its `CLAUDE.md` and everything
  under `docs/claude/`, in
  [nottoseethesun/lp-ranger](https://github.com/nottoseethesun/lp-ranger).
  To see a local clone of its GitHub repository, `lp-ranger`, look under
  `~/code/`. Read them, and never change anything in LP Ranger.
- Work in this repo, never in a copy of it. Code written to check
  something goes into the tests, so that later sessions reuse it instead
  of writing it again.
- The Sheets scripts in `src/for-google-apps/` change only here: the
  owner pastes `fetch-amount-of-token-transferred.gs` into Apps Script and
  deploys it as a library, whose deployed copy has a function this repo's
  copy lacks, and a sheet pastes `wrapper.gs` into its own project
  ([The Amount a Transaction Sent](docs/architecture.md#the-amount-a-transaction-sent)).
- A Node version runs its Sheets script unchanged, through
  crypto-price-fetchers' runner, and never copies the script's logic,
  since LP Ranger's rules forbid a second copy: a fix goes in the `.gs`,
  where it fixes both. `wrapper.gs` gets no Node version: it exists only
  because a sheet reaches a library's functions through a wrapper
  ([The Amount a Transaction Sent](docs/architecture.md#the-amount-a-transaction-sent)).
- `bin/end-user/` holds the programs only an end user normally runs (the
  owner's rule): a program of its own, or a start file that loads a tool's
  program from the tool's folder, whose code stays there. Any
  other program goes anywhere under `bin/` but there
  ([The Tools](docs/architecture.md#the-tools)).
- A tool reads the owner's own files from its `input/` folder and writes
  its final output in its `output/` folder, a folder for each kind of
  file, which git keeps by its `.gitignore` alone, where the examples'
  paths name it: each such folder's own `.gitignore` keeps the owner's
  files out of git and out of any package npm packs, never the repo's
  top one (the owner's decision of 2026-12-18;
  [Files on Disk](docs/engineering.md#files-on-disk)). A tool writes a
  file only where an option names it, since
  installed from npm its own folder is one npm empties at each update
  (the owner's decision of 2026-12-16), but for the Summ sweep's saved
  rows, which it writes in the system's temp folder, so a csv the csv
  utility refused can be written without a new sweep (the owner's
  decision of 2026-12-29;
  [What the Sweep Writes](docs/architecture.md#what-the-sweep-writes)).
  The user's settings files and
  api keys are in the folder of the user's own files, for a clone and a
  package installed from npm alike, never in the repo's folders
  ([Settings Files](docs/architecture.md#settings-files)). Intermediate
  output, a file one tool writes for
  another to read in, goes where the other reads it (the owner's decision
  of 2026-12-16). A test names its own files, in temp folders, and never
  writes in the repo's `input/` or `output/` folders
  ([Files on Disk](docs/engineering.md#files-on-disk)).
- A question about the chain that no other tool of the repo asks, such
  as one transaction's receipt, a block's time, a trace or a contract
  call at a past block, goes through the rpc call, `npm run rpc-call`,
  which sends only methods that only read, never through a script
  written for the occasion (the owner's rule;
  [The Rpc Call](docs/architecture.md#the-rpc-call)).
- A color is named, never given by its code (the owner's rule and LP
  Ranger's): CSS uses CSS's named colors, or mixes of them, and a
  terminal's colors are constants named for them, each with its code in
  the comment beside it, from which every escape is built, in
  `lib/terminal-colors.js` ([Colors](docs/engineering.md#colors)).
- Every warning a program prints goes through `printWarning`, which
  prints it at a terminal in LP Ranger's colors of a warning, bold Black
  on Road Sign Yellow, never with `console.warn` (the owner's rule of
  2026-12-29; [Colors](docs/engineering.md#colors)).

## Dependencies

- A program here runs only code this repo installs, the owner's rule for
  all his projects: every package it imports and every program it runs is
  this repo's own or a dependency its `package.json` lists,
  which `npm ci` installs. No setting, path or environment variable names
  another project's checkout, or any folder outside the repo, for its code
  to be run or imported.
- Code needed from a project that is not a dependency is copied here,
  though LP Ranger's rules otherwise forbid a second copy: the copy's
  JSDoc names the file and the release it copies, and a nice-to-have is
  filed, a page in `docs/roadmap/nice-to-haves/` and a row in the README's
  Nice to Have's table, to break the code out into a project both
  install. LP Ranger is not a dependency, by the owner's decision of
  2026-12-03; its second copies here, and why, are in
  [Share LP Ranger's Code Through a Project of Its Own](docs/roadmap/nice-to-haves/project_share_lp_ranger_code.md).
- Code crypto-price-fetchers gives is imported from it: the runner, the
  key store, the clients of the price services, the Summ csv utility, the
  reader of settings files and the helpers of the command lines
  ([crypto-price-fetchers](docs/architecture.md#crypto-price-fetchers)).
  This repo keeps no copy of its code but `bin/unlock-api-keys.sh`
  ([Keys](#keys)).
- The one `package.json`, at the repo's top, lists every package, and
  installs crypto-price-fetchers from npm by a range of its versions (the
  owner's decision of 2026-12-16;
  [crypto-price-fetchers](docs/architecture.md#crypto-price-fetchers)
  says how a newer one is taken). No dependency comes from git or a url,
  which npm 12 refuses (the owner's rule;
  [npm 12](docs/engineering.md#npm-12)).
- A package that imports a package lists it itself, rather than reach the
  copy another dependency installs, as the top `package.json` lists
  commander.

## Keys

- **Never show any character of an api key once it is entered**: not in a
  reply, a log line, an error message, a test's output, or a listing.
- No api key is committed: the keys live in `api-keys.json`, encrypted,
  in the folder of the user's own files, outside the repo. A key is never a setting in a file git keeps, nor a
  command-line argument ([Api Keys](docs/architecture.md#api-keys)).
- A test names a key file of its own, never the owner's, and passes no
  `API_KEYS_PASSWORD` it did not set ([Tests](docs/engineering.md#tests)).
- `bin/unlock-api-keys.sh` is a copy of crypto-price-fetchers', which a
  test holds it to, so a change to it is made there
  ([The Unlock Script](docs/engineering.md#the-unlock-script)).
- Where more than one service with a key can do one job, the code asks
  them in the owner's order of priority (the owner's rule;
  [Api Keys](docs/architecture.md#api-keys)). The ratio chart's fallback
  to DexTools follows no order, by the owner's decision of 2026-11-27
  ([section 6](docs/price-determination-rules.md#6-when-the-candles-cannot-be-had-dextools)
  of `docs/price-determination-rules.md` says why).

## Settings Files

- A tool checks each settings file against its JSON Schema before it takes
  any setting, as LP Ranger checks its settings: a key its schema does not
  name is refused, a value of the wrong kind is refused, never corrected,
  and every problem is listed at once
  ([Settings Files](docs/architecture.md#settings-files)).
- Every tool reads its settings files with crypto-price-fetchers' shared
  reader, and keeps no copy of its steps (the owner's rule).
- A schema names only the keys its file is read for; a key is added to one
  only with the owner's go-ahead.
- No setting's default is written in a program's code (the owner's rule):
  a tool reads its `config-example.json` as its shipped defaults, which
  must hold every setting, and lays its `config.json` over them. The Summ
  sweep's own settings, `summ-sweep/config.json`, are read alone: its
  example's values are made up, and are never laid under them
  ([Settings Files](docs/architecture.md#settings-files)).
- Each kind of `config.json` ships with a `config-example.json`, at the
  path in the repo that the `config.json` has in the folder of the user's
  own files, which git keeps and never ignores. No `config.json` is committed (the
  owner's rule), and no test reads the owner's.

## The Summ Sweep

- **Every csv file for Summ is written by crypto-price-fetchers' Summ csv
  utility**, as the sweep writes its csv, never by a script written for
  the occasion (the owner's rule;
  [What the Sweep Writes](docs/architecture.md#what-the-sweep-writes)).
- The sweep's report lists the withdrawals, and the payments part deposit
  handed back, to fix in Summ, the legs of
  pools, farms and yields whose category to fix, the calls the object of
  farms and staking pools lacks, the questions for the legs
  no rule books, and the tokens Summ prints by a symbol the owner's
  `summSymbols` lacks, each with the entry to list: Claude makes the
  fixes through Summ's connector, and puts the questions and the entries
  to the owner
  ([The Summ Sweep](docs/architecture.md#the-summ-sweep)).
- An ERC-404 token is read by its ERC-20 amounts, and its NFTs are left
  out ([ERC-404 Tokens](docs/engineering.md#erc-404-tokens)); an NFT's id
  that Summ prints after a symbol, as `BADGE #5`, is no part of the
  symbol, and an NFT's leg matches only Summ's leg of its own id
  ([Legs and the Match](docs/architecture.md#legs-and-the-match)). Both
  are the owner's rules of 2026-12-30.
- A yield, such as a farm's rewards, a stake's end or a mint, is Income
  or Created Property, as the owner's Crypto Transaction Log Journal marks
  it, never Income by default, and never decided by its token or by Summ's
  categories (the owner's decision of 2026-12-30): the sweep books it by
  the object of farms and staking pools, by the contract and the call that
  paid it, which Claude builds from the journal. The sweep cannot run
  without the object, and each call it meets that the object lacks is an
  error, which Claude settles from the journal
  ([V2 Pools, Farms and Yields](docs/architecture.md#v2-pools-farms-and-yields)).
- What the owner's wallets put into a contract comes back first (the
  owner's rule of 2026-12-30): of what a call the object books as Income
  paid from the contract called, a farm's call too (the owner's decision
  of 2026-12-30), the part up to what his wallets put into that contract,
  and have not had back, is a Staking Withdrawal, and only the rest
  Income. The sweep counts the deposits from the chain, never
  from the journal: tokens from all his wallets, PLS from the swept
  wallet alone, one count for each contract and token
  ([V2 Pools, Farms and Yields](docs/architecture.md#v2-pools-farms-and-yields)).
- A row the owner entered by hand in Summ, with no transaction hash,
  counts as missing (the owner's rule of 2026-12-22): the sweep books the
  legs of the transaction it stands for in the csv, and its report lists
  the row, for Claude to set each of its legs to Ignore In or Ignore Out
  once the owner has imported the csv, on the owner's yes
  ([Legs and the Match](docs/architecture.md#legs-and-the-match)).
- The day of Summ's newest sync of a wallet, which `--summ-synced-to`
  takes, is the user's to give: the user manages Summ's syncs, by the
  steps of [summ-sweep.js](summ-sweep/README.md#run), and Claude does
  not look them up (the owner's decision of 2026-12-16).
- A wallet's history is read from the chain alone, and an explorer is
  never asked ([A Wallet's History](docs/architecture.md#a-wallets-history)).
- An address the sweep keeps, on a leg, a Summ row or the owner's lists,
  is held in EIP-55's mixed case, as LP Ranger holds them, and compared as
  text; one taken straight from the chain's answers is compared without
  regard to case, with `sameAddress`
  ([Legs and the Match](docs/architecture.md#legs-and-the-match)).
- This public repo holds no amount, id, name or address from the owner's
  own books: the tests' cases are made up.

## Docs

- A change keeps every text true, in the same change: the docs, a help, a
  doc block, a test title.
- Every text passes the owner's documentation audit, which
  crypto-price-fetchers'
  [`docs/claude/CLAUDE-DOC-AUDIT.md`](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/claude/CLAUDE-DOC-AUDIT.md)
  gives in full: it tells no story of an old bug, leads every topic with
  the context it needs, explains with facts rather than adjectives, and
  leaves out no step in the logic of an explanation. Four of its rules
  decide how an audit runs and where a text says what:
  - **An audit is led by the code** (its sections 1 and 6). It looks
    first for code bugs, each with a known-bug test
    ([Known Bugs](#known-bugs)), and reports a text only for a wrong
    fact, a missing turning point, or a passage that would mislead. It
    leaves wording alone unless the owner asks for an English audit.
  - **Each tool is introduced once** (section 2): a basic tool or term in
    [docs/glossary.md](docs/glossary.md), and a part of the project in
    its home doc; a help, which a user sees apart from the docs,
    introduces what its reader needs in a few words.
  - **Each fact has one home** (section 2), the doc
    [Where the Facts Are](#where-the-facts-are) names, and the other
    texts link to its heading. This file holds rules and links, and no
    fact a doc holds.
  - **The fresh-reader loop is for big rewrites** (section 8): a new doc,
    a rewrite of a whole section or more, or an audit report that
    rewrites text at that scale. A report of code fixes with tests, and of
    short corrections of facts, skips it: the editor checks each finding,
    makes the fixes with their tests, and runs
    [the gate](#gates-and-ci).

## Command Lines

- Every command line answers `--help` and `-h` with each option and
  argument and what it does, examples of its common uses, each a full
  command and what it does, and its exit codes; an npm target that runs
  one passes the flag through, as `npm run <target> -- --help`. Each one in
  JavaScript is declared with commander, with the examples and exit codes
  in `addHelpText("after", …)`; `bin/unlock-api-keys.sh`, the one a shell
  sources, holds its help itself
  ([The Unlock Script](docs/engineering.md#the-unlock-script)).
  LP Ranger's rules do not yet ask a help for examples; this repo does.
  The help of each command the package gives names it beside the clone's
  form, as "Installed from npm, the command is `<command>`, typed in any
  folder in place of `<clone form>`." (the owner's decision of
  2026-12-16; [Run](README.md#run)).
- Each entry point calls crypto-price-fetchers' `endQuietlyWhenOutputCloses`
  before it starts. A value a command line takes is checked as commander
  parses it, with crypto-price-fetchers' helpers: a day, an url or a
  number, and a file to read or to write
  ([crypto-price-fetchers](docs/architecture.md#crypto-price-fetchers)).
  A command line that takes its defaults from a settings file makes its
  options' parsers from that file's schema, and refuses a typed option
  that conflicts with the file with `checkConflicts`, since commander
  refuses two conflicting options only when both are typed
  ([Settings Files](docs/architecture.md#settings-files)).
- [docs/project-commands.md](docs/project-commands.md) lists every npm
  target and every command line run with `node` or `source`, each with
  its flags and an example.
- No README names `bin/unlock-api-keys.sh` (the owner's rule):
  [docs/engineering.md](docs/engineering.md#the-unlock-script) describes
  it, once.

## Gates and CI

- `npm run check` is the one gate, LP Ranger's. It must pass before a
  commit and a push ([The Gate](docs/engineering.md#the-gate-npm-run-check));
  husky runs `npm run lint` before each commit
  ([Lint](docs/engineering.md#lint)).
- The tests cover at least 80% of lines, and each has a minute's time
  limit ([Tests](docs/engineering.md#tests)).
- actionlint and zizmor run only from their official releases, refused
  unless their SHA-256 is the one crypto-price-fetchers pins
  ([Lint](docs/engineering.md#lint)).
- The repo is built with npm 12, and a dependency's install script runs
  only when `allowScripts` names it ([npm 12](docs/engineering.md#npm-12)).
- `main` is protected: a change reaches it only by a pull request whose
  five checks pass, never squashed, and no branch is deleted. A change
  reaches `main` by [the eight steps](docs/engineering.md#the-eight-steps-to-main),
  LP Ranger's, copied with the changes that section names; when LP
  Ranger's `docs/claude/CLAUDE-CI.md` changes, the copy is brought up to
  date by hand.
- The repo supports two major versions of Node: the newest LTS and the
  version two majors before it. Every tool, every test and every npm
  command runs on both. `engines` names only the oldest supported major as
  a minimum, raised to a minor version only when the code needs what that
  version added, and no file pins or requires one exact version of Node.
  CI's two checks are named for their roles, never for their versions, so
  moving to newer versions renames no check and no file
  ([CI and Branch Protection](docs/engineering.md#ci-and-branch-protection)).

## The Package on npm

- The repo is published on npm as `pulsechain-analytics`: each program
  of `bin/end-user/` as a command, named `pca-` and its start file's
  name, the key manager's `pca-api-keys`, and its modules, which a
  program imports by the subpaths `exports` names (the owner's decision
  of 2026-12-16; [The Package](docs/publish-to-npm.md#the-package)).
- `files` names the files the package ships one by one, and a folder only
  where git keeps every file in it, so no file of the owner's ships
  ([What It Ships](docs/publish-to-npm.md#what-it-ships)).
- The code the package ships imports only what the top `dependencies`
  names ([Its Dependencies](docs/publish-to-npm.md#its-dependencies)).
- `package.json` has no `preinstall`, `install`, `postinstall` or
  `prepare` script; `prelint` installs husky's hook
  ([Its Fields](docs/publish-to-npm.md#its-fields)).
- A version reaches npm only by
  [A Release](docs/publish-to-npm.md#a-release): `publish.yml` stages it,
  and the owner approves it with his second factor. The first, 1.0.0, he
  stages from his own computer
  ([The Setup on npm](docs/publish-to-npm.md#the-setup-on-npm)).
- The system test of the package asks services outside the computer and
  takes many minutes, so it runs only when the owner asks for it, with
  `npm run test:lxd`, and never in the gate (the owner's rule of
  2026-12-15;
  [The System Test of the Package](docs/publish-to-npm.md#the-system-test-of-the-package)).

## Tests

- No test asks an outside service but the system test of the package,
  which runs only when asked ([The Package on npm](#the-package-on-npm)):
  a program's requests go to a stand-in
  ([Tests](docs/engineering.md#tests)).
- The automated tests rely on Node and on programs every computer they run
  on has, so the steps that check `bin/unlock-api-keys.sh` in zsh are run
  by hand (the owner's rule;
  [In zsh, by Hand](docs/engineering.md#in-zsh-by-hand)).
- [docs/engineering.md](docs/engineering.md#tests) names every test file
  and helper, which the repo checks hold it to.

A new clone installs the packages and runs the gate, as
[Quick Start](docs/engineering.md#quick-start) shows.

## Known Bugs

A bug found gets a test in `test/known-bugs.test.js`, declared with
`knownBug`, so the test passes while the bug is present. The bug's fix
makes its test fail; declare that test with `it` instead, in the same
change, among the tests of the code it is about.
[Known Bugs](docs/engineering.md#known-bugs) lists the bugs known.
