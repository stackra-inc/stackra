/**
 * Stackra file contract:
 * Purpose: `toolCallOf(part)`, what a tool card shows for an AI SDK tool part (`tool-<name>` or `dynamic-tool`): its
 *          title, its status (running, done, failed or denied), its input as rows, and its output or error, each cut
 *          for display.
 * Boundary: pure; the web and native `AssistantParts` both call it. Values are cut to 500 characters for display only;
 *           the stream keeps them whole.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10: the `tool-*` parts; decision 44: the tool call card).
 */

/** The longest input, output or error text shown. */
const SHOWN = 500;

/** A value as short text: strings as they are, anything else as JSON, cut at `SHOWN`. */
const shortText = (value: unknown): string => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "");
  return text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text;
};

/** The card status for each AI SDK tool state. */
const TOOL_STATUS: Readonly<Record<string, "running" | "done" | "failed" | "denied">> =
  Object.freeze({
    "input-streaming": "running",
    "input-available": "running",
    "approval-requested": "running",
    "approval-responded": "running",
    "output-available": "done",
    "output-error": "failed",
    "output-denied": "denied",
  });

/** The fields of a tool part the card reads. */
interface ToolPart {
  readonly type: string;
  readonly toolName?: string;
  readonly state: string;
  readonly input?: unknown;
  readonly output?: unknown;
  readonly errorText?: string;
}

/**
 * The card's view of a tool part.
 *
 * @param part - an AI SDK tool part.
 * @returns the title, status, input rows and the output or error.
 * @example
 * toolCallOf({ type: "tool-refund", state: "output-available", input: { order: 1042 }, output: "ok" }).status; // "done"
 */
export function toolCallOf(part: unknown): {
  readonly title: string;
  readonly status: "running" | "done" | "failed" | "denied";
  readonly fields: readonly { readonly label: string; readonly value: string }[];
  readonly output?: string;
  readonly error?: string;
} {
  const tool = part as ToolPart;
  const input = tool.input;
  return {
    title: tool.toolName ?? tool.type.slice("tool-".length),
    status: TOOL_STATUS[tool.state] ?? "running",
    fields:
      typeof input === "object" && input !== null
        ? Object.entries(input).map(([label, value]) => ({ label, value: shortText(value) }))
        : [],
    ...(tool.output === undefined ? {} : { output: shortText(tool.output) }),
    ...(tool.errorText === undefined ? {} : { error: shortText(tool.errorText) }),
  };
}
