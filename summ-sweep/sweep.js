/**
 * Sweeps a wallet: compares what the chain shows it moved with what Summ
 * holds, and works out what Summ lacks or holds wrongly.
 * @module summ-sweep/sweep
 *
 * What: `sweepWallet` reads the wallet's history over a range of blocks
 * from the chain alone (`wallet-history/`), turns it into legs, one per
 * token in or out of each transaction (`summ-sweep/legs.js`), and matches
 * them with Summ's legs (`summ-sweep/match.js`). Each withdrawal from a
 * 9mm V3 position is read from the position manager's events in its
 * receipt (`summ-sweep/liquidity-events.js`), split into principal and
 * fees (`summ-sweep/positions.js`), and reconciled with Summ
 * (`summ-sweep/splits.js`). By the owner's rule of 2026-12-22, a row the
 * owner entered by hand in Summ counts as missing: it is left out of the
 * match, so the legs of the transaction it stands for are booked like any
 * Summ lacks, and it is listed with that transaction
 * (`rowsEnteredByHand`, `summ-sweep/match.js`). Each token the bridge from
 * Ethereum brought the wallet is paired with Summ's Bridge row of it,
 * which Summ holds under the Ethereum transaction's hash
 * (`summ-sweep/bridges.js`). The legs then left on both sides are matched
 * once more, by their amounts, for a token Summ prints by a symbol the
 * owner's list does not give it, which is then a likely entry for the
 * list (`suggestSymbols`, `summ-sweep/match.js`). Each leg of a deposit
 * into a V2 pool or a withdrawal from one, or of a farm's, gets the role
 * it is booked by (`summ-sweep/pool-roles.js`), and each such leg Summ
 * holds is checked for the category its role takes
 * (`summ-sweep/categories.js`). So does each leg of a call the object of
 * farms and staking pools books, PLS among them: the PLS such a call sent
 * and was handed back is made into legs (`coinLegs`), matched with Summ's
 * legs of PLS in its transaction but the one that holds its gas
 * (`gasOfCoins`), and a payment of a call booked as Income hands back
 * first what the owner's wallets put into the contract
 * (`summ-sweep/deposits.js`), split from the Income where it holds both
 * (`summ-sweep/splits.js`). The legs and parts Summ lacks become rows or
 * questions (`summ-sweep/gaps.js`). Summ's rows marked with a missing
 * price are listed (`summ-sweep/missing-prices.js`), and the rows whose
 * matched legs are of a token Summ prints alike with another are checked
 * for which of them Summ holds (`summ-sweep/token-check.js`). What it
 * gives back is what a sweep acts on: the splits to fix in Summ, the rows
 * for the csv (the fixes' income rows and the gaps' rows), the questions
 * for the owner, Summ's legs no leg matched, the tokens Summ prints by a
 * symbol the owner's list lacks, the bridges paired, the rows entered by
 * hand, the legs of pools and farms Summ books in the wrong category, the
 * rows with a missing price, the rows with a leg Summ holds as the wrong
 * token and those whose legs only `inspect_transaction` can tell apart,
 * and every problem it found. A withdrawal the position manager paid as
 * PLS is one of the problems, since the sweep matches PLS only in the
 * calls the object of farms and staking pools books; so is a position's
 * first collect in the range when the position was owed coins as the
 * range began (`summ-sweep/owed.js`), since part of it may be principal
 * from before the range; and so is a log of a token's move from which
 * `summ-sweep/legs.js` reads no leg: one of a shape no standard gives, or
 * a four-topic Transfer whose contract gives decimals with no ERC-20 move
 * of that contract beside it, as an ERC-404 token's NFTs have.
 *
 * How: the steps run in the order each needs the last: the logs and the
 * wallet's own transactions first, then their receipts, the PLS each moved
 * and the PLS from elsewhere, then the tokens' facts and the blocks'
 * times, then the deposits into the contracts whose calls the object books
 * as Income, and only then the match. The wallet's transactions and the
 * PLS each moved are read through the local cache
 * (`wallet-history/cached-reads.js`), which keeps them in the folder
 * `cache` names, so a later sweep of the same blocks reads only what the
 * cache lacks. A block the search for the wallet's
 * transactions read already gives its time, so only the other blocks the
 * logs name are read for theirs. A change in the wallet's balance the
 * search for PLS cannot explain stops the sweep, since a history missing a
 * payment would be compared as if it were whole. Addresses are put in
 * EIP-55's mixed case where they come in: the wallet, the chain's
 * contracts and the owner's lists. Each step prints a line of the run's
 * progress as it starts, and the searches of the logs, the traces of the
 * wallet's own transactions and the search for PLS, which can take hours,
 * print how far they have come once a minute (`summ-sweep/progress.js`).
 *
 * Fit: `summ-sweep/command-line.js` runs it for `npm run summ-sweep`, and
 * writes its rows through crypto-price-fetchers' Summ csv utility and its
 * report as json.
 */

