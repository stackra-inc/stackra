/**
 * Stackra file contract:
 * Purpose: the native (phone) `ApprovalCard` (STA-3297): a tool call that waits for a person, with what will run, its
 *          input, its risk, and Approve and Deny while requested; once answered or expired, one status line (and a
 *          denied call's reason) that is announced on a change, on iOS and Android alike. The same contract as the web
 *          card, laid out for a thumb: the two buttons share the row's width, so each is a large target. Its name is its
 *          heading, a header focus stop.
 * Boundary: it runs nothing: the host answers the run from `onApprove` or `onDeny` (ADR 0021). The platform Text lays
 *           out each value in its own script's direction, so an Arabic value reads right to left.
 * Runtime: react-native
 * Governing contract: ADR 0507 (Ask Tamo: AI slots in the design system); ADR 0021 (a write waits for a person);
 *                     ADR 0302 (decision 3: one API on web and native); STA-3297 (review M4); WCAG 2.2 SC 1.3.1,
 *                     2.5.8, 4.1.3.
 */
import { useEffect, useRef, type ReactElement } from "react";
import { AccessibilityInfo, View } from "react-native";

import { TAMO_KEYS } from "#core/constants/tamo-keys.constant";
import { deprecatedAlias } from "#core/functions/deprecated-alias.function";
import { isDevelopment } from "#core/functions/is-development.function";
import type { ApprovalCardProps } from "#native/approval-card/approval-card.props";
import { Button } from "#native/button/button";
import { Chip } from "#native/chip/chip";
import { PropertyList } from "#native/property-list/property-list";
import { TamoMark } from "#native/tamo-mark/tamo-mark";
import { Text } from "#native/text/text";
import { useUiText } from "#react/hooks/use-ui-text";

/** K: the Tamo words. */
const K = TAMO_KEYS.ui.tamo;

/** The status line's word for each answered state. */
const STATUS_KEY = Object.freeze({
  approved: K.approved,
  denied: K.denied,
  expired: K.expired,
} as const);

/** A tool call Tamo wants to run, for the person to approve or deny, on a phone. */
export function ApprovalCard({
  title,
  fields,
  risk,
  status,
  onApprove,
  onDeny,
  isLoading,
  isPending,
  reason,
  className,
}: ApprovalCardProps): ReactElement {
  // STA-3297: `isLoading` is the kit's busy name; `isPending` still works, with a development warning
  const isInFlight =
    deprecatedAlias(
      "ApprovalCard",
      { name: "isLoading", value: isLoading },
      { name: "isPending", value: isPending },
      isDevelopment(),
    ) ?? false;
  const t = useUiText();
  const heading = title ?? t(K.approval_title);
  const statusWords =
    status === "requested"
      ? undefined
      : [t(STATUS_KEY[status]), status === "denied" ? reason : undefined]
          .filter(Boolean)
          .join(". ");
  // Announce an answered or expired status on both platforms (review M4): `accessibilityLiveRegion` reaches TalkBack
  // only, and a region mounted already filled may not be read at all. Only a change announces, never the first render.
  const shown = useRef(status);
  useEffect(() => {
    if (shown.current === status) return;
    shown.current = status;
    if (statusWords) AccessibilityInfo.announceForAccessibility(statusWords);
  }, [status, statusWords]);
  return (
    <View
      testID="approval-card"
      className={[
        "gap-3 rounded-[var(--radius-container)] border border-separator bg-surface p-3",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <View className="flex-row items-center gap-2">
        <TamoMark size="sm" />
        {/* the card's name is its heading, a focus stop screen readers reach (a plain View's label is not) */}
        <Text type="small" accessibilityRole="header" className="min-w-0 flex-1">
          {heading}
        </Text>
        {risk === undefined ? null : (
          <Chip size="sm" tone="warning">
            {t(K.risk, { level: risk })}
          </Chip>
        )}
      </View>
      {fields.length === 0 ? null : (
        <PropertyList
          items={fields.map((field, index) => ({
            id: String(index),
            label: field.label,
            value: field.value,
          }))}
        />
      )}
      {status === "requested" ? (
        <>
          <Text type="small" tone="muted">
            {t(K.approval_waiting)}
          </Text>
          {/* a thumb row: each button takes half the width, a large target (WCAG 2.2 SC 2.5.8) */}
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button isFullWidth isDisabled={isInFlight} onPress={onApprove}>
                {t(K.approve)}
              </Button>
            </View>
            <View className="flex-1">
              <Button isFullWidth variant="secondary" isDisabled={isInFlight} onPress={onDeny}>
                {t(K.deny)}
              </Button>
            </View>
          </View>
        </>
      ) : (
        // Android's polite live region beside the announcement above; no role (`summary` is iOS's launch summary)
        <View accessibilityLiveRegion="polite" className="gap-1">
          <Text type="small">{t(STATUS_KEY[status])}</Text>
          {status === "denied" && reason ? (
            <Text type="small" tone="muted">
              {reason}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
