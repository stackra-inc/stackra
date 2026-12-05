/**
 * Stackra file contract:
 * Purpose: the native (phone) `ApprovalCard`: a tool call that waits for a person, with what will run, what it will do
 *          (the preview lines), its input, its risk, whether it can be undone and the minutes left, and Approve, Change
 *          (a note for the model) and Deny while requested; once answered or expired, one status line (and a denied
 *          call's reason) that is announced once on a change, on iOS and Android alike. The same contract as the web card,
 *          laid out for a thumb: every button fills the row's width, so each is a large target. Its name is its
 *          heading, a header focus stop.
 * Boundary: it runs nothing: the host answers the run from `onApprove`, `onChange` or `onDeny` (ADR 0021, ADR 0538
 *           decision 23). Past `expiresAt` it shows the expired state with no button whatever `status` says, so a stale
 *           token is never pressed; the shared clock ticks once a second while it waits. The note is at most 2,000
 *           characters, sent trimmed, never empty. The platform Text lays out each value and the note in its own
 *           script's direction, so Arabic reads right to left. Reuses the phone card first written for STA-3297
 *           (branch `feat/ui-catalogue-for-agents-2026-12-05`, `e7d46b829`), brought to the phase 2 contract.
 * Runtime: react-native
 * Governing contract: ADR 0507 (Ask Tamo: AI slots in the design system); ADR 0021 (a write waits for a person);
 *                     ADR 0302 (decision 3: one API on web and native); ADR 0538 (decisions 3, 23, 24 and 44);
 *                     STA-3326; WCAG 2.2 SC 1.3.1, 2.2.1, 2.5.8, 4.1.3.
 */
import { useEffect, useRef, useState, type ReactElement } from "react";
import { View } from "react-native";

import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { announce } from "#native/announce/announce.function";
import { focusOn } from "#native/announce/focus-on.function";
import { uniqueKeys } from "#core/functions/unique-keys.function";
import type { ApprovalCardProps } from "#native/approval-card/approval-card.props";
import { Button } from "#native/button/button";
import { Chip } from "#native/chip/chip";
import { PropertyList } from "#native/property-list/property-list";
import { AssistantMark } from "#native/tamo-mark/assistant-mark";
import { Text } from "#native/text/text";
import { TextArea } from "#native/text-area/text-area";
import { useClock } from "#react/hooks/use-clock";
import { useUiText } from "#react/hooks/use-ui-text";

/** A: the approval card's own neutral words, with no product name in them (ADR 0538 decision 3). */
const A = AI_KIT_KEYS.ui.approval_card;

/** The longest change note the wire takes (ADR 0538 decision 23). */
const NOTE_LIMIT = 2000;

/** No preview lines. */
const NO_LINES: readonly string[] = Object.freeze([]);

/** The status line's word for each answered state. */
const STATUS_KEY = Object.freeze({
  approved: A.approved,
  denied: A.denied,
  expired: A.expired,
} as const);

/** One full-width button in a thumb row: the wrapper shares the row's width with its siblings. */
function RowButton({
  label,
  onPress,
  isDisabled,
  variant,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly isDisabled: boolean;
  readonly variant?: "secondary" | undefined;
}): ReactElement {
  return (
    <View className="flex-1">
      <Button
        isFullWidth
        isDisabled={isDisabled}
        onPress={onPress}
        {...(variant === undefined ? {} : { variant })}
      >
        {label}
      </Button>
    </View>
  );
}

