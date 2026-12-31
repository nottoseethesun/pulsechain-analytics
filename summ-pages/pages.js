/**
 * The saved pages of Summ's results: checked, summed up, and copied for
 * the Summ sweep, for `npm run summ-pages`.
 * @module summ-pages/pages
 *
 * What: Claude saves each page of the answer of Summ's connector to a
 * query of a wallet's transactions as a file, as the owner's skill for
 * missing transactions says (its Procedure MT-B), and the Summ sweep reads
 * those files. Three jobs on a set of them, each a function of its own:
 * the check that the set is whole (`checkPages`), the summary of its rows
 * (`summaryOf`), and the copy of its files into the sweep's input folder,
 * each named for the set and its page (`prepareForSweep`).
 *
 * How: the check is the sweep's own reading, `parseSummResults`
 * (`summ-sweep/summ-results.js`), which refuses a set with a page
 * missing, given twice or past the last, a page holding fewer or more
 * rows than its first line says, pages that disagree on their count of
 * pages or on Summ's total, and rows that do not add up to that total.
 * The summary counts the rows, the transactions by their hashes, the rows
 * entered by hand, whose hash Summ makes up and ends in `-manual`, each
 * tag Summ writes after a row's category, such as `[IGNORED]`, and each
 * category, and gives the earliest and latest of the rows' times. The
 * copy takes the pages' bytes as the command line read them, once, for
 * every job, of a set the check passed, and writes them unchanged, as
 * `summ-results-<name>-page-<n>.txt`, readable and writable by its owner
 * alone (mode 600), since the pages hold the owner's books. It writes
 * every copy whole into a folder of its run's own, then puts each in
 * place in one step, so the sweep, or another run, never meets a copy
 * half written; a run whose copy cannot go in place without `replace`,
 * as when the set's copy is already there, takes back the copies it put
 * in place that are still its own, so it leaves no part of its set and
 * removes no other run's. The run holds the set's lock while it copies
 * (`summ-sweep/page-sets.js`), and keeps it, for its process's end to
 * leave behind, when a copy with `replace` fails after replacing some of
 * the set's copies, since they may then mix two sets; a run that fails
 * having copied nothing leaves the set's locks as it found them. A copy
 * with `replace` that goes through removes the set's copies past its
 * last page, which an earlier copy of the set with more pages left. The
 * folder of a run's own is named with its process id, and each run first
 * removes those of runs no longer alive, which a run stopped outright
 * leaves.
 *
 * Fit: `summ-pages/pages-command.js` reads the pages
 * (`readSavedPages`, `summ-sweep/page-sets.js`) and runs these jobs for
 * the command line.
 */

import fs from "node:fs";
import path from "node:path";
import {
  isRunning,
  lockPageSet,
  pageSetCopies,
  sameFile,
  sweepPageFile,
  undoLockPageSet,
  unlockPageSet,
} from "../summ-sweep/page-sets.js";
import {
  enteredByHand,
  pageCountsOf,
  parseSummResults,
} from "../summ-sweep/summ-results.js";

/** A tag Summ writes after a row's category, such as `[IGNORED]`. */
const TAG = /\[([A-Z_]+)\]/g;

/** The start of the name of a run's own folder, before its process id. */
const STAGE_PREFIX = ".summ-pages-";

/** A process id, as a run's own folder's name holds it. */
const STAGE_PID = /^[1-9]\d*$/;

/** The six letters and digits `mkdtemp` ends a run's own folder's name with. */
const STAGE_RANDOM = /^[A-Za-z0-9]{6}$/;

/**
 * The start of the name of a run's own folder, before the six letters
 * and digits `mkdtemp` adds: the prefix, then the run's process id.
 *
 * @param {number} pid - The run's process id
 * @returns {string} Such as `.summ-pages-4242-`
 */
export function stageFolderStart(pid) {
  return `${STAGE_PREFIX}${pid}-`;
}

/**
 * The process id the name of a run's own folder holds.
 *
 * @param {string} entry - A name in the folder of the copies
 * @returns {number|null} The process id, or `null` when the name is no
 *   run's own folder's (`stageFolderStart`, then six letters and digits)
 */
function stagePidOf(entry) {
  if (!entry.startsWith(STAGE_PREFIX)) return null;
  const parts = entry.slice(STAGE_PREFIX.length).split("-");
  return parts.length === 2 &&
    STAGE_PID.test(parts[0]) &&
    STAGE_RANDOM.test(parts[1])
    ? Number(parts[0])
    : null;
}

