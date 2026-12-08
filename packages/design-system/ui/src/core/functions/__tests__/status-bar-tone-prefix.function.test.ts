/**
 * Stackra file contract:
 * Purpose: proves `statusBarTonePrefix` says each tone that carries meaning as its feedback word in the status bar's
 *          prefix pattern, and adds nothing for `default` and `accent`.
 * Boundary: a stand-in translator over the shipped English catalogue, which fills `{tone}` the way ICU fills a plain
 *           argument; no React.
 * Runtime: node
 * Governing contract: STA-3748 (the feedback family); STA-3811 (G4); ADR 0022 (test placement).
 */
import english from "../../../../assets/lang/en/ui.json";
import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import { statusBarTonePrefix } from "#core/functions/status-bar-tone-prefix.function";

/** The shipped English catalogue, by group and name. */
const CATALOGUE: Readonly<Record<string, Readonly<Record<string, unknown>>>> = english;

/** A translator over the English catalogue that fills plain `{name}` arguments, as ICU does. */
const t = (key: string, values?: Readonly<Record<string, unknown>>): string => {
  const [group = "", name = ""] = key.replace("ui::", "").split(".");
  const message = CATALOGUE[group]?.[name];
  if (typeof message !== "string") return key;
  return message.replaceAll(/\{(\w+)\}/g, (match: string, argument: string) => {
    const value = values?.[argument];
    return typeof value === "string" ? value : match;
  });
};

describe("statusBarTonePrefix", () => {
  it("says a state's tone as its word before the item's own", () => {
    const said: [FeedbackTone, string][] = [
      ["success", "Success:"],
      ["warning", "Warning:"],
      ["danger", "Error:"],
      ["ai", "AI:"],
      ["loading", "Loading:"],
    ];
    for (const [tone, words] of said) expect(statusBarTonePrefix(t, tone)).toBe(words);
  });

  it("adds nothing for plain information", () => {
    expect(statusBarTonePrefix(t, "default")).toBeUndefined();
    expect(statusBarTonePrefix(t, "accent")).toBeUndefined();
  });
});
