/**
 * Paces the trace requests of a wallet's history on their own, so an
 * endpoint's limit on its trace methods holds while every other request
 * keeps the pace of the paced provider.
 * @module wallet-history/trace-lane
 *
 * What: a trace replays a transaction, or every transaction of a block,
 * call by call, and an endpoint can limit its trace methods apart from its
 * other requests. rpc.pulsechain.com takes the history's other requests
 * at the shared spacing, the chain's `requestSpacingMs`, shipped as 222
 * milliseconds in the top `config-example.json`, but refuses trace
 * requests sent that close together, with http status 429 and json-rpc
 * error -32005, "rate limit exceeded for trace and debug methods". A
 * wallet's history traces each transaction the wallet sent
 * (`trace_transaction`) and each block that paid it PLS from elsewhere
 * (`trace_block`), one after another. `traceLane` gives those requests a
 * lane of their own, whose turns are a least time apart: the chain's
 * `traceSpacingMs`.
 *
 * How: a trace request waits until the lane's spacing has passed since
 * the trace before it went out, then for its turn in the paced provider
 * every request of the history shares (`wallet-history/paced-provider.js`),
 * whose `inTurn` gives the lane the moment the request goes out, from
 * which the lane counts its spacing. So two trace requests go out at
 * least the lane's spacing apart, however long either waited in the
 * shared queue, and no request of any kind follows another sooner than
 * the shared spacing. Each trace goes as a request of its own, since a
 * json-rpc batch of traces reaches the endpoint as that many trace calls
 * at once.
 *
 * Fit: `summ-sweep/sweep.js` builds a lane for each sweep, from the paced
 * provider and the chain's `traceSpacingMs`; `ownCoinFlows`
 * (`wallet-history/coin-flows.js`) and `walletCoinInflows`
 * (`wallet-history/coin-inflows.js`) send their traces through it.
 */

import { setTimeout as wait } from "node:timers/promises";

/**
 * A lane for trace requests, paced on its own and then in the shared
 * queue.
 *
 * @param {{inTurn: function}} paced - The paced provider every request of
 *   the history shares
 * @param {object} pacing - How the trace requests are paced
 * @param {number} pacing.spacingMs - The least time between two trace
 *   requests going out, in milliseconds
 * @param {function(number): Promise<void>} [pacing.sleep] - Waits a number
 *   of milliseconds; the tests give their own
 * @param {function(): number} [pacing.now] - The time now, in
 *   milliseconds; the tests give their own
 * @returns {{trace: function(string, Array<*>): Promise<*>}}
 *   `trace(method, params)` sends one request of a trace method, such as
 *   `trace_transaction`, in its turn, and gives the endpoint's answer
 */
export function traceLane(paced, { spacingMs, sleep = wait, now = Date.now }) {
  let nextAt = 0;
  return {
    async trace(method, params) {
      const waitMs = nextAt - now();
      if (waitMs > 0) await sleep(waitMs);
      return paced.inTurn((provider) => {
        nextAt = now() + spacingMs;
        return provider.send(method, params);
      });
    },
  };
}
