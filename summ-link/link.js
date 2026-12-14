/**
 * Links to Summ's transactions page, decoded into the query they show and
 * encoded from one, for `npm run summ-link`.
 * @module summ-link/link
 *
 * What: Summ's web app shows the owner's transactions on its transactions
 * page, and a link to that page holds the page's query: `filter`, the
 * rules of Summ's filter language that pick the rows, which Summ's
 * connector takes too, and `sort`, `count` and `page`, the order of the
 * rows, how many a page shows and which page it is. `decodeLink` reads a
 * link into its query, and `encodeLink` writes the link of a query, so
 * the rows the owner picks in the app are the rows Claude saves from the
 * connector, and the reverse. `linkProblem` tells what is wrong with a
 * link of all that can be told before the page's address is known.
 * `datesOf` gives the times of the filter's date rules, and
 * `connectorQueryOf` the query of Summ's connector that saves the link's
 * rows for the Summ sweep.
 *
 * How: a link's `filter` is the filter's JSON compressed with lz-string
 * (`lz-string`, the npm package of the compression Summ's app uses), by
 * its `compressToEncodedURIComponent`, and read back by its
 * `decompressFromEncodedURIComponent`. The app also writes
 * `rowsPerPageOptions`, the page sizes its menu offers, which says nothing
 * of the rows, so a link is read past it and written without it. A link
 * is refused unless it is the transactions page the settings name and
 * holds a `filter` that decompresses to a JSON object with a `type`, as
 * every rule of Summ's filter language has, and a `count` or a `page` it
 * holds is a whole number above 0. Summ's date rules, `after` and
 * `before`, hold a time in milliseconds since 1970, in any rule a filter
 * holds, at any depth. The query saves the rows hidden ones included, as
 * the owner's skill for missing transactions asks (its Procedure MT-B),
 * since a leg Summ holds in a hidden row is one the sweep must not book
 * again.
 *
 * Fit: `summ-link/link-command.js` runs these for the command line, with
 * the page's address from `summ-link/settings.js`.
 */

import lzString from "lz-string";

/**
 * A whole number above 0, as text: a link's `count` and `page`, and the
 * command line's `--count` and `--page`.
 */
export const WHOLE_ABOVE_0 = /^[1-9]\d*$/;

/** The link's settings that are whole numbers above 0. */
const WHOLE_SETTINGS = Object.freeze(["count", "page"]);

/**
 * Whether a link is to a page: the same origin and path, a path's
 * trailing slash aside.
 *
 * @param {URL} url - The link
 * @param {URL} page - The page
 * @returns {boolean} Whether it is
 */
function isToPage(url, page) {
  const pathOf = (each) => each.pathname.replace(/\/$/, "");
  return url.origin === page.origin && pathOf(url) === pathOf(page);
}

/**
 * The filter a link's `filter` holds, or what is wrong with it.
 *
 * @param {string} compressed - The link's `filter`, as lz-string's
 *   `compressToEncodedURIComponent` writes it
 * @returns {{filter: object}|{problem: string}} The filter; or the
 *   problem, when it decompresses to no text, to text that is not JSON,
 *   or to JSON that is no rule of Summ's filter language
 */
function filterOf(compressed) {
  let text;
  try {
    text = lzString.decompressFromEncodedURIComponent(compressed);
  } catch {
    // lz-string throws on some text it never wrote, such as `y`
    text = null;
  }
  if (text === null || text === "")
    return { problem: "The link's filter does not decompress" };
  let filter;
  try {
    filter = JSON.parse(text);
  } catch {
    return { problem: `The link's filter is not JSON: ${text}` };
  }
  if (!isRule(filter))
    return { problem: `The link's filter is no rule of Summ's: ${text}` };
  return { filter };
}

/**
 * Whether a value is a rule of Summ's filter language: an object with a
 * `type` that is text.
 *
 * @param {*} value - The value
 * @returns {boolean} Whether it is
 */
export function isRule(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.type === "string"
  );
}

/**
 * Reads a link, all but the page it is to: its address and the query it
 * shows, or what is wrong with it.
 *
 * @param {string} link - The link
 * @returns {{url: URL, query: object}|{problem: string}} The link's
 *   address and its query (`decodeLink`); or the problem, when it is no
 *   link, holds no filter, or holds one, or a `count` or `page`, that is
 *   refused
 */
