/**
 * Stackra file contract:
 * Purpose: proves every word of the one error list (`FAILURE_KEYS`: each kind's title and description, each step's
 *          label, the reference line and its copy button) exists, not empty, in all seven catalogues this package
 *          ships, and that the reference line names its `{reference}` in each.
 * Boundary: reads the shipped catalogue files; the ICU check of every key is the repository's catalogue gate.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0403 (seven languages); STA-3746 (one error list).
 */
import ar from "../../../../assets/lang/ar/ui.json";
import de from "../../../../assets/lang/de/ui.json";
import en from "../../../../assets/lang/en/ui.json";
import es from "../../../../assets/lang/es/ui.json";
import fr from "../../../../assets/lang/fr/ui.json";
import italian from "../../../../assets/lang/it/ui.json";
import nl from "../../../../assets/lang/nl/ui.json";
import { FAILURE_KEYS } from "#core/constants/failure-keys.constant";

/** The seven catalogues, by locale. */
const CATALOGUES: Readonly<Record<string, unknown>> = { ar, de, en, es, fr, it: italian, nl };

/** Every key under a branch of typed keys. */
const leavesOf = (node: unknown): string[] =>
  typeof node === "string" ? [node] : Object.values(node as object).flatMap(leavesOf);

/** The message a `ui::a.b` key names in one catalogue, or undefined. */
const messageOf = (catalogue: unknown, key: string): unknown =>
  key
    .replace(/^ui::/u, "")
    .split(".")
    .reduce<unknown>(
      (node, segment) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[segment]
          : undefined,
      catalogue,
    );

describe("FAILURE_KEYS", () => {
  const keys = leavesOf(FAILURE_KEYS);

  it("holds a title and a description for every kind, four steps and the reference words", () => {
    expect(keys).toHaveLength(11 * 2 + 4 + 2);
  });

  it.each(Object.keys(CATALOGUES))("has every word in the %s catalogue", (locale) => {
    for (const key of keys) {
      const message = messageOf(CATALOGUES[locale], key);
      expect(typeof message === "string" && message.trim() !== "" ? key : `missing ${key}`).toBe(
        key,
      );
    }
    expect(String(messageOf(CATALOGUES[locale], FAILURE_KEYS.ui.failure.reference))).toContain(
      "{reference}",
    );
  });
});
