/**
 * Whether Summ holds each leg of a token it prints alike with others as
 * the right one of them.
 * @module summ-sweep/token-check
 *
 * What: Summ's pages name a leg's currency by its symbol alone, and print
 * some tokens alike: PulseChain's HEX and the HEX bridged from Ethereum
 * both as `HEX`. The owner's `summSymbols` gives such tokens their symbol
 * in common, so the match (`summ-sweep/match.js`) pairs a leg of either
 * with Summ's leg of that symbol and amount, whichever token Summ holds.
 * `checkTokens` tells, for each of Summ's rows such a pair names, whether
 * Summ holds the tokens the chain moved, from pages of Summ's rows saved
 * once more for each token, with Summ's filter of a currency
 * (`txCurrency`), which hold the rows with a leg of that token.
 *
 * How: a token's pages hold whole rows, every leg printed, so they tell
 * which of the tokens a row holds, not which leg is which. A row's tokens
 * of a symbol are those whose pages hold the row; the chain's are the
 * tokens of the legs matched to the row's legs of that symbol, of which
 * the check compares those `summSymbols` lists under the symbol, the
 * tokens with pages. A third token, one the chain moved that Summ prints
 * alike but `summSymbols` does not list under the symbol, as a
 * distributor's token whose symbol is `HEX`, is in none of those pages
 * when Summ holds it rightly. The same tokens, with one token moved in
 * all, pass: one of the symbol's tokens, or a third token no page holds.
 * The same tokens with two or more moved, a third token among them or
 * not, cannot show a row whose legs are the wrong way round, so the row
 * is listed for Claude to read each leg's contract with Summ's
 * `inspect_transaction` (`tokenUnsettled`). Any other difference is a fix
 * (`tokenFixes`): Summ holds a leg as one of the symbol's tokens the
 * chain did not move in it, or as a token none of whose pages hold the
 * row. Each third token is named among the problems, with the count of
 * its legs, since its rows are checked only for not being held as the
 * symbol's tokens: listing it in `summSymbols` under the symbol, with its
 * pages, checks it in full. When one of a symbol's tokens has no pages,
 * its rows are checked by symbol alone, and the problems say so. Rows are
 * known across the pages by their Transaction IDs, which Summ never
 * changes: a row of a token's pages that no row of the main pages holds
 * with the same ids means the pages were saved while Summ's rows changed,
 * and `rowsByToken` refuses it.
 *
 * Fit: `summ-sweep/command-line.js` reads each token's pages, which
 * `--summ-token-results` names, and checks them against the main pages
 * with `rowsByToken` before the chain is asked anything;
 * `summ-sweep/sweep.js` runs `checkTokens` on the pairs of both its
 * matches, and the report lists what it gives.
 */

/**
 * The tokens that share each symbol in the owner's `summSymbols`.
 *
 * @param {Map<string, string[]>} summSymbols - Each token's symbols in
 *   Summ, by contract in EIP-55's mixed case
 * @returns {Map<string, string[]>} The contracts of each symbol two or
 *   more of them share, by symbol
 */
export function sharedSymbols(summSymbols) {
  const bySymbol = new Map();
  for (const [token, symbols] of summSymbols)
    for (const symbol of symbols)
      bySymbol.set(symbol, [...(bySymbol.get(symbol) ?? []), token]);
  return new Map([...bySymbol].filter(([, tokens]) => tokens.length > 1));
}

/**
 * A row's key across the pages: its Transaction IDs, in order.
 *
 * @param {{transactionIds: string[]}} row - The row
 * @returns {string} The key
 */
function rowKey(row) {
  return [...row.transactionIds].sort().join(" ");
}

/**
 * The rows each token's pages hold, checked against the main pages.
 *
 * @param {Map<string, object[]>} tokenRows - Summ's rows from each
 *   token's pages, by contract in EIP-55's mixed case
 * @param {object[]} summRows - Summ's rows from the main pages
 * @param {Map<string, string[]>} summSymbols - Each token's symbols in
 *   Summ, by contract
 * @returns {Map<string, Set<string>>} The keys of the rows each token's
 *   pages hold, by contract
 * @throws {Error} When a token shares no symbol with another, or a row of
 *   a token's pages is no row of the main pages
 */
