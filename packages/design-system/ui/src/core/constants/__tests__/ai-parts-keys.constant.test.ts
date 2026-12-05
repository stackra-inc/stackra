/**
 * Stackra file contract:
 * Purpose: proves the PromptInput's visible Stop word (`ui::prompt_input.stop_word`) is written in all seven
 *          languages, and that each language's Stop button name (`ui::prompt_input.stop`) holds that word, so a
 *          person who says the visible word to voice control reaches the button (WCAG 2.2 SC 2.5.3, label in name).
 * Boundary: reads the `ui.json` catalogues as data; renders nothing.
 * Runtime: node
 * Governing contract: ADR 0403 (seven languages); ADR 0022 (test placement); WCAG 2.2 SC 2.5.3; STA-3212.
 */
import ar from "../../../../assets/lang/ar/ui.json";
import de from "../../../../assets/lang/de/ui.json";
import en from "../../../../assets/lang/en/ui.json";
import es from "../../../../assets/lang/es/ui.json";
import fr from "../../../../assets/lang/fr/ui.json";
// Not `it`, which would hide the test function.
import italian from "../../../../assets/lang/it/ui.json";
import nl from "../../../../assets/lang/nl/ui.json";
import { AI_PARTS_KEYS } from "#core/constants/ai-parts-keys.constant";

/** Each locale's composer words, as the catalogue holds them. */
const CATALOGUES: Readonly<Record<string, { readonly prompt_input: Record<string, string> }>> = {
  ar,
  de,
  en,
  es,
  fr,
  it: italian,
  nl,
};

describe("the PromptInput Stop word (STA-3212)", () => {
  it("is a key of the AI parts", () => {
    expect(AI_PARTS_KEYS.ui.prompt_input.stop_word).toBe("ui::prompt_input.stop_word");
  });

  it.each(Object.keys(CATALOGUES))(
    "is written in %s and held by the Stop button's name",
    (locale) => {
      const words = CATALOGUES[locale]?.prompt_input ?? {};
      const word = words["stop_word"] ?? "";
      expect(word.trim()).not.toBe("");
      expect((words["stop"] ?? "").toLocaleLowerCase(locale)).toContain(
        word.toLocaleLowerCase(locale),
      );
    },
  );
});
