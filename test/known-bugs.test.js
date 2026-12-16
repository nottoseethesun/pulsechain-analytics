/**
 * Tests of the bugs known, each declared with `knownBug`, so it passes
 * while its bug is present and fails once the bug is fixed
 * (`test/helpers/known-bug.js`).
 * @module test/known-bugs.test
 *
 * Two of the bugs have one cause: crypto-price-fetchers'
 * `fileToWriteArgument` checks the folder of a file to write, but not
 * whether a file already at the path can be written over. Each of their
 * tests makes such a file read-only, so each is skipped when run as root,
 * who can write a read-only file. The ratio chart runs in a temp folder of
 * its own, against stand-in answers, with a key file of its own and no
 * `API_KEYS_PASSWORD` (`test/helpers/ratio-chart.js`); the Summ sweep runs
 * on a repo top in a temp folder of its own, with made-up settings,
 * template and page of Summ's results, against a stand-in chain
 * (`test/helpers/summ-sweep-command-run.js`).
 *
 * The third is the trace lane's (`wallet-history/trace-lane.js`): it books
 * the next trace's turn when a trace enters the shared queue, not when the
 * trace goes out. Its test runs the lane and the shared queue on a stopped
 * clock, against a stand-in endpoint that notes when each request goes
 * out.
 */

import { after, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { knownBug } from "./helpers/known-bug.js";
import {
  CLOSES_A,
  CLOSES_B,
  geckoAnswers,
  runChart,
  TOKEN_A,
  TOKEN_B,
} from "./helpers/ratio-chart.js";
import { argsFor, repo, runOn } from "./helpers/summ-sweep-command-run.js";
import { removeTempFolders } from "./helpers/summ-sweep-case.js";
import { pacedProvider } from "../wallet-history/paced-provider.js";
import { traceLane } from "../wallet-history/trace-lane.js";

/** Why the tests are skipped as root, or false when they run. */
const AS_ROOT = process.getuid?.() === 0 && "root can write a read-only file";

after(removeTempFolders);

describe(
  "the ratio chart's --csv-filename, naming a file already there that cannot be written over",
  {
    skip: AS_ROOT,
  },
  () => {
    knownBug(
      "refuses it as commander parses it, before any service is asked",
      () => {
        const folder = fs.mkdtempSync(
          path.join(os.tmpdir(), "pulsechain-analytics-test-read-only-"),
        );
        try {
          const csv = path.join(folder, "ratios.csv");
          fs.writeFileSync(csv, "", { mode: 0o444 });
          const run = runChart(
            [TOKEN_A, TOKEN_B, "daily", "--csv", "--csv-filename", csv],
            { answers: geckoAnswers(CLOSES_A, CLOSES_B) },
          );
          assert.equal(run.status, 1);
          assert.deepEqual(run.requests, []);
          assert.match(run.stderr, /--csv-filename/);
        } finally {
          fs.rmSync(folder, { recursive: true, force: true });
        }
      },
    );
  },
);

describe(
  "the Summ sweep's --report with --replace, naming a report already there that cannot be written over",
  {
    skip: AS_ROOT,
  },
  () => {
    knownBug(
      "refuses it before the chain is asked, writing neither file",
      async () => {
        const top = repo();
        const args = argsFor(top);
        await runOn(top, args);
        const csv = path.join(top, "rows.csv");
        const report = path.join(top, "report.json");
        fs.rmSync(csv, { force: true });
        fs.chmodSync(report, 0o444);
        try {
          const run = await runOn(top, [...args, "--replace"]);
          assert.equal(run.code, 1);
          assert.equal(run.chainMade, false);
          assert.equal(fs.existsSync(csv), false);
        } finally {
          fs.chmodSync(report, 0o644);
        }
      },
    );
  },
);

describe("the trace lane, with a request of the shared queue just before each trace", () => {
  knownBug("sends two traces at least the lane's spacing apart", async () => {
    let time = 0;
    const clock = {
      now: () => time,
      sleep: async (milliseconds) => {
        time += milliseconds;
      },
    };
    const sent = [];
    const endpoint = {
      send: async (method) => {
        sent.push({ method, at: time });
        return null;
      },
    };
    const paced = pacedProvider(endpoint, { spacingMs: 222, ...clock });
    const tracing = traceLane(paced, { spacingMs: 2000, ...clock });
    for (const block of ["0x1", "0x2"]) {
      await paced.ask("send", "eth_getBlockByNumber", [block, false]);
      await tracing.trace("trace_block", [block]);
    }
    const [first, second] = sent.filter(
      ({ method }) => method === "trace_block",
    );
    assert.ok(
      second.at - first.at >= 2000,
      `the two traces went out ${second.at - first.at} ms apart`,
    );
  });
});
