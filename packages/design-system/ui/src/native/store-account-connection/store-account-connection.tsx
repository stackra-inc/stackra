/**
 * Stackra file contract:
 * Purpose: the native `StoreAccountConnection`: one of the member's own store accounts (App Store or Google Play),
 *          brought in by invite like a cloud connection. A `Card` with the store's logo, name and description, a
 *          `StatusBadge` for the state (not connected, invited, verified, revoked) in a polite live region, the next
 *          step, and while invited the numbered steps, each e-mail to invite as left-to-right `Code` with a
 *          `CopyButton`, the platform's own steps marked, and the apps still missing or held elsewhere. Once verified
 *          it lists the apps and when and by whom it was added. The actions follow the state (Start, "I've sent the
 *          invite", Check connection, Disconnect, Connect again), each shown only with its handler; while the next
 *          step is the platform's, a "waiting for us" line shows and Check is not the main action. A state change is
 *          announced (the live region on Android, an announcement on iOS), and turning verified plays the success
 *          haptic.
 * Boundary: builds on `#native/card/card`, `#native/status-badge/status-badge`, `#native/button/button`,
 *           `#native/copy-button/copy-button`, `#native/code/code`, `#native/icon/icon` and `#native/text/text`; the
 *           invite itself is the app's (`@stackra/infra-mobile`). Every default word comes from the `ui` catalogue in
 *           seven languages through the shared `useUiText`. Rows follow the layout direction, so it mirrors in Arabic;
 *           the e-mail is isolated left to right inside the Arabic text.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); ADR 0439 (decision 8); ADR 0545 (proposed,
 *          stackra-inc/stackra#1602); STA-3666.
 */
import { useEffect, useRef } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import type { ReactElement } from "react";

import { STORE_ACCOUNT_CONNECTION_KEYS } from "#core/constants/store-account-connection-keys.constant";
import { STORE_ACCOUNT_TONE } from "#core/constants/store-account-tone.constant";
import { isolateText } from "#core/functions/isolate-text.function";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { Button } from "#native/button/button";
import { Card } from "#native/card/card";
import { Code } from "#native/code/code";
import { CopyButton } from "#native/copy-button/copy-button";
import { haptics } from "#native/haptics/haptics";
import { Icon } from "#native/icon/icon";
import { StatusBadge } from "#native/status-badge/status-badge";
import { Text } from "#native/text/text";
import type { StoreAccountConnectionProps } from "#native/store-account-connection/store-account-connection.props";
import { useUiText } from "#react/hooks/use-ui-text";

const K = STORE_ACCOUNT_CONNECTION_KEYS.ui.store_account_connection;

/** The platform's own steps: while one is next, the member waits and Check is not the main action. */
const PLATFORM_STEPS: ReadonlySet<string> = new Set(["asc_accept_invite", "asc_create_key"]);

/** A list of app ids for one line of text, each isolated left to right inside any sentence. */
function list(items: readonly string[]): string {
  return items.map((item) => isolateText(item, "ltr")).join(", ");
}

