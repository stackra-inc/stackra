/**
 * Stackra file contract:
 * Purpose: the web `SuccessState`: the last step of a drawer or a wizard. Top to bottom: an outcome icon with a
 *          heading that says what was done, the counts as a `KpiGroup`, each failure with its reason, what happens
 *          next, links to the new records, the step's own follow-ups, and, when nothing failed and there is an
 *          `onFinish`, a countdown that closes the step, shown as text beside a Keep open button.
 * Boundary: the icon has a spoken word (done, partly done, not done) and the heading and counts say the same, so
 *           colour is never the only signal. The countdown is text, never motion, so reduced motion changes nothing:
 *           the visible seconds are hidden from screen readers, which hear one polite line when it starts, never one a
 *           second. It holds while the tab is hidden and stops for good on Keep open or any press or key in the step.
 *           A step with a failure never closes itself.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3747 (plan S4, owner approval 2026-12-08); WCAG 2.2 SC 1.4.1,
 *          2.2.1 (timing adjustable) and 4.1.3 (status messages).
 */
import { cn } from "@heroui/react";
import { useEffect, useId, useState, type ReactElement } from "react";

import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import { SUCCESS_OUTCOME_LOOK } from "#core/constants/success-outcome-look.constant";
import { SUCCESS_STATE_KEYS } from "#core/constants/success-state-keys.constant";
import { successCloseSecondsOf } from "#core/functions/success-close-seconds-of.function";
import { successCountKeysOf } from "#core/functions/success-count-keys-of.function";
import { successOutcomeOf } from "#core/functions/success-outcome-of.function";
import { Button } from "#react/button/button";
import { Heading } from "#react/heading/heading";
import { useNumberFormat } from "#react/hooks/use-number-format";
import { useSuccessCountdown } from "#react/hooks/use-success-countdown";
import { useUiText } from "#react/hooks/use-ui-text";
import { Icon } from "#react/icon/icon";
import { KpiGroup } from "#react/kpi-group/kpi-group";
import { Link } from "#react/link/link";
import { Stat } from "#react/stat/stat";
import type { SuccessStateProps } from "#react/success-state/success-state.props";

/** The keys of SuccessState's own words. */
const K = SUCCESS_STATE_KEYS.ui.success_state;

/** The spoken word of each outcome. */
const OUTCOME_WORD = { done: K.done, partial: K.partial, failed: K.failed_outcome } as const;

/**
 * A live region speaks a change, not the content it starts with: the countdown's line is filled this long after the
 * countdown starts.
 */
// oxlint-disable-next-line stackra/no-literal-duration -- a wait for the live region to exist before it speaks, not motion
const ANNOUNCE_DELAY_MS = 400;

/** Whether the person can see the page: a hidden tab holds the countdown. */
const isPageVisible = (): boolean =>
  typeof document === "undefined" || document.visibilityState !== "hidden";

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
  const titleId = useId();
  const failuresId = useId();
  const nextId = useId();
  const outcome = successOutcomeOf(counts, failures);
  const look = SUCCESS_OUTCOME_LOOK[outcome];
  const seconds = successCloseSecondsOf(closeAfterSeconds);
  const countdown = useSuccessCountdown({
    seconds,
    canClose: outcome === "done",
    isVisible: isPageVisible,
    onFinish,
  });
  const [isAnnounced, setAnnounced] = useState(false);
  useEffect(() => {
    if (!countdown.isRunning) return;
    const id = setTimeout(() => setAnnounced(true), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(id);
  }, [countdown.isRunning]);
  const sub = Math.min(headingLevel + 1, 6) as HeadingLevel;
  const shown = successCountKeysOf(counts);
  return (
    // Any press or key inside the step means the person is reading or acting: the countdown stops for good.
    <div
      data-slot="success-state"
      data-outcome={outcome}
      className={cn("grid gap-4", className)}
      onPointerDownCapture={countdown.stop}
      onKeyDownCapture={countdown.stop}
    >
      <div role="status" className="flex items-start gap-3">
        <Icon name={look.icon} tone={look.tone} size="lg" label={t(OUTCOME_WORD[outcome])} />
        <Heading level={headingLevel} id={titleId}>
          {title}
        </Heading>
      </div>
      {shown.length > 0 ? (
        <KpiGroup label={t(K.counts)}>
          {shown.map((key) => (
            <Stat key={key} label={countLabels?.[key] ?? t(K[key])} value={counts?.[key] ?? 0} />
          ))}
        </KpiGroup>
      ) : null}
      {failures !== undefined && failures.length > 0 ? (
        // A named group, not a `section`: a named section is a region landmark, and two success states on one page
        // (or a drawer over a page holding one) would repeat "What failed" as a landmark (axe landmark-unique).
        <div role="group" aria-labelledby={failuresId} className="grid gap-2">
          <Heading level={sub} type="h6" id={failuresId}>
            {t(K.failures)}
          </Heading>
          <ul className="grid gap-1.5">
            {failures.map((failure) => (
              <li key={failure.id} className="flex items-start gap-2 text-sm">
                <Icon name="circle-alert" tone="danger" size="sm" />
                <span>
                  <span className="font-medium">{failure.label}</span> {failure.reason}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {next === undefined || next === null ? null : (
        <div role="group" aria-labelledby={nextId} className="grid gap-1">
          <Heading level={sub} type="h6" id={nextId}>
            {t(K.next)}
          </Heading>
          <div className="text-sm">{next}</div>
        </div>
      )}
      {links !== undefined && links.length > 0 ? (
        <ul aria-label={t(K.links)} className="flex flex-wrap gap-x-4 gap-y-1">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} underline="hover">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {children}
      {countdown.isRunning ? (
        <div
          data-slot="success-state-countdown"
          className="flex flex-wrap items-center gap-2 border-t border-separator pt-3"
        >
          <span aria-hidden className="text-sm text-muted tabular-nums">
            {t(K.closing_in, { seconds: format(countdown.remaining) })}
          </span>
          <Button variant="ghost" size="sm" onPress={countdown.stop}>
            {t(K.keep_open)}
          </Button>
        </div>
      ) : null}
      {/* Said once when the countdown starts, with its full length; never every second. */}
      <p aria-live="polite" className="sr-only">
        {countdown.isRunning && isAnnounced ? t(K.closing_announce, { count: seconds }) : ""}
      </p>
    </div>
  );
}
