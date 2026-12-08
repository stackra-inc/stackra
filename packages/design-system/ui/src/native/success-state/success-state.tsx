/**
 * Stackra file contract:
 * Purpose: the native `SuccessState`: the last step of a drawer or a wizard. Top to bottom: an outcome icon with a
 *          heading that says what was done, the counts as a `KpiGroup`, each failure with its reason, what happens
 *          next, links to the new records, the step's own follow-ups, and, when nothing failed and there is an
 *          `onFinish`, a countdown that closes the step, shown as text beside a Keep open button.
 * Boundary: the icon has a spoken word and the heading and counts say the same, so colour is never the only signal.
 *           The countdown is text, never motion: the visible seconds are hidden from screen readers, which hear one
 *           announcement when it starts (`AccessibilityInfo`), never one a second. It holds while the app is in the
 *           background and stops for good on Keep open or any touch in the step. A step with a failure never closes
 *           itself.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3747 (plan S4, owner approval 2026-12-08); WCAG 2.2 SC 1.4.1,
 *          2.2.1 and 4.1.3.
 */
import { useEffect, type ReactElement } from "react";
import { AccessibilityInfo, AppState, View } from "react-native";

import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import { SUCCESS_OUTCOME_LOOK } from "#core/constants/success-outcome-look.constant";
import { SUCCESS_STATE_KEYS } from "#core/constants/success-state-keys.constant";
import { successCloseSecondsOf } from "#core/functions/success-close-seconds-of.function";
import { successCountKeysOf } from "#core/functions/success-count-keys-of.function";
import { successOutcomeOf } from "#core/functions/success-outcome-of.function";
import { useSuccessCountdown } from "#react/hooks/use-success-countdown";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import { Heading } from "#native/heading/heading";
import { useNumberFormat } from "#native/hooks/use-number-format";
import { Icon } from "#native/icon/icon";
import { KpiGroup } from "#native/kpi-group/kpi-group";
import { Link } from "#native/link/link";
import { Stat } from "#native/stat/stat";
import type { SuccessStateProps } from "#native/success-state/success-state.props";
import { Text } from "#native/text/text";

/** The keys of SuccessState's own words. */
const K = SUCCESS_STATE_KEYS.ui.success_state;

/** The spoken word of each outcome. */
const OUTCOME_WORD = { done: K.done, partial: K.partial, failed: K.failed_outcome } as const;

/** Whether the person can see the app: in the background or switching away, the countdown holds. */
const isAppVisible = (): boolean =>
  AppState.currentState !== "background" && AppState.currentState !== "inactive";

/** The last step of a drawer or a wizard. */
export function SuccessState({
  title,
  headingLevel = 3,
  counts,
  countLabels,
  failures,
  next,
  links,
  children,
  onFinish,
  closeAfterSeconds,
  className,
}: SuccessStateProps): ReactElement {
  const t = useUiText();
  const format = useNumberFormat();
  const outcome = successOutcomeOf(counts, failures);
  const look = SUCCESS_OUTCOME_LOOK[outcome];
  const seconds = successCloseSecondsOf(closeAfterSeconds);
  const countdown = useSuccessCountdown({
    seconds,
    canClose: outcome === "done",
    isVisible: isAppVisible,
    onFinish,
  });
  const announcement = t(K.closing_announce, { count: seconds });
  // Said once when the countdown starts, with its full length.
  useEffect(() => {
    if (countdown.isRunning) AccessibilityInfo.announceForAccessibility(announcement);
  }, [countdown.isRunning, announcement]);
  const sub = Math.min(headingLevel + 1, 6) as HeadingLevel;
  const shown = successCountKeysOf(counts);
  return (
    // Any touch inside the step means the person is reading or acting: the countdown stops for good.
    <View className={`gap-4 ${className ?? ""}`} onTouchStart={countdown.stop}>
      <View className="flex-row items-start gap-3">
        <Icon name={look.icon} tone={look.tone} size="lg" label={t(OUTCOME_WORD[outcome])} />
        <Heading level={headingLevel} className="flex-1">
          {title}
        </Heading>
      </View>
      {shown.length > 0 ? (
        <KpiGroup label={t(K.counts)}>
          {shown.map((key) => (
            <Stat key={key} label={countLabels?.[key] ?? t(K[key])} value={counts?.[key] ?? 0} />
          ))}
        </KpiGroup>
      ) : null}
      {failures !== undefined && failures.length > 0 ? (
        <View className="gap-2">
          <Heading level={sub} type="h6">
            {t(K.failures)}
          </Heading>
          {failures.map((failure) => (
            <View key={failure.id} className="flex-row items-start gap-2">
              <Icon name="circle-alert" tone="danger" size="sm" />
              <Text type="small" className="flex-1">
                <Text type="small" className="font-medium">
                  {failure.label}
                </Text>{" "}
                {failure.reason}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {next === undefined || next === null ? null : (
        <View className="gap-1">
          <Heading level={sub} type="h6">
            {t(K.next)}
          </Heading>
          <Text type="small">{next}</Text>
        </View>
      )}
      {links !== undefined && links.length > 0 ? (
        <View accessibilityLabel={t(K.links)} className="flex-row flex-wrap gap-x-4 gap-y-1">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </View>
      ) : null}
      {children}
      {countdown.isRunning ? (
        <View className="flex-row flex-wrap items-center gap-2 border-t border-separator pt-3">
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text type="small" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
              {t(K.closing_in, { seconds: format(countdown.remaining) })}
            </Text>
          </View>
          <Button variant="ghost" size="sm" onPress={countdown.stop}>
            {t(K.keep_open)}
          </Button>
        </View>
      ) : null}
    </View>
  );
}
