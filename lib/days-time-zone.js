/**
 * The time zone a tool reads the days it is given in: the one typed with
 * `--time-zone`, else `timeZone` in the top settings, else the platform's
 * own.
 * @module lib/days-time-zone
 *
 * What: the Summ sweep reads `--start-date` and `--end-date`, and the
 * balance checker `--date`, as days in this zone, so that a tax period
 * runs by the clock of the user's legal residence. `timeZone` is null in
 * the shipped defaults, the top `config-example.json`, which takes the
 * zone the platform is set to, which its user sets; the user's
 * `config.json` names a zone in its place, for a computer set to another.
 * Time zones come from crypto-price-fetchers: a zone is named in full, by
 * region and city as the IANA time zone database names it, such as
 * America/Chicago, or UTC, by its rules for a time zone
 * (`crypto-price-fetchers/lib/time-zone`), and `--time-zone`'s parser is
 * made from its kind of value `KINDS.timeZone`
 * (`crypto-price-fetchers/lib/settings-schema`), which the top settings'
 * schema checks `timeZone` with too, null aside
 * (`summ-sweep/settings.js`), so one rule checks the option and the
 * setting.
 *
 * How: the platform's zone is read each time it is asked for, when a run
 * needs it, never kept from the moment a module loads; the parser is made
 * when a command line is built.
 *
 * Fit: `summ-sweep/command-line.js` and
 * `check-token-balance/balance-command.js` give `--time-zone` the parser;
 * `summ-sweep/command-line.js` and `check-token-balance/index.js` ask the
 * zone once a run has read its options and, when `--time-zone` was not
 * typed, the top settings (`summ-sweep/settings.js`).
 */

import { KINDS, kindParser } from "crypto-price-fetchers/lib/settings-schema";
import {
  canonicalTimeZone,
  platformTimeZone,
} from "crypto-price-fetchers/lib/time-zone";

/**
 * The parser of `--time-zone`: crypto-price-fetchers' `kindParser` of its
 * kind of value `KINDS.timeZone`. It gives the zone as crypto-price-fetchers'
 * list of time zones spells it, and refuses any other name in the kind's
 * words, as commander shows a refused value.
 *
 * @returns {function(string): string} The parser
 */
export function timeZoneOptionParser() {
  return kindParser(KINDS.timeZone, (text) => canonicalTimeZone(text) ?? text);
}

/**
 * The time zone a run reads its days in.
 *
 * @param {string} [typed] - The zone `--time-zone` gave, when it was typed
 * @param {?string} [setting] - The top settings' `timeZone`, once they hold to their schema: a zone, or null for the platform's own
 * @returns {string} The zone, as crypto-price-fetchers' list of time zones spells it
 * @throws {Error} When neither names a zone and the platform is set to none that list takes, as when it is unknown or named by an abbreviation such as EST5EDT
 */
export function daysTimeZone(typed, setting) {
  const zone = canonicalTimeZone(typed ?? setting) ?? platformTimeZone();
  if (zone !== null) return zone;
  throw new Error(
    "This computer is set to no time zone named in full, such as America/Chicago, to read the days in: give --time-zone, or name the zone in timeZone in your config.json, in the folder of your own files.",
  );
}
