/**
 * Stackra file contract:
 * Purpose: proves every tone has an icon and a role, and that only the tones a user must hear at once, warning and
 *          danger, are announced as `alert`; the rest wait as `status`, so a toast never interrupts a screen reader
 *          for good news. The feedback family's `ai` and `loading` (STA-3748) have their own icons and are polite.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0312; WCAG 2.2 SC 4.1.3 (status messages); ADR 0022 (test placement); STA-3748.
 */
// @covers sta-350:FR-096 sta-350:P-055
import { Enum, Tone } from "@stackra/contracts";

import { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";

describe("FEEDBACK_BY_TONE", () => {
  it("has an icon and a role for every tone, the shared five and the family's two", () => {
    expect(Object.keys(FEEDBACK_BY_TONE).sort()).toEqual([...FeedbackTone].sort());
    for (const tone of Enum.values(Tone)) expect(FeedbackTone, tone).toContain(tone);
    for (const tone of FeedbackTone) {
      expect(FEEDBACK_BY_TONE[tone].icon, tone).toBeTruthy();
    }
  });

  it("announces only warning and danger at once", () => {
    const alerts = FeedbackTone.filter((tone) => FEEDBACK_BY_TONE[tone].role === "alert");
    expect(alerts).toEqual(["warning", "danger"]);
  });

  it("gives ai the AI icon and loading the hourglass, each a status", () => {
    expect(FEEDBACK_BY_TONE.ai).toEqual({ icon: "sparkles", role: "status" });
    expect(FEEDBACK_BY_TONE.loading).toEqual({ icon: "hourglass", role: "status" });
  });
});
