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
 * setting. Each help names, beside `--time-zone`, the zone a run takes
 * when the option is not typed, as x1-validator-analytics' help names its
 * own.
 *
 * How: the platform's zone is read each time it is asked for, when a run
 * needs it, never kept from the moment a module loads; the parser is made
 * when a command line is built. The zone the help names is worked out only
 * when the help is shown, through commander's `configureHelp`, so a run
 * reads no settings for it, and the balance checker's run at a block,
 * which reads no day, still reads no top `config.json`.
 *
 * Fit: `summ-sweep/command-line.js` and
 * `check-token-balance/balance-command.js` give `--time-zone` the parser
 * and the help's words (`timeZoneHelp`), with a function that reads the
 * top settings' `timeZone`, which their callers give;
 * `summ-sweep/command-line.js` and `check-token-balance/index.js` ask the
 * zone once a run has read its options and, when `--time-zone` was not
 * typed, the top settings (`summ-sweep/settings.js`).
 */

import { Help } from "commander";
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

/**
 * The words the help gives for the zone a run reads its days in when
 * `--time-zone` is not typed, as `daysTimeZone` takes it: the top
 * settings' `timeZone`, else the zone the platform is set to. Settings
 * that cannot be read, which a run that reads them names, give no zone.
 *
 * @param {function(): ?string} readSetting - Reads the top settings' `timeZone`, throwing when they cannot be read, as `readTopSettings` does
 * @returns {string} The words
 */
function defaultZoneWords(readSetting) {
  let setting;
  try {
    setting = readSetting();
  } catch {
    return "unknown, since the settings that name it cannot be read";
  }
  const set = canonicalTimeZone(setting);
  if (set !== null) return `${set}, the timeZone of your config.json`;
  const platform = platformTimeZone();
  return platform === null
    ? "none, since this computer is set to no time zone named in full"
    : `${platform}, the zone this computer is set to`;
}

/**
 * The settings of a help, for commander's `configureHelp`, that add to
 * `--time-zone`'s description the zone a run reads its days in when the
 * option is not typed (`defaultZoneWords`). Commander asks an option's
 * description only when it shows the help, so the settings are read then,
 * and a run reads none for it.
 *
 * @param {function(): ?string} readSetting - Reads the top settings' `timeZone`, throwing when they cannot be read, as `readTopSettings` does
 * @returns {{optionDescription: function(import('commander').Option): string}} The help's settings
 */
export function timeZoneHelp(readSetting) {
  return {
    optionDescription(option) {
      const words = Help.prototype.optionDescription.call(this, option);
      return option.long === "--time-zone"
        ? `${words} (default: ${defaultZoneWords(readSetting)})`
        : words;
    },
  };
}