export function rowsByToken(tokenRows, summRows, summSymbols) {
  const shared = new Set([...sharedSymbols(summSymbols).values()].flat());
  const main = new Set(summRows.map(rowKey));
  const byToken = new Map();
  for (const [token, rows] of tokenRows) {
    if (!shared.has(token))
      throw new Error(
        `--summ-token-results names ${token}, which summ-sweep/config.json → summSymbols gives no symbol another token shares, so its pages would check nothing`,
      );
    for (const row of rows)
      if (!main.has(rowKey(row)))
        throw new Error(
          `The pages --summ-token-results gives for ${token} hold the row of ${row.hash} with Transaction IDs ${row.transactionIds.join(", ")}, which no row of --summ-results holds: the pages were saved while Summ's rows changed, so save them all again`,
        );
    byToken.set(token, new Set(rows.map(rowKey)));
  }
  return byToken;
}

/**
 * Summ's rows that pairs name with a leg of a shared symbol, each with the
 * legs matched to its legs of that symbol.
 *
 * @param {Array<[object, object]>} pairs - The chain's legs and parts,
 *   each with the Summ leg it matched
 * @param {Map<string, string[]>} shared - The tokens of each shared
 *   symbol
 * @returns {object[]} Each row and symbol: `row`, `symbol`, `tokens`, the
 *   symbol's tokens, and `legs`, each Summ leg's direction, amount and the
 *   token the chain moved
 */
function rowsOfShared(pairs, shared) {
  const found = new Map();
  for (const [leg, summLeg] of pairs) {
    const tokens = shared.get(summLeg.symbol);
    if (tokens === undefined || tokens === null) continue;
    const bySymbol = found.get(summLeg.row) ?? new Map();
    const entry = bySymbol.get(summLeg.symbol) ?? {
      row: summLeg.row,
      symbol: summLeg.symbol,
      tokens,
      legs: new Map(),
    };
    entry.legs.set(summLeg, {
      direction: leg.direction,
      amount: summLeg.amount,
      token: leg.token,
    });
    bySymbol.set(summLeg.symbol, entry);
    found.set(summLeg.row, bySymbol);
  }
  return [...found.values()].flatMap((bySymbol) => [...bySymbol.values()]);
}

/**
 * The problem of a symbol whose legs were checked by symbol alone.
 *
 * @param {string} symbol - The symbol
 * @param {string[]} tokens - Its tokens
 * @param {string[]} missing - Those with no pages
 * @param {number} count - How many of the chain's legs it matched
 * @returns {{symbol: string, problem: string}} The problem
 */
function uncheckedProblem(symbol, tokens, missing, count) {
  return {
    symbol,
    problem: `Summ prints ${tokens.join(" and ")} alike, as ${symbol}, and --summ-token-results gave no pages of Summ's rows for ${missing.join(" and ")}, so ${count} of the chain's legs matched to Summ's ${symbol} legs were checked by symbol alone, not for which of the tokens Summ holds`,
  };
}

/**
 * The problem of a third token: one the chain moved in legs matched to
 * Summ's legs of a symbol that `summSymbols` does not list it under.
 *
 * @param {{symbol: string, tokens: string[], token: string, count:
 *   number}} third - The symbol, its tokens, the third token, and how
 *   many of the chain's legs of it were matched
 * @returns {{symbol: string, token: string, problem: string}} The problem
 */
function thirdProblem({ symbol, tokens, token, count }) {
  return {
    symbol,
    token,
    problem: `the chain moved ${token} in ${count} of the legs matched to Summ's ${symbol} legs, a token summ-sweep/config.json → summSymbols does not list under ${symbol}, so its rows were checked only for not being held as ${tokens.join(" or ")}: to check which token Summ holds, list it there under ${symbol}, and give its pages with --summ-token-results`,
  };
}

/**
 * Adds a row's legs of third tokens to the count of each.
 *
 * @param {Map<string, object>} thirds - The third tokens counted, by
 *   symbol and token
 * @param {object} entry - The row and symbol, from `rowsOfShared`
 * @param {object[]} legs - Its legs
 */
