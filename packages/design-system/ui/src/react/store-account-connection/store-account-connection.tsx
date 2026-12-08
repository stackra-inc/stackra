/**
 * Stackra file contract:
 * Purpose: the web `StoreAccountConnection`: one of the member's own store accounts (App Store or Google Play),
 *          brought in by invite like a cloud connection. A `Card` with the store's logo, name and description, a
 *          `StatusBadge` for the state (not connected, invited, verified, revoked) in a live region, the next step,
 *          and while invited the numbered steps, each e-mail to invite as left-to-right `Code` with a `CopyButton`,
 *          the platform's own steps marked, and the apps still missing or held elsewhere. Once verified it lists the
 *          apps and when and by whom it was added. The actions follow the state (Start, "I've sent the invite",
 *          Check connection, Disconnect, Connect again), each shown only with its handler; while the next step is the
 *          platform's, a "waiting for us" line shows and Check is not the main action.
 * Boundary: builds on `#react/card/card`, `#react/status-badge/status-badge`, `#react/button/button`,
 *           `#react/copy-button/copy-button`, `#react/code/code`, `#react/icon/icon` and `#react/text/text`; the invite
 *           itself is the app's (`@stackra/infra-mobile`). Every default word comes from the `ui` catalogue in seven
 *           languages; a prop overrides the title and description. Logical spacing only, so it mirrors in Arabic.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); ADR 0439 (decision 8); ADR 0545 (proposed,
 *          stackra-inc/stackra#1602); STA-3666; WCAG 2.2 SC 1.3.1, 4.1.3.
 */
import type { ReactElement } from "react";

import { STORE_ACCOUNT_CONNECTION_KEYS } from "#core/constants/store-account-connection-keys.constant";
import { STORE_ACCOUNT_TONE } from "#core/constants/store-account-tone.constant";
import { isolateText } from "#core/functions/isolate-text.function";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { Button } from "#react/button/button";
import { Card } from "#react/card/card";
import { Code } from "#react/code/code";
import { CopyButton } from "#react/copy-button/copy-button";
import { useUiText } from "#react/hooks/use-ui-text";
import { Icon } from "#react/icon/icon";
import { StatusBadge } from "#react/status-badge/status-badge";
import { Text } from "#react/text/text";
import type { StoreAccountConnectionProps } from "#react/store-account-connection/store-account-connection.props";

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

  return (
    <Card {...rest} data-slot="store-account-connection" data-status={status}>
      <div className="flex flex-wrap items-center gap-4">
        {logo === undefined ? null : <div aria-hidden>{logo}</div>}
        <div className="grid min-w-0 flex-1 gap-1">
          <Text className="font-medium">{title ?? t(K[store])}</Text>
          <Text type="small" tone="muted">
            {description ?? t(K[`${store}_description` as const])}
          </Text>
        </div>
        <div role="status">
          <StatusBadge tone={STORE_ACCOUNT_TONE[status]} size="sm">
            {t(K[status])}
          </StatusBadge>
        </div>
      </div>

      {next === undefined ? null : (
        <div className="mt-4 grid gap-1" data-slot="store-account-next">
          <Text type="caption" tone="muted">
            {t(K.next_label)}
          </Text>
          <Text type="small">{next}</Text>
          {isPlatformTurn ? (
            <Text type="caption" tone="muted">
              {t(K.waiting)}
            </Text>
          ) : null}
        </div>
      )}

      {status === "verified" ? (
        <div className="mt-3 grid gap-1">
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
        </div>
      ) : null}

      {status === "invited" && steps && steps.length > 0 ? (
        <section className="mt-4" aria-label={t(K.steps_label)}>
          <ol className="grid list-decimal gap-3 ps-5" data-slot="store-account-steps">
            {steps.map((item) => (
              <li
                key={item.step}
                data-step={item.step}
                data-done={item.isDone || undefined}
                aria-current={item.step === nextStep ? "step" : undefined}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Text type="small" tone={item.isDone ? "muted" : undefined}>
                    {t(K.steps[item.step])}
                  </Text>
                  {item.isDone ? (
                    <Icon name="check" tone="success" size="sm" label={t(K.done)} />
                  ) : null}
                </div>
                {item.actor === "platform" ? (
                  <Text type="caption" tone="muted">
                    {t(K.platform_step)}
                  </Text>
                ) : null}
                {item.copy === undefined ? null : (
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <Code>{item.copy}</Code>
                    <CopyButton value={item.copy} label={t(K.copy_email)} size="sm" />
                  </div>
                )}
              </li>
            ))}
          </ol>
          {missingApps && missingApps.length > 0 ? (
            <Text type="small" tone="warning" className="mt-3">
              {t(K.missing, { apps: list(missingApps) })}
            </Text>
          ) : null}
          {claimedApps && claimedApps.length > 0 ? (
            <Text type="small" tone="danger" className="mt-1">
              {t(K.claimed, { apps: list(claimedApps) })}
            </Text>
          ) : null}
        </section>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2" data-slot="store-account-actions">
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
      </div>
    </Card>
  );
}
