/**
 * Stackra file contract:
 * Purpose: the "kinds" demo of the web assistant-marker: the marker on content the assistant made, and on a field the assistant filled that awaits a check.
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { Surface, AssistantMarker, Text, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_MARKER_KEYS } from "#src/demos/free/assistant-marker/assistant-marker-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_MARKER_KEYS.assistant_marker;

/** Assistant marker: kinds. */
export default function Kinds() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div className="grid max-w-md gap-4">
      <Surface variant="default" className="grid gap-2 p-3">
        <Text type="small">
          <bdi>{t(K.content)}</bdi>
        </Text>
        <AssistantMarker />
      </Surface>
      <Surface variant="default" className="grid gap-2 p-3">
        <Text type="small">
          <bdi>{t(K.field)}</bdi>
        </Text>
        <AssistantMarker needsReview />
      </Surface>
    </div>
  );
}