function readLink(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return { problem: `"${link}" is not a link` };
  }
  const compressed = url.searchParams.get("filter");
  if (compressed === null) return { problem: "The link holds no filter" };
  const read = filterOf(compressed);
  if (typeof read.problem === "string") return read;
  const query = { filter: read.filter };
  const sort = url.searchParams.get("sort");
  if (sort !== null) query.sort = sort;
  for (const setting of WHOLE_SETTINGS) {
    const value = url.searchParams.get(setting);
    if (value === null) continue;
    if (!WHOLE_ABOVE_0.test(value))
      return {
        problem: `The link's ${setting} is not a whole number above 0: ${value}`,
      };
    query[setting] = Number(value);
  }
  return { url, query };
}

/**
 * What is wrong with a link, of what can be told before the address of
 * Summ's transactions page is known: all but the page it is to.
 *
 * @param {string} link - The link
 * @returns {string|null} The problem, or `null` when there is none
 */
export function linkProblem(link) {
  const read = readLink(link);
  return typeof read.problem === "string" ? read.problem : null;
}

/**
 * Reads a link to Summ's transactions page into the query it shows.
 *
 * @param {string} link - The link
 * @param {string} transactionsPage - The address of Summ's transactions
 *   page
 * @returns {{filter: object, sort?: string, count?: number,
 *   page?: number}} Its filter, and the order of its rows, how many a page
 *   shows and which page, each when the link holds it
 * @throws {Error} When it is no link, holds no filter, holds one, or a
 *   `count` or `page`, that is refused (`linkProblem`), or is to another
 *   page
 */
export function decodeLink(link, transactionsPage) {
  const read = readLink(link);
  if (typeof read.problem === "string") throw new Error(read.problem);
  if (!isToPage(read.url, new URL(transactionsPage)))
    throw new Error(
      `The link is not to Summ's transactions page, ${transactionsPage}`,
    );
  return read.query;
}

/**
 * Writes the link to Summ's transactions page that shows a query.
 *
 * @param {object} query - The query
 * @param {object} query.filter - Its filter, a rule of Summ's filter
 *   language
 * @param {string} [query.sort] - The order of its rows
 * @param {number} [query.count] - How many rows a page shows
 * @param {number} [query.page] - Which page
 * @param {string} transactionsPage - The address of Summ's transactions
 *   page
 * @returns {string} The link, its settings in the order Summ's app writes
 *   them, by name
 */
export function encodeLink({ filter, sort, count, page }, transactionsPage) {
  const settings = new URLSearchParams();
  if (typeof count === "number") settings.set("count", String(count));
  settings.set(
    "filter",
    lzString.compressToEncodedURIComponent(JSON.stringify(filter)),
  );
  if (typeof page === "number") settings.set("page", String(page));
  if (typeof sort === "string") settings.set("sort", sort);
  const url = new URL(transactionsPage);
  url.search = settings.toString();
  return url.toString();
}

/**
 * The date rules of a filter, at any depth, in the order the filter
 * holds them.
 *
 * @param {object} filter - A rule of Summ's filter language
 * @returns {Array<{type: string, time: number}>} Each `after` and `before`
 *   rule, with its time in milliseconds since 1970
 */
export function datesOf(filter) {
  if (!isRule(filter)) return [];
  const own =
    (filter.type === "after" || filter.type === "before") &&
    Number.isFinite(filter.value)
      ? [{ type: filter.type, time: filter.value }]
      : [];
  const inner = [
    ...(Array.isArray(filter.rules) ? filter.rules : []),
    ...(isRule(filter.rule) ? [filter.rule] : []),
  ];
  return [...own, ...inner.flatMap((rule) => datesOf(rule))];
}

/**
 * The query of Summ's connector that saves a link's rows for the sweep:
 * its filter, its order and page size when the link gives them, and the
 * hidden rows included.
 *
 * @param {{filter: object, sort?: string, count?: number}} query - The
 *   link's query, as `decodeLink` reads it
 * @returns {object} The arguments of the connector's
 *   `query_summ_transactions`, but for the page, which the saving steps
 *   through
 */
export function connectorQueryOf({ filter, sort, count }) {
  return {
    filter,
    includeHidden: true,
    ...(typeof sort === "string" ? { sort } : {}),
    ...(typeof count === "number" ? { count } : {}),
  };
}
