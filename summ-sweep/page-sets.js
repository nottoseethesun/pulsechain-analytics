/**
 * The sets of saved pages of Summ's results that the page tool copies
 * for the Summ sweep: their files' names, the lock a run holds on a set
 * while it copies it, and the one reading of saved pages that the sweep
 * and the page tool share.
 * @module summ-sweep/page-sets
 *
 * What: `npm run summ-pages` copies a set of pages into the sweep's input
 * folder as `summ-results-<name>-page-<n>.txt` (`sweepPageFile`), and the
 * sweep reads them. While a run copies a set, it holds the set's lock, a
 * hidden empty file beside the copies, `.summ-results-<name>.<pid>.lock`,
 * named with the process id of the run (`lockPageSet`). A second run of
 * the set is refused while the first is alive. A run stopped before it
 * finished, or one whose copy failed after it had replaced some of the
 * set's copies, leaves its lock behind, since the set's copies may then
 * mix two sets. A later run of the set takes such a lock over only with
 * `--replace`, which replaces every copy, removing those past the set's
 * new last page (`pageSetCopies`), and it keeps the locks it took over
 * until its copy has gone through (`unlockPageSet`): a run that fails
 * having copied nothing leaves the set's locks as it found them
 * (`undoLockPageSet`). The sweep and the page tool read saved pages with
 * `readSavedPages`, which refuses the pages of a set that has a lock, and
 * pages replaced while it read them.
 *
 * How: a run makes its own lock with the exclusive flag, which fails
 * where the file is, before it looks at the set's other locks, so two
 * runs that start at once cannot both miss each other: at most one goes
 * on. A lock's process is alive when `process.kill(pid, 0)` finds it, as
 * LP Ranger's gate tells a test's temp folder from a dead run's. A lock
 * of this process found as a run starts is an earlier copy's, since a
 * copy runs through without yielding, and it guards that copy's set as a
 * stopped run's lock does. A process id another
 * program has taken since its run stopped makes the lock look alive for
 * as long as that program runs, so the refusal names the lock's file, for
 * the owner to remove. A lock's process id is digits alone, so the lock
 * of a set named like another set's name and a dot, such as `a.1` beside
 * `a`, is never taken for the other's. `readSavedPages` notes each file's
 * identity, its device and inode, reads the files, then looks for the
 * locks of their sets, and compares each file's identity with the one it
 * noted, since a copy puts each page in place as a new file and holds its
 * set's lock until every page is in place: pages that pass were one set
 * while they were read.
 *
 * Fit: `summ-pages/pages.js` names its copies and locks its set with
 * these, and `summ-sweep/command-line.js` and
 * `summ-pages/pages-command.js` read their pages with `readSavedPages`.
 */

import fs from "node:fs";
import path from "node:path";

/** A name of a set of pages, as each copy's file name holds it. */
const SET_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A copy's file name: the set's name and the page's number. */
const PAGE_FILE = /^summ-results-(.+)-page-([1-9]\d*)\.txt$/;

/** The process id in a lock's file name, between the set's name and `.lock`. */
const LOCK_PID = /^[1-9]\d*$/;

/**
 * Whether a text can name a set of pages in its copies' file names:
 * letters, digits, `.`, `-` and `_`, starting with a letter or a digit,
 * so the name holds no folder and no hidden file's leading dot.
 *
 * @param {string} name - The text
 * @returns {boolean} Whether it can
 */
export function isSetName(name) {
  return SET_NAME.test(name);
}

/**
 * The file name of a page's copy for the sweep.
 *
 * @param {string} name - The set's name
 * @param {number} page - The page's number
 * @returns {string} Such as `summ-results-<name>-page-3.txt`
 */
export function sweepPageFile(name, page) {
  return `summ-results-${name}-page-${page}.txt`;
}

/**
 * The set and the page a copy's file name names.
 *
 * @param {string} fileName - A file's name, without its folder
 * @returns {{name: string, page: number}|null} The set's name and the
 *   page's number, or `null` when the name is no copy's
 */
function copyOf(fileName) {
  const found = PAGE_FILE.exec(fileName);
  if (found === null || !isSetName(found[1])) return null;
  return { name: found[1], page: Number(found[2]) };
}

/**
 * The set a copy's file name names.
 *
 * @param {string} fileName - A file's name, without its folder
 * @returns {string|null} The set's name, or `null` when the name is no
 *   copy's
 */
export function pageSetOf(fileName) {
  const copy = copyOf(fileName);
  return copy === null ? null : copy.name;
}

/**
 * The copies of a set in a folder.
 *
 * @param {string} folder - The folder of the set's copies
 * @param {string} name - The set's name
 * @returns {Array<{file: string, page: number}>} Each copy's file and its
 *   page's number
 */
export function pageSetCopies(folder, name) {
  return fs
    .readdirSync(folder)
    .map((entry) => ({ entry, copy: copyOf(entry) }))
    .filter(({ copy }) => copy !== null && copy.name === name)
    .map(({ entry, copy }) => ({
      file: path.join(folder, entry),
      page: copy.page,
    }));
}

/**
 * Whether a process is running: one this process can signal, or one that
 * exists but belongs to another user.
 *
 * @param {number} pid - The process id
 * @returns {boolean} Whether it is
 */
export function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (thrown) {
    return thrown.code === "EPERM";
  }
}

/**
 * The locks a set has in a folder.
 *
 * @param {string} folder - The folder of the set's copies
 * @param {string} name - The set's name
 * @returns {Array<{file: string, pid: number}>} Each lock's file and the
 *   process id it names
 */
