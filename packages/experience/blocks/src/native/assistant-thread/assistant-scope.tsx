/**
 * Stackra file contract:
 * Purpose: `AssistantScope` (native), the scope line on a phone: what the answer checked, did not check and changed,
 *          each list under its `ui::scope_line.*` heading.
 * Boundary: `ScopeLine` has no native part yet; these are the web part's words, with no new ones. An empty list is not
 *           drawn. Internal to `AssistantParts`.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 10 and 44: the `data-scope` part and the scope line); STA-3327.
 */
import type { ScopePart } from "@stackra/ai/contracts";
import { Stack, Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { NATIVE_PART_KEYS } from "#core/constants/native-part-keys.constant";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** S: the scope line words of `@stackra/ui`. */
const S = NATIVE_PART_KEYS.ui.scope_line;

/** The scope line, on a phone. */
export function AssistantScope({ scope }: { readonly scope: ScopePart }): ReactElement {
  const t = useNativeBlocksText();
  const groups = [
    [S.checked, scope.checked],
    [S.not_checked, scope.notChecked],
    [S.changed, scope.changed],
  ] as const;
  return (
    <Stack testID="assistant-scope" accessibilityLabel={t(S.label)} gap="xs">
      {groups.map(([heading, lines]) =>
        lines.length === 0 ? null : (
          <Text key={heading} type="small" tone="muted">
            {`${t(heading)}: ${lines.join(", ")}`}
          </Text>
        ),
      )}
    </Stack>
  );
}
