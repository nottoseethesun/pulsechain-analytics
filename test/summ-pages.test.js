/**
 * Tests for the tool for the saved pages of Summ's results,
 * `summ-pages/`: its three jobs (`pages.js`), its command line
 * (`pages-command.js`), and the counts of a page's first line that
 * `summ-sweep/summ-results.js` reads for it (`pageCountsOf`).
 * @module test/summ-pages.test
 *
 * Summ's pages are written by `helpers/summ-pages.js`, and the sets of
 * them are `helpers/summ-pages-case.js`'s; the wallets and hashes are made
 * up. Each test writes its files in temp folders of its own; a test of
 * what is read when stands `fs.readFileSync` in with one that changes a
 * file after reading it, for that test alone.
 * `summ-page-sets.test.js` tests the sets' lock, the folders stopped
 * runs leave, and the reading of saved pages.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pageCountsOf } from "../summ-sweep/summ-results.js";
import { isSetName, sweepPageFile } from "../summ-sweep/page-sets.js";
import {
  checkPages,
  prepareForSweep,
  summaryOf,
  takeBackCopies,
} from "../summ-pages/pages.js";
import { runSummPages } from "../summ-pages/pages-command.js";
import { summPage } from "./helpers/summ-pages.js";
import {
  bytesOf,
  endedPid,
  lockName,
  repoTop,
  row,
  savedFiles,
  threePages,
} from "./helpers/summ-pages-case.js";
import { removeTempFolders, tempFolder } from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/**
 * The files in a repo top's input folder.
 *
 * @param {string} top - The repo top
 * @returns {string[]} Their names, in order
 */
function inputFiles(top) {
  return fs.readdirSync(path.join(top, "summ-sweep", "input")).sort();
}

/**
 * Runs the command line on a repo top.
 *
 * @param {string[]} args - The command line's arguments
 * @param {string} [top] - The repo top: a new one, unless a test gives one
 * @returns {{code: number, out: string, err: string}} What it returned
 *   and printed
 */
function run(args, top = repoTop()) {
  const output = { out: "", err: "" };
  const code = runSummPages(["node", "bin/end-user/summ-pages.js", ...args], {
    repoTop: top,
    stdout: { write: (text) => (output.out += text) },
    stderr: { write: (text) => (output.err += text) },
  });
  return { code, ...output };
}

describe("pageCountsOf", () => {
  it("reads a page's number, its count of pages, the rows it returned and Summ's total, from its text or from the connector's json", () => {
    const [, second] = threePages();
    const counts = { page: 2, pages: 3, returned: 2, total: 5 };

    assert.deepEqual(pageCountsOf(second), counts);
    assert.deepEqual(
      pageCountsOf(JSON.stringify([{ type: "text", text: second }])),
      counts,
    );
  });

  it("refuses a file that is no page of Summ's transactions", () => {
    assert.throws(
      () => pageCountsOf("# Accounts\n"),
      /not a page of Summ's transactions/,
    );
  });
});

describe("summaryOf", () => {
  it("counts the rows, the transactions on the chain by their hashes, the rows entered by hand, each tag and each category, most first and equal counts by name, and gives the earliest and latest of the rows' times, in whatever order the pages give them", () => {
    assert.deepEqual(summaryOf(checkPages(threePages())), {
      rows: 5,
      onChain: 4,
      transactions: 3,
      byHand: 1,
      earliest: Date.UTC(2025, 11, 31) / 1000,
      latest: Date.UTC(2026, 0, 4) / 1000,
      tags: [["IGNORED", 1]],
      categories: [
        ["income", 3],
        ["ignoreOut", 1],
        ["trade", 1],
      ],
    });
  });

  it("gives no times, and no tags or categories, for a set with no rows", () => {
    const rows = checkPages([summPage({ page: 1, pages: 1, rows: [] })]);

    assert.deepEqual(rows, []);
    assert.deepEqual(summaryOf(rows), {
      rows: 0,
      onChain: 0,
      transactions: 0,
      byHand: 0,
      earliest: null,
      latest: null,
      tags: [],
      categories: [],
    });
  });
});

describe("isSetName", () => {
  it("takes letters, digits, '.', '-' and '_', starting with a letter or a digit", () => {
    assert.equal(isSetName("my_wallet-2026.03"), true);
    for (const name of ["", ".hidden", "-x", "a/b", "../x", "a b", "a\\b"])
      assert.equal(isSetName(name), false, name);
  });
});

