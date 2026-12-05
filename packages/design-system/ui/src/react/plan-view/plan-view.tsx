/**
 * Stackra file contract:
 * Purpose: the web `PlanView`: a plan as an ordered list of steps, each with its state in words (to do, in progress,
 *          done, failed, skipped) and an optional detail, the step in progress marked as the current one, and how many
 *          steps are done.
 * Boundary: a named region that shows a plan and runs nothing; approving or changing a plan is the decision card's job
 *           around it (ADR 0538 decision 23). State is a word, never colour alone; `data-state` carries its code and
 *           `aria-current="step"` marks the step in progress (WCAG 2.2 SC 1.3.1, 1.4.1). Titles keep their own
 *           direction.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 23 and 44); ADR 0490 (decision 13); WCAG 2.2 SC 1.3.1, 1.4.1.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import type { PlanViewProps } from "#react/plan-view/plan-view.props";

/** K: the plan view's words. */
const K = AI_KIT_KEYS.ui.plan_view;

/** The mark drawn before each state (decorative: the state's word follows). */
const MARK = Object.freeze({
  todo: "○",
  doing: "◐",
  done: "●",
  failed: "✕",
  skipped: "–",
} as const);

/** A plan and where each step stands. */
export function PlanView({ steps, title, className }: PlanViewProps): ReactElement {
  const t = useUiText();
  const heading = title ?? t(K.label);
  const done = steps.filter((step) => step.state === "done").length;
  return (
    <section
      aria-label={heading}
      data-slot="plan-view"
      className={
        cn(
          "grid gap-2 rounded-[var(--radius-container)] border border-separator bg-surface p-3",
          className,
        ) ?? ""
      }
    >
      <header className="flex items-baseline justify-between gap-2 text-sm">
        <span dir="auto" className="font-medium">
          {heading}
        </span>
        <span className="text-xs text-muted" data-slot="plan-view-progress">
          {t(K.progress, { done, total: steps.length })}
        </span>
      </header>
      <ol className="m-0 grid list-none gap-2 p-0">
        {steps.map((step) => (
          <li
            key={step.id}
            data-state={step.state}
            aria-current={step.state === "doing" ? "step" : undefined}
            className="grid grid-cols-[auto_1fr] gap-x-2 text-sm"
          >
            <span aria-hidden="true" className="text-muted">
              {MARK[step.state]}
            </span>
            <span className="grid gap-0.5">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span dir="auto">{step.title}</span>
                <span className="text-xs text-muted">{t(K[step.state])}</span>
              </span>
              {step.detail === undefined ? null : (
                <span dir="auto" className="text-xs text-muted">
                  {step.detail}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
