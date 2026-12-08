/**
 * Stackra file contract:
 * Purpose: the native `ViewerStack`: who else is on this record now, as small overlapping avatars (three by
 *          default), a "+N" count for the rest, read as "and N more", and the counts beside them: "5 viewing · 1
 *          editing". It draws nothing while nobody else is here.
 * Boundary: composes the house AvatarGroup, which reads as one image named "Also viewing: Sara, Omar and 3 more
 *           people"; the counts are text, so editing is never colour alone. Uniwind's `flex-row` follows the layout
 *           direction and the counts are isolated, so it mirrors in right-to-left. The words are the shared
 *           `useViewerStack`, the same on web.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-3799 (the viewer stack).
 */
import type { ReactElement } from "react";
import { View } from "react-native";

import { useViewerStack } from "#react/hooks/use-viewer-stack";
import { AvatarGroup } from "#native/avatar-group/avatar-group";
import { Text } from "#native/text/text";
import type { ViewerStackProps } from "#native/viewer-stack/viewer-stack.props";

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
    <View {...rest} className={`flex-row items-center gap-2 ${className ?? ""}`}>
      <AvatarGroup items={viewers} max={max} size={size} label={words.label} />
      <Text type="small" tone="muted" isTruncated>
        {words.counts}
      </Text>
    </View>
  );
}