/** A member's own store account, its state, the next step and the actions that move it. */
export function StoreAccountConnection({
  store,
  status,
  title,
  description,
  logo,
  steps,
  nextStep,
  apps,
  missingApps,
  claimedApps,
  addedAt,
  addedBy,
  isLoading,
  onStart,
  onMarkSent,
  onCheck,
  onDisconnect,
  ...rest
}: StoreAccountConnectionProps): ReactElement {
  const t = useUiText();
  const loading = omitUndefined({ isLoading });
  const isPlatformTurn = status === "invited" && nextStep != null && PLATFORM_STEPS.has(nextStep);
  const next =
    status === "verified"
      ? t(K.next_verified)
      : status === "revoked"
        ? t(K.next_revoked)
        : nextStep
          ? t(K.steps[nextStep])
          : undefined;

  const label = t(K[status]);
  const wasVerified = useRef(status === "verified");
  const lastStatus = useRef(status);
  useEffect(() => {
    if (status === "verified" && !wasVerified.current) haptics.play("success");
    wasVerified.current = status === "verified";
    // `accessibilityLiveRegion` is Android's; iOS hears a change only through an announcement.
    if (Platform.OS === "ios" && lastStatus.current !== status)
      AccessibilityInfo.announceForAccessibility(label);
    lastStatus.current = status;
  }, [status, label]);

  return (
    <Card {...rest}>
      <View className="flex-row flex-wrap items-center gap-4">
        {logo === undefined ? null : (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {logo}
          </View>
        )}
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-medium">{title ?? t(K[store])}</Text>
          <Text type="small" tone="muted">
            {description ?? t(K[`${store}_description` as const])}
          </Text>
        </View>
        <View accessibilityLiveRegion="polite">
          <StatusBadge tone={STORE_ACCOUNT_TONE[status]} size="sm">
            {t(K[status])}
          </StatusBadge>
        </View>
      </View>

      {next === undefined ? null : (
        <View className="mt-4 gap-1">
          <Text type="caption" tone="muted">
            {t(K.next_label)}
          </Text>
          <Text type="small">{next}</Text>
          {isPlatformTurn ? (
            <Text type="caption" tone="muted">
              {t(K.waiting)}
            </Text>
          ) : null}
        </View>
      )}

      {status === "verified" ? (
        <View className="mt-3 gap-1">
          {apps && apps.length > 0 ? (
            <Text type="small">{t(K.apps, { apps: list(apps) })}</Text>
          ) : null}
          {addedAt === undefined ? null : (
            <Text type="caption" tone="muted">
              {addedBy === undefined
                ? t(K.added_on, { date: addedAt })
                : t(K.added, { date: addedAt, name: addedBy })}
            </Text>
          )}
        </View>
      ) : null}

      {status === "invited" && steps && steps.length > 0 ? (
        <View className="mt-4 gap-3">
          {steps.map((item, index) => (
            <View key={item.step} className="flex-row gap-2">
              <Text type="small" tone="muted">
                {`${index + 1}.`}
              </Text>
              <View className="min-w-0 flex-1 gap-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text type="small" {...(item.isDone ? { tone: "muted" as const } : {})}>
                    {t(K.steps[item.step])}
                  </Text>
                  {item.isDone ? (
                    <Icon name="check" tone="success" size="sm" label={t(K.done)} />
                  ) : null}
                </View>
                {item.actor === "platform" ? (
                  <Text type="caption" tone="muted">
                    {t(K.platform_step)}
                  </Text>
                ) : null}
                {item.copy === undefined ? null : (
                  <View className="flex-row flex-wrap items-center gap-1">
                    <Text type="small">
                      <Code>{isolateText(item.copy, "ltr")}</Code>
                    </Text>
                    <CopyButton value={item.copy} label={t(K.copy_email)} size="sm" />
                  </View>
                )}
              </View>
            </View>
          ))}
          {missingApps && missingApps.length > 0 ? (
            <Text type="small" tone="warning">
              {t(K.missing, { apps: list(missingApps) })}
            </Text>
          ) : null}
          {claimedApps && claimedApps.length > 0 ? (
            <Text type="small" tone="danger">
              {t(K.claimed, { apps: list(claimedApps) })}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View className="mt-4 flex-row flex-wrap gap-2">
        {(status === "not_connected" || status === "revoked") && onStart !== undefined ? (
          <Button variant="primary" {...loading} onPress={onStart}>
            {t(status === "revoked" ? K.start_again : K.start)}
          </Button>
        ) : null}
        {status === "invited" && onMarkSent !== undefined ? (
          <Button variant="secondary" {...loading} onPress={onMarkSent}>
            {t(K.mark_sent)}
          </Button>
        ) : null}
        {(status === "invited" || status === "verified") && onCheck !== undefined ? (
          <Button
            variant={status === "invited" && !isPlatformTurn ? "primary" : "secondary"}
            {...loading}
            onPress={onCheck}
          >
            {t(K.check)}
          </Button>
        ) : null}
        {(status === "invited" || status === "verified") && onDisconnect !== undefined ? (
          <Button variant="danger-soft" {...loading} onPress={onDisconnect}>
            {t(K.disconnect)}
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
