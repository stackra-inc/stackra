/**
 * Stackra file contract:
 * Purpose: unit tests of `proseDefault` and `statesDefault` (STA-3297): every way the props files state a default in
 *          words reads as the structured value, and phrases that only mention the word "default" do not count.
 * Boundary: pure functions over strings; reads no file.
 * Runtime: node
 * Governing contract: STA-3297 (defaults stated only in prose become structured).
 */
import { describe, expect, it } from "vitest";

import { proseDefault } from "../prose-default.function.ts";
import { statesDefault } from "../states-default.function.ts";

describe("proseDefault", () => {
  it.each([
    ["How far down, in pixels, before the button shows. Defaults to 400.", "400"],
    ["False to hide the text. Defaults to true.", "true"],
    ["The chip's size; defaults to `sm`.", "sm"],
    ["The plot's height in pixels; 240 by default.", "240"],
    ["Draws the value axis; off by default, since the tooltip carries the values.", "false"],
    [
      "Shows the legend; on by default when there are two series or more.",
      "true when there are two series or more",
    ],
    ["The value axis' scale: `linear` (the default) or `log`.", "linear"],
    ["How each block sits: `stretch` (full width, the default), `start` or `end`.", "stretch"],
    ["`menu` (the default: apply, save and manage), `tabs` or `chips`.", "menu"],
    ["The colours: `accent` steps (the default) or the `categorical` set.", "accent"],
    ["True (the default): pressing a picture opens it.", "true"],
    ["True, the default, to close the overlay on a press outside it.", "true"],
    ["Pressing `confirmShortcut` (Mod+Enter by default) while it is open.", "Mod+Enter"],
    ["The starting expanded width in pixels. Defaults to 256 (16 rem).", "256"],
    ["The speeds offered; defaults to 0.5, 1, 1.25, 1.5 and 2.", "0.5, 1, 1.25, 1.5 and 2"],
    [
      "The cancel button's name. Defaults to the `ui` catalogue's \"Cancel\".",
      'the `ui` catalogue\'s "Cancel"',
    ],
    [
      "Stacks the series; side by side (bars) or overlapping (areas, lines) by default.",
      "side by side (bars) or overlapping (areas, lines)",
    ],
    [
      "The series drawn as lines; by default the last series is the line.",
      "the last series is the line",
    ],
    [
      "It defaults to true outside production, because a server message is internal.",
      "true outside production",
    ],
  ])("reads %j as %j", (description, expected) => {
    expect(statesDefault(description)).toBe(true);
    expect(proseDefault(description)).toBe(expected);
  });

  it("reads nothing where no default is stated", () => {
    expect(proseDefault("The button's accessible name.")).toBeUndefined();
  });
});

describe("statesDefault", () => {
  it.each([
    "Overrides the default DOM element with a custom render function.",
    "Calling `preventDefault` skips that.",
    "HeroUI's own name for it is `isDefaultOpen`.",
    "The default slot of the card.",
  ])("does not count %j", (description) => {
    expect(statesDefault(description)).toBe(false);
  });
});
