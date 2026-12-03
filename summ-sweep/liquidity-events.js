/**
 * Reads the position manager's liquidity events from the receipts of the
 * transactions the wallet sent it.
 * @module summ-sweep/liquidity-events
 *
 * What: a 9mm V3 position is an NFT of the position manager, and each
 * change to it leaves an event in its transaction's receipt:
 * IncreaseLiquidity when coins go into the position, DecreaseLiquidity
 * when liquidity comes out of the pool, and Collect when the position pays
 * out what it is owed. Each names the position's NFT id and the amounts of
 * its two coins. `liquidityRecords` gives the record of each transaction
 * the wallet sent to the position manager: the list of those events, in
 * the order of the receipt's logs, each with its NFT id and its two
 * amounts as strings of digits, as the record of LP Ranger's bookkeeping
 * tool lists them.
 *
 * How: a liquidity event is a log of the position manager's with two
 * topics, the event's and the NFT id. The position manager's other logs,
 * an NFT's Transfer and Approval, carry four topics, and are passed over.
 * The receipts are those the sweep read for the wallet's history, so no
 * endpoint is asked again. This is a second copy of how LP Ranger, the
 * owner's bot that manages his 9mm V3 liquidity positions, reads these
 * events, in `liquidityEvent` of its bookkeeping tool,
 * `util/bookkeeping/coins-in-transaction.js`, at release 0.9.12: LP Ranger
 * is not a dependency of this repo, and is never changed from here.
 * Breaking the reading out into a project both install is a nice-to-have
 * (`docs/roadmap/nice-to-haves/project_share_lp_ranger_code.md`).
 *
 * Fit: `summ-sweep/sweep.js` reads the records, which
 * `summ-sweep/positions.js` splits each withdrawal's coins into principal
 * and fees by, and `summ-sweep/gap-rules.js` names a deposit's position by.
 */

import { Interface } from "ethers";
import { sameAddress } from "../wallet-history/sent.js";

/** The position manager's three liquidity events. */
const EVENTS = new Interface([
  "event IncreaseLiquidity(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  "event DecreaseLiquidity(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  "event Collect(uint256 indexed tokenId, address recipient, uint256 amount0, uint256 amount1)",
]);

/**
 * Reads one of the position manager's logs as a liquidity event.
 *
 * @param {{topics: string[], data: string}} log - A log of the position
 *   manager's
 * @returns {{event: string, nftId: string, amount0: string,
 *   amount1: string}|null} The event, with its NFT id and amounts as
 *   strings of digits, or null when the log is no liquidity event
 */
function liquidityEvent(log) {
  if (log.topics.length !== 2) return null;
  const parsed = EVENTS.parseLog(log);
  if (parsed === null) return null;
  const { tokenId, amount0, amount1 } = parsed.args;
  return {
    event: parsed.name,
    nftId: String(tokenId),
    amount0: String(amount0),
    amount1: String(amount1),
  };
}

/**
 * The liquidity events of one receipt, in the order of its logs.
 *
 * @param {{logs: object[]}} receipt - The receipt
 * @param {string} positionManager - The position manager, in any case
 * @returns {object[]} The events, as `liquidityEvent` gives them
 */
function liquidityOf(receipt, positionManager) {
  const events = [];
  for (const log of receipt.logs) {
    if (!sameAddress(log.address, positionManager)) continue;
    const event = liquidityEvent(log);
    if (event !== null) events.push(event);
  }
  return events;
}

/**
 * The record of each transaction the wallet sent to the position manager:
 * its liquidity events.
 *
 * @param {string[]} order - The transactions, by hash in lower case
 * @param {Map<string, object>} receipts - Their receipts, by hash in lower
 *   case, as `readReceipts` (`wallet-history/receipts.js`) gives them
 * @param {string} positionManager - The position manager, in any case
 * @returns {Map<string, {liquidity: object[]}>} Each transaction's record,
 *   by hash in lower case
 */
export function liquidityRecords(order, receipts, positionManager) {
  return new Map(
    order.map((hash) => [
      hash,
      { liquidity: liquidityOf(receipts.get(hash), positionManager) },
    ]),
  );
}
