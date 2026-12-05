/**
 * Stackra file contract:
 * Purpose: the web `ScopeLine`: the line under an answer that says what it checked, what it did not check and what it
 *          changed, each group under its own words; an empty group is left out, and nothing is drawn when all are.
 * Boundary: a named region with a description list (WCAG 2.2 SC 1.3.1); short words from the `data-scope` part, never
 *           record bodies (ADR 0538 decision 10). Each item keeps its own direction (`dir="auto"`), and `data-group`
 *           names each group for themes, tests and agents (STA-3297).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 10 and 44); the approved kit plan, section 7.2 (C3); WCAG 2.2 SC 1.3.1.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { uniqueKeys } from "#core/functions/unique-keys.function";
import { useUiText } from "#react/hooks/use-ui-text";
import type { ScopeLineProps } from "#react/scope-line/scope-line.props";

/** K: the scope line's words. */
const K = AI_KIT_KEYS.ui.scope_line;

/** What an answer checked, did not check and changed. */
export function ScopeLine({
  checked,
  notChecked,
  changed,
  label,
  className,
}: ScopeLineProps): ReactElement | null {
  const t = useUiText();
  const groups = [
    { key: "checked", words: t(K.checked), items: checked },
    { key: "not_checked", words: t(K.not_checked), items: notChecked },
    { key: "changed", words: t(K.changed), items: changed },
  ].filter((group) => group.items.length > 0);
  if (groups.length === 0) return null;
  return (
    <section
      aria-label={label ?? t(K.label)}
      data-slot="scope-line"
      className={cn("text-xs text-muted", className) ?? ""}
    >
      <dl className="m-0 grid gap-1">
        {groups.map((group) => (
          <div
            key={group.key}
            data-group={group.key}
            className="flex flex-wrap items-baseline gap-x-2"
          >
            <dt className="font-medium text-foreground">{group.words}</dt>
            {group.items.map((item, at) => (
              <dd key={uniqueKeys(group.items)[at]} dir="auto" className="m-0">
                {item}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  );
}
