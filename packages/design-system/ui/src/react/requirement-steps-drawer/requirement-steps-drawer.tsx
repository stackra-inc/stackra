/**
 * Stackra file contract:
 * Purpose: the web `RequirementStepsDrawer`: the guided steps of one store requirement in a Drawer from the reading-end
 *          side. The header holds its title, description, status and "Required" chips; the body its next step and what
 *          blocks it, the numbered steps with their external links, the documents needed, the usual wait, the last
 *          automatic check and, for an attested requirement, the attest form; the footer the actions its state allows
 *          (Start, I am waiting on the store, Run check, Mark as done) and Contact support. Each action spins while its
 *          promise runs; a rejection shows the catalogue's failure line as an alert.
 * Boundary: builds on `Drawer`, `RequirementStatusChip`, `Chip`, `Alert`, `Link`, `Heading`, `Text`, `Stack`,
 *           `Button`, `RequirementAttestForm` and `ContactSupportButton`. Which actions show is `requirementActionsOf`'s
 *           and the host's (an action without its callback is not offered); exactly one is the `core` main action. The
 *           requirement's texts are picked in `locale`; every other word is the `ui::requirements.*` catalogue's. The
 *           last requirement stays drawn while the drawer closes, so the exit is not blank.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (overlays); ADR 0520 (one main action per overlay); STA-3735;
 *          WCAG 2.2 SC 1.3.1, 2.4.3, 4.1.3.
 */
import type { ReactElement } from "react";
import { use, useState } from "react";

import type { RequirementActionKind } from "#contracts/enums/requirement-action-kind.enum";
import type { RequirementItem } from "#contracts/types/requirement-item.type";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import { requirementActionsOf } from "#core/functions/requirement-actions-of.function";
import { requirementNotesOf } from "#core/functions/requirement-notes-of.function";
import { Alert } from "#react/alert/alert";
import { Button } from "#react/button/button";
import { Chip } from "#react/chip/chip";
import { ContactSupportButton } from "#react/contact-support-button/contact-support-button";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { Drawer } from "#react/drawer/drawer";
import { Heading } from "#react/heading/heading";
import type { RequirementActionState } from "#react/hooks/requirement-action-state.type";
import { useRequirementAction } from "#react/hooks/use-requirement-action";
import { useUiText } from "#react/hooks/use-ui-text";
import { Cluster } from "#react/layout/cluster";
import { Stack } from "#react/layout/stack";
import { Link } from "#react/link/link";
import { RequirementAttestForm } from "#react/requirement-attest-form/requirement-attest-form";
import { RequirementStatusChip } from "#react/requirement-status-chip/requirement-status-chip";
import type { RequirementStepsDrawerProps } from "#react/requirement-steps-drawer/requirement-steps-drawer.props";
import { Text } from "#react/text/text";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/** The failure line of each action the footer runs. */
const FAILED = {
  start: K.failed_start,
  attest: K.failed_attest,
  waiting: K.failed_waiting,
  complete: K.failed_complete,
  check: K.failed_check,
  support: K.failed_support,
} as const satisfies Record<RequirementActionKind, string>;

/** No other requirements: a stable default, so the prop's default is not a new array each render. */
const NO_ITEMS: readonly RequirementItem[] = [];

/**
 * The guided steps of a requirement, with its actions.
 *
 * @example
 * <RequirementStepsDrawer item={open} items={checklist.items} onClose={() => setOpenId(null)} onStart={start} />
 */
