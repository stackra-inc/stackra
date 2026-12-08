/**
 * Stackra file contract:
 * Purpose: the "phone" demo of the web Stepper: six steps of a project across the top of a 360px frame, the
 *          narrowest phone width, where each label has a column about 60px wide. The labels wrap inside their own
 *          steps with a gap between neighbours, in English and in Arabic (STA-3709).
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown. The frame is
 *           the phone width; the fix itself lives in the Stepper, not here.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3709.
 */
import { Stepper, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { STEPPER_KEYS } from "#src/demos/free/stepper/stepper-keys.constant";

/** The demo's keys. */
const K = STEPPER_KEYS.stepper.phone;

/** Stepper: six steps at phone width. */
export default function Phone() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    // `w-90` is 22.5rem, 360px: the narrowest phone width, so the frame shows the phone layout on any screen.
    <div className="w-90 max-w-full">
      <Stepper
        label={t(K.label)}
        currentStep="specify"
        steps={[
          { id: "define", label: t(K.define) },
          { id: "specify", label: t(K.specify) },
          { id: "plan", label: t(K.plan) },
          { id: "build", label: t(K.build) },
          { id: "review", label: t(K.review) },
          { id: "ship", label: t(K.ship) },
        ]}
      />
    </div>
  );
}