function countThirds(thirds, entry, legs) {
  for (const leg of legs) {
    if (entry.tokens.includes(leg.token)) continue;
    const key = `${entry.symbol} ${leg.token}`;
    const before = thirds.get(key);
    thirds.set(key, {
      symbol: entry.symbol,
      tokens: entry.tokens,
      token: leg.token,
      count: (before?.count ?? 0) + 1,
    });
  }
}

/**
 * What the check finds of a row whose symbol's tokens all have pages:
 * the tokens whose pages hold it, and whether it passes, is a fix, or
 * holds legs the pages cannot tell apart.
 *
 * @param {object} entry - The row and symbol, from `rowsOfShared`
 * @param {object[]} legs - Its legs
 * @param {Map<string, Set<string>>} byToken - The keys of the rows each
 *   token's pages hold
 * @returns {{summHolds: string[], verdict: string}} The tokens whose
 *   pages hold the row, and `pass`, `fix` or `unsettled`
 */
function verdictOf(entry, legs, byToken) {
  const key = rowKey(entry.row);
  const summHolds = entry.tokens.filter((token) => byToken.get(token).has(key));
  const moved = new Set(legs.map((leg) => leg.token));
  const checkable = entry.tokens.filter((token) => moved.has(token));
  const same =
    summHolds.length === checkable.length &&
    summHolds.every((token) => moved.has(token));
  if (!same) return { summHolds, verdict: "fix" };
  return { summHolds, verdict: moved.size === 1 ? "pass" : "unsettled" };
}

/**
 * Checks which token Summ holds on its rows' legs of each symbol two
 * tokens share.
 *
 * @param {object} check - What to check
 * @param {Array<[object, object]>} check.pairs - The chain's legs and
 *   parts, each with the Summ leg it matched, whose `row` is its row
 * @param {Map<string, string[]>} check.summSymbols - Each token's symbols
 *   in Summ, by contract
 * @param {Map<string, Set<string>>} check.byToken - The keys of the rows
 *   each token's pages hold, from `rowsByToken`
 * @returns {{tokenFixes: object[], tokenUnsettled: object[],
 *   problems: object[]}} The rows with a leg Summ holds as the wrong
 *   token; those holding legs of two or more tokens, whose legs the pages
 *   cannot tell apart; and a problem for each symbol checked by symbol
 *   alone, and for each third token. Each row's entry gives its `hash`,
 *   `timestamp`, `symbol`, `summ` (its `actionId`, `transactionIds` and
 *   `category`), `legs`, and `summHolds`, the tokens whose pages hold it,
 *   by time
 */
export function checkTokens({ pairs, summSymbols, byToken }) {
  const tokenFixes = [];
  const tokenUnsettled = [];
  const unchecked = new Map();
  const thirds = new Map();
  for (const entry of rowsOfShared(pairs, sharedSymbols(summSymbols))) {
    const legs = [...entry.legs.values()];
    const missing = entry.tokens.filter((token) => !byToken.has(token));
    if (missing.length > 0) {
      const before = unchecked.get(entry.symbol);
      unchecked.set(entry.symbol, {
        symbol: entry.symbol,
        tokens: entry.tokens,
        missing,
        count: (before?.count ?? 0) + legs.length,
      });
      continue;
    }
    countThirds(thirds, entry, legs);
    const { summHolds, verdict } = verdictOf(entry, legs, byToken);
    if (verdict === "pass") continue;
    (verdict === "unsettled" ? tokenUnsettled : tokenFixes).push({
      hash: entry.row.hash,
      timestamp: entry.row.timestamp,
      symbol: entry.symbol,
      summ: {
        actionId: entry.row.actionId,
        transactionIds: entry.row.transactionIds,
        category: entry.row.category,
      },
      legs,
      summHolds,
    });
  }
  const byTime = (a, b) => a.timestamp - b.timestamp;
  return {
    tokenFixes: tokenFixes.sort(byTime),
    tokenUnsettled: tokenUnsettled.sort(byTime),
    problems: [
      ...[...unchecked.values()].map((one) =>
        uncheckedProblem(one.symbol, one.tokens, one.missing, one.count),
      ),
      ...[...thirds.values()].map(thirdProblem),
    ],
  };
}
