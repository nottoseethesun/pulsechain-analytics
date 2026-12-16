/**
 * The command-line arguments of the saved pages of Summ's results, which
 * the Summ sweep's `--summ-results` and `--summ-token-results` and the
 * page tool's files take.
 * @module summ-sweep/saved-page-argument
 *
 * What: each file named must be a file that exists, so a mistake is
 * refused as commander parses the arguments, naming the option or
 * argument, before any page is read. `--summ-token-results` names a
 * token's contract, then the files of that token's pages, and is given
 * once for each token: a file before any contract is refused as it is
 * parsed, and `tokenPagesProblem` names a contract with no files after
 * it, or a token named twice, once all are parsed.
 *
 * How: commander calls `savedPageArgument` and `tokenPagesArgument` once
 * for each value a variadic option or argument names, with the values
 * named before it, also in an earlier use of the option, and each file is
 * checked by crypto-price-fetchers' `fileToReadArgument`
 * (`crypto-price-fetchers/lib/file-to-read`). A value written as an
 * address, `0x` and 40 hexadecimal digits, is a contract, put in EIP-55's
 * mixed case; any other value is a file.
 *
 * Fit: `summ-sweep/command-line.js` and `summ-pages/pages-command.js`
 * declare their saved pages with it.
 */

import { InvalidArgumentError } from "commander";
import { getAddress } from "ethers";
import { fileToReadArgument } from "crypto-price-fetchers/lib/file-to-read";

/** A value written as an address. */
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/**
 * Reads one file of the saved pages: a file that exists.
 *
 * @param {string} value - The file's path
 * @param {string[]|undefined} previous - The files named before it
 * @returns {string[]} The files so far, this one last
 * @throws {InvalidArgumentError} When it is empty, or no file is at the
 *   path
 */
export function savedPageArgument(value, previous) {
  return [...(previous ?? []), fileToReadArgument(value)];
}

/**
 * Reads one value of `--summ-token-results`: a token's contract, or a
 * file of the pages of the token named last.
 *
 * @param {string} value - The value
 * @param {Array<{token: string, files: string[]}>|undefined} previous -
 *   The tokens named before it, each with its files
 * @returns {Array<{token: string, files: string[]}>} The tokens so far,
 *   with this value
 * @throws {InvalidArgumentError} When a contract is not a valid address,
 *   a file comes before any contract, or a file is refused
 */
export function tokenPagesArgument(value, previous) {
  const tokens = previous ?? [];
  if (ADDRESS.test(value)) {
    try {
      return [...tokens, { token: getAddress(value), files: [] }];
    } catch {
      throw new InvalidArgumentError(
        "It is not an address: its mixed case is not its checksum.",
      );
    }
  }
  if (tokens.length === 0)
    throw new InvalidArgumentError(
      "It comes before a token's contract: give the contract first, then the files of its pages.",
    );
  const last = tokens.at(-1);
  return [
    ...tokens.slice(0, -1),
    { ...last, files: [...last.files, fileToReadArgument(value)] },
  ];
}

/**
 * The problem of `--summ-token-results` once all of it is parsed: a
 * contract with no files after it, or a token named twice.
 *
 * @param {Array<{token: string, files: string[]}>} tokens - The tokens,
 *   each with its files
 * @returns {string|null} Why the option is refused, as the words of
 *   commander's message that follow the option's name; `null` when it is
 *   not
 */
export function tokenPagesProblem(tokens) {
  for (const [at, one] of tokens.entries()) {
    if (one.files.length === 0)
      return `argument '${one.token}' is invalid. No saved pages follow it.`;
    if (tokens.findIndex((other) => other.token === one.token) !== at)
      return `argument '${one.token}' is invalid. It names a token named before: give each token's pages once.`;
  }
  return null;
}