/** A tool call the assistant wants to run, for the person to approve, change or deny, on a phone. */
export function ApprovalCard({
  title,
  fields,
  lines = NO_LINES,
  risk,
  status,
  onApprove,
  onDeny,
  isPending = false,
  reason,
  onChange,
  expiresAt,
  undoable,
  className,
}: ApprovalCardProps): ReactElement {
  const t = useUiText();
  const heading = title ?? t(A.title);
  // null: the buttons; a string: the change note being typed.
  const [note, setNote] = useState<string | null>(null);
  // Two equal preview lines must not share a React key.
  const lineKeys = uniqueKeys(lines);
  // The time left before `expiresAt`, ticking while the approval waits (the shared countdown clock).
  const left = useClock({
    label: heading,
    mode: "countdown",
    ...(expiresAt === undefined ? {} : { to: expiresAt }),
    isRunning: status === "requested" && expiresAt !== undefined,
  });
  const waiting = status === "requested" && (expiresAt === undefined || left > 0);
  // The state drawn: a requested approval past its expiry is drawn as expired.
  const shown = status === "requested" && !waiting ? "expired" : status;
  const statusWords =
    shown === "requested"
      ? undefined
      : [t(STATUS_KEY[shown]), shown === "denied" ? reason : undefined].filter(Boolean).join(". ");
  // Announce an answered or expired state on both platforms through one channel (`announce`): a live region beside it
  // would make TalkBack read it twice. Only a change announces, never the first render.
  const announced = useRef(shown);
  const statusRef = useRef<View>(null);
  useEffect(() => {
    if (announced.current === shown) return;
    announced.current = shown;
    if (statusWords) announce(statusWords);
    // the pressed button is gone: the screen reader's focus moves to the status line, not to the top of the screen
    if (shown !== "requested") focusOn(statusRef.current);
  }, [shown, statusWords]);
  const sendChange = () => {
    const trimmed = (note ?? "").trim().slice(0, NOTE_LIMIT);
    if (trimmed === "" || onChange === undefined) return;
    onChange(trimmed);
    setNote(null);
  };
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
        <AssistantMark size="sm" />
        {/* the card's name is its heading, a focus stop screen readers reach (a plain View's label is not) */}
        <Text type="small" accessibilityRole="header" className="min-w-0 flex-1">
          {heading}
        </Text>
        {risk === undefined ? null : (
          <Chip size="sm" tone="warning">
            {t(A.risk, { level: risk })}
          </Chip>
        )}
      </View>
      {lines.length === 0 ? null : (
        <View testID="approval-card-lines" className="gap-1">
          {lines.map((line, at) => (
            // a bullet per line; the platform Text sets each line's direction from its own script
            <Text key={lineKeys[at]} type="small">
              {`• ${line}`}
            </Text>
          ))}
        </View>
      )}
      {fields.length === 0 ? null : (
        <PropertyList
          items={fields.map((field, index) => ({
            id: String(index),
            label: field.label,
            value: field.value,
          }))}
        />
      )}
      {undoable === undefined ? null : (
        <Text type="small" tone="muted">
          {t(undoable ? A.undoable : A.not_undoable)}
        </Text>
      )}
      {waiting ? (
        <>
          <Text type="small" tone="muted">
            {expiresAt === undefined
              ? t(A.waiting)
              : `${t(A.waiting)} ${t(A.expires, { minutes: Math.max(1, Math.ceil(left / 60_000)) })}`}
          </Text>
          {note === null ? (
            // a thumb row: the buttons share the width, each a large target (WCAG 2.2 SC 2.5.8)
            <View className="flex-row gap-2">
              <RowButton label={t(A.approve)} isDisabled={isPending} onPress={onApprove} />
              {onChange === undefined ? null : (
                <RowButton
                  label={t(A.change)}
                  variant="secondary"
                  isDisabled={isPending}
                  onPress={() => setNote("")}
                />
              )}
              <RowButton
                label={t(A.deny)}
                variant="secondary"
                isDisabled={isPending}
                onPress={onDeny}
              />
            </View>
          ) : (
            <View testID="approval-card-change" className="gap-2">
              <TextArea
                label={t(A.note)}
                value={note}
                onChange={(text: string) => setNote(text.slice(0, NOTE_LIMIT))}
                maxLength={NOTE_LIMIT}
                rows={3}
              />
              <View className="flex-row gap-2">
                <RowButton
                  label={t(A.send)}
                  isDisabled={isPending || note.trim() === ""}
                  onPress={sendChange}
                />
                <RowButton
                  label={t(A.cancel)}
                  variant="secondary"
                  isDisabled={false}
                  onPress={() => setNote(null)}
                />
              </View>
            </View>
          )}
        </>
      ) : (
        // the status line; its change is announced once above, so it carries no live region of its own
        <View ref={statusRef} testID="approval-card-status" accessible className="gap-1">
          <Text type="small">{t(STATUS_KEY[shown as keyof typeof STATUS_KEY])}</Text>
          {shown === "denied" && reason ? (
            <Text type="small" tone="muted">
              {reason}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