import { getAddress, ZeroAddress } from "ethers";
import { blockTimes } from "../wallet-history/blocks.js";
import {
  cachedCoinFlows,
  cachedSentTransactions,
} from "../wallet-history/cached-reads.js";
import { FINAL_DEPTH, chainCache } from "../wallet-history/chain-cache.js";
import { walletTransferLogs } from "../wallet-history/transfers.js";
import { sameAddress } from "../wallet-history/sent.js";
import { readReceipts, tokenFacts } from "../wallet-history/receipts.js";
import { walletCoinInflows } from "../wallet-history/coin-inflows.js";
import { traceLane } from "../wallet-history/trace-lane.js";
import { decimalText } from "./amounts.js";
import { pairBridges } from "./bridges.js";
import { checkCategories } from "./categories.js";
import { countDeposits } from "./deposits.js";
import {
  callErrors,
  farmsAndStakingPoolsBookings,
} from "./farms-and-staking-pools.js";
import { rowsForGaps, sortRows } from "./gaps.js";
import { oddTransferLogs, tokenLegs } from "./legs.js";
import { liquidityRecords } from "./liquidity-events.js";
import {
  matchLegs,
  rowsEnteredByHand,
  suggestSymbols,
  summLegsOf,
} from "./match.js";
import { missingPrices } from "./missing-prices.js";
import { csvSymbolOf, ownerLists } from "./owner-lists.js";
import { owedWhenRangeBegan } from "./owed.js";
import { poolRoles, shortfallProblems } from "./pool-roles.js";
import { collectedNftIds, splitCollects } from "./positions.js";
import { QUIET } from "./progress.js";
import { PLS, PLS_DECIMALS } from "./rows.js";
import { sortSplits, stakeSplits } from "./splits.js";
import { enteredByHand } from "./summ-results.js";
import { checkTokens } from "./token-check.js";

/**
 * The problem of a log of a token's move from which the sweep reads no
 * leg.
 *
 * @param {{log: object, kind: string, problem: string}} odd - The log, its
 *   kind and why, from `oddTransferLogs`
 * @returns {{hash: string, problem: string}} The problem
 */
function oddLogProblem({ log, kind, problem }) {
  return {
    hash: log.transactionHash.toLowerCase(),
    problem: `${kind} of ${getAddress(log.address)} ${problem}, so the sweep reads no leg from it`,
  };
}

/**
 * The problem of a coin the position manager paid as PLS.
 *
 * @param {object} split - The coin, from `splitCollects`
 * @returns {{hash: string, problem: string}} The problem
 */
function paidAsCoinProblem(split) {
  const received = decimalText(split.received, PLS_DECIMALS);
  const fee = decimalText(split.fee, PLS_DECIMALS);
  return {
    hash: split.hash,
    problem: `position #${split.nftId} paid ${received} PLS through the position manager, ${fee} of it fees, and the sweep matches PLS only in the calls farms-and-staking-pools books, so its principal and fees are not checked against Summ`,
  };
}