export function RequirementStepsDrawer({
  item,
  items = NO_ITEMS,
  locale,
  onClose,
  onStart,
  onAttest,
  onMarkWaiting,
  onComplete,
  onRunCheck,
  onContactSupport,
  width,
  size,
  placement,
  inset,
}: RequirementStepsDrawerProps): ReactElement {
  const t = useUiText();
  // The provider's locale is read on every render (a hook), then the caller's `locale` wins over it.
  const provided = use(DesignSystemContext)?.locale;
  const active = locale ?? provided ?? "en";
  const action = useRequirementAction();
  // The requirement on screen: the given one, or the last one while the drawer animates closed.
  const [shown, setShown] = useState<RequirementItem | null>(item);
  if (item !== null && item !== shown) {
    // Another requirement (or a fresher copy of this one): a failure of the last one no longer applies.
    if (shown === null || item.id !== shown.id) action.reset();
    setShown(item);
  }

  const date = new Intl.DateTimeFormat(active, { dateStyle: "medium" });
  const dateOf = (iso: string): string => {
    const at = new Date(iso);
    return Number.isNaN(at.getTime()) ? iso : date.format(at);
  };

  return (
    <Drawer
      isOpen={item !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      width={width}
      size={size}
      {...(placement === undefined ? {} : { placement })}
      {...(inset === undefined ? {} : { inset })}
      {...(shown === null ? { label: t(K.steps) } : {})}
    >
      {shown === null ? null : (
        <Body
          item={shown}
          items={items}
          active={active}
          dateOf={dateOf}
          action={action}
          failed={action.failed === null ? null : t(FAILED[action.failed])}
          callbacks={{ onStart, onAttest, onMarkWaiting, onComplete, onRunCheck, onContactSupport }}
        />
      )}
    </Drawer>
  );
}

/** The drawer's header, body and footer for one requirement. */
function Body({
  item,
  items,
  active,
  dateOf,
  action,
  failed,
  callbacks,
}: {
  readonly item: RequirementItem;
  readonly items: readonly RequirementItem[];
  readonly active: string;
  readonly dateOf: (iso: string) => string;
  readonly action: RequirementActionState;
  readonly failed: string | null;
  readonly callbacks: Pick<
    RequirementStepsDrawerProps,
    "onStart" | "onAttest" | "onMarkWaiting" | "onComplete" | "onRunCheck" | "onContactSupport"
  >;
}): ReactElement {
  const t = useUiText();
  const { onStart, onAttest, onMarkWaiting, onComplete, onRunCheck, onContactSupport } = callbacks;
  const allowed = requirementActionsOf(item);
  const notes = requirementNotesOf(item, items, active, t);
  const title = localizedTextOf(item.title, active);
  const description = localizedTextOf(item.description, active);
  const isBusy = action.pending !== null;
  // The state's main action is drawn `core`; every other action is quieter (one main action per overlay).
  const variantOf = (kind: RequirementActionKind) => (allowed.main === kind ? "core" : "secondary");
  const press = (kind: RequirementActionKind, task: () => Promise<unknown>) => () =>
    void action.run(kind, task);

  return (
    <>
      <Drawer.Header>
        <Drawer.Title>{title}</Drawer.Title>
        {description === "" ? null : <Drawer.Description>{description}</Drawer.Description>}
        <Cluster gap="xs">
          <RequirementStatusChip status={item.status} />
          {item.required ? (
            <Chip size="sm" variant="tertiary">
              {t(K.required)}
            </Chip>
          ) : null}
          {item.updatedAt === null ? null : (
            <Text type="caption" tone="muted" elementType="span">
              {t(K.updated_at, { date: dateOf(item.updatedAt) })}
            </Text>
          )}
        </Cluster>
        <Drawer.Close label={t(K.close)} />
      </Drawer.Header>
      <Drawer.Body>
        <Stack gap="lg">
          {notes.nextStep === null && notes.blockedBy === null ? null : (
            <Stack gap="xs">
              {notes.nextStep === null ? null : <Text>{notes.nextStep}</Text>}
              {notes.blockedBy === null ? null : (
                <Text type="small" tone="warning">
                  {notes.blockedBy}
                </Text>
              )}
            </Stack>
          )}
          {item.steps.length === 0 ? null : (
            <Stack gap="sm">
              <Heading level={3} type="h4">
                {t(K.steps)}
              </Heading>
              <ol className="grid gap-4">
                {item.steps.map((step, index) => (
                  <li
                    key={`${step.title["en"] ?? ""}:${step.link?.url ?? ""}`}
                    className="grid gap-1"
                  >
                    <Text type="caption" tone="muted">
                      {t(K.step_number, { number: index + 1 })}
                    </Text>
                    <Text className="font-medium">{localizedTextOf(step.title, active)}</Text>
                    <Text type="small" tone="muted">
                      {localizedTextOf(step.body, active)}
                    </Text>
                    {step.link === null ? null : (
                      <Link href={step.link.url} isExternal underline="hover">
                        {localizedTextOf(step.link.label, active)}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </Stack>
          )}
          {item.documents.length === 0 ? null : (
            <Stack gap="sm">
              <Heading level={3} type="h4">
                {t(K.documents)}
              </Heading>
              <ul className="grid list-disc gap-1 ps-5">
                {item.documents.map((document) => (
                  <li key={document["en"] ?? localizedTextOf(document, active)}>
                    <Text type="small">{localizedTextOf(document, active)}</Text>
                  </li>
                ))}
              </ul>
            </Stack>
          )}
          {notes.wait === null ? null : (
            <Stack gap="xs">
              <Heading level={3} type="h4">
                {t(K.typical_wait)}
              </Heading>
              <Text type="small">{notes.wait}</Text>
            </Stack>
          )}
          {item.lastCheck === null ? null : (
            <Stack gap="xs">
              <Heading level={3} type="h4">
                {t(K.last_check)}
              </Heading>
              <Alert
                tone={item.lastCheck.passed ? "success" : "danger"}
                title={t(item.lastCheck.passed ? K.check_passed : K.check_failed)}
                description={
                  <>
                    {item.lastCheck.message === null
                      ? null
                      : `${localizedTextOf(item.lastCheck.message, active)} `}
                    {t(K.checked_at, { date: dateOf(item.lastCheck.at) })}
                  </>
                }
              />
            </Stack>
          )}
          {allowed.attest && item.attestation !== null && onAttest !== undefined ? (
            <RequirementAttestForm
              key={item.id}
              attestation={item.attestation}
              answer={item.answer}
              locale={active}
              isMainAction={allowed.main === "attest"}
              isDisabled={isBusy}
              onSubmit={(answer) => onAttest(item.id, answer)}
            />
          ) : item.answer === null || item.answer === "" ? null : (
            <Text type="small" tone="muted">
              {t(K.answered, { answer: item.answer })}
            </Text>
          )}
          {failed === null ? null : (
            <Text type="small" tone="danger" role="alert">
              {failed}
            </Text>
          )}
        </Stack>
      </Drawer.Body>
      <Drawer.Footer className="flex-wrap justify-between gap-2">
        {onContactSupport === undefined ? (
          <span />
        ) : (
          <ContactSupportButton
            conversationId={item.supportConversationId}
            onSend={(message) => onContactSupport(item.id, message)}
          />
        )}
        <Cluster gap="sm" justify="end">
          {allowed.waiting && onMarkWaiting !== undefined ? (
            <Button
              variant={variantOf("waiting")}
              isLoading={action.pending === "waiting"}
              isDisabled={isBusy}
              onPress={press("waiting", () => onMarkWaiting(item.id))}
            >
              {t(K.waiting)}
            </Button>
          ) : null}
          {allowed.check && onRunCheck !== undefined ? (
            <Button
              variant={variantOf("check")}
              startIcon="refresh-cw"
              isLoading={action.pending === "check"}
              isDisabled={isBusy}
              onPress={press("check", () => onRunCheck(item.id))}
            >
              {t(K.run_check)}
            </Button>
          ) : null}
          {allowed.start && onStart !== undefined ? (
            <Button
              variant={variantOf("start")}
              isLoading={action.pending === "start"}
              isDisabled={isBusy}
              onPress={press("start", () => onStart(item.id))}
            >
              {t(K.start)}
            </Button>
          ) : null}
          {allowed.complete && onComplete !== undefined ? (
            <Button
              variant={variantOf("complete")}
              startIcon="check"
              isLoading={action.pending === "complete"}
              isDisabled={isBusy}
              onPress={press("complete", () => onComplete(item.id))}
            >
              {t(K.complete)}
            </Button>
          ) : null}
        </Cluster>
      </Drawer.Footer>
    </>
  );
}
