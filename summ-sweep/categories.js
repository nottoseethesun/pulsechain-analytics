/**
 * Whether Summ books each leg of a V2 pool or a farm that it holds in the
 * category the leg's role takes.
 * @module summ-sweep/categories
 *
 * What: Summ's sync can hold every leg of a pool's or a farm's
 * transaction and still book it wrongly: a farm's deposit that paid
 * rewards as a trade of the LP token for the reward token, say. The match
 * (`summ-sweep/match.js`) pairs a leg with Summ's leg of the same token,
 * direction and amount, whatever Summ's category, so `checkCategories`
 * compares the category of the row of each pair with the category of the
 * leg's role (`summ-sweep/pool-roles.js`), and lists each leg that
 * differs as a fix, with the category to set (`categoryFixes`), for
 * Claude to make through Summ's connector on the owner's yes.
 *
 * How: Summ's pages print one category for a row, its Action Category.
 * Summ makes a row of the legs of one category, or of a group of its own,
 * which its connector lists with the categories: `provide-liquidity-trade`,
 * of a deposit's coins and its LP token, `remove-liquidity-trade`, of a
 * withdrawal's, and `stake-deposit-group` and `stake-withdrawal-group`, of
 * staking, so a role takes its group's category as well as its own
 * (`accepts`). A leg Summ ignores, as Ignore
 * In or Ignore Out, is left alone: ignoring a leg is the owner's choice.
 * Summ's one leg can hold the sum of more than one leg of the chain's; when
 * their roles differ, no category books them all, so the leg is a problem
 * rather than a fix.
 *
 * Fit: `summ-sweep/sweep.js` runs it on the pairs of the whole match, and
 * the report lists its fixes.
 */

/** The categories by which Summ sets a leg aside, which the check passes. */
const IGNORED = new Set(["ignoreIn", "ignoreOut"]);

/**
 * The legs of a pool or a farm that Summ holds, each with its role, by
 * Summ's leg.
 *
 * @param {Map<string, Map<object, object>>} roles - The roles of each
 *   transaction's legs, by hash, from `poolRoles`
 * @param {Map<object, object>} matches - Each leg matched, with Summ's leg
 * @param {Set<object>} covered - Summ's legs that the splits' fixes set,
 *   or that a split's problem holds (`stakeSplits`)
 * @returns {Map<object, Array<{leg: object, role: object}>>} The legs of
 *   each of Summ's legs
 */
function heldWithRoles(roles, matches, covered) {
  const bySumm = new Map();
  for (const [leg, summLeg] of matches) {
    // A split's fix sets every category of Summ's leg (`summ-sweep/splits.js`)
    if (covered.has(summLeg)) continue;
    const found = roles.get(leg.hash)?.get(leg);
    if (found === undefined || found === null || found.kind === "question")
      continue;
    // A split leg's categories are set by its fix (`summ-sweep/splits.js`)
    if (found.kind === "split") continue;
    bySumm.set(summLeg, [...(bySumm.get(summLeg) ?? []), { leg, role: found }]);
  }
  return bySumm;
}

/**
 * The legs of V2 pools and farms that Summ books in another category than
 * their roles take.
 *
 * @param {object} found - What the sweep found
 * @param {Map<string, Map<object, object>>} found.roles - The roles of
 *   each transaction's legs, by hash, from `poolRoles`
 *   (`summ-sweep/pool-roles.js`)
 * @param {Map<object, object>} found.matches - Each leg matched, with
 *   Summ's leg, from `matchLegs`
 * @param {Set<object>} [found.covered] - Summ's legs that the splits of
 *   payments part deposit handed back fix, or hold as a problem, from
 *   `stakeSplits` (`summ-sweep/splits.js`), which the check leaves alone;
 *   none by default
 * @returns {{categoryFixes: object[], problems: object[]}} The fixes, by
 *   time: each with its leg's `hash`, `timestamp`, `direction`, `token`,
 *   `amount`, the sum of the legs Summ's leg holds, and `decimals`; its
 *   role's `trade`, the category to set, `label` and `booking`, the
 *   description a row of it would carry; and `summLeg`. And the problems:
 *   each of Summ's legs that holds legs of more than one role
 */
export function checkCategories({ roles, matches, covered = new Set() }) {
  const categoryFixes = [];
  const problems = [];
  for (const [summLeg, held] of heldWithRoles(roles, matches, covered)) {
    const [{ leg, role }] = held;
    const labels = [...new Set(held.map((one) => one.role.label))];
    if (labels.length > 1) {
      problems.push({
        hash: leg.hash,
        problem: `Summ holds legs of different kinds on one leg of ${summLeg.amount} ${summLeg.symbol}, ${labels.join(" and ")}, which no one category books, so the sweep does not check its category`,
      });
      continue;
    }
    const { category } = summLeg.row;
    if (role.accepts.includes(category) || IGNORED.has(category)) continue;
    categoryFixes.push({
      hash: leg.hash,
      timestamp: leg.timestamp,
      direction: leg.direction,
      token: leg.token,
      amount: held.reduce((sum, one) => sum + one.leg.amount, 0n),
      decimals: leg.decimals,
      trade: role.trade,
      label: role.label,
      booking: role.text,
      summLeg,
    });
  }
  return {
    categoryFixes: categoryFixes.sort((a, b) => a.timestamp - b.timestamp),
    problems,
  };
}
