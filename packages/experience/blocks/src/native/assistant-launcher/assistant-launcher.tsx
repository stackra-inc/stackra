/**
 * Stackra file contract:
 * Purpose: `AssistantLauncher` (native), the button that opens the assistant on a phone: a floating action button
 *          named "Open <name>", with the number of waiting decisions in its name (and in its label when extended).
 * Boundary: it only calls `onPress`; the widget owns the open state. The name carries the count, so a screen reader
 *           hears it without seeing a badge.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 31 and 32); STA-3327; WCAG 2.2 SC 2.5.8, 4.1.2.
 */
import { Fab } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantLauncherProps } from "#native/assistant-launcher/assistant-launcher.props";
import { useNativeAssistantIdentity } from "#native/hooks/use-native-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The launcher of the assistant, on a phone. */
export function AssistantLauncher({
  onPress,
  pending = 0,
  kind = "pill",
  placement = "bottom-end",
}: AssistantLauncherProps): ReactElement {
  const { name, t } = useNativeAssistantIdentity();
  const open = t(K.open, { name });
  const label = pending > 0 ? `${open}. ${t(K.pending, { count: pending })}` : open;
  return (
    <Fab
      label={label}
      icon="sparkles"
      isExtended={kind === "pill"}
      placement={placement}
      onPress={onPress}
    />
  );
}