/**
 * Everything the chain shows the wallet moved in a range of blocks.
 *
 * The traces go through a trace lane of their own, built here from the
 * paced provider and the chain's `traceSpacingMs`
 * (`wallet-history/trace-lane.js`).
 *
 * @param {object} paced - The paced provider
 * @param {object} range - The wallet, the range, the chain's facts,
 *   `progress`, the lines of the run's progress, printed as each step
 *   starts and as the long ones go on, `cache`, the local cache, and
 *   `finalBlock`, the newest block the cache may keep what it holds of
 * @returns {Promise<object>} `sent`, the wallet's transactions;
 *   `receipts`, the receipt of each transaction the history names, by
 *   hash in lower case; `own`, the PLS each transaction the wallet sent
 *   moved; `payments`, the PLS from elsewhere; `legs`, the token legs; and
 *   `oddLogs`, the logs of a token's move from which no leg is read
 */
async function readHistory(paced, range) {
  const { wallet, fromBlock, toBlock, chain, progress } = range;
  const { cache, finalBlock } = range;
  progress.step(
    `Reading the logs of the wallet's token transfers in blocks ${fromBlock} to ${toBlock}.`,
  );
  const logs = await walletTransferLogs(paced, {
    wallet,
    wrappedCoin: chain.wrappedCoin,
    fromBlock,
    toBlock,
    spanBlocks: chain.spanBlocks,
    onProgress: progress.blocks(
      "Reading the logs of the wallet's token transfers",
      range,
      "logs",
    ),
  });
  progress.step("Finding the transactions the wallet sent.");
  const sent = await cachedSentTransactions(paced, cache, {
    wallet,
    fromBlock,
    toBlock,
    finalBlock,
  });
  progress.step("Reading the receipts of the transactions.");
  const receipts = await readReceipts(
    paced,
    [...sent.map((one) => one.hash), ...logs.map((log) => log.transactionHash)],
    { batchSize: chain.batchSize },
  );
  const tracing = traceLane(paced, { spacingMs: chain.traceSpacingMs });
  progress.step(
    `Tracing the PLS moved by the ${sent.length} transactions the wallet sent.`,
  );
  const own = await cachedCoinFlows(tracing, cache, {
    wallet,
    sent,
    receiptsOf: async () => receipts,
    finalBlock,
    onProgress: progress.count(
      "Tracing the PLS moved by the transactions the wallet sent",
      "transactions",
    ),
  });
  progress.step(
    `Searching blocks ${fromBlock} to ${toBlock} for PLS from elsewhere, such as validator withdrawals.`,
  );
  const inflows = await walletCoinInflows(paced, {
    wallet,
    fromBlock,
    toBlock,
    own,
    tracing,
    onProgress: progress.blocks(
      "Searching for PLS from elsewhere",
      range,
      "payments",
    ),
  });
  if (inflows.unexplained.length > 0)
    throw new Error(
      `The wallet's balance changed in a way no payment explains, in blocks ${inflows.unexplained.map((one) => one.blockNumber).join(", ")}, so the history is not whole`,
    );
  progress.step("Reading the decimals and symbols of the tokens.");
  const tokens = await tokenFacts(
    paced,
    logs.map((log) => log.address),
  );
  const known = new Map(sent.map((one) => [one.blockNumber, one.timestamp]));
  progress.step("Reading the times of the blocks.");
  const read = await blockTimes(
    paced,
    logs.map((log) => log.blockNumber).filter((number) => !known.has(number)),
    chain.batchSize,
  );
  const times = new Map([...known, ...read]);
  const legs = tokenLegs({
    wallet,
    logs,
    tokens,
    times,
    wrappedCoin: chain.wrappedCoin,
  });
  return {
    sent,
    receipts,
    own,
    payments: inflows.payments,
    legs,
    oddLogs: oddTransferLogs(logs, tokens),
  };
}

/**
 * The gas of each transaction whose PLS the sweep matches, which Summ's
 * pages can print as a leg of PLS that the match leaves out.
 *
 * @param {object} history - The history read: `own`, the PLS each
 *   transaction the wallet sent moved, with its `gasPaid`
 * @param {object[]} coins - The legs of PLS, from `coinLegs`
 * @returns {Map<string, bigint>} The gas, by hash in lower case
 */
