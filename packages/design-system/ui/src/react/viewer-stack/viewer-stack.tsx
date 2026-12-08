/**
 * Stackra file contract:
 * Purpose: the web `ViewerStack`: who else is on this record now, as small overlapping avatars (three by default),
 *          a "+N" count for the rest, read as "and N more", and the counts beside them: "5 viewing · 1 editing".
 *          It draws nothing while nobody else is here.
 * Boundary: composes the house AvatarGroup, which names each person and the rest for a screen reader under the
 *           stack's accessible name ("Also viewing"); the counts are text, so editing is never colour alone. The row
 *           uses logical gaps and the counts are isolated, so it mirrors in right-to-left. The words are the shared
 *           `useViewerStack`, the same on native.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); WCAG 2.2 SC 1.1.1, 1.3.1 and 1.4.1;
 *          STA-3799 (the viewer stack).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { AvatarGroup } from "#react/avatar-group/avatar-group";
import { useViewerStack } from "#react/hooks/use-viewer-stack";
import type { ViewerStackProps } from "#react/viewer-stack/viewer-stack.props";

/** Who else is on this record now. */
export function ViewerStack({
  viewers,
  max = 3,
  size = "sm",
  label,
  className,
  ...rest
}: ViewerStackProps): ReactElement | null {
  const words = useViewerStack(viewers, label);
  if (viewers.length === 0) return null;
  return (
    <div
      data-slot="viewer-stack"
      {...rest}
      className={cn("inline-flex min-w-0 items-center gap-2", className)}
    >
      <AvatarGroup items={viewers} max={max} size={size} label={words.label} />
      <span className="truncate text-xs text-muted tabular-nums">{words.counts}</span>
    </div>
  );
}
