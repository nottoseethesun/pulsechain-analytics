/**
 * The made-up sets of saved pages of Summ's results that the tests of the
 * page tool (`summ-pages/`) and of the sets' lock
 * (`summ-sweep/page-sets.js`) copy: their rows, files and bytes, a repo
 * top to copy them into, and the names and processes of the sets' locks.
 * @module test/helpers/summ-pages-case
 *
 * The pages are written by `summ-pages.js`; the wallets and hashes are
 * made up. Every folder is a temp folder of the tests' own, which
 * `summ-sweep-case.js` makes and removes.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { summPage } from "./summ-pages.js";
import { OTHER, WALLET, hashOf, tempFolder } from "./summ-sweep-case.js";

/** The hash Summ makes up for a row entered by hand. */
export const BY_HAND = "37adc78c-0000-4000-8000-000000000000-manual";

/**
 * The process id of a process that has ended: one started here and waited
 * for.
 *
 * @returns {number} The process id
 */
export function endedPid() {
  return spawnSync(process.execPath, ["-e", ""]).pid;
}

/**
 * The file name of a set's lock, held by a process.
 *
 * @param {string} name - The set's name
 * @param {number} pid - The process id
 * @returns {string} The lock's file name
 */
export function lockName(name, pid) {
  return `.summ-results-${name}.${pid}.lock`;
}

/**
 * One of Summ's rows, made up: an income of 1 TKN on the day after
 * 2026-01-01 that `n` counts to.
 *
 * @param {number} n - Its number, which makes its hash and its day
 * @param {object} [changes] - Fields that differ
 * @returns {object} The row, as `summPage` writes it
 */
export function row(n, changes = {}) {
  return {
    category: "income",
    hash: hashOf(n),
    date: new Date(Date.UTC(2026, 0, 1 + n)).toISOString(),
    from: { name: "Pool", address: OTHER },
    to: { name: "Wallet", address: WALLET },
    incoming: [{ amount: "1", symbol: "TKN" }],
    outgoing: [],
    ...changes,
  };
}

/**
 * The three pages of a query of five rows, two to a page: an income; a
 * trade and the same transaction's ignored leg, as Summ tags it, whose
 * categories come in the reverse of their alphabetical order; a row
 * entered by hand, the latest; and, on the last page, the earliest row,
 * an income.
 *
 * @returns {string[]} The pages' texts, in page order
 */
export function threePages() {
  const rows = [
    row(1),
    row(2, { category: "trade" }),
    row(2, { category: "ignoreOut", tags: ["IGNORED"] }),
    row(3, { hash: BY_HAND }),
    row(4, { date: "2025-12-31T00:00:00.000Z" }),
  ];
  return [1, 2, 3].map((page) =>
    summPage({
      page,
      pages: 3,
      rows: rows.slice((page - 1) * 2, page * 2),
      total: 5,
    }),
  );
}

/**
 * Writes texts to files in a temp folder of their own, readable by
 * anyone, as a file Claude Code saves may be.
 *
 * @param {string[]} texts - The files' texts
 * @returns {string[]} The files, in the order of the texts
 */
export function savedFiles(texts) {
  const folder = tempFolder("summ-pages-saved-");
  return texts.map((text, at) => {
    const file = path.join(folder, `saved-${at}.txt`);
    fs.writeFileSync(file, text, { mode: 0o644 });
    return file;
  });
}

/**
 * The bytes of pages, as the page tool's command line reads them from
 * their files and hands them to the copy (`prepareForSweep`).
 *
 * @param {string[]} texts - The pages' texts
 * @returns {Buffer[]} Their bytes, in the order of the texts
 */
export function bytesOf(texts) {
  return texts.map((text) => Buffer.from(text, "utf8"));
}

/**
 * A repo top in a temp folder, with the Summ sweep's input folder.
 *
 * @returns {string} The repo top
 */
export function repoTop() {
  const top = tempFolder("summ-pages-top-");
  fs.mkdirSync(path.join(top, "summ-sweep", "input"), { recursive: true });
  return top;
}
