/**
 * Serves a stand-in chain over http on the computer, for tests of a
 * program that asks an rpc endpoint by its url.
 * @module test/helpers/served-chain
 *
 * What: a program a test starts in a child process, or one that builds its
 * own ethers provider from a url, reaches the chain only over http, so a
 * stand-in chain held in memory (`stand-in-chain.js`) has to answer there.
 * `servedChain` serves one on a free port of the computer's own address.
 *
 * How: each request's body is a json-rpc request, or a batch of them, which
 * the chain answers one by one, in a batch when they came in one. The
 * server keeps each request's method and the time it came in, so a test
 * can check which methods a run asked, and how far apart they came.
 *
 * Fit: `test/run-programmatically.test.js` runs the doc's examples against
 * it, and `test/rpc-call.test.js` and `test/rpc-call-command.test.js` the
 * rpc call, as a module and as a command.
 */

import http from "node:http";

/**
 * Serves a stand-in chain's answers to json-rpc requests, one or a batch,
 * over http on the computer.
 *
 * @param {{answer: function(Object): Object}} chain - The stand-in chain
 * @returns {Promise<{url: string, requests: Array<{method: string, at: number}>, close: function(): Promise<void>}>}
 *   Its url; each request it answered, its method and the time it came in,
 *   in milliseconds since 1970, in the order they came; and a way to stop it
 */
export async function servedChain(chain) {
  const requests = [];
  const answer = (one) => {
    requests.push({ method: one.method, at: Date.now() });
    return chain.answer(one);
  };
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const parsed = JSON.parse(body);
      const answers = Array.isArray(parsed)
        ? parsed.map((one) => answer(one))
        : answer(parsed);
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(answers));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
