/**
 * Tests of the balance checker, `check-token-balance/`: its command line,
 * declared in `balance-command.js` and parsed here, in the test's thread;
 * and the real program, run as its owner runs it, through its start file,
 * `bin/end-user/check-token-balance.js`, in a child process from the repo's top
 * folder.
 * @module test/check-token-balance.test
 *
 * The program asks either an rpc endpoint on this computer that refuses
 * every connection, so a check that reaches the chain shows in what it
 * prints, or a stand-in PulseChain endpoint served on this computer. The
 * stand-in's block n has a time 10 seconds after block n - 1, and at block
 * n the wallet holds n PLS and 3n of a token with 8 decimals, so each
 * balance printed shows the block it was read at. A test may shift the
 * blocks' times, so the first block of a day is nearer its start than the
 * last block of the day before.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";
import {
  NATIVE_TOKEN,
  buildBalanceCommand,
} from "../check-token-balance/balance-command.js";
import { ownFile } from "../lib/own-folder.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The settings the checker reads in place of the user's `config.json`, in
 * the folder of the user's own files the tests' preload names: none, so it
 * runs on its shipped defaults.
 */
const NO_OWN_SETTINGS = Object.freeze(
  standInSettings({
    [ownFile("check-token-balance/config.json")]: "{}",
  }),
);

/** An rpc endpoint on this computer that refuses every connection. */
const REFUSING_RPC = "http://127.0.0.1:1";

/** The made-up wallet the stand-in knows, in lower case. */
const WALLET = `0x${"5e".repeat(20)}`;

/** The made-up token contract the stand-in knows, in lower case. */
const TOKEN_CONTRACT = `0x${"7a".repeat(20)}`;

/** HEX's contract address, in EIP-55's form, as the help's example names it. */
const HEX = "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39";

/** The start of 1 November 2026, UTC, in seconds since 1970. */
const NOVEMBER_FIRST = Date.UTC(2026, 10, 1) / 1000;

/** The stand-in's newest block. */
const LATEST_BLOCK = 20000;

/** The stand-in's block 0 time: block 5000's is 3 seconds before NOVEMBER_FIRST, block 5001's 7 after. */
const FIRST_BLOCK_TIME = NOVEMBER_FIRST - 10 * 5000 - 3;

/**
 * A number as json-rpc writes it, in hex.
 *
 * @param {number|bigint} value - The number
 * @param {number} [digits] - The hex digits to pad it to, if any
 * @returns {string} Such as `0x1f`
 */
function hex(value, digits = 0) {
  return `0x${value.toString(16).padStart(digits, "0")}`;
}

/**
 * The stand-in's block, as eth_getBlockByNumber gives it.
 *
 * @param {number} number - The block's number
 * @param {number} firstBlockTime - Block 0's time, in seconds since 1970
 * @returns {Object} The block
 */
function blockAt(number, firstBlockTime) {
  return {
    hash: hex(number + 1, 64),
    parentHash: hex(number, 64),
    number: hex(number),
    timestamp: hex(firstBlockTime + 10 * number),
    nonce: hex(0, 16),
    difficulty: "0x0",
    gasLimit: hex(30_000_000),
    gasUsed: "0x0",
    miner: hex(0, 40),
    extraData: "0x",
    baseFeePerGas: "0x0",
    transactions: [],
  };
}

/**
 * The stand-in's answer to an eth_call: the token's balanceOf and decimals.
 *
 * @param {{to: string, data: string}} call - The call
 * @param {number} block - The block it reads
 * @returns {{result: string}|{error: Object}} The answer
 */
function contractAnswer(call, block) {
  if (call.to.toLowerCase() !== TOKEN_CONTRACT) return { result: "0x" };
  if (call.data.startsWith("0x313ce567")) return { result: hex(8, 64) };
  const holder = `0x${call.data.slice(-40)}`;
  const amount = holder === WALLET ? 3n * BigInt(block) * 10n ** 8n : 0n;
  return { result: hex(amount, 64) };
}

