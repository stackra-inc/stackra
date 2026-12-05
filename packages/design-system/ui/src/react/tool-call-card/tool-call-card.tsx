/**
 * Stackra file contract:
 * Purpose: the web `ToolCallCard`: a tool call the assistant made, named by the tool, with where it stands in words
 *          (running, done, failed, not run), a failed call's error, and its input and result behind Details.
 * Boundary: a named region that runs nothing (ADR 0021): a call that waits for a person is an `ApprovalCard`. The state
 *           is a word in a chip, never colour alone, and `data-status` carries its code for themes, tests and agents
 *           (STA-3297). The tool's name, its values and its result keep their own direction (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 44); ADR 0490 (decision 13); STA-3045; WCAG 2.2 SC 1.3.1, 1.4.1, 4.1.2.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import type { ApprovalCardField } from "#contracts/types/approval-card-field.type";
import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { Chip } from "#react/chip/chip";
import { Disclosure } from "#react/disclosure/disclosure";
import { useUiText } from "#react/hooks/use-ui-text";
import { PropertyList } from "#react/property-list/property-list";
import type { ToolCallCardProps } from "#react/tool-call-card/tool-call-card.props";

/** K: the tool call card's words. */
const K = AI_KIT_KEYS.ui.tool_call_card;

/** No input fields. */
const NO_FIELDS: readonly ApprovalCardField[] = Object.freeze([]);

/** The chip's tone for each state; the word says it too. */
const TONE = Object.freeze({
  running: "accent",
  done: "success",
  failed: "danger",
  denied: "default",
} as const);

/** A tool call the assistant made. */
export function ToolCallCard({
  title,
  status,
  fields = NO_FIELDS,
  output,
  error,
  isExpanded,
  defaultExpanded,
  onExpandedChange,
  className,
}: ToolCallCardProps): ReactElement {
  const t = useUiText();
  const hasDetails = fields.length > 0 || output !== undefined || error !== undefined;
  return (
    <section
      aria-label={title}
      data-slot="tool-call-card"
      data-status={status}
      className={
        cn(
          "grid gap-2 rounded-[var(--radius-container)] border border-separator bg-surface p-3",
          className,
        ) ?? ""
      }
    >
      <header className="flex items-center gap-2 text-sm" data-slot="tool-call-card-header">
        <span dir="auto" className="min-w-0 flex-1 font-medium">
          {title}
        </span>
        <Chip size="sm" tone={TONE[status]}>
          {t(K[status])}
        </Chip>
      </header>
      {status === "failed" && error !== undefined ? (
        <p dir="auto" data-slot="tool-call-card-error" className="m-0 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {hasDetails ? (
        <Disclosure
          title={<span className="text-xs font-medium text-muted">{t(K.details)}</span>}
          {...omitUndefined({ isExpanded, defaultExpanded, onExpandedChange })}
        >
          <div className="grid gap-2 text-sm" data-slot="tool-call-card-details">
            {fields.length === 0 ? null : (
              <div className="grid gap-1">
                <span className="text-xs text-muted">{t(K.input)}</span>
                <PropertyList
                  items={fields.map((field, index) => ({
                    id: String(index),
                    label: field.label,
                    value: field.value,
                  }))}
                />
              </div>
            )}
            {output === undefined ? null : (
              <div className="grid gap-1">
                <span className="text-xs text-muted">{t(K.output)}</span>
                <p dir="auto" className="m-0 whitespace-pre-wrap">
                  {output}
                </p>
              </div>
            )}
          </div>
        </Disclosure>
      ) : null}
    </section>
  );
}
