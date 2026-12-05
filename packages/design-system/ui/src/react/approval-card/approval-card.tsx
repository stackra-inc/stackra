/**
 * Stackra file contract:
 * Purpose: the web `ApprovalCard`: a tool call that waits for a person, with what will run, its input, its risk,
 *          whether it can be undone and the minutes left, and Approve, Change (a note for the model) and Deny while
 *          requested; once answered or expired, one status line (and a denied call's reason).
 * Boundary: a named region; it runs nothing: the host answers the run from `onApprove`, `onChange` or `onDeny`
 *           (ADR 0021, ADR 0538 decision 23). Past `expiresAt` it shows the expired state with no button whatever
 *           `status` says, and it checks the clock every 15 seconds while it waits. The note is at most 2,000
 *           characters, sent trimmed, never empty. Each value and the note keep their own direction, so Arabic reads
 *           right to left. `data-status` carries the state shown, for themes, tests and agents (STA-3297).
 * Runtime: browser
 * Governing contract: ADR 0507 (Ask Tamo: AI slots in the design system); ADR 0021 (a write waits for a person);
 *          ADR 0538 (decisions 23, 24 and 44); WCAG 2.2 SC 1.3.1, 2.1.1, 2.2.1, 4.1.3.
 */
import { cn } from "@heroui/react";
import { useEffect, useRef, useState, type ReactElement } from "react";

import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { uniqueKeys } from "#core/functions/unique-keys.function";
import type { ApprovalCardProps } from "#react/approval-card/approval-card.props";
import { Button } from "#react/button/button";
import { Chip } from "#react/chip/chip";
import { useClock } from "#react/hooks/use-clock";
import { useUiText } from "#react/hooks/use-ui-text";
import { PropertyList } from "#react/property-list/property-list";
import { AssistantMark } from "#react/tamo-mark/assistant-mark";
import { TextArea } from "#react/text-area/text-area";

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

/** A tool call Tamo wants to run, for the person to approve or deny. */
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
  const [note, setNote] = useState<string | null>(null);
  // Two equal preview lines must not share a React key.
  const lineKeys = uniqueKeys(lines);
  const changeRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  // The time left before `expiresAt`, ticking while the approval waits (the shared countdown clock).
  const left = useClock({
    label: heading,
    mode: "countdown",
    ...(expiresAt === undefined ? {} : { to: expiresAt }),
    isRunning: status === "requested" && expiresAt !== undefined,
  });
  const waiting = status === "requested" && (expiresAt === undefined || left > 0);
  const shown = status === "requested" && !waiting ? "expired" : status;
  // Once the buttons are gone (answered or expired), focus that was inside the card moves to the status line, so a
  // keyboard or screen-reader user is not dropped at the top of the page.
  const wasWaiting = useRef(waiting);
  useEffect(() => {
    const before = wasWaiting.current;
    wasWaiting.current = waiting;
    if (!before || waiting) return;
    const active = document.activeElement;
    if (
      active === null ||
      active === document.body ||
      statusRef.current?.parentElement?.contains(active)
    )
      statusRef.current?.focus();
  }, [waiting]);
  // Change moves focus into the note field, so a keyboard or screen-reader user lands where they type.
  const isChanging = note !== null;
  useEffect(() => {
    if (isChanging) changeRef.current?.querySelector("textarea")?.focus();
  }, [isChanging]);
  const sendChange = () => {
    const trimmed = (note ?? "").trim();
    if (trimmed === "" || onChange === undefined) return;
    onChange(trimmed);
    setNote(null);
  };
  return (
    <section
      aria-label={heading}
      data-slot="approval-card"
      data-status={shown}
      className={
        cn(
          "grid gap-3 rounded-[var(--radius-container)] border border-separator bg-surface p-3",
          className,
        ) ?? ""
      }
    >
      <header className="flex items-center gap-2 text-sm font-medium">
        <AssistantMark size="sm" />
        <span className="min-w-0 flex-1">{heading}</span>
        {risk === undefined ? null : (
          <Chip size="sm" tone="warning">
            {t(A.risk, { level: risk })}
          </Chip>
        )}
      </header>
      {lines.length === 0 ? null : (
        <ul className="m-0 grid list-disc gap-1 ps-5 text-sm" data-slot="approval-card-lines">
          {lines.map((line, at) => (
            <li key={lineKeys[at]} dir="auto">
              {line}
            </li>
          ))}
        </ul>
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
        <p className="m-0 text-xs text-muted" data-slot="approval-card-undo">
          {t(undoable ? A.undoable : A.not_undoable)}
        </p>
      )}
      {waiting ? (
        <>
          <p className="m-0 text-sm text-muted">
            {t(A.waiting)}
            {expiresAt === undefined ? null : (
              <span data-slot="approval-card-expiry">
                {" "}
                {t(A.expires, { minutes: Math.max(1, Math.ceil(left / 60_000)) })}
              </span>
            )}
          </p>
          {note === null ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" isDisabled={isPending} onPress={onApprove}>
                {t(A.approve)}
              </Button>
              {onChange === undefined ? null : (
                <Button
                  size="sm"
                  variant="secondary"
                  isDisabled={isPending}
                  onPress={() => setNote("")}
                >
                  {t(A.change)}
                </Button>
              )}
              <Button size="sm" variant="secondary" isDisabled={isPending} onPress={onDeny}>
                {t(A.deny)}
              </Button>
            </div>
          ) : (
            <div ref={changeRef} className="grid gap-2" data-slot="approval-card-change">
              <TextArea
                label={t(A.note)}
                value={note}
                onChange={setNote}
                maxLength={NOTE_LIMIT}
                rows={3}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" isDisabled={isPending || note.trim() === ""} onPress={sendChange}>
                  {t(A.send)}
                </Button>
                <Button size="sm" variant="secondary" onPress={() => setNote(null)}>
                  {t(A.cancel)}
                </Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div
          ref={statusRef}
          role="status"
          tabIndex={-1}
          data-slot="approval-card-status"
          className="grid gap-1 text-sm outline-none"
        >
          <span className="font-medium">{t(STATUS_KEY[shown as keyof typeof STATUS_KEY])}</span>
          {status === "denied" && reason ? (
            <span dir="auto" className="text-muted">
              {reason}
            </span>
          ) : null}
        </div>
      )}
    </section>
  );
}
