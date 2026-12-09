/**
 * Stackra file contract:
 * Purpose: `createMockAssistantClient`, a deterministic offline `AssistantClient` for the playground and tests: every task answered by
 *          plain rules (no keys, no network) after a short delay, abortable, with chosen tasks failing on purpose.
 * Boundary: demo only. The same input gives the same output; Stop rejects with an `AbortError`.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (a deterministic mock provider, offline, no keys).
 */
import type { AssistantTasks } from "@stackra/ui/contracts";

import { mockAssistantContinue } from "#react/assistant/mock-assistant-continue.function";
import { mockAssistantDraft } from "#react/assistant/mock-assistant-draft.function";
import { mockAssistantText } from "#react/assistant/mock-assistant-text.function";
import { mockAssistantDate } from "#react/assistant/mock-assistant-date.function";
import { mockAssistantFilter } from "#react/assistant/mock-assistant-filter.function";
import { mockAssistantForm } from "#react/assistant/mock-assistant-form.function";
import type { MockAssistantClientOptions } from "#react/assistant/mock-assistant-client-options.type";
import type { AssistantClient } from "#react/assistant/assistant-client.type";
import type { AssistantRunContext } from "#react/assistant/assistant-run-context.type";

/** Waits, or rejects as aborted when `signal` aborts first. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const aborted = () => reject(new DOMException("The assistant stopped", "AbortError"));
    if (signal.aborted) {
      aborted();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      aborted();
    });
  });
}

/** The mock answer of one task. */
function answer(
  task: keyof AssistantTasks,
  input: AssistantTasks[keyof AssistantTasks]["input"],
  context: AssistantRunContext,
): unknown {
  switch (task) {
    case "transform": {
      const { action, text } = input as AssistantTasks["transform"]["input"];
      return mockAssistantText(action, text);
    }
    case "continue": {
      return mockAssistantContinue((input as AssistantTasks["continue"]["input"]).text);
    }
    case "draft": {
      const { prompt, locale } = input as AssistantTasks["draft"]["input"];
      return mockAssistantDraft(prompt, locale);
    }
    case "filter": {
      return mockAssistantFilter(input as AssistantTasks["filter"]["input"]);
    }
    case "date": {
      return mockAssistantDate(input as AssistantTasks["date"]["input"]);
    }
    case "fill_form": {
      return mockAssistantForm(input as AssistantTasks["fill_form"]["input"]);
    }
    case "summarise": {
      const { rows, locale } = input as AssistantTasks["summarise"]["input"];
      const columns = Object.keys(rows[0] ?? {});
      const numeric = columns.find((column) =>
        rows.every(
          (row) =>
            /^[\d.,\s]+$/u.test(row[column]?.replaceAll(/[^\d.,\s]/gu, "") ?? "") &&
            /\d/u.test(row[column] ?? ""),
        ),
      );
      const total = numeric
        ? rows.reduce(
            (sum, row) => sum + Number((row[numeric] ?? "0").replaceAll(/[^\d.]/gu, "")),
            0,
          )
        : undefined;
      const first = columns[0] ?? "";
      const names = rows
        .map((row) => row[first])
        .filter(Boolean)
        .slice(0, 3)
        .join(", ");
      return locale.startsWith("ar")
        ? `${rows.length} صفوف محددة: ${names}${rows.length > 3 ? "…" : ""}.${total === undefined ? "" : ` مجموع ${numeric}: ${total.toLocaleString("ar")}.`}`
        : `${rows.length} selected rows: ${names}${rows.length > 3 ? "…" : ""}.${total === undefined ? "" : ` Total ${numeric}: ${total.toLocaleString("en")}.`}`;
    }
    case "fill_column": {
      const { instruction, rows } = input as AssistantTasks["fill_column"]["input"];
      return Object.fromEntries(
        rows.map((row) => {
          const first = Object.values(row.values)[0] ?? row.id;
          const value = /thank|شكر/iu.test(instruction)
            ? `Thank you, ${first}!`
            : /upper|كبير/iu.test(instruction)
              ? first.toUpperCase()
              : `${instruction.trim()}: ${first}`;
          return [row.id, value];
        }),
      );
    }
    case "ask": {
      const { question, locale } = input as AssistantTasks["ask"]["input"];
      const screen = context.screen ?? (locale.startsWith("ar") ? "هذه الشاشة" : "this screen");
      return locale.startsWith("ar")
        ? `أنت في ${screen}. هذه مسودة إجابة عن «${question}»: راجع الأرقام في الجدول، وسأقترح الخطوة التالية عندما تحدد السجلات.`
        : `You're on ${screen}. A draft answer to "${question}": check the figures in the table; select records and I'll suggest the next step.`;
    }
    default: {
      return null;
    }
  }
}

/**
 * The offline assistant client.
 *
 * @example
 * <AssistantProvider client={createMockAssistantClient()} screen="orders" screenLabel="Orders">…</AssistantProvider>
 */
export function createMockAssistantClient(
  options: MockAssistantClientOptions = {},
): AssistantClient {
  const { delayMs = 700, failing = [] } = options;
  return {
    run: async (task, input, signal, context) => {
      await wait(delayMs, signal);
      if (failing.includes(task)) throw new Error(`the assistant mock: ${task} fails on purpose`);
      return answer(task, input, context) as never;
    },
  };
}
