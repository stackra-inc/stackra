/**
 * Stackra file contract:
 * Purpose: proves `visibleStopWord(word, name)`: the short Stop word is shown while the button's name holds it (in
 *          any case, in any script), and the name itself is shown when it does not, so the visible text is always part
 *          of the accessible name (WCAG 2.2 SC 2.5.3, label in name).
 * Boundary: pure strings; renders nothing.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); WCAG 2.2 SC 2.5.3; STA-3212.
 */
import { visibleStopWord } from "#core/functions/visible-stop-word.function";

describe("visibleStopWord (STA-3212)", () => {
  it("shows the short word while the name holds it", () => {
    expect(visibleStopWord("Stop", "Stop generating")).toBe("Stop");
    expect(visibleStopWord("Stoppen", "Antwort stoppen")).toBe("Stoppen");
    expect(visibleStopWord("إيقاف", "إيقاف الرد")).toBe("إيقاف");
  });

  it("shows the name when a caller's name does not hold the word", () => {
    expect(visibleStopWord("Stop", "Cancel reply")).toBe("Cancel reply");
    expect(visibleStopWord("إيقاف", "أوقف")).toBe("أوقف");
  });
});
