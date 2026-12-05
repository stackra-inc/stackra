/**
 * Stackra file contract:
 * Purpose: `AssistantSheet` (native), the assistant in a form sheet on a phone: a detented bottom sheet titled with the
 *          assistant's mark and name, holding the state line, the conversation and the composer.
 * Boundary: a block under `AssistantProvider`. The detents are shares of the screen (`0.6` rests at 60 %); the full
 *           height is always the last stop, so a detent of 1 or more is dropped, and one at or under 0 too. Left out,
 *           the configuration's `placement.native.detents` apply. The sheet closes on a swipe or its close button,
 *           and opens nothing on the network itself.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 31 and 32, and the plan's phase 3 sketch: `presentation="formSheet"` with
 *                     detents); STA-3327.
 */
import { AssistantContext } from "@stackra/ai/hooks";
import { AssistantMark, Cluster, Sheet, Stack, Text } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { AssistantComposer } from "#native/assistant-composer/assistant-composer";
import type { AssistantSheetProps } from "#native/assistant-sheet/assistant-sheet.props";
import { AssistantStatus } from "#native/assistant-status/assistant-status";
import { AssistantThread } from "#native/assistant-thread/assistant-thread";
import { useNativeAssistantIdentity } from "#native/hooks/use-native-assistant-identity";

/** The detents when neither the props nor the configuration give any. */
const DEFAULT_DETENTS: readonly number[] = Object.freeze([0.6]);

/** The assistant's form sheet, on a phone. */
export function AssistantSheet({
  isOpen,
  onOpenChange,
  detents,
  maxLength,
}: AssistantSheetProps): ReactElement {
  const { name } = useNativeAssistantIdentity();
  const configured = useContext(AssistantContext)?.config?.placement.native?.detents;
  const stops = (detents ?? configured ?? DEFAULT_DETENTS)
    .filter((share) => share > 0 && share < 1)
    .map((share) => `${Math.round(share * 100)}%` as const);
  return (
    <Sheet isOpen={isOpen} onOpenChange={onOpenChange} snapPoints={stops} label={name}>
      <Sheet.Header>
        <Sheet.Title>
          <Cluster gap="sm" align="center">
            <AssistantMark size="md" />
            <Text>{name}</Text>
          </Cluster>
        </Sheet.Title>
      </Sheet.Header>
      <Sheet.Body>
        <Stack gap="md" className="min-h-0 flex-1">
          <AssistantStatus />
          <AssistantThread />
        </Stack>
      </Sheet.Body>
      <Sheet.Footer>
        <AssistantComposer maxLength={maxLength} />
      </Sheet.Footer>
    </Sheet>
  );
}
