/**
 * Stackra file contract:
 * Purpose: the "basics" demo of the web PlanView: a plan to chase late orders, one step done and one in progress.
 * Boundary: a demo with no props: @stackra/ui only, every word from the catalogue. The same file is the preview and
 *           the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0538 (decision 44).
 */
import { PlanView, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { PLAN_VIEW_KEYS } from "#src/demos/free/plan-view/plan-view-keys.constant";

/** The demo's keys. */
const K = PLAN_VIEW_KEYS.plan_view.basics;

/** Plan view: a plan to chase late orders, one step done and one in progress. */
export default function Basics() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <PlanView
      className="w-full max-w-md"
      title={t(K.title)}
      steps={[
        { id: "find", title: t(K.find), state: "done", detail: t(K.found) },
        { id: "draft", title: t(K.draft), state: "doing" },
        { id: "send", title: t(K.send), state: "todo" },
      ]}
    />
  );
}