export function pageSetLocks(folder, name) {
  const before = `.summ-results-${name}.`;
  return fs
    .readdirSync(folder)
    .filter((entry) => entry.startsWith(before) && entry.endsWith(".lock"))
    .map((entry) => ({
      entry,
      pid: entry.slice(before.length, -".lock".length),
    }))
    .filter(({ pid }) => LOCK_PID.test(pid))
    .map(({ entry, pid }) => ({
      file: path.join(folder, entry),
      pid: Number(pid),
    }));
}

/**
 * Takes the lock of a set of copies in a folder for this run. The run
 * makes its own lock first, then looks at the set's other locks, so a
 * run already at work and one that starts at the same moment are both
 * found by the same look: of two runs that start at once, the later
 * looker finds the other's lock, and at most one goes on.
 *
 * @param {string} folder - The folder of the set's copies
 * @param {string} name - The set's name, which `isSetName` accepts
 * @param {boolean} replace - Whether the run replaces every copy, which
 *   lets it take over the lock of a run stopped before it finished
 * @returns {{file: string, made: boolean, stopped: string[]}} The run's
 *   lock: its file; whether this run made it, rather than finding it left
 *   by an earlier copy of this process; and the files of the stopped
 *   runs' locks it takes over, which stay until its copy goes through
 * @throws {Error} When another run that is alive holds the set's lock, or,
 *   without `replace`, a run stopped before it finished left one; the
 *   set's locks are then left as the run found them (`undoLockPageSet`)
 */
export function lockPageSet(folder, name, replace) {
  const file = path.join(folder, `.summ-results-${name}.${process.pid}.lock`);
  const made = !fs.existsSync(file);
  if (made) fs.writeFileSync(file, "", { flag: "wx", mode: 0o600 });
  const others = pageSetLocks(folder, name).filter(
    (other) => other.file !== file,
  );
  const live = others.find(({ pid }) => isRunning(pid));
  const lock = {
    file,
    made,
    stopped: others
      .filter(({ pid }) => !isRunning(pid))
      .map((other) => other.file),
  };
  const refusal =
    live !== undefined && live !== null
      ? `Another run, process ${live.pid}, is copying the set ${name} into ${folder}: wait for it to end. If no run of npm run summ-pages is at work, process ${live.pid} is another program that has since taken the process id of a run that stopped: remove ${live.file} by hand`
      : (!made || lock.stopped.length > 0) && !replace
        ? `A run that copied the set ${name} into ${folder} was stopped before it finished, so its copies may mix two sets: run again with --replace`
        : null;
  if (refusal !== null) {
    undoLockPageSet(lock);
    throw new Error(refusal);
  }
  return lock;
}

/**
 * Gives up a set's lock once its copy has gone through, with the locks of
 * the stopped runs it took over, since every copy of the set is now this
 * run's.
 *
 * @param {{file: string, stopped: string[]}} lock - The run's lock, as
 *   `lockPageSet` gave it
 */
export function unlockPageSet(lock) {
  for (const file of [...lock.stopped, lock.file])
    fs.rmSync(file, { force: true });
}

/**
 * Leaves a set's locks as a run found them, for a run that copied
 * nothing: the lock the run made is removed, and a stopped run's lock,
 * or one an earlier copy of this process left, stays, since the copies it
 * guards may still mix two sets.
 *
 * @param {{file: string, made: boolean}} lock - The run's lock, as
 *   `lockPageSet` gave it
 */
export function undoLockPageSet(lock) {
  if (lock.made) fs.rmSync(lock.file, { force: true });
}

/**
 * Whether two looks at files found one file: both there, on one device,
 * with one inode.
 *
 * @param {fs.Stats|undefined} one - A look, as `fs.statSync` gives it,
 *   `undefined` where no file was
 * @param {fs.Stats|undefined} other - The other look
 * @returns {boolean} Whether they did
 */
export function sameFile(one, other) {
  return (
    one instanceof fs.Stats &&
    other instanceof fs.Stats &&
    one.dev === other.dev &&
    one.ino === other.ino
  );
}

/**
 * Refuses saved pages one of which is a copy of a set that has a lock
 * beside it, held by a run that copies it, or left by one stopped before
 * it finished.
 *
 * @param {string[]} files - The saved pages
 * @throws {Error} When one is such a copy
 */
function refuseLockedSet(files) {
  for (const file of files) {
    const name = pageSetOf(path.basename(file));
    if (name === null) continue;
    const folder = path.dirname(file);
    const [lock] = pageSetLocks(folder, name);
    if (lock !== undefined && lock !== null)
      throw new Error(
        `The set ${name} in ${folder} is being copied by npm run summ-pages, or a copy of it was stopped before it finished (${path.basename(lock.file)}): wait for that run to end, or run it again with --replace`,
      );
  }
}

/**
 * Reads saved pages of Summ's results, the one reading of them that the
 * sweep and the page tool share, so that they hold one set as it stood
 * while they were read. It notes each file's identity, reads the files,
 * then refuses pages that are copies of a set with a lock, which a copy
 * holds until every page of it is in place, and pages that are no longer
 * the file it noted, since a copy puts each page in place as a new file.
 *
 * @param {string[]} files - The saved pages
 * @returns {Buffer[]} Each file's bytes, in the order given
 * @throws {Error} When a page is a copy of a set that is locked, or was
 *   replaced or removed while the pages were read
 */
export function readSavedPages(files) {
  const noted = files.map((file) => fs.statSync(file));
  const pages = files.map((file) => fs.readFileSync(file));
  refuseLockedSet(files);
  for (const [at, file] of files.entries())
    if (!sameFile(noted[at], fs.statSync(file, { throwIfNoEntry: false })))
      throw new Error(
        `${file} was replaced or removed while it was read, as a copy of its set by npm run summ-pages with --replace does: run again`,
      );
  return pages;
}
