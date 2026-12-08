/**
 * Stackra file contract:
 * Purpose: the native `RequirementStepsDrawer`: the guided steps of one store requirement in a bottom Sheet. The header
 *          holds its title; the scrolling body its description, status and "Required" chips, next step and what blocks
 *          it, the numbered steps with their external links, the documents needed, the usual wait, the last automatic
 *          check and, for an attested requirement, the attest form; the footer the actions its state allows (Start, I am
 *          waiting on the store, Run check, Mark as done) and Contact support. Each action spins while its promise runs;
 *          a rejection shows the catalogue's failure line and announces it.
 * Boundary: the web drawer's contract on the native `Sheet` (ADR 0302 decision 3: a sheet on the phone),
 *           `RequirementStatusChip`, `Chip`, `Alert`, `Link`, `Heading`, `Text`, `Button`, `RequirementAttestForm` and
 *           `ContactSupportButton`. Which actions show is `requirementActionsOf`'s and the host's; exactly one is the
 *           `core` main action. The last requirement stays drawn while the sheet closes.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (overlays); ADR 0520 (one main action per overlay); STA-3735;
 *          WCAG 2.2 SC 1.3.1, 4.1.3.
 */
import type { ReactElement } from "react";
import { use, useState } from "react";
import { AccessibilityInfo, ScrollView, View } from "react-native";