function gasOfCoins(history, coins) {
  const gas = new Map(
    history.own.map((one) => [one.hash.toLowerCase(), one.gasPaid]),
  );
  return new Map(coins.map((leg) => [leg.hash, gas.get(leg.hash)]));
}

/**
 * The legs of PLS in the transactions whose call the object of farms and
 * staking pools books: the PLS each sent to the contract it called, and
 * each payment of PLS handed back to the wallet in it, which the sweep
 * matches and books as it does the legs of tokens. The PLS of any other
 * transaction gets no leg: its gas and its PLS are the history's flows
 * of PLS, which Summ's sync books.
 *
 * @param {object} history - The history read: `sent` and `own`
 * @param {Map<string, Map<string, string>>} bookings - The object's
 *   bookings of calls, by contract, then by selector
 * @returns {object[]} The legs, as `tokenLegs` gives them, with `PLS` for
 *   the token, a sent leg sorting before the transaction's logs and a
 *   payment after them
 */
function coinLegs(history, bookings) {
  const flows = new Map(
    history.own.map((one) => [one.hash.toLowerCase(), one]),
  );
  const legs = [];
  for (const sent of history.sent) {
    if (sent.to === null) continue;
    const to = getAddress(sent.to);
    const booking = bookings.get(to)?.get(sent.selector);
    if (booking === undefined || booking === null) continue;
    const flow = flows.get(sent.hash.toLowerCase());
    if (flow === undefined || flow === null || !flow.succeeded) continue;
    const at = {
      hash: sent.hash.toLowerCase(),
      blockNumber: sent.blockNumber,
      timestamp: sent.timestamp,
      token: PLS,
      symbol: PLS,
      decimals: PLS_DECIMALS,
    };
    if (flow.sent > 0n)
      legs.push({
        ...at,
        logIndex: -1,
        direction: "out",
        amount: flow.sent,
        counterparty: to,
      });
    flow.handedBack.forEach((one, place) =>
      legs.push({
        ...at,
        logIndex: Number.MAX_SAFE_INTEGER - flow.handedBack.length + place,
        direction: "in",
        amount: one.amount,
        counterparty: getAddress(one.from),
      }),
    );
  }
  return legs;
}

/**
 * The coins the wallet received in each transaction: its token legs in,
 * NFTs aside, and the PLS the position manager handed back, as the wrapped
 * coin.
 *
 * @param {object} history - The history read
 * @param {object} chain - The chain's facts, in EIP-55's mixed case
 * @returns {function(string): Map<string, bigint>} The coins received in a
 *   transaction, by contract
 */
function receivedIn(history, chain) {
  const wrapped = chain.wrappedCoin;
  return (transactionHash) => {
    const coins = new Map();
    const add = (coin, amount) =>
      coins.set(coin, (coins.get(coin) ?? 0n) + amount);
    for (const leg of history.legs)
      if (
        leg.hash === transactionHash &&
        leg.direction === "in" &&
        typeof leg.nftId !== "bigint"
      )
        add(leg.token, leg.amount);
    for (const flow of history.own)
      if (flow.hash.toLowerCase() === transactionHash)
        for (const payment of flow.handedBack)
          if (sameAddress(payment.from, chain.positionManager))
            add(wrapped, payment.amount);
    return coins;
  };
}

