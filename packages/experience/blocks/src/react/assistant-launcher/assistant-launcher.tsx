/**
 * Stackra file contract:
 * Purpose: `AssistantLauncher`, the button that opens the assistant: the assistant's mark, its name on a pill, and the
 *          count of decisions waiting for the person; it floats at the inline end (or start) of the screen, or sits in
 *          the top bar.
 * Boundary: presentation only; the open state is the widget's. Its name is "Open <name>" plus the waiting decisions in
 *           words, so a screen reader hears the count the badge shows (WCAG 2.2 SC 1.1.1, 4.1.2). It says whether the
 *           panel is open (`aria-expanded`) and which one (`aria-controls`). Logical insets (`end-4`, `start-4`) flip
 *           with the direction, so it sits at the reading end in Arabic too.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 31 and 32); WCAG 2.2 SC 1.1.1, 2.1.1, 4.1.2; ADR 0060 (right to left).
 */
import { Button, AssistantMark } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantLauncherProps } from "#react/assistant-launcher/assistant-launcher.props";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** Where each floating position puts the launcher. */
const POSITION = Object.freeze({
  "top-bar": "",
  "end-bottom": "fixed bottom-4 end-4 z-40",
  "start-bottom": "fixed bottom-4 start-4 z-40",
} as const);

/** The button that opens the assistant. */
export function AssistantLauncher({
  isOpen,
  onPress,
  pending = 0,
  controls,
  kind = "pill",
  position = "end-bottom",
  className,
}: AssistantLauncherProps): ReactElement {
  const { name, t } = useAssistantIdentity();
  const open = t(K.open, { name });
  const label = pending > 0 ? `${open}. ${t(K.pending, { count: pending })}` : open;
  return (
    <Button
      label={label}
      variant={kind === "pill" ? "primary" : "secondary"}
      onPress={onPress}
      aria-expanded={isOpen}
      aria-haspopup="dialog"
      {...(controls === undefined ? {} : { "aria-controls": controls })}
      data-slot="assistant-launcher"
      data-kind={kind}
      data-decisions={pending > 0 ? pending : undefined}
      className={[POSITION[position], kind === "pill" ? "" : "rounded-full", className]
        .filter(Boolean)
        .join(" ")}
    >
      <AssistantMark size="sm" />
      {kind === "pill" ? <span>{name}</span> : null}
      {pending > 0 ? (
        <span
          aria-hidden="true"
          data-slot="assistant-launcher-pending"
          className="min-w-5 rounded-full bg-danger px-1 text-xs text-danger-foreground"
        >
          {pending}
        </span>
      ) : null}
    </Button>
  );
}
