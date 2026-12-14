/**
 * Tests for the sets of saved pages that the page tool copies for the
 * Summ sweep (`summ-sweep/page-sets.js`), through the copy itself where
 * they are used (`prepareForSweep`, `summ-pages/pages.js`): a copy's file
 * name read back, a process taken for running or stopped, the set's lock
 * while a run copies it, its takeover, the copies a run with `--replace`
 * removes, the folders stopped runs left, and the reading of saved pages
 * that the sweep and the page tool share, which refuses a locked set and
 * a page replaced while it is read (`readSavedPages`).
 * @module test/summ-page-sets.test
 *
 * The sets are `helpers/summ-pages-case.js`'s; each test writes in temp
 * folders of its own. A running process is this test's parent, and a
 * stopped one a process started and waited for. A test of what happens
 * while pages are read stands `fs.readFileSync` in with one that does it
 * as it reads a page, for that test alone.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isRunning,
  pageSetOf,
  readSavedPages,
  sweepPageFile,
} from "../summ-sweep/page-sets.js";
import {
  prepareForSweep,
  removeStoppedRunFolders,
  stageFolderStart,
} from "../summ-pages/pages.js";
import { summPage } from "./helpers/summ-pages.js";
import {
  bytesOf,
  endedPid,
  lockName,
  repoTop,
  row,
  threePages,
} from "./helpers/summ-pages-case.js";
import { removeTempFolders, tempFolder } from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

describe("a set's names, its lock and the folders of stopped runs", () => {
  it("reads the set back from a copy's file name, and from no other name", () => {
    assert.equal(pageSetOf(sweepPageFile("a.set_2026", 3)), "a.set_2026");
    for (const name of [
      "summ-results-a-set-page-0.txt",
      "summ-results-.a-page-1.txt",
      "summ-results-a-set-page-1.json",
      "page-1.txt",
    ])
      assert.equal(pageSetOf(name), null, name);
  });

  it("takes a process for running when it can signal it or when it belongs to another user, and an ended one for stopped", () => {
    assert.equal(isRunning(process.pid), true);
    assert.equal(isRunning(1), true);
    assert.equal(isRunning(endedPid()), false);
  });

  it("refuses to copy a set that another live run is copying, writing nothing and leaving that run's lock", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const theirs = lockName("a-set", process.ppid);
    fs.writeFileSync(path.join(folder, theirs), "");

    assert.throws(
      () =>
        prepareForSweep({
          pages: bytesOf(threePages()),
          name: "a-set",
          folder,
          replace: true,
        }),
      (thrown) =>
        thrown.message ===
        `Another run, process ${process.ppid}, is copying the set a-set into ${folder}: wait for it to end. If no run of npm run summ-pages is at work, process ${process.ppid} is another program that has since taken the process id of a run that stopped: remove ${path.join(folder, theirs)} by hand`,
    );
    assert.deepEqual(fs.readdirSync(folder), [theirs]);
  });

  it("takes a lock of a set whose name is another's and a dot for no lock of the other, and leaves it alone", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const theirs = lockName("a.1", process.ppid);
    fs.writeFileSync(path.join(folder, theirs), "");

    prepareForSweep({
      pages: bytesOf(threePages()),
      name: "a",
      folder,
      replace: true,
    });

    assert.deepEqual(fs.readdirSync(folder).sort(), [
      theirs,
      ...[1, 2, 3].map((page) => sweepPageFile("a", page)),
    ]);
  });

  it("removes, with --replace, the set's copies past its new last page, which an earlier copy of more pages left", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const other = sweepPageFile("other-set", 3);
    fs.writeFileSync(path.join(folder, other), "another set's page");
    prepareForSweep({
      pages: bytesOf(threePages()),
      name: "a-set",
      folder,
      replace: false,
    });
    const twoPages = [1, 2].map((page) =>
      summPage({ page, pages: 2, rows: [row(page)], total: 2 }),
    );

    prepareForSweep({
      pages: bytesOf(twoPages),
      name: "a-set",
      folder,
      replace: true,
    });

    assert.deepEqual(fs.readdirSync(folder).sort(), [
      ...[1, 2].map((page) => sweepPageFile("a-set", page)),
      other,
    ]);
  });

  it("refuses, without --replace, a set a stopped run left locked, and takes that lock over with --replace, leaving none once it has copied", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const stale = lockName("a-set", endedPid());
    fs.writeFileSync(path.join(folder, stale), "");
    const set = { pages: bytesOf(threePages()), name: "a-set", folder };

    assert.throws(
      () => prepareForSweep({ ...set, replace: false }),
      /was stopped before it finished, so its copies may mix two sets: run again with --replace/,
    );
    assert.deepEqual(fs.readdirSync(folder), [stale]);

    prepareForSweep({ ...set, replace: true });

    assert.deepEqual(
      fs.readdirSync(folder).sort(),
      [1, 2, 3].map((page) => sweepPageFile("a-set", page)),
    );
  });

  it("keeps the set's lock when a copy with --replace fails after replacing some copies, so the sweep refuses the set, until a later run with --replace goes through", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const set = { pages: bytesOf(threePages()), name: "a-set", folder };
    const blocker = path.join(folder, sweepPageFile("a-set", 2));
    const first = path.join(folder, sweepPageFile("a-set", 1));
    fs.mkdirSync(blocker);

    assert.throws(
      () => prepareForSweep({ ...set, replace: true }),
      /some of the set's copies were replaced before it, so they may now mix two sets, and the set stays locked until a run of it with --replace goes through/,
    );
    assert.ok(fs.existsSync(path.join(folder, lockName("a-set", process.pid))));
    assert.throws(
      () => readSavedPages([first]),
      /The set a-set in .* is being copied/,
    );
    assert.throws(
      () => prepareForSweep({ ...set, replace: false }),
      /was stopped before it finished/,
    );

    fs.rmdirSync(blocker);
    prepareForSweep({ ...set, replace: true });

    assert.deepEqual(readSavedPages([first]), [set.pages[0]]);
    assert.deepEqual(
      fs.readdirSync(folder).sort(),
      [1, 2, 3].map((page) => sweepPageFile("a-set", page)),
    );
  });

  it("keeps a stopped run's lock when a copy with --replace that takes it over fails having copied nothing, so the sweep still refuses the set, and gives it up once a copy goes through", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const set = { pages: bytesOf(threePages()), name: "a-set", folder };
    prepareForSweep({ ...set, replace: false });
    const stale = lockName("a-set", endedPid());
    fs.writeFileSync(path.join(folder, stale), "");
    const first = path.join(folder, sweepPageFile("a-set", 1));
    const second = path.join(folder, sweepPageFile("a-set", 2));
    fs.rmSync(first);
    fs.mkdirSync(first);

    assert.throws(() => prepareForSweep({ ...set, replace: true }), {
      code: "EISDIR",
    });
    assert.deepEqual(
      fs.readdirSync(folder).filter((entry) => entry.endsWith(".lock")),
      [stale],
    );
    assert.throws(
      () => readSavedPages([second]),
      /The set a-set in .* is being copied/,
    );

    fs.rmdirSync(first);
    prepareForSweep({ ...set, replace: true });

    assert.deepEqual(
      fs.readdirSync(folder).sort(),
      [1, 2, 3].map((page) => sweepPageFile("a-set", page)),
    );
  });

  it("keeps the lock an earlier copy of this process left, when a copy with --replace fails having copied nothing", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const set = { pages: bytesOf(threePages()), name: "a-set", folder };
    const first = path.join(folder, sweepPageFile("a-set", 1));
    const second = path.join(folder, sweepPageFile("a-set", 2));
    fs.mkdirSync(second);
    assert.throws(
      () => prepareForSweep({ ...set, replace: true }),
      /may now mix two sets/,
    );
    fs.rmSync(first);
    fs.mkdirSync(first);

    assert.throws(() => prepareForSweep({ ...set, replace: true }), {
      code: "EISDIR",
    });

    assert.ok(fs.existsSync(path.join(folder, lockName("a-set", process.pid))));
  });

  it("removes the folders that stopped runs left as it copies, and leaves a running process's, and anything else", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const stopped = path.basename(
      fs.mkdtempSync(path.join(folder, stageFolderStart(endedPid()))),
    );
    const running = path.basename(
      fs.mkdtempSync(path.join(folder, stageFolderStart(process.ppid))),
    );
    const unlike = ".summ-pages-notes";
    fs.writeFileSync(path.join(folder, stopped, "copy.txt"), "a copy");
    fs.mkdirSync(path.join(folder, unlike));

    prepareForSweep({
      pages: bytesOf(threePages()),
      name: "a-set",
      folder,
      replace: false,
    });

    assert.deepEqual(fs.readdirSync(folder).sort(), [
      running,
      unlike,
      ...[1, 2, 3].map((page) => sweepPageFile("a-set", page)),
    ]);
  });

  it("removes the stopped runs' folders on its own too", () => {
    const folder = tempFolder("summ-pages-stopped-");
    fs.mkdtempSync(path.join(folder, stageFolderStart(endedPid())));

    removeStoppedRunFolders(folder);

    assert.deepEqual(fs.readdirSync(folder), []);
  });
});

describe("readSavedPages", () => {
  /**
   * Writes texts to files in a temp folder, named as copies of a set.
   *
   * @param {string[]} texts - The files' texts, page by page
   * @returns {string[]} The files, in the order of the texts
   */
  function copiesOf(texts) {
    const folder = tempFolder("summ-pages-read-");
    return texts.map((text, at) => {
      const file = path.join(folder, sweepPageFile("a-set", at + 1));
      fs.writeFileSync(file, text);
      return file;
    });
  }

  it("reads each file's bytes, in the order given, of files that are no copies, and of copies of a set with no lock", () => {
    const [copy] = copiesOf(["page one"]);
    const folder = path.dirname(copy);
    const plain = path.join(folder, "page-1.txt");
    fs.writeFileSync(plain, "a saved page");
    fs.writeFileSync(path.join(folder, lockName("other", process.ppid)), "");

    assert.deepEqual(readSavedPages([plain, copy]), [
      Buffer.from("a saved page"),
      Buffer.from("page one"),
    ]);
  });

  it("refuses pages one of which was replaced while it read them, as a copy of their set with --replace replaces each, naming it", (t) => {
    const [first, second] = copiesOf(["page one", "page two"]);
    const read = fs.readFileSync;
    t.mock.method(fs, "readFileSync", (file, ...rest) => {
      const bytes = read(file, ...rest);
      if (file === first) {
        fs.writeFileSync(`${first}.staged`, "a new page one");
        fs.renameSync(`${first}.staged`, first);
      }
      return bytes;
    });

    assert.throws(
      () => readSavedPages([first, second]),
      (thrown) =>
        thrown.message ===
        `${first} was replaced or removed while it was read, as a copy of its set by npm run summ-pages with --replace does: run again`,
    );
  });

  it("refuses pages of a set whose copy began while it read them, by the lock it finds after", (t) => {
    const [first, second] = copiesOf(["page one", "page two"]);
    const lock = lockName("a-set", process.ppid);
    const read = fs.readFileSync;
    t.mock.method(fs, "readFileSync", (file, ...rest) => {
      if (file === first)
        fs.writeFileSync(path.join(path.dirname(first), lock), "");
      return read(file, ...rest);
    });

    assert.throws(
      () => readSavedPages([first, second]),
      (thrown) =>
        thrown.message ===
        `The set a-set in ${path.dirname(first)} is being copied by npm run summ-pages, or a copy of it was stopped before it finished (${lock}): wait for that run to end, or run it again with --replace`,
    );
  });
});
