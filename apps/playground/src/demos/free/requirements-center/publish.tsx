/**
 * Stackra file contract:
 * Purpose: the "publish" demo of the web RequirementsCenter: a member's App Store and Google Play requirements; press
 *          one for its steps, answer it, run its check, mark it done or write to support, each after a short fake
 *          round trip.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           The requirements are fictional data in English and Arabic, as the server sends them.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); ADR 0545; STA-3735.
 */
import { RequirementsCenter } from "@stackra/ui/react";

import { useDemoRequirements } from "#src/demos/free/requirements-center/use-demo-requirements";

/** RequirementsCenter: Publish your app. */
export default function Publish() {
  const { checklists, actions } = useDemoRequirements();
  return <RequirementsCenter checklists={checklists} {...actions} />;
}