describe("prepareForSweep", () => {
  it("copies each page's bytes unchanged, named for the set and its page, readable and writable by its owner alone, in the order of their pages", () => {
    const pages = threePages();
    const folder = path.join(repoTop(), "summ-sweep", "input");

    const copies = prepareForSweep({
      pages: bytesOf([pages[2], pages[0], pages[1]]),
      name: "a-set",
      folder,
      replace: false,
    });

    assert.deepEqual(
      copies,
      [1, 2, 3].map((page) => path.join(folder, sweepPageFile("a-set", page))),
    );
    copies.forEach((copy, at) => {
      assert.equal(fs.readFileSync(copy, "utf8"), pages[at]);
      assert.equal(fs.statSync(copy).mode & 0o777, 0o600);
    });
  });

  it("writes no copy while one of the set's is already there, and writes over it, readable by its owner alone, with replace", () => {
    const pages = bytesOf(threePages());
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const second = path.join(folder, sweepPageFile("a-set", 2));
    fs.writeFileSync(second, "an earlier copy", { mode: 0o644 });

    assert.throws(
      () => prepareForSweep({ pages, name: "a-set", folder, replace: false }),
      /summ-results-a-set-page-2\.txt is already there: pass --replace to write over it/,
    );
    assert.deepEqual(fs.readdirSync(folder), [path.basename(second)]);

    prepareForSweep({ pages, name: "a-set", folder, replace: true });

    assert.equal(fs.readFileSync(second, "utf8"), threePages()[1]);
    assert.equal(fs.statSync(second).mode & 0o777, 0o600);
    assert.equal(fs.readdirSync(folder).length, 3);
  });

  it("takes back a copy it put in place only while it is still the run's own file, leaving one another run has put there since, and one already gone", () => {
    const folder = tempFolder("summ-pages-take-back-");
    const staged = path.join(folder, "staged.txt");
    const own = path.join(folder, "own.txt");
    const others = path.join(folder, "others.txt");
    fs.writeFileSync(staged, "this run's copy");
    fs.linkSync(staged, own);
    fs.writeFileSync(others, "another run's copy");

    takeBackCopies([
      { to: own, staged },
      { to: others, staged },
      { to: path.join(folder, "gone.txt"), staged },
    ]);

    assert.deepEqual(fs.readdirSync(folder).sort(), [
      "others.txt",
      "staged.txt",
    ]);
    assert.equal(fs.readFileSync(others, "utf8"), "another run's copy");
  });

  it("stops on a copy that cannot go in place for another reason, as when a folder has its name, with the file system's error, leaving no folder of its own", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");
    const inTheWay = sweepPageFile("a-set", 1);
    fs.mkdirSync(path.join(folder, inTheWay));

    assert.throws(
      () =>
        prepareForSweep({
          pages: bytesOf(threePages()),
          name: "a-set",
          folder,
          replace: true,
        }),
      { code: "EISDIR" },
    );
    assert.deepEqual(fs.readdirSync(folder), [inTheWay]);
  });

  it("writes nothing for a folder that is not there", () => {
    const folder = path.join(repoTop(), "summ-sweep", "input");

    assert.throws(
      () =>
        prepareForSweep({
          pages: bytesOf(threePages()),
          name: "a-set",
          folder: path.join(folder, "not-there"),
          replace: false,
        }),
      /not-there is no folder to copy the pages into/,
    );
    assert.deepEqual(fs.readdirSync(folder), []);
  });
});