/**
 * Sweeps a wallet's range of blocks against Summ's rows.
 *
 * @param {object} paced - The paced provider of an endpoint that keeps
 *   past state and offers the trace methods
 * @param {object} sweep - What to sweep
 * @param {string} sweep.wallet - The wallet
 * @param {number} sweep.fromBlock - The range's first block
 * @param {number} sweep.toBlock - The range's last block
 * @param {object} sweep.chain - The chain's facts: `chainId`, which
 *   leads the name of each file of the cache, `wrappedCoin`,
 *   `positionManager`, `bridgeMediator`, the mediator of the bridge from
 *   Ethereum, `bridgeWindowHours`, the most hours before a bridged token
 *   that its Bridge row in Summ may be made, `spanBlocks`, `batchSize`,
 *   `traceSpacingMs`
 * @param {object} sweep.owner - The owner's settings, which
 *   `summ-sweep/owner-lists.js` reads: the owner's own wallets, spam and
 *   income tokens, and each token's symbols in Summ and in a csv
 * @param {Object} sweep.farmsAndStakingPools - The object of farms and
 *   staking pools, built from the owner's log journal: the booking,
 *   `income` or `createdProperty`, of what each call paid the wallet, by
 *   contract, then by selector (`summ-sweep/farms-and-staking-pools.js`);
 *   `{}` books no call. Without it, or with a problem its schema finds,
 *   the sweep throws before it reads the chain
 * @param {object[]} sweep.summRows - Summ's rows for the wallet, from
 *   `parseSummResults`
 * @param {Map<string, Set<string>>} [sweep.byToken] - The rows each
 *   token's pages hold, from `rowsByToken`
 *   (`summ-sweep/token-check.js`); none when no token's pages were given
 * @param {number} sweep.syncedTo - The start of the day of Summ's newest
 *   sync of the wallet, up to which the run takes the sync to have read
 *   its transactions, in seconds since 1970
 * @param {string} [sweep.cache] - The folder of the local cache
 *   (`wallet-history/chain-cache.js`), which keeps what the sweep reads of
 *   blocks at least `FINAL_DEPTH` below the chain's newest, so a later
 *   sweep reads only what it lacks; none keeps nothing past the run
 * @param {object} [sweep.progress] - The lines of its progress, from
 *   `progressLines` (`summ-sweep/progress.js`), which it prints as each
 *   step starts and as its long searches go on; by default `QUIET`,
 *   which prints nothing
 * @returns {Promise<object>} `history`; `records`, the liquidity events
 *   of each transaction the wallet sent to the position manager, by hash;
 *   `unmatched`, the legs and parts Summ lacks; `summUnmatched`;
 *   `symbolSuggestions`, each token Summ prints by a symbol the owner's
 *   list does not give it, from `suggestSymbols`; `bridges`, each token
 *   the bridge from Ethereum brought the wallet with the leg of Summ's
 *   Bridge row it pairs with, as `{leg, summLeg}`;
 *   `enteredByHand`, the rows entered by hand, each with the hash of the
 *   transaction it stands for, or null; `fixes`,
 *   the splits to fix in Summ; `categoryFixes`, the legs of V2 pools and
 *   farms and of the calls the object of farms and staking pools books
 *   that Summ books in the wrong category, from `checkCategories`;
 *   `errors`, each call that paid the wallet what the object does not
 *   book, from `callErrors` (`summ-sweep/farms-and-staking-pools.js`);
 *   `rows`, for the csv; `questions`, for the
 *   owner; `missingPrices`, the rows Summ marks with a missing price;
 *   `tokenFixes` and `tokenUnsettled`, from `checkTokens`; and `problems`
 */
