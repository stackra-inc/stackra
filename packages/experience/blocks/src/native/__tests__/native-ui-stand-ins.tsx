/**
 * Stackra file contract:
 * Purpose: `NATIVE_UI_STAND_INS`, DOM stand-ins for the `@stackra/ui/native` parts the phone assistant draws, with
 *          `announce` recording into `ANNOUNCED`; the native tests mock `@stackra/ui/native` with them.
 * Boundary: test support only. React Native does not render in vitest, so each part renders plain DOM that keeps what
 *           the test reads: its words (label, title, value), its children, and a button for each press it offers. The
 *           translator is the real `useCatalogueText`, so the words are the shipped catalogues'.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022 (test placement); STA-3327.
 */
/* oxlint-disable react/only-export-components -- test support: the export is the stand-in module object, never a
   component React Refresh would reload. */
import { useCatalogueText } from "@stackra/ui/react";
import { createElement as h, Fragment, type ReactNode } from "react";

import { ANNOUNCED } from "#native/__tests__/announced";

/** Props as the stand-ins read them. */
type Props = Record<string, unknown> & { readonly children?: ReactNode };

/** A part that renders its children (and its `label`, `title` and `value` words) in a tagged element. */
const box =
  (name: string) =>
  ({
    children,
    testID,
    label,
    title,
    value,
    accessibilityRole,
    accessibilityLabel,
    ...rest
  }: Props) =>
    h(
      "div",
      {
        "data-testid": (testID as string | undefined) ?? name,
        "data-role": accessibilityRole as string | undefined,
        "aria-label": (accessibilityLabel as string | undefined) ?? undefined,
        "data-tone": rest["tone"] as string | undefined,
      },
      typeof label === "string" ? h("span", { "data-part": "label" }, label) : (label as ReactNode),
      typeof title === "string" ? h("span", { "data-part": "title" }, title) : (title as ReactNode),
      value === undefined ? null : h("span", { "data-part": "value" }, String(value)),
      children,
    );

/** A pressable part: a button named by its `label` or its children. */
const pressable = ({ children, label, onPress, isDisabled }: Props) =>
  h(
    "button",
    {
      type: "button",
      disabled: isDisabled === true,
      "aria-label": typeof label === "string" ? label : undefined,
      onClick: () => (onPress as (() => void) | undefined)?.(),
    },
    children ?? (label as ReactNode),
  );

/** The sheet: drawn only while open; its snap points kept for the test. */
const Sheet = Object.assign(
  ({ children, isOpen, snapPoints, label }: Props) =>
    isOpen === true
      ? h(
          "section",
          {
            "data-testid": "Sheet",
            "aria-label": label as string,
            "data-snap": JSON.stringify(snapPoints),
          },
          children,
        )
      : null,
  {
    Header: box("Sheet.Header"),
    Title: box("Sheet.Title"),
    Body: box("Sheet.Body"),
    Footer: box("Sheet.Footer"),
  },
);

/** The prompt input: a text box, Send and Stop buttons, its start actions and its footer. */
function PromptInput({
  value,
  onValueChange,
  onSubmit,
  onStop,
  label,
  footer,
  isDisabled,
  startActions,
}: Props) {
  return h(
    "div",
    { "data-testid": "PromptInput" },
    h("textarea", {
      "aria-label": label as string,
      value: value as string,
      disabled: isDisabled === true,
      onChange: (event: { target: { value: string } }) =>
        (onValueChange as (v: string) => void)(event.target.value),
    }),
    h(
      "button",
      { type: "button", onClick: () => (onSubmit as (v: string) => void)(value as string) },
      "Send",
    ),
    h("button", { type: "button", onClick: () => (onStop as () => void)() }, "Stop"),
    startActions as ReactNode,
    footer as ReactNode,
  );
}

/** The questionnaire: a button per option (or one Send for text) that submits it. */
function QuestionnaireCard({ title, questions, onSubmit, isSubmitting }: Props) {
  const [question = { id: "", title: "" }] = questions as {
    id: string;
    title: string;
    options?: { value: string; label: string }[];
  }[];
  const submit = (answer: string) =>
    (onSubmit as (a: Record<string, string>) => void)({ [question.id]: answer });
  return h(
    "fieldset",
    { "data-testid": "QuestionnaireCard", disabled: isSubmitting === true },
    h("legend", null, title as string),
    h("p", null, question.title),
    ...(question.options ?? [{ value: "typed", label: "Send" }]).map((option) =>
      h(
        "button",
        { key: option.value, type: "button", onClick: () => submit(option.value) },
        option.label,
      ),
    ),
  );
}