describe("the command line of summ-pages", () => {
  it("gives its help, with its jobs, examples and exit codes", () => {
    const help = run(["--help"]);

    assert.equal(help.code, 0);
    assert.match(help.out, /Usage: summ-pages \[options\] <files\.\.\.>/);
    assert.match(help.out, /--prepare-for-sweep/);
    assert.match(help.out, /Examples:/);
    assert.match(
      help.out,
      /Exit codes: 0 when every job asked for was done; 1 when one was not\./,
    );
  });

  it("checks that a set is whole, and says so", () => {
    const top = repoTop();
    const checked = run(["--check", ...savedFiles(threePages())], top);

    assert.equal(checked.code, 0);
    assert.equal(
      checked.out,
      "The 3 pages are whole: each is here once, every one says Summ holds 5 rows, and together they hold all 5.\n",
    );
    assert.deepEqual(inputFiles(top), []);
  });

  it("sums up a set's rows", () => {
    const summed = run(["--summarize", ...savedFiles(threePages())]);

    assert.equal(summed.code, 0);
    assert.equal(
      summed.out,
      [
        "5 rows: 4 of 3 transactions on the chain, and 1 entered by hand.",
        "Earliest row: 2025-12-31 00:00:00 UTC. Latest row: 2026-01-04 00:00:00 UTC.",
        "Tags after the category: IGNORED 1.",
        "Categories: income 3, ignoreOut 1, trade 1.",
        "",
      ].join("\n"),
    );
  });

  it("checks a set, sums it up and copies it for the sweep, in that order, and lists the copies as the sweep's --summ-results takes them", () => {
    const top = repoTop();
    const all = run(
      [
        "--prepare-for-sweep",
        "--summarize",
        "--check",
        "--name",
        "a-set",
        ...savedFiles(threePages()),
      ],
      top,
    );
    const copies = [1, 2, 3].map((page) =>
      path.join("summ-sweep", "input", sweepPageFile("a-set", page)),
    );

    assert.equal(all.code, 0);
    assert.match(all.out, /^The 3 pages are whole[^\n]*\n5 rows: /);
    assert.ok(
      all.out.endsWith(
        [
          "Copied the 3 pages into summ-sweep/input/, readable and writable by their owner alone:",
          ...copies.map((copy) => `  ${copy}`),
          `For the sweep: --summ-results ${copies.join(" ")}`,
          "",
        ].join("\n"),
      ),
    );
    assert.deepEqual(
      inputFiles(top),
      copies.map((copy) => path.basename(copy)),
    );
  });

  it("copies a set again with --replace, over the copies an earlier run made, which a run without it leaves alone, removing the set's copies past its new last page", () => {
    const top = repoTop();
    const copy = (texts, ...more) =>
      run(
        [
          "--prepare-for-sweep",
          "--name",
          "a-set",
          ...more,
          ...savedFiles(texts),
        ],
        top,
      );
    const twoPages = [1, 2].map((page) =>
      summPage({ page, pages: 2, rows: [row(page + 10)], total: 2 }),
    );

    const first = copy(threePages());
    const refused = copy(twoPages);
    const replaced = copy(twoPages, "--replace");

    assert.equal(first.code, 0);
    assert.equal(refused.code, 1);
    assert.match(
      refused.err,
      /summ-results-a-set-page-1\.txt is already there: pass --replace to write over it/,
    );
    assert.equal(replaced.code, 0);
    assert.deepEqual(
      inputFiles(top),
      [1, 2].map((page) => sweepPageFile("a-set", page)),
    );
    assert.equal(
      fs.readFileSync(
        path.join(top, "summ-sweep", "input", sweepPageFile("a-set", 2)),
        "utf8",
      ),
      twoPages[1],
    );
  });

  it("refuses files that are copies of a set that is locked, as the sweep does, before any job", () => {
    const top = repoTop();
    const folder = path.join(top, "summ-sweep", "input");
    const copies = threePages().map((text, at) => {
      const copy = path.join(folder, sweepPageFile("a-set", at + 1));
      fs.writeFileSync(copy, text);
      return copy;
    });
    fs.writeFileSync(path.join(folder, lockName("a-set", endedPid())), "");

    const checked = run(["--check", "--summarize", ...copies], top);

    assert.equal(checked.code, 1);
    assert.match(
      checked.err,
      /The set a-set in .* is being copied by npm run summ-pages, or a copy of it was stopped before it finished/,
    );
    assert.equal(checked.out, "");
  });

  it("reads each file once, so the copy holds the bytes it checked, though a file changes after it is read", (t) => {
    const top = repoTop();
    const pages = threePages();
    const files = savedFiles(pages);
    const read = fs.readFileSync;
    t.mock.method(fs, "readFileSync", (file, ...rest) => {
      const bytes = read(file, ...rest);
      if (file === files[0])
        fs.writeFileSync(
          file,
          summPage({ page: 1, pages: 3, rows: [row(8), row(9)], total: 5 }),
        );
      return bytes;
    });

    const copied = run(
      ["--check", "--prepare-for-sweep", "--name", "a-set", ...files],
      top,
    );

    assert.equal(copied.code, 0);
    assert.equal(
      read(
        path.join(top, "summ-sweep", "input", sweepPageFile("a-set", 1)),
        "utf8",
      ),
      pages[0],
    );
  });

  it("refuses a run with no job, a --prepare-for-sweep without --name, and a --name or a --replace without --prepare-for-sweep, before it reads a page", () => {
    const [notAPage] = savedFiles(["# Accounts\n"]);
    const refusals = [
      [[], /give --check, --summarize or --prepare-for-sweep/],
      [["--prepare-for-sweep"], /--prepare-for-sweep needs --name/],
      [["--check", "--name", "a-set"], /--name names the copies/],
      [["--check", "--replace"], /--replace writes over the copies/],
    ];

    for (const [options, message] of refusals) {
      const refused = run([...options, notAPage]);

      assert.equal(refused.code, 1, options.join(" "));
      assert.match(refused.err, message);
      assert.equal(refused.out, "");
    }
  });

  it("refuses a set the check refuses before a summary or a copy, a name no file name can hold, and a file that is not there", () => {
    const top = repoTop();
    const [first, second] = threePages();
    const short = run(
      [
        "--check",
        "--summarize",
        "--prepare-for-sweep",
        "--name",
        "a-set",
        ...savedFiles([first, second]),
      ],
      top,
    );
    const badName = run([
      "--prepare-for-sweep",
      "--name",
      "a/set",
      ...savedFiles(threePages()),
    ]);
    const missing = run(["--check", path.join(top, "not-there.txt")]);

    assert.deepEqual(
      [short.code, short.out, short.err],
      [1, "", "Page 3 of Summ's 3 pages is missing\n"],
    );
    assert.deepEqual(inputFiles(top), []);
    assert.equal(badName.code, 1);
    assert.match(badName.err, /Use letters, digits, '\.', '-' and '_'/);
    assert.equal(missing.code, 1);
    assert.match(missing.err, /No file is at .*not-there\.txt/);
  });
});