/**
 * The stand-in's answer to one json-rpc request.
 *
 * @param {{method: string, params: Array}} request - The request
 * @param {number} firstBlockTime - Block 0's time, in seconds since 1970
 * @returns {{result: *}|{error: Object}} The answer
 */
function answerOf({ method, params }, firstBlockTime) {
  switch (method) {
    case "eth_chainId":
      return { result: hex(369) };
    case "eth_blockNumber":
      return { result: hex(LATEST_BLOCK) };
    case "eth_getBlockByNumber":
      return { result: blockAt(Number(params[0]), firstBlockTime) };
    case "eth_getBalance": {
      const amount =
        params[0].toLowerCase() === WALLET
          ? BigInt(Number(params[1])) * 10n ** 18n
          : 0n;
      return { result: hex(amount) };
    }
    case "eth_call":
      return contractAnswer(params[0], Number(params[1]));
    default:
      return { error: { code: -32601, message: `no method ${method}` } };
  }
}

/**
 * Serves the stand-in endpoint on this computer.
 *
 * @param {number} [firstBlockTime=FIRST_BLOCK_TIME] - Block 0's time, in seconds since 1970
 * @returns {Promise<{url: string, requests: string[], close: function(): Promise<void>}>} Its url, the methods asked of it, in order, and a way to stop it
 */
async function startStandInEndpoint(firstBlockTime = FIRST_BLOCK_TIME) {
  const requests = [];
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const parsed = JSON.parse(body);
      const reply = (one) => {
        requests.push(one.method);
        return { jsonrpc: "2.0", id: one.id, ...answerOf(one, firstBlockTime) };
      };
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify(
          Array.isArray(parsed) ? parsed.map(reply) : reply(parsed),
        ),
      );
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/**
 * Runs the balance checker, as its owner runs it, through its start file,
 * from the repo's top folder, with an empty `config.json` of the test's
 * own in place of the user's, through crypto-price-fetchers' preload of
 * stand-in settings (`crypto-price-fetchers/lib/stand-in-settings`), so it
 * runs on its shipped defaults, on a platform set to UTC, the time zone
 * `--date` is read in when nothing names another, unless a test gives
 * settings files or an environment of its own.
 *
 * @param {string[]} args - Its arguments
 * @param {Object<string, string>} [env] - The environment laid over that
 * @returns {Promise<{status: number, stdout: string, stderr: string}>} How it ended, and what it printed
 */