/**
 * Checks that a set of saved pages is whole, and reads its rows.
 *
 * @param {string[]} savedPages - The text of each saved file, in any order
 * @returns {object[]} Summ's rows, page by page in order
 *   (`parseSummResults`)
 * @throws {Error} When the set is refused, as `parseSummResults` says
 */
export function checkPages(savedPages) {
  return parseSummResults(savedPages);
}

/**
 * Counts each value, most first, and in the order of their text among
 * equal counts.
 *
 * @param {string[]} values - The values
 * @returns {Array<[string, number]>} Each value with its count
 */
function countsOf(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort(([valueA, countA], [valueB, countB]) =>
    countA !== countB ? countB - countA : valueA.localeCompare(valueB),
  );
}

/**
 * The summary of the rows of a whole set of pages.
 *
 * @param {object[]} rows - Summ's rows, as `checkPages` gives them
 * @returns {{rows: number, onChain: number, transactions: number,
 *   byHand: number, earliest: number|null, latest: number|null,
 *   tags: Array<[string, number]>, categories: Array<[string, number]>}}
 *   How many rows there are, how many hold a transaction's hash and how
 *   many transactions those belong to, and how many rows were entered by
 *   hand (`enteredByHand`, as the sweep tells them); the earliest and
 *   latest of the rows' times, in seconds since 1970, `null` for a set with
 *   none, whatever order the pages give the rows in; and the count of each
 *   tag after a row's category and of each category, most first
 */
export function summaryOf(rows) {
  const onChain = rows.filter(
    (row) => typeof row.hash === "string" && !enteredByHand(row),
  );
  const times = rows
    .map((row) => row.timestamp)
    .filter((time) => Number.isFinite(time));
  return {
    rows: rows.length,
    onChain: onChain.length,
    transactions: new Set(onChain.map((row) => row.hash)).size,
    byHand: rows.filter((row) => enteredByHand(row)).length,
    earliest: times.length > 0 ? times.reduce((a, b) => Math.min(a, b)) : null,
    latest: times.length > 0 ? times.reduce((a, b) => Math.max(a, b)) : null,
    tags: countsOf(
      rows.flatMap((row) =>
        [...row.heading.matchAll(TAG)].map((found) => found[1]),
      ),
    ),
    categories: countsOf(
      rows
        .map((row) => row.category)
        .filter((category) => typeof category === "string"),
    ),
  };
}

/**
 * Removes the folders of this tool's runs that are no longer alive, as a
 * run stopped outright leaves its own: each is named with its run's
 * process id (`stagePidOf`), and a folder whose process is running, this
 * run's among them, is left alone.
 *
 * @param {string} folder - The folder of the copies
 */
export function removeStoppedRunFolders(folder) {
  for (const entry of fs.readdirSync(folder)) {
    const pid = stagePidOf(entry);
    if (pid !== null && !isRunning(pid))
      fs.rmSync(path.join(folder, entry), { recursive: true, force: true });
  }
}

/**
 * Removes a set's copies past its last page, which an earlier copy of the
 * set with more pages left, so the folder holds the set's pages alone.
 *
 * @param {string} folder - The folder of the copies
 * @param {string} name - The set's name
 * @param {number} lastPage - The number of the set's last page
 */
function removeCopiesPast(folder, name, lastPage) {
  for (const { file, page } of pageSetCopies(folder, name))
    if (page > lastPage) fs.rmSync(file, { force: true });
}

/**
 * Takes back the copies a run put in place by hard links: each is removed
 * only while it is still the run's own file, the one staged for it, so a
 * copy another run has put in its place since then is left alone.
 *
 * @param {Array<{to: string, staged: string}>} placed - Each copy put in
 *   place, with the staged file it is a hard link to
 */
export function takeBackCopies(placed) {
  for (const { to, staged } of placed)
    if (
      sameFile(
        fs.statSync(to, { throwIfNoEntry: false }),
        fs.statSync(staged, { throwIfNoEntry: false }),
      )
    )
      fs.rmSync(to);
}

/**
 * Puts each staged copy in place, whole, in the order given: without
 * `replace` by a hard link, which fails where a file already is, and
 * with it by a rename, which replaces the file in one step. When a copy
 * cannot go in place without `replace`, the copies this run put in place
 * before it are taken back (`takeBackCopies`), so the run leaves no part
 * of its set.
 *
 * @param {Array<{to: string}>} copies - The copies, in page order
 * @param {string} stage - The folder their staged files are in, each
 *   under its copy's file name
 * @param {boolean} replace - Whether to write over a copy already there
 * @returns {{error: Error, mixed: boolean}|undefined} Nothing when every
 *   copy is in place; else why one is not, a copy already there, without
 *   `replace`, among them, and whether some of the set's copies were
 *   replaced before it, so that they may now mix two sets
 */
