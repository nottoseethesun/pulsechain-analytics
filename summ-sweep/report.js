/**
 * The report of a sweep of a wallet against Summ, as json.
 * @module summ-sweep/report
 *
 * What: the report lists what a sweep found, for Claude to act on: the
 * splits to fix in Summ, the legs of V2 pools, farms and the calls the
 * object of farms and staking pools books that Summ books in the wrong
 * category, each with the category to set (`summ-sweep/categories.js`),
 * the errors, each call that paid the wallet what the object does not
 * book, with its transactions, for the owner's log journal to be read for
 * (`summ-sweep/farms-and-staking-pools.js`), the legs and parts Summ
 * lacks, the questions for the owner, Summ's legs no chain leg matched,
 * the tokens Summ prints by a symbol the owner's list does not give them,
 * each with the symbols to list for it (`suggestSymbols`,
 * `summ-sweep/match.js`), the tokens the bridge from Ethereum brought the
 * wallet, each paired with Summ's Bridge row of it
 * (`summ-sweep/bridges.js`), the rows entered by hand, each with the
 * transaction it stands for and each leg's Ignore In or Ignore Out, the
 * rows Summ marks with a missing price, the rows with a leg Summ holds as
 * the wrong one of the tokens it prints alike, the rows whose legs of such
 * tokens only Summ's `inspect_transaction` can tell apart, and the
 * problems, after the wallet, its blocks and the start of the day of
 * Summ's newest sync of the wallet.
 *
 * How: a Summ leg is written as its row's ids and category, with its
 * amount and symbol as Summ prints them. A bridge is written as its leg's
 * hash, time, token, amount and decimals, and its Bridge row's hash, time
 * and leg, times in seconds since 1970. A row entered by hand is written
 * with the hash of the transaction it stands for, or null, Summ's own hash
 * of it, its ids, its time in seconds since 1970 and its category, and
 * each of its legs with the `trade` it is to be set to: `ignoreIn` for a
 * leg in, `ignoreOut` for one out. A BigInt is written as decimal
 * text, json having no BigInt, a Map as an object and a Set as a list.
 *
 * Fit: `summ-sweep/command-line.js` writes the text `reportText` gives,
 * from what `sweepWallet` (`summ-sweep/sweep.js`) gave, at `--report`.
 */

/**
 * A value of a report as json writes it: a BigInt as decimal text, a Map
 * as an object, a Set as a list. `summ-sweep/saved-rows.js` writes the
 * rows it saves with it too, so an amount's `raw` is the digits the csv
 * utility reads.
 *
 * @param {string} _key - The key, unused
 * @param {*} value - The value
 * @returns {*} What json writes
 */
export function jsonValue(_key, value) {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Map) return Object.fromEntries(value);
  if (value instanceof Set) return [...value];
  return value;
}

/**
 * The report of a sweep.
 *
 * @param {object} result - What `sweepWallet` gave
 * @param {object} range - The wallet, its blocks, and the start of the day
 *   of Summ's newest sync of the wallet, in seconds since 1970
 * @returns {object} The report
 */
function reportOf(result, range) {
  const summ = (leg) => ({
    actionId: leg.row.actionId,
    transactionIds: leg.row.transactionIds,
    category: leg.row.category,
    amount: leg.amount,
    symbol: leg.symbol,
  });
  return {
    ...range,
    fixes: result.fixes.map(({ summLeg, leg: _leg, legs: _legs, ...fix }) => ({
      ...fix,
      summ: summ(summLeg),
    })),
    categoryFixes: result.categoryFixes.map(({ summLeg, ...fix }) => ({
      ...fix,
      summ: summ(summLeg),
    })),
    errors: result.errors,
    unmatched: result.unmatched.map(({ split: _split, ...leg }) => leg),
    questions: result.questions,
    summUnmatched: result.summUnmatched.map((leg) => ({
      hash: leg.hash,
      direction: leg.direction,
      ...summ(leg),
    })),
    symbolSuggestions: result.symbolSuggestions,
    bridges: result.bridges.map(({ leg, summLeg }) => ({
      hash: leg.hash,
      timestamp: leg.timestamp,
      token: leg.token,
      amount: leg.amount,
      decimals: leg.decimals,
      summHash: summLeg.hash,
      summTimestamp: summLeg.row.timestamp,
      summ: summ(summLeg),
    })),
    enteredByHand: result.enteredByHand.map(({ row, hash }) => ({
      hash,
      summHash: row.hash,
      actionId: row.actionId,
      transactionIds: row.transactionIds,
      timestamp: row.timestamp,
      category: row.category,
      legs: [
        ...row.incoming.map(({ amount, symbol }) => ({
          direction: "in",
          amount,
          symbol,
          trade: "ignoreIn",
        })),
        ...row.outgoing.map(({ amount, symbol }) => ({
          direction: "out",
          amount,
          symbol,
          trade: "ignoreOut",
        })),
      ],
    })),
    missingPrices: result.missingPrices,
    tokenFixes: result.tokenFixes,
    tokenUnsettled: result.tokenUnsettled,
    problems: result.problems,
  };
}

/**
 * The text of a sweep's report.
 *
 * @param {object} result - What `sweepWallet` gave
 * @param {object} range - The wallet, its blocks, and the start of the day
 *   of Summ's newest sync of the wallet, in seconds since 1970
 * @returns {string} The report, as json, ending with a newline
 */
export function reportText(result, range) {
  return `${JSON.stringify(reportOf(result, range), jsonValue, 2)}\n`;
}