function runChecker(args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "--import",
        STAND_IN_SETTINGS_PRELOAD,
        "bin/end-user/check-token-balance.js",
        ...args,
      ],
      {
        cwd: REPO_TOP,
        env: { ...process.env, ...NO_OWN_SETTINGS, TZ: "UTC", ...env },
        timeout: 30_000,
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

/**
 * Asserts that a run stopped with exit code 1, naming an option, before it
 * asked the chain anything.
 *
 * @param {{status: number, stdout: string, stderr: string}} run - The run
 * @param {string} option - The option the message names
 */
function assertRefusedBeforeTheChain(run, option) {
  assert.equal(run.status, 1);
  assert.ok(run.stderr.includes(option), run.stderr);
  assert.doesNotMatch(run.stdout + run.stderr, /ECONNREFUSED|detect network/);
}

/**
 * Parses an argument list with the checker's command line, in the test's
 * thread.
 *
 * @param {string[]} args - The arguments
 * @returns {{options?: Object, error?: string}} The options parsed, or the message of the mistake
 */
function parse(args) {
  let error = "";
  const command = buildBalanceCommand("https://rpc.example.com")
    .exitOverride()
    .configureOutput({
      writeOut: () => {},
      writeErr: (text) => {
        error += text;
      },
    })
    .action(() => {});
  try {
    command.parse(["node", "index.js", ...args]);
  } catch {
    return { error };
  }
  return { options: command.opts() };
}

/** The options every parse below needs, beyond the one it tests. */
const NEEDED = ["--address", WALLET, "--tokens", NATIVE_TOKEN];

describe("the balance checker's command line", () => {
  it("parses each option to the value the run takes: addresses in EIP-55's form, a date as the day typed, and a time zone as crypto-price-fetchers' list of time zones spells it", () => {
    const { options } = parse([
      "--address",
      WALLET,
      "--block",
      "22000000",
      "--tokens",
      `${NATIVE_TOKEN}, ${HEX.toLowerCase()}`,
    ]);
    assert.deepEqual(options, {
      address: ethers.getAddress(WALLET),
      block: 22000000,
      tokens: [NATIVE_TOKEN, HEX],
      rpc: "https://rpc.example.com",
    });
    assert.equal(
      parse([...NEEDED, "--date", "2026-11-01"]).options.date,
      "2026-11-01",
    );
    assert.equal(
      parse([
        ...NEEDED,
        "--date",
        "2026-11-01",
        "--time-zone",
        "america/chicago",
      ]).options.timeZone,
      "America/Chicago",
    );
    assert.equal(parse([...NEEDED, "--block", "007"]).options.block, 7);
  });

  for (const [args, option] of [
    [["--block", "abc"], "--block"],
    [["--block", "1.5"], "--block"],
    [["--block", "-1"], "--block"],
    [["--block", "99999999999999999999"], "--block"],
    [["--date", "2026-02-30"], "--date"],
    [["--date", "2026-11-1"], "--date"],
    [["--date", "11/01/2026"], "--date"],
    [["--rpc", "ftp://example.com"], "--rpc"],
    [["--rpc", "not a url"], "--rpc"],
    [["--date", "2026-11-01", "--time-zone", "CDT"], "--time-zone"],
    [["--date", "2026-11-01", "--time-zone", "Mars/Base"], "--time-zone"],
  ]) {
    it(`refuses ${args.join(" ")}, naming ${option}`, () => {
      const { error } = parse([...NEEDED, ...args]);
      assert.ok(error.includes(option), error);
    });
  }

  it("refuses an address that is no address, naming --address", () => {
    for (const address of ["0x123", `0x2g${HEX.slice(4)}`]) {
      const { error } = parse(["--address", address, "--tokens", NATIVE_TOKEN]);
      assert.ok(error.includes("--address"), error);
    }
  });

  it("takes an address in any letter case, and holds it in EIP-55's form, its mixed case whose checksum fails among them", () => {
    for (const address of [
      HEX.toLowerCase(),
      `0x${HEX.slice(2).toUpperCase()}`,
      `0x2B${HEX.slice(4)}`,
    ]) {
      const { options } = parse([
        "--address",
        address,
        "--tokens",
        NATIVE_TOKEN,
        "--block",
        "1",
      ]);
      assert.equal(options.address, HEX);
    }
  });

  it("refuses a token that is neither PLS's name nor an address, naming --tokens and the token", () => {
    for (const [tokens, named] of [
      [`${NATIVE_TOKEN},0xabc`, '"0xabc"'],
      [`${NATIVE_TOKEN},`, '""'],
    ]) {
      const { error } = parse(["--address", WALLET, "--tokens", tokens]);
      assert.ok(error.includes("--tokens") && error.includes(named), error);
    }
  });

  it("refuses --block and --date together, naming both", () => {
    const { error } = parse([
      ...NEEDED,
      "--block",
      "1",
      "--date",
      "2026-11-01",
    ]);
    assert.ok(error.includes("--block") && error.includes("--date"), error);
  });

  it("refuses --block and --time-zone together, naming both, since only a date is read in a time zone", () => {
    const { error } = parse([...NEEDED, "--block", "1", "--time-zone", "UTC"]);
    assert.ok(
      error.includes("--block") && error.includes("--time-zone"),
      error,
    );
  });
});

describe("check-token-balance/index.js, given a wrong block or date", () => {
  it("refuses a block that is no whole number, naming --block, before it asks the chain anything", async () => {
    const run = await runChecker([
      ...NEEDED,
      "--block",
      "abc",
      "--rpc",
      REFUSING_RPC,
    ]);
    assertRefusedBeforeTheChain(run, "--block");
  });

  it("refuses a date no calendar has, naming --date, before it asks the chain anything", async () => {
    const run = await runChecker([
      ...NEEDED,
      "--date",
      "2026-02-30",
      "--rpc",
      REFUSING_RPC,
    ]);
    assertRefusedBeforeTheChain(run, "--date");
  });

  it("stops with exit code 1 when neither --block nor --date is given, before it asks the chain anything", async () => {
    const run = await runChecker([...NEEDED, "--rpc", REFUSING_RPC]);
    assertRefusedBeforeTheChain(run, "give --block or --date");
  });

  it("stops with exit code 1, naming --time-zone and timeZone, when nothing names the date's time zone and the platform is set to none named in full, before it asks the chain anything", async () => {
    const run = await runChecker(
      [...NEEDED, "--date", "2026-11-01", "--rpc", REFUSING_RPC],
      { TZ: "EST5EDT" },
    );
    assertRefusedBeforeTheChain(
      run,
      "give --time-zone, or name the zone in timeZone in your config.json",
    );
  });

  it("stops with exit code 1, naming the file and the setting, when the top config.json's timeZone is no time zone named in full, before it asks the chain anything", async () => {
    const run = await runChecker(
      [...NEEDED, "--date", "2026-11-01", "--rpc", REFUSING_RPC],
      standInSettings({
        [ownFile("check-token-balance/config.json")]: "{}",
        [ownFile("config.json")]: JSON.stringify({ timeZone: "CDT" }),
      }),
    );
    assertRefusedBeforeTheChain(
      run,
      `${ownFile("config.json")} → timeZone must be a time zone named in full, such as America/Chicago, or UTC, or null for the platform's own; it is "CDT"`,
    );
  });

  it("names, beside --time-zone in --help, the zone --date is read in when it is not typed: the top config.json's timeZone, as crypto-price-fetchers' list spells it, else the zone the platform is set to, else none, and unknown when the top settings are refused", async () => {
    const helpWith = async (env) => {
      const run = await runChecker(["--help"], env);
      assert.equal(run.status, 0, run.stderr);
      return run.stdout.replace(/\s+/g, " ");
    };
    const topConfig = (settings) =>
      standInSettings({
        [ownFile("check-token-balance/config.json")]: "{}",
        [ownFile("config.json")]: JSON.stringify(settings),
      });
    const cases = [
      [
        topConfig({ timeZone: "asia/tokyo" }),
        "Asia/Tokyo, the timeZone of your config.json",
      ],
      [
        { TZ: "America/Chicago" },
        "America/Chicago, the zone this computer is set to",
      ],
      [
        { TZ: "EST5EDT" },
        "none, since this computer is set to no time zone named in full",
      ],
      [
        topConfig({ timeZone: "CDT" }),
        "unknown, since the settings that name it cannot be read",
      ],
    ];
    for (const [env, words] of cases) {
      const help = await helpWith(env);
      assert.ok(help.includes(`(default: ${words}) -t, --tokens`), help);
    }
  });
});

describe("check-token-balance/index.js, against a stand-in endpoint", () => {
  let endpoint;

  before(async () => {
    endpoint = await startStandInEndpoint();
  });

  after(async () => {
    if (endpoint !== undefined) await endpoint.close();
  });

  it("prints the wallet's balances of PLS and of a token at the block given, with commas and then plain, reading each once", async () => {
    endpoint.requests.length = 0;
    const run = await runChecker([
      "--address",
      WALLET,
      "--block",
      "1234",
      "--tokens",
      `${NATIVE_TOKEN},${TOKEN_CONTRACT}`,
      "--rpc",
      endpoint.url,
    ]);
    assert.equal(run.status, 0, run.stderr);
    const token = ethers.getAddress(TOKEN_CONTRACT);
    assert.equal(
      run.stdout,
      [
        "Querying balances at block: 1234",
        "",
        "Formatted Balances (with commas):",
        `${NATIVE_TOKEN}: 1,234.0`,
        `${token}: 3,702.0`,
        "",
        "Plain Balances (no commas):",
        `${NATIVE_TOKEN}: 1234`,
        `${token}: 3702`,
        "",
      ].join("\n"),
    );
    const asked = (method) =>
      endpoint.requests.filter((one) => one === method).length;
    assert.equal(asked("eth_getBalance"), 1);
    assert.equal(asked("eth_call"), 2);
  });

  it("reads at the last block made before the start of the date given", async () => {
    const run = await runChecker([
      ...NEEDED,
      "--date",
      "2026-11-01",
      "--rpc",
      endpoint.url,
    ]);
    assert.equal(run.status, 0, run.stderr);
    assert.match(
      run.stdout,
      /^The day 2026-11-01, in UTC, starts at 2026-11-01T00:00:00\.000Z\.\nQuerying balances at block: 5000\n/,
    );
    assert.ok(run.stdout.includes(`${NATIVE_TOKEN}: 5,000.0\n`), run.stdout);
  });

  it("reads the date in --time-zone, else in the top config.json's timeZone, else in the zone the platform is set to, saying the zone and when the day starts in UTC", async () => {
    const args = [...NEEDED, "--date", "2026-11-01", "--rpc", endpoint.url];
    const inChicago = (run) => {
      assert.equal(run.status, 0, run.stderr);
      assert.match(
        run.stdout,
        /^The day 2026-11-01, in America\/Chicago, starts at 2026-11-01T05:00:00\.000Z\.\nQuerying balances at block: 6800\n/,
      );
    };
    inChicago(await runChecker([...args, "--time-zone", "America/Chicago"]));
    inChicago(
      await runChecker(
        args,
        standInSettings({
          [ownFile("check-token-balance/config.json")]: "{}",
          [ownFile("config.json")]: JSON.stringify({
            timeZone: "America/Chicago",
          }),
        }),
      ),
    );
    inChicago(await runChecker(args, { TZ: "America/Chicago" }));
    const typed = await runChecker([...args, "--time-zone", "UTC"], {
      TZ: "America/Chicago",
    });
    assert.match(typed.stdout, /^The day 2026-11-01, in UTC, /);
  });

  it("reads no top config.json for a run at a block, which reads no day", async () => {
    const run = await runChecker(
      [...NEEDED, "--block", "1234", "--rpc", endpoint.url],
      standInSettings({
        [ownFile("check-token-balance/config.json")]: "{}",
        [ownFile("config.json")]: JSON.stringify({ timeZone: "CDT" }),
      }),
    );
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^Querying balances at block: 1234\n/);
  });

  it("reads at the last block made before the start of the date given, even when the day's first block is nearer that start", async () => {
    // Block 5000 is made 7 seconds before the start of 1 November 2026,
    // UTC, and block 5001 3 seconds after it
    const shifted = await startStandInEndpoint(FIRST_BLOCK_TIME - 4);
    try {
      const run = await runChecker([
        ...NEEDED,
        "--date",
        "2026-11-01",
        "--rpc",
        shifted.url,
      ]);
      assert.equal(run.status, 0, run.stderr);
      assert.match(run.stdout, /\nQuerying balances at block: 5000\n/);
    } finally {
      await shifted.close();
    }
  });

  it("refuses a date whose start the chain has not reached, or that comes before its first block, with exit code 1", async () => {
    for (const date of ["2099-01-01", "2026-01-01"]) {
      const run = await runChecker([
        ...NEEDED,
        "--date",
        date,
        "--rpc",
        endpoint.url,
      ]);
      assert.equal(run.status, 1, date);
      assert.match(
        run.stderr,
        /^Error: The chain('s newest block, 20000, was made before| made no block before) /m,
      );
    }
  });

  it("stops with exit code 1, saying why, when a read fails", async () => {
    const run = await runChecker([
      "--address",
      WALLET,
      "--block",
      "1234",
      "--tokens",
      `0x${"11".repeat(20)}`,
      "--rpc",
      endpoint.url,
    ]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^Error: /m);
  });
});
