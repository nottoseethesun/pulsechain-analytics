/**
 * A local cache of what a sweep reads of the chain from blocks that can no
 * longer change, so a later sweep reads only what is new.
 * @module wallet-history/chain-cache
 *
 * What: a folder of json files, one for each thing kept: the
 * transactions a wallet sent, over the spans of blocks searched for them;
 * the PLS each of them moved; the block in which a contract was made; and
 * a contract's token transfers with the owner's wallets. With no folder,
 * the cache keeps them in memory for one run, so the code that uses it
 * runs the same way, and a run with no folder reads the chain whole.
 *
 * How: each file's name leads with the chain's id, as every cache of
 * chain data in LP Ranger leads its keys with the chain, since a wallet
 * or a contract can sit at one address on two chains:
 * `369-sent-<wallet>.json` holds the transactions a wallet sent on
 * PulseChain. Each file is written whole, to a file beside it first, then
 * renamed over it, so a run stopped midway leaves the file as it was or
 * as it is, never half written. A bigint is written as `{"bigint":
 * "<digits>"}` and read back as a bigint. Each file holds the version of
 * the cache's files that wrote it (`CACHE_VERSION`), and a file of
 * another version is read as missing, so a change in what a file holds
 * makes the next run read the chain again. What is kept comes only from
 * blocks at least `FINAL_DEPTH` below the chain's newest, which the code
 * that uses the cache is given as `finalBlock`, since a newer block can
 * still be replaced by another.
 *
 * Fit: `wallet-history/cached-reads.js` keeps a wallet's transactions and
 * their PLS in it, and `wallet-history/contract-history.js` a contract's
 * first block and its transfers; the Summ sweep opens it on the folder
 * its `--cache` option names (`summ-sweep/command-line.js`), once
 * `cacheFolderRefusal` finds the folder can hold it.
 */

import fs from "node:fs";
import path from "node:path";

/**
 * How many blocks below the chain's newest a block must be for the cache
 * to keep what it holds: about 2 hours and 47 minutes of PulseChain's
 * blocks, of 10 seconds each, far past the time PulseChain takes to make a
 * block final.
 */
export const FINAL_DEPTH = 1000;

/** The version of what the cache's files hold. */
export const CACHE_VERSION = 1;

/**
 * Writes a bigint so that json can hold it.
 *
 * @param {string} key - The key
 * @param {*} value - The value
 * @returns {*} The value, a bigint as `{bigint: "<digits>"}`
 */
function writeBigints(key, value) {
  return typeof value === "bigint" ? { bigint: value.toString() } : value;
}

/**
 * Reads back a bigint that `writeBigints` wrote.
 *
 * @param {string} key - The key
 * @param {*} value - The value
 * @returns {*} The value, `{bigint: "<digits>"}` as a bigint
 */
function readBigints(key, value) {
  const keys =
    value !== null && typeof value === "object" ? Object.keys(value) : [];
  return keys.length === 1 &&
    keys[0] === "bigint" &&
    /^-?\d+$/.test(value.bigint)
    ? BigInt(value.bigint)
    : value;
}

/**
 * Why a folder cannot hold the cache: none, when it is a folder that can
 * be written in, or a path where nothing is yet under one, which the cache
 * makes, with the folders between, when it keeps its first file.
 *
 * @param {string} folder - The folder
 * @returns {string|null} The reason, or `null` when it can
 */
export function cacheFolderRefusal(folder) {
  if (folder === "") return "It names no folder.";
  let there = path.resolve(folder);
  while (!fs.existsSync(there)) there = path.dirname(there);
  if (!fs.statSync(there).isDirectory())
    return `${there} is a file, not a folder.`;
  try {
    fs.accessSync(there, fs.constants.W_OK | fs.constants.X_OK);
  } catch (thrown) {
    return `${there} cannot be written in (${thrown.code}).`;
  }
  return null;
}

/**
 * The cache of one chain, in a folder or in memory.
 *
 * @param {number} chainId - The chain's id, 369 for PulseChain, which
 *   every name in the cache leads with, since a wallet or a contract can
 *   sit at one address on two chains
 * @param {string} [folder] - The folder, made when the first file is
 *   written; none keeps the cache in memory, for one run
 * @returns {{read: function(string): *, write: function(string, *):
 *   void, folder: (string|null)}} `read`, which gives what was written
 *   under a name, or `undefined`, and `write`, which keeps a value under a
 *   name, each name of small letters, digits and dashes, kept in the file
 *   of the chain's id, a dash and the name, with `.json`; and `folder`, or
 *   `null` in memory
 * @throws {Error} When the chain's id is not a whole number above 0, or a
 *   name holds more than small letters, digits and dashes
 */
export function chainCache(chainId, folder) {
  if (!Number.isInteger(chainId) || chainId < 1)
    throw new Error(
      `The cache needs the chain's id, a whole number above 0, not ${chainId}`,
    );
  const memory = new Map();
  const checked = (name) => {
    if (!/^[a-z0-9-]+$/.test(name))
      throw new Error(
        `The cache's name ${name} holds more than small letters, digits and dashes`,
      );
    return `${chainId}-${name}`;
  };
  const fileOf = (name) => path.join(folder, `${checked(name)}.json`);
  if (folder === undefined || folder === null)
    return {
      read: (name) => memory.get(checked(name)),
      write: (name, value) => {
        memory.set(checked(name), value);
      },
      folder: null,
    };
  return {
    read(name) {
      const file = fileOf(name);
      if (!fs.existsSync(file)) return undefined;
      const kept = JSON.parse(fs.readFileSync(file, "utf8"), readBigints);
      return kept?.version === CACHE_VERSION ? kept.value : undefined;
    },
    write(name, value) {
      const file = fileOf(name);
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
      const beside = `${file}.${process.pid}.part`;
      const kept = { version: CACHE_VERSION, value };
      fs.writeFileSync(beside, JSON.stringify(kept, writeBigints), {
        mode: 0o600,
      });
      fs.renameSync(beside, file);
    },
    folder,
  };
}