/** The approval card: its title, lines and fields, and Approve, Change and Deny. */
function ApprovalCard({
  title,
  fields,
  lines,
  onApprove,
  onChange,
  onDeny,
  isPending,
  undoable,
}: Props) {
  const busy = isPending === true;
  return h(
    "section",
    {
      "data-testid": "ApprovalCard",
      "aria-label": title as string,
      "data-undoable": String(undoable),
    },
    ...(lines as string[]).map((line) => h("p", { key: line }, line)),
    ...(fields as { label: string; value: string }[]).map((field) =>
      h("p", { key: field.label }, `${field.label}: ${field.value}`),
    ),
    h("button", { type: "button", disabled: busy, onClick: onApprove as () => void }, "Approve"),
    h(
      "button",
      {
        type: "button",
        disabled: busy,
        onClick: () => (onChange as (n: string) => void)("smaller"),
      },
      "Change",
    ),
    h("button", { type: "button", disabled: busy, onClick: onDeny as () => void }, "Deny"),
  );
}

/** The prompt suggestions: a button per suggestion. */
function PromptSuggestions({ label, suggestions, onSelect, isDisabled }: Props) {
  return h(
    "div",
    { "data-testid": "PromptSuggestions", "aria-label": label as string },
    ...(suggestions as { id: string; title: string; prompt?: string }[]).map((suggestion) =>
      h(
        "button",
        {
          key: suggestion.id,
          type: "button",
          disabled: isDisabled === true,
          onClick: () => (onSelect as (s: unknown) => void)(suggestion),
        },
        suggestion.title,
      ),
    ),
  );
}

/** The table: each cell through `renderCell`. */
function Table({ label, columns, items, renderCell }: Props) {
  return h(
    "table",
    { "aria-label": label as string },
    h(
      "tbody",
      null,
      ...(items as { id: string }[]).map((item) =>
        h(
          "tr",
          { key: item.id },
          ...(columns as { id: string }[]).map((column) =>
            h(
              "td",
              { key: column.id },
              (renderCell as (i: unknown, c: unknown) => ReactNode)(item, column),
            ),
          ),
        ),
      ),
    ),
  );
}

/** The kpi: its label, figure, change badge and comparison. */
const Kpi = ({ label, value, badge, comparison, testID }: Props) =>
  h(
    "div",
    { "data-testid": (testID as string) ?? "Kpi" },
    label as ReactNode,
    String(value),
    badge as ReactNode,
    comparison as ReactNode,
  );

/** A chart: named by its kind, with its series count. */
const chart = (name: string) => (props: Props) =>
  h("figure", {
    "data-testid": name,
    "aria-label": props["label"] as string,
    "data-rows": (props["data"] as unknown[]).length,
  });

/** The stand-in module for `@stackra/ui/native`. */
export const NATIVE_UI_STAND_INS = {
  useCatalogueText,
  announce: (words: string) => void ANNOUNCED.push(words),
  Text: ({ children, accessibilityRole, tone, testID }: Props) =>
    h(
      "span",
      {
        "data-role": accessibilityRole as string | undefined,
        "data-tone": tone as string | undefined,
        "data-testid": testID as string | undefined,
      },
      children,
    ),
  Stack: box("Stack"),
  Cluster: box("Cluster"),
  Card: box("Card"),
  Button: pressable,
  Fab: pressable,
  Link: pressable,
  CopyButton: pressable,
  Sheet,
  ChatMessage: ({ children, authorLabel, isLoading, from }: Props) =>
    h(
      "article",
      { "data-from": from as string, "data-loading": String(isLoading === true) },
      h("b", null, authorLabel as string),
      children,
    ),
  MessageScroller: ({ children, label }: Props) =>
    h("div", { role: "log", "aria-label": label as string }, children),
  PromptSuggestions,
  PromptInput,
  Reasoning: ({ steps }: Props) =>
    h("div", { "data-testid": "Reasoning" }, `${(steps as unknown[]).length} steps`),
  Sources: ({ sources }: Props) =>
    h("div", { "data-testid": "Sources" }, `${(sources as unknown[]).length} sources`),
  QuestionnaireCard,
  ApprovalCard,
  AssistantMark: () => h(Fragment),
  Kpi,
  KpiGroup: box("KpiGroup"),
  PropertyList: ({ items }: Props) =>
    h(
      "dl",
      null,
      ...(items as { id: string; label: string; value: string }[]).map((item) =>
        h("div", { key: item.id }, `${item.label}: ${item.value}`),
      ),
    ),
  Timeline: ({ items, label }: Props) =>
    h(
      "ol",
      { "aria-label": label as string },
      ...(items as { id: string; title: ReactNode }[]).map((item) =>
        h("li", { key: item.id }, item.title),
      ),
    ),
  Alert: box("Alert"),
  CodeBlock: ({ code, title }: Props) =>
    h("pre", { "data-title": title as string | undefined }, code as string),
  AttachmentCard: box("AttachmentCard"),
  Table,
  BarChart: chart("BarChart"),
  LineChart: chart("LineChart"),
  AreaChart: chart("AreaChart"),
  PieChart: chart("PieChart"),
  DonutChart: chart("DonutChart"),
  ScatterChart: chart("ScatterChart"),
  VoiceInput: box("VoiceInput"),
};