export async function sweepWallet(paced, sweep) {
  const bookings = farmsAndStakingPoolsBookings(sweep.farmsAndStakingPools);
  const wallet = getAddress(sweep.wallet);
  const chain = {
    ...sweep.chain,
    positionManager: getAddress(sweep.chain.positionManager),
    wrappedCoin: getAddress(sweep.chain.wrappedCoin),
    bridgeMediator: getAddress(sweep.chain.bridgeMediator),
  };
  const lists = ownerLists(sweep.owner);
  const progress = sweep.progress ?? QUIET;
  const cache = chainCache(chain.chainId, sweep.cache);
  const newest =
    cache.folder === null ? null : await paced.ask("getBlockNumber");
  const finalBlock = newest === null ? -1 : newest - FINAL_DEPTH;
  const read = await readHistory(paced, {
    ...sweep,
    wallet,
    chain,
    progress,
    cache,
    finalBlock,
  });
  const coins = coinLegs(read, bookings);
  const history = { ...read, legs: [...read.legs, ...coins] };
  const handedBack = await countDeposits(paced, {
    cache,
    wallet,
    ownWallets: [...lists.ownWallets.keys()],
    history,
    bookings,
    fromBlock: sweep.fromBlock,
    toBlock: sweep.toBlock,
    finalBlock,
    chain,
    progress,
  });
  progress.step("Matching the legs with Summ's rows.");
  const byHand = rowsEnteredByHand(sweep.summRows, history.legs);
  const summRows = sweep.summRows.filter((row) => !enteredByHand(row));
  const gas = gasOfCoins(read, coins);
  const summLegs = summLegsOf(summRows, wallet, gas);
  const whole = matchLegs(history.legs, summLegs, lists.summSymbols);
  const roles = poolRoles(history, wallet, bookings, handedBack);
  const staked = stakeSplits(roles, whole.matches, history.sent);
  const categories = checkCategories({
    roles,
    matches: whole.matches,
    covered: staked.covered,
  });
  const order = history.sent
    .filter((one) => sameAddress(one.to, chain.positionManager))
    .map((one) => one.hash.toLowerCase());
  const records = liquidityRecords(
    order,
    history.receipts,
    chain.positionManager,
  );
  const minted = new Set(
    history.legs
      .filter(
        (leg) =>
          typeof leg.nftId === "bigint" &&
          leg.direction === "in" &&
          leg.counterparty === ZeroAddress &&
          sameAddress(leg.token, chain.positionManager),
      )
      .map((leg) => String(leg.nftId)),
  );
  progress.step("Reading what the positions were owed as the range began.");
  const owedAtStart = await owedWhenRangeBegan(paced, {
    positionManager: chain.positionManager,
    nftIds: collectedNftIds(order, records).filter((id) => !minted.has(id)),
    fromBlock: sweep.fromBlock,
  });
  const { splits, problems } = splitCollects({
    order,
    records,
    receivedIn: receivedIn(history, chain),
    owedAtStart,
  });
  const sorted = sortSplits({
    splits: [...staked.splits, ...splits],
    legs: history.legs,
    matches: whole.matches,
    wallet,
    csvSymbolOf: (token, symbol) => csvSymbolOf(lists, token, symbol),
  });
  const parts = matchLegs(
    sorted.parts,
    summLegs,
    lists.summSymbols,
    whole.used,
  );
  const bridges = pairBridges({
    wallet,
    unmatched: [
      ...whole.unmatched.filter((leg) => !sorted.splitLegs.has(leg)),
      ...parts.unmatched,
    ],
    summUnmatched: parts.summUnmatched,
    receipts: history.receipts,
    chain,
    lists,
  });
  const suggested = suggestSymbols({
    unmatched: bridges.unmatched,
    summUnmatched: bridges.summUnmatched,
    summSymbols: lists.summSymbols,
  });
  const { unmatched } = suggested;
  const tokens = checkTokens({
    pairs: [...whole.matches, ...parts.matches],
    summSymbols: lists.summSymbols,
    byToken: sweep.byToken ?? new Map(),
  });
  const gaps = rowsForGaps({
    wallet,
    history,
    unmatched,
    splits,
    problems,
    records,
    roles,
    summRows,
    byHand,
    syncedTo: sweep.syncedTo,
    lists,
    chain,
    bridged: bridges.bridged,
  });
  return {
    history,
    records,
    unmatched,
    summUnmatched: suggested.summUnmatched,
    symbolSuggestions: suggested.suggestions,
    bridges: bridges.pairs,
    enteredByHand: byHand,
    fixes: sorted.fixes,
    categoryFixes: categories.categoryFixes,
    errors: callErrors(roles, gaps.questions),
    rows: sortRows([...sorted.rows, ...gaps.rows]),
    questions: gaps.questions,
    missingPrices: missingPrices(summRows, history.own),
    tokenFixes: tokens.tokenFixes,
    tokenUnsettled: tokens.tokenUnsettled,
    problems: [
      ...problems,
      ...sorted.paidAsCoin.map(paidAsCoinProblem),
      ...history.oddLogs.map(oddLogProblem),
      ...tokens.problems,
      ...bridges.problems,
      ...categories.problems,
      ...staked.problems,
      ...shortfallProblems(roles),
    ],
  };
}
