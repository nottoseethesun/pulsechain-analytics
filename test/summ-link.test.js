/**
 * Tests for the link tool, `summ-link/`: the reading and writing of links
 * to Summ's transactions page (`link.js`), its settings (`settings.js`),
 * and its command line (`link-command.js`).
 * @module test/summ-link.test
 *
 * The filters are made up, and the links are written with lz-string, as
 * Summ's app writes them. The settings are files of the tests' own, in
 * temp folders, so no test reads the user's `summ-link/config.json`.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import lzString from "lz-string";
import {
  connectorQueryOf,
  datesOf,
  decodeLink,
  encodeLink,
  isRule,
} from "../summ-link/link.js";
import {
  linkSettingsFrom,
  readShippedLinkSettings,
} from "../summ-link/settings.js";
import { runSummLink } from "../summ-link/link-command.js";
import { removeTempFolders, tempFolder } from "./helpers/summ-sweep-case.js";

after(removeTempFolders);

/** The address of Summ's transactions page the committed settings give. */
const PAGE = "https://app.summ.com/transactions";

/** The committed shipped defaults of the link tool. */
const SHIPPED = fs.readFileSync(
  new URL("../summ-link/config-example.json", import.meta.url),
  "utf8",
);

/** A made-up filter of Summ's: one account's rows in January 2026. */
const FILTER = Object.freeze({
  type: "and",
  rules: [
    { type: "source", value: ["0123456789abcdef01234567"] },
    {
      type: "and",
      rules: [
        { type: "after", value: Date.UTC(2026, 0, 1) },
        { type: "before", value: Date.UTC(2026, 0, 31, 23, 59, 59, 999) },
      ],
    },
  ],
});

/**
 * A filter whose compressed text holds a `+`, which a link writes as
 * `%2B` or leaves bare, where it reads as a space.
 */
const PLUS_FILTER = Object.freeze({ type: "after", value: 102 });

/**
 * The compressed text of a value, as a link's `filter` and
 * `rowsPerPageOptions` hold it.
 *
 * @param {*} value - The value
 * @returns {string} Its JSON, compressed by lz-string
 */
function compressed(value) {
  return lzString.compressToEncodedURIComponent(JSON.stringify(value));
}

/**
 * A link as Summ's app writes it: its settings by name, with the page
 * sizes its menu offers.
 *
 * @param {object} filter - The filter
 * @returns {string} The link
 */
function appLink(filter) {
  return `${PAGE}?count=250&filter=${encodeURIComponent(compressed(filter))}&page=1&rowsPerPageOptions=${encodeURIComponent(compressed([25, 50, 100, 250]))}&sort=oldestFirst`;
}

/**
 * A folder of the link tool's settings files, in a temp folder.
 *
 * @param {object} [files] - The files' texts
 * @param {string} [files.shipped] - `config-example.json`: the committed
 *   one, unless a test gives another
 * @param {string} [files.own] - `config.json`, when a test gives one
 * @returns {string} The folder
 */
function settingsFolder({ shipped = SHIPPED, own } = {}) {
  const folder = tempFolder("summ-link-settings-");
  fs.writeFileSync(path.join(folder, "config-example.json"), shipped);
  if (own !== undefined)
    fs.writeFileSync(path.join(folder, "config.json"), own);
  return folder;
}

/**
 * The link tool's two settings files in a folder of them.
 *
 * @param {string} folder - The folder (`settingsFolder`)
 * @returns {{shipped: string, own: string}} Its `config-example.json` and its `config.json`
 */
function filesOf(folder) {
  return {
    shipped: path.join(folder, "config-example.json"),
    own: path.join(folder, "config.json"),
  };
}

/**
 * Runs the command line, with settings files of the test's own.
 *
 * @param {string[]} args - The command line's arguments
 * @param {string} [folder] - The settings' folder: one with the committed
 *   shipped defaults alone, unless a test gives another
 * @returns {{code: number, out: string, err: string}} What it returned
 *   and printed
 */
function run(args, folder = settingsFolder()) {
  const output = { out: "", err: "" };
  const code = runSummLink(["node", "bin/end-user/summ-link.js", ...args], {
    settingsFiles: filesOf(folder),
    stdout: { write: (text) => (output.out += text) },
    stderr: { write: (text) => (output.err += text) },
  });
  return { code, ...output };
}