import type { RequirementActionKind } from "#contracts/enums/requirement-action-kind.enum";
import type { RequirementItem } from "#contracts/types/requirement-item.type";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import { requirementActionsOf } from "#core/functions/requirement-actions-of.function";
import { requirementNotesOf } from "#core/functions/requirement-notes-of.function";
import type { RequirementActionState } from "#react/hooks/requirement-action-state.type";
import { useRequirementAction } from "#react/hooks/use-requirement-action";
import { useUiText } from "#react/hooks/use-ui-text";
import { Alert } from "#native/alert/alert";
import { Button } from "#native/button/button";
import { Chip } from "#native/chip/chip";
import { ContactSupportButton } from "#native/contact-support-button/contact-support-button";
import { DesignSystemContext } from "#native/design-system-provider/design-system-context";
import { Heading } from "#native/heading/heading";
import { Link } from "#native/link/link";
import { RequirementAttestForm } from "#native/requirement-attest-form/requirement-attest-form";
import { RequirementStatusChip } from "#native/requirement-status-chip/requirement-status-chip";
import type { RequirementStepsDrawerProps } from "#native/requirement-steps-drawer/requirement-steps-drawer.props";
import { Sheet } from "#native/sheet/sheet";
import { Text } from "#native/text/text";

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
 * The guided steps of a requirement, with its actions, in a bottom sheet.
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
  snapPoints,
  backdrop,
}: RequirementStepsDrawerProps): ReactElement {
  const t = useUiText();
  // The provider's locale is read on every render (a hook), then the caller's `locale` wins over it.
  const provided = use(DesignSystemContext)?.locale;
  const active = locale ?? provided ?? "en";
  const action = useRequirementAction();
  // The requirement on screen: the given one, or the last one while the sheet animates closed.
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
  const title = shown === null ? t(K.steps) : localizedTextOf(shown.title, active);

  return (
    <Sheet
      isOpen={item !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      label={title}
      {...(snapPoints === undefined ? {} : { snapPoints })}
      {...(backdrop === undefined ? {} : { backdrop })}
    >
      <Sheet.Header>
        <Sheet.Title>{title}</Sheet.Title>
        <Sheet.Close label={t(K.close)} />
      </Sheet.Header>
      {shown === null ? null : (
        <Body
          item={shown}
          items={items}
          active={active}
          dateOf={dateOf}
          action={action}
          callbacks={{ onStart, onAttest, onMarkWaiting, onComplete, onRunCheck, onContactSupport }}
        />
      )}
    </Sheet>
  );
}

/** The sheet's body and footer for one requirement. */
function Body({
  item,
  items,
  active,
  dateOf,
  action,
  callbacks,
}: {
  readonly item: RequirementItem;
  readonly items: readonly RequirementItem[];
  readonly active: string;
  readonly dateOf: (iso: string) => string;
  readonly action: RequirementActionState;
  readonly callbacks: Pick<
    RequirementStepsDrawerProps,
    "onStart" | "onAttest" | "onMarkWaiting" | "onComplete" | "onRunCheck" | "onContactSupport"
  >;
}): ReactElement {
  const t = useUiText();
  const { onStart, onAttest, onMarkWaiting, onComplete, onRunCheck, onContactSupport } = callbacks;
  const allowed = requirementActionsOf(item);
  const notes = requirementNotesOf(item, items, active, t);
  const description = localizedTextOf(item.description, active);
  const isBusy = action.pending !== null;
  // The state's main action is drawn `core`; every other action is quieter (one main action per overlay).
  const variantOf = (kind: RequirementActionKind) => (allowed.main === kind ? "core" : "secondary");
  const press = (kind: RequirementActionKind, task: () => Promise<unknown>) => () =>
    void action.run(kind, task).then((outcome) => {
      if (!outcome.ok) AccessibilityInfo.announceForAccessibility(t(FAILED[kind]));
    });

  return (
    <>
      <Sheet.Body>
        <ScrollView className="max-h-dialog-max-height" contentContainerClassName="gap-6 py-2">
          <View className="gap-2">
            {description === "" ? null : (
              <Text tone="muted" type="small">
                {description}
              </Text>
            )}
            <View className="flex-row flex-wrap items-center gap-2">
              <RequirementStatusChip status={item.status} />
              {item.required ? (
                <Chip size="sm" variant="tertiary">
                  {t(K.required)}
                </Chip>
              ) : null}
              {item.updatedAt === null ? null : (
                <Text type="caption" tone="muted">
                  {t(K.updated_at, { date: dateOf(item.updatedAt) })}
                </Text>
              )}
            </View>
            {notes.nextStep === null ? null : <Text>{notes.nextStep}</Text>}
            {notes.blockedBy === null ? null : (
              <Text type="small" tone="warning">
                {notes.blockedBy}
              </Text>
            )}
          </View>
          {item.steps.length === 0 ? null : (
            <View className="gap-3">
              <Heading level={3} type="h4">
                {t(K.steps)}
              </Heading>
              {item.steps.map((step, index) => (
                <View key={`${step.title["en"] ?? ""}:${step.link?.url ?? ""}`} className="gap-1">
                  <Text type="caption" tone="muted">
                    {t(K.step_number, { number: index + 1 })}
                  </Text>
                  <Text className="font-medium">{localizedTextOf(step.title, active)}</Text>
                  <Text type="small" tone="muted">
                    {localizedTextOf(step.body, active)}
                  </Text>
                  {step.link === null ? null : (
                    <Link href={step.link.url} isExternal>
                      {localizedTextOf(step.link.label, active)}
                    </Link>
                  )}
                </View>
              ))}
            </View>
          )}
          {item.documents.length === 0 ? null : (
            <View className="gap-2">
              <Heading level={3} type="h4">
                {t(K.documents)}
              </Heading>
              {item.documents.map((document) => (
                <Text key={document["en"] ?? localizedTextOf(document, active)} type="small">
                  {localizedTextOf(document, active)}
                </Text>
              ))}
            </View>
          )}
          {notes.wait === null ? null : (
            <View className="gap-1">
              <Heading level={3} type="h4">
                {t(K.typical_wait)}
              </Heading>
              <Text type="small">{notes.wait}</Text>
            </View>
          )}
          {item.lastCheck === null ? null : (
            <View className="gap-1">
              <Heading level={3} type="h4">
                {t(K.last_check)}
              </Heading>
              <Alert
                tone={item.lastCheck.passed ? "success" : "danger"}
                title={t(item.lastCheck.passed ? K.check_passed : K.check_failed)}
                description={[
                  item.lastCheck.message === null
                    ? ""
                    : localizedTextOf(item.lastCheck.message, active),
                  t(K.checked_at, { date: dateOf(item.lastCheck.at) }),
                ]
                  .filter(Boolean)
                  .join(" ")}
              />
            </View>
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
          {action.failed === null ? null : (
            <Text type="small" tone="danger" accessibilityRole="alert">
              {t(FAILED[action.failed])}
            </Text>
          )}
        </ScrollView>
      </Sheet.Body>
      <Sheet.Footer>
        <View className="w-full flex-row flex-wrap justify-end gap-2">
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
        </View>
        {onContactSupport === undefined ? null : (
          <ContactSupportButton
            conversationId={item.supportConversationId}
            onSend={(message) => onContactSupport(item.id, message)}
          />
        )}
      </Sheet.Footer>
    </>
  );
}