function placeCopies(copies, stage, replace) {
  const placed = [];
  for (const { to } of copies) {
    const staged = path.join(stage, path.basename(to));
    try {
      if (replace) fs.renameSync(staged, to);
      else fs.linkSync(staged, to);
    } catch (thrown) {
      if (!replace) takeBackCopies(placed);
      return {
        error:
          thrown.code === "EEXIST"
            ? new Error(
                `${to} is already there: pass --replace to write over it`,
                { cause: thrown },
              )
            : thrown,
        mixed: replace && placed.length > 0,
      };
    }
    placed.push({ to, staged });
  }
  return undefined;
}

/**
 * Writes each copy whole into a folder of this run's own, named with its
 * process id, inside the folder of the copies, on the same file system,
 * then puts the copies in place (`placeCopies`), so a copy appears whole
 * or not at all. The run's folder is removed as the run ends, however the
 * copy went, but for a run stopped outright (Ctrl+C, kill), which runs no
 * more of its code, and whose folder a later run removes
 * (`removeStoppedRunFolders`).
 *
 * @param {Array<{content: Buffer, to: string}>} copies - The copies, in
 *   page order
 * @param {string} folder - The folder of the copies
 * @param {boolean} replace - Whether to write over a copy already there
 * @returns {{error: Error, mixed: boolean}|undefined} Nothing when every
 *   copy is in place; else why one is not, and whether the set's copies
 *   may now mix two sets
 */
function copyThrough(copies, folder, replace) {
  let stage;
  try {
    stage = fs.mkdtempSync(path.join(folder, stageFolderStart(process.pid)));
    for (const { content, to } of copies)
      fs.writeFileSync(path.join(stage, path.basename(to)), content, {
        mode: 0o600,
      });
    return placeCopies(copies, stage, replace);
  } catch (thrown) {
    return { error: thrown, mixed: false };
  } finally {
    if (typeof stage === "string")
      fs.rmSync(stage, { recursive: true, force: true });
  }
}

/**
 * Copies a whole set of saved pages into a folder for the sweep, each
 * page's bytes unchanged, named for the set and its page, and readable
 * and writable by its owner alone.
 *
 * @param {object} set - The set
 * @param {Buffer[]} set.pages - Each saved page's bytes, in any order, as
 *   `readSavedPages` read them, of a set `checkPages` passed
 * @param {string} set.name - The set's name, which `isSetName` accepts
 * @param {string} set.folder - The folder to copy them into
 * @param {boolean} set.replace - Whether to write over a copy already
 *   there, and to remove the set's copies past its last page
 * @returns {string[]} The copies written, in the order of their pages
 * @throws {Error} When the folder is no folder, another run that is alive
 *   holds the set's lock or, without `replace`, a run stopped before it
 *   finished left one (`lockPageSet`), or a copy cannot go in place before
 *   any of the set's copies was replaced, as when one is already there
 *   without `replace`; no copy of the run's is then left in the folder,
 *   and the set's locks are as the run found them. Also when a copy fails,
 *   with `replace`, after some of the set's copies were replaced: the
 *   set's lock then stays, for a run of the set with `replace` to take
 *   over
 */
export function prepareForSweep({ pages, name, folder, replace }) {
  if (fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true)
    throw new Error(`${folder} is no folder to copy the pages into`);
  const copies = pages
    .map((content) => {
      const { page } = pageCountsOf(content.toString("utf8"));
      return {
        page,
        content,
        to: path.join(folder, sweepPageFile(name, page)),
      };
    })
    .sort((a, b) => a.page - b.page);
  removeStoppedRunFolders(folder);
  const lock = lockPageSet(folder, name, replace === true);
  const failure = copyThrough(copies, folder, replace === true);
  if (failure === undefined || failure === null) {
    if (replace === true)
      removeCopiesPast(folder, name, copies[copies.length - 1].page);
    unlockPageSet(lock);
    return copies.map(({ to }) => to);
  }
  if (!failure.mixed) {
    undoLockPageSet(lock);
    throw failure.error;
  }
  throw new Error(
    `${failure.error.message}: some of the set's copies were replaced before it, so they may now mix two sets, and the set stays locked until a run of it with --replace goes through`,
    { cause: failure.error },
  );
}