describe("decodeLink", () => {
  it("reads a link of Summ's app into its filter, order, page size and page, reading past the page sizes its menu offers", () => {
    assert.deepEqual(decodeLink(appLink(FILTER), PAGE), {
      filter: FILTER,
      sort: "oldestFirst",
      count: 250,
      page: 1,
    });
  });

  it("reads a filter whose compressed text holds a '+', written as %2B or left bare", () => {
    const text = compressed(PLUS_FILTER);
    assert.ok(text.includes("+"), text);

    for (const written of [encodeURIComponent(text), text])
      assert.deepEqual(decodeLink(`${PAGE}?filter=${written}`, PAGE), {
        filter: PLUS_FILTER,
      });
  });

  it("takes the page's address with a trailing slash, and a link that gives only a filter", () => {
    assert.deepEqual(
      decodeLink(`${PAGE}/?filter=${compressed(FILTER)}`, PAGE),
      { filter: FILTER },
    );
  });

  it("refuses what is no link, a link to another page, a link with no filter, a filter that does not decompress, is not JSON or is no rule, and a count or page that is no whole number above 0", () => {
    const refusals = [
      [
        "app.summ.com/transactions",
        /"app\.summ\.com\/transactions" is not a link/,
      ],
      [
        `https://example.com/transactions?filter=${compressed(FILTER)}`,
        /not to Summ's transactions page/,
      ],
      [
        `${PAGE}s?filter=${compressed(FILTER)}`,
        /not to Summ's transactions page/,
      ],
      [`${PAGE}?count=250`, /The link holds no filter/],
      [`${PAGE}?filter=`, /does not decompress/],
      [`${PAGE}?filter=y`, /does not decompress/],
      [
        `${PAGE}?filter=${lzString.compressToEncodedURIComponent("not json")}`,
        /is not JSON: not json/,
      ],
      [`${PAGE}?filter=${compressed([1])}`, /is no rule of Summ's: \[1\]/],
      [`${PAGE}?filter=${compressed({ value: 1 })}`, /is no rule of Summ's/],
      [
        `${PAGE}?filter=${compressed(FILTER)}&count=0`,
        /count is not a whole number above 0: 0/,
      ],
      [
        `${PAGE}?filter=${compressed(FILTER)}&page=1.5`,
        /page is not a whole number above 0: 1\.5/,
      ],
    ];

    for (const [link, message] of refusals)
      assert.throws(() => decodeLink(link, PAGE), message, link);
  });
});

describe("encodeLink", () => {
  it("writes the count, the filter, the page and the order, in that order, as Summ's app does, the filter compressed so that decodeLink reads it back", () => {
    const query = { filter: FILTER, sort: "newestFirst", count: 25, page: 3 };
    const link = encodeLink(query, PAGE);

    assert.equal(
      link,
      `${PAGE}?count=25&filter=${encodeURIComponent(compressed(FILTER))}&page=3&sort=newestFirst`,
    );
    assert.deepEqual(decodeLink(link, PAGE), query);
  });

  it("leaves out what it is not given, and writes a '+' of the filter as %2B", () => {
    assert.equal(
      encodeLink({ filter: PLUS_FILTER }, PAGE),
      `${PAGE}?filter=${compressed(PLUS_FILTER).replaceAll("+", "%2B")}`,
    );
  });
});

describe("datesOf, isRule and connectorQueryOf", () => {
  it("gives each date rule at any depth, in the filter's order, passing over a date rule with no number", () => {
    const filter = {
      type: "or",
      rules: [
        FILTER,
        { type: "not", rule: { type: "before", value: 5 } },
        { type: "after", value: "soon" },
      ],
    };

    assert.deepEqual(datesOf(filter), [
      { type: "after", time: Date.UTC(2026, 0, 1) },
      { type: "before", time: Date.UTC(2026, 0, 31, 23, 59, 59, 999) },
      { type: "before", time: 5 },
    ]);
    assert.deepEqual(datesOf({ value: 1 }), []);
  });

  it("takes as a rule an object with a type that is text, and nothing else", () => {
    assert.equal(isRule({ type: "and", rules: [] }), true);
    for (const value of [null, [], { type: 1 }, "and", undefined])
      assert.equal(isRule(value), false, JSON.stringify(value));
  });

  it("gives the query of Summ's connector: the filter, hidden rows included, and the order and page size the link gives, and never its page", () => {
    assert.deepEqual(
      connectorQueryOf({
        filter: FILTER,
        sort: "oldestFirst",
        count: 250,
        page: 2,
      }),
      { filter: FILTER, includeHidden: true, sort: "oldestFirst", count: 250 },
    );
    assert.deepEqual(connectorQueryOf({ filter: FILTER }), {
      filter: FILTER,
      includeHidden: true,
    });
  });
});

describe("readShippedLinkSettings and linkSettingsFrom", () => {
  it("read the committed shipped defaults, with no config.json or with one laid over them", () => {
    const plain = settingsFolder();
    const own = settingsFolder({
      own: JSON.stringify({ transactionsPage: "https://example.com/tx" }),
    });

    const read = (folder) =>
      linkSettingsFrom(
        readShippedLinkSettings(filesOf(folder).shipped),
        filesOf(folder).own,
      );
    assert.deepEqual(read(plain), { transactionsPage: PAGE });
    assert.deepEqual(read(own), {
      transactionsPage: "https://example.com/tx",
    });
  });

  it("refuse a config.json whose address is no url and that names a key the tool does not read, listing both, and shipped defaults that leave the address out", () => {
    const own = settingsFolder({
      own: JSON.stringify({ transactionsPage: "summ", colour: "red" }),
    });

    const { shipped, own: ownFile } = filesOf(own);
    assert.throws(
      () => linkSettingsFrom(readShippedLinkSettings(shipped), ownFile),
      (thrown) =>
        thrown.message.includes(`${ownFile} → `) &&
        /transactionsPage/.test(thrown.message) &&
        /colour/.test(thrown.message),
    );
    assert.throws(
      () =>
        readShippedLinkSettings(
          filesOf(settingsFolder({ shipped: "{}" })).shipped,
        ),
      /summ-link\/config-example\.json[\s\S]*transactionsPage/,
    );
  });
});

describe("the command line of summ-link", () => {
  it("gives its help, with its examples and exit codes, its example of --decode a link it reads, at the shipped address", () => {
    const help = run(["--help"]);
    const [, example] = /--decode '([^']+)'/.exec(help.out);

    assert.equal(help.code, 0);
    assert.match(help.out, /Usage: summ-link \[options\]/);
    assert.match(help.out, /--encode <filter>/);
    assert.match(help.out, /Examples:/);
    assert.match(
      help.out,
      /Exit codes: 0 when the link was read or written; 1 when it was not\./,
    );
    assert.deepEqual(decodeLink(example, PAGE), {
      filter: { type: "after", value: Date.UTC(2026, 0, 1) },
      sort: "oldestFirst",
      count: 250,
    });
  });

  it("decodes a link: its filter, the times of its date rules in UTC, its order, page size and page, and the query of Summ's connector that saves its rows", () => {
    const decoded = run(["--decode", appLink(FILTER)]);

    assert.equal(decoded.code, 0);
    assert.equal(
      decoded.out,
      [
        "Filter:",
        JSON.stringify(FILTER, null, 2),
        "Dates: after 2026-01-01 00:00:00.000 UTC; before 2026-01-31 23:59:59.999 UTC.",
        "Sort: oldestFirst. Rows a page: 250. Page: 1.",
        "The query of Summ's connector that saves these rows for the Summ sweep, hidden rows included:",
        JSON.stringify({
          filter: FILTER,
          includeHidden: true,
          sort: "oldestFirst",
          count: 250,
        }),
        "",
      ].join("\n"),
    );
  });

  it("encodes a filter into the link that shows it, at the address its settings give", () => {
    const encoded = run([
      "--encode",
      JSON.stringify(FILTER),
      "--sort",
      "oldestFirst",
      "--count",
      "250",
      "--page",
      "2",
    ]);
    const elsewhere = run(
      ["--encode", JSON.stringify(PLUS_FILTER)],
      settingsFolder({
        own: JSON.stringify({ transactionsPage: "https://example.com/tx" }),
      }),
    );

    assert.equal(encoded.code, 0);
    assert.equal(
      encoded.out,
      `${PAGE}?count=250&filter=${encodeURIComponent(compressed(FILTER))}&page=2&sort=oldestFirst\n`,
    );
    assert.equal(
      elsewhere.out,
      `https://example.com/tx?filter=${encodeURIComponent(compressed(PLUS_FILTER))}\n`,
    );
  });

  it("refuses a run with neither job or both, an option of --encode without it, and a filter, order or number it cannot take", () => {
    const link = appLink(FILTER);
    const filter = JSON.stringify(FILTER);
    const refusals = [
      [[], /give --decode or --encode/],
      [["--decode", link, "--encode", filter], /give --decode or --encode/],
      [
        ["--decode", link, "--sort", "oldestFirst"],
        /--sort goes into the link --encode writes/,
      ],
      [
        ["--decode", link, "--count", "25"],
        /--count goes into the link --encode writes/,
      ],
      [
        ["--decode", link, "--page", "2"],
        /--page goes into the link --encode writes/,
      ],
      [["--encode", "{type: after}"], /It is not JSON\./],
      [["--encode", "[]"], /It is no rule of Summ's filter language/],
      [
        ["--encode", filter, "--sort", "oldest-first"],
        /not one of Summ's orders/,
      ],
      [["--encode", filter, "--count", "0"], /not a whole number above 0/],
    ];

    for (const [args, message] of refusals) {
      const refused = run(args);

      assert.equal(refused.code, 1, args.join(" "));
      assert.match(refused.err, message);
      assert.equal(refused.out, "");
    }
  });

  it("stops every run, --help among them, on refused shipped defaults, and every run but --help on a refused config.json, with exit code 1", () => {
    const shippedRefused = settingsFolder({ shipped: "{}" });
    const ownRefused = settingsFolder({
      own: JSON.stringify({ transactionsPage: "summ" }),
    });

    for (const args of [["--help"], ["--decode", appLink(FILTER)]]) {
      const stopped = run(args, shippedRefused);

      assert.equal(stopped.code, 1, args.join(" "));
      assert.match(stopped.err, /summ-link\/config-example\.json/);
      assert.equal(stopped.out, "");
    }
    const help = run(["--help"], ownRefused);
    const decode = run(["--decode", appLink(FILTER)], ownRefused);

    assert.equal(help.code, 0);
    assert.match(help.out, /Usage: summ-link/);
    assert.equal(decode.code, 1);
    assert.ok(
      decode.err.startsWith(
        `${filesOf(ownRefused).own} → transactionsPage must be an http or https url`,
      ),
      decode.err,
    );
    assert.equal(decode.out, "");
  });

  it("decodes a link to the address its config.json gives, and refuses one to any other page, the shipped address among them, with exit code 1", () => {
    const moved = settingsFolder({
      own: JSON.stringify({ transactionsPage: "https://example.com/tx" }),
    });
    const there = run(
      ["--decode", `https://example.com/tx?filter=${compressed(FILTER)}`],
      moved,
    );
    const shipped = run(["--decode", appLink(FILTER)], moved);
    const elsewhere = run([
      "--decode",
      `https://example.com/tx?filter=${compressed(FILTER)}`,
    ]);

    assert.equal(there.code, 0);
    assert.ok(
      there.out.startsWith(`Filter:\n${JSON.stringify(FILTER, null, 2)}\n`),
    );
    assert.equal(shipped.code, 1);
    assert.match(
      shipped.err,
      /not to Summ's transactions page, https:\/\/example\.com\/tx/,
    );
    assert.equal(shipped.out, "");
    assert.equal(elsewhere.code, 1);
    assert.match(elsewhere.err, /not to Summ's transactions page/);
  });

  it("takes the address of Summ's transactions page from the shipped defaults, so its help's example, --encode and --decode follow a shipped file that names another", () => {
    const moved = "https://example.org/summ/tx";
    const folder = settingsFolder({
      shipped: JSON.stringify({ transactionsPage: moved }),
    });
    const help = run(["--help"], folder);
    const [, example] = /--decode '([^']+)'/.exec(help.out);
    const encoded = run(["--encode", JSON.stringify(FILTER)], folder);
    const decoded = run(
      ["--decode", `${moved}?filter=${compressed(FILTER)}`],
      folder,
    );
    const committed = run(["--decode", appLink(FILTER)], folder);

    assert.ok(example.startsWith(`${moved}?`), example);
    assert.equal(
      encoded.out,
      `${moved}?filter=${encodeURIComponent(compressed(FILTER))}\n`,
    );
    assert.equal(decoded.code, 0);
    assert.ok(
      decoded.out.startsWith(`Filter:\n${JSON.stringify(FILTER, null, 2)}\n`),
    );
    assert.equal(committed.code, 1);
    assert.match(
      committed.err,
      /not to Summ's transactions page, https:\/\/example\.org\/summ\/tx/,
    );
  });

  it("refuses a --decode link it cannot read as it parses the option, naming it, before it reads a config.json", () => {
    const refused = run(
      ["--decode", `${PAGE}?count=250`],
      settingsFolder({ own: JSON.stringify({ transactionsPage: "summ" }) }),
    );

    assert.equal(refused.code, 1);
    assert.match(
      refused.err,
      /option '--decode <link>' argument '[^']*' is invalid\. The link holds no filter\./,
    );
    assert.doesNotMatch(refused.err, /config\.json/);
    assert.equal(refused.out, "");
  });
});
