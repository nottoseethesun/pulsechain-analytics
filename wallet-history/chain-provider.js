/**
 * Builds the ethers provider a program asks the chain's rpc endpoint
 * through, from the chain's facts in the settings.
 * @module wallet-history/chain-provider
 *
 * What: every program of the repo that reads the chain over the long run of
 * a wallet's history, or a request at a time, asks one endpoint, through an
 * ethers provider: the object of the ethers library that sends a program's
 * json-rpc requests to an endpoint and reads its answers. `chainProvider`
 * builds that provider from the chain's facts, the top settings'
 * `pulsechain`: the endpoint's url, the chain's id and the most requests
 * one batch may hold.
 *
 * How: an ethers provider asks a new endpoint for its chain's id before it
 * sends anything else, unless it is handed the network up front. Given the
 * chain's id from the settings as a static network, it never asks, so a
 * program's first request is its own, and an endpoint of another chain
 * cannot change the id the program works with. The provider gathers the
 * requests a program makes together into json-rpc batches, at most
 * `batchSize` to a batch.
 *
 * Fit: the Summ sweep builds its provider here (`summ-sweep/command-line.js`),
 * and so does the rpc call (`rpc-call/call.js`). Each wraps the provider in
 * the paced provider (`paced-provider.js`), which spaces its requests.
 */

import { JsonRpcProvider, Network } from "ethers";

/**
 * An ethers provider of the chain's endpoint, which takes the chain's id
 * from the settings rather than asking the endpoint, and gathers requests
 * made together into batches.
 *
 * @param {object} chain - The chain's facts, as the top settings give them under `pulsechain`
 * @param {string} chain.rpcEndpoint - The endpoint's url
 * @param {number} chain.chainId - The chain's id
 * @param {number} chain.batchSize - The most requests one batch holds
 * @returns {JsonRpcProvider} The provider
 */
export function chainProvider(chain) {
  const network = Network.from(chain.chainId);
  return new JsonRpcProvider(chain.rpcEndpoint, network, {
    staticNetwork: network,
    batchMaxCount: chain.batchSize,
  });
}
