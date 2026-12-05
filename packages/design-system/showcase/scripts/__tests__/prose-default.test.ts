/**
 * Stackra file contract:
 * Purpose: unit tests of `proseDefault` and `statesDefault` (STA-3297): a default stated as a literal reads as the
 *          structured value (an explanation after a colon left out, review M6), words that are no literal stay a note,
 *          and phrases that only mention the word "default" do not count.
 * Boundary: pure functions over strings; reads no file.
 * Runtime: node
 * Governing contract: STA-3297 (defaults stated only in prose become structured).
 */
import { describe, expect, it } from "vitest";

import { proseDefault } from "../prose-default.function.ts";
import { statesDefault } from "../states-default.function.ts";

describe("proseDefault", () => {
  // a literal becomes the structured value
  it.each([
    ["How far down, in pixels, before the button shows. Defaults to 400.", "400"],
    ["False to hide the text. Defaults to true.", "true"],
    ["The chip's size; defaults to `sm`.", "sm"],
    ["The plot's height in pixels; 240 by default.", "240"],
    ["Draws the value axis; off by default, since the tooltip carries the values.", "false"],
    ["The value axis' scale: `linear` (the default) or `log`.", "linear"],
    ["How each block sits: `stretch` (full width, the default), `start` or `end`.", "stretch"],
    ["`menu` (the default: apply, save and manage), `tabs` or `chips`.", "menu"],
    ["The colours: `accent` steps (the default) or the `categorical` set.", "accent"],
    ["True (the default): pressing a picture opens it.", "true"],
    ["True, the default, to close the overlay on a press outside it.", "true"],
    ["The starting expanded width in pixels. Defaults to 256 (16 rem).", "256"],
    ['The copy button\'s accessible name; "Copy" by default.', '"Copy"'],
    // review M6: the explanation after a colon is not part of the value
    [
      "True binds Mod+1 to Mod+9 to the first nine tabs. Off by default: browsers use Mod+1 to Mod+9 to switch tabs.",
      "false",
    ],
    ["The heading level of the title. Defaults to 2: the page keeps its own `h1`.", "2"],
  ])("reads %j as the value %j", (description, value) => {
    expect(statesDefault(description)).toBe(true);
    expect(proseDefault(description)).toEqual({ value });
  });

  // words that are no literal stay a note, so prose is never mistaken for a value
  it.each([
    ["The day the presets count from; defaults to today.", "today"],
    // an unquoted key chord or time is no code literal, so it stays a note too
    ["Pressing `confirmShortcut` (Mod+Enter by default) while it is open.", "Mod+Enter"],
    ["The starting time; defaults to 12:00.", "12:00"],
    [
      "Shows the legend; on by default when there are two series or more.",
      "true when there are two series or more",
    ],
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
  ])("keeps %j as the note %j", (description, note) => {
    expect(statesDefault(description)).toBe(true);
    expect(proseDefault(description)).toEqual({ note });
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
