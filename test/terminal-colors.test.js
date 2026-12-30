/**
 * Tests for the colors the command lines print in (`lib/terminal-colors.js`).
 * @module test/terminal-colors.test
 *
 * A stream stands in for the terminal, or for a file or a pipe, by its
 * `isTTY`, as Node sets it on `process.stderr`.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { warningText } from "../lib/terminal-colors.js";

describe("warningText", () => {
  it("colors a warning for a terminal as LP Ranger colors its warning: bold Black on Road Sign Yellow", () => {
    /*- ANSI's escape: bold (1), a foreground of Black (#000000) as
     * 38;2;0;0;0, and a background of Road Sign Yellow (#FFCC00) as
     * 48;2;255;204;0, then the text, then the escape that ends them. */
    assert.equal(
      warningText("Look here", { isTTY: true }),
      "\x1b[1;38;2;0;0;0;48;2;255;204;0mLook here\x1b[0m",
    );
  });

  it("leaves a warning as it is for a file or a pipe", () => {
    assert.equal(warningText("Look here", { isTTY: false }), "Look here");
    assert.equal(warningText("Look here", {}), "Look here");
  });
});
