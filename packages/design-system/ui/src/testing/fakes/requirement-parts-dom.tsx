/**
 * Stackra file contract:
 * Purpose: `requirementPartsDom`, plain-DOM stand-ins of the native house parts the Requirements Center composes
 *          (Button, Chip, Card, StatusBadge, Skeleton, VisuallyHidden, EmptyState, ErrorState, ListItem, Sheet, Switch,
 *          TextField, TextArea, Link, Heading, Alert, SegmentedControl), so the native parts' own logic runs in jsdom
 *          and a test reads what reached each part.
 * Boundary: test-only; used as `vi.mock("#native/button/button", async () => ({ Button: (await
 *           import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Button }))`. Each stand-in speaks the
 *           props the parts pass (labels, values, press and change handlers, open state), never the device look.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); ADR 0305 (one declaration per file); STA-3735.
 */
import { createContext, createElement, use, type ReactElement, type ReactNode } from "react";

/** The props a stand-in reads. */
type Props = Record<string, unknown>;

/** The open sheet's `onOpenChange`, so `Sheet.Close` can close it. */
const SheetClose = createContext<((isOpen: boolean) => void) | undefined>(undefined);

/** A heading element at `level`, `h2` by default. */
const heading = (level: unknown, children: unknown): ReactElement =>
  createElement(`h${typeof level === "number" ? level : 2}`, {}, children as ReactNode);

/** A field: a labelled input, its error under it while invalid. */
const field = (props: Props): ReactElement =>
  createElement(
    "label",
    {},
    props["label"] as ReactNode,
    createElement("input", {
      "aria-label": props["label"] as string,
      type: props["type"] === "url" ? "url" : "text",
      value: (props["value"] as string | undefined) ?? "",
      disabled: props["isDisabled"] as boolean,
      onChange: (event: { target: { value: string } }) =>
        (props["onChange"] as (value: string) => void)(event.target.value),
    }),
    props["isInvalid"] === true
      ? createElement("span", {}, props["errorMessage"] as ReactNode)
      : null,
  );

/** A part that renders its children in a `div`. */
const block = (props: Props): ReactElement =>
  createElement("div", {}, props["children"] as ReactNode);

/** The stand-ins, by the house part's export name. */
export const requirementPartsDom = {
  Button: (props: Props): ReactElement =>
    createElement(
      "button",
      {
        type: "button",
        "data-variant": props["variant"],
        "data-loading": props["isLoading"] === true ? "true" : undefined,
        disabled: props["isDisabled"] === true || props["isLoading"] === true,
        onClick: props["onPress"] as () => void,
      },
      props["children"] as ReactNode,
    ),
  Chip: (props: Props): ReactElement =>
    createElement(
      "span",
      { "aria-label": props["accessibilityLabel"], "data-testid": props["testID"] },
      props["children"] as ReactNode,
    ),
  Card: Object.assign(
    (props: Props): ReactElement =>
      createElement(
        "section",
        {
          "aria-label": props["accessibilityLabel"],
          "aria-busy": (props["accessibilityState"] as { busy?: boolean } | undefined)?.busy,
        },
        props["children"] as ReactNode,
      ),
    {
      Header: block,
      Content: block,
      Description: block,
      Title: (props: Props): ReactElement => heading(props["level"], props["children"]),
    },
  ),
  StatusBadge: (props: Props): ReactElement =>
    createElement("span", {}, props["children"] as ReactNode),
  Skeleton: (): ReactElement => createElement("div", { "data-skeleton": "true" }),
  VisuallyHidden: (props: Props): ReactElement =>
    createElement("span", {}, props["children"] as ReactNode),
  EmptyState: (props: Props): ReactElement =>
    createElement(
      "div",
      { "data-state": "empty" },
      heading(props["headingLevel"], props["title"]),
      props["description"] as ReactNode,
    ),
  ErrorState: (props: Props): ReactElement => {
    const retry = props["retry"] as { label: string; onPress: () => void } | undefined;
    return createElement(
      "div",
      { "data-state": "error" },
      heading(props["headingLevel"], props["title"]),
      retry === undefined
        ? null
        : createElement("button", { type: "button", onClick: retry.onPress }, retry.label),
    );
  },
  ListItem: (props: Props): ReactElement =>
    createElement(
      props["onPress"] === undefined ? "div" : "button",
      {
        type: "button",
        "aria-label": props["label"],
        "data-testid": props["testID"],
        onClick: props["onPress"] as (() => void) | undefined,
      },
      createElement("span", {}, props["title"] as ReactNode),
      createElement("span", {}, props["description"] as ReactNode),
      props["endContent"] as ReactNode,
    ),
  Sheet: Object.assign(
    (props: Props): ReactElement | null =>
      props["isOpen"] === true
        ? createElement(
            SheetClose,
            { value: props["onOpenChange"] as (isOpen: boolean) => void },
            createElement(
              "div",
              { role: "dialog", "aria-label": props["label"] },
              props["children"] as ReactNode,
            ),
          )
        : null,
    {
      Header: block,
      Body: block,
      Footer: block,
      Title: (props: Props): ReactElement => heading(2, props["children"]),
      Close: function Close(props: Props): ReactElement {
        const close = use(SheetClose);
        return createElement("button", {
          type: "button",
          "aria-label": props["label"],
          onClick: () => close?.(false),
        });
      },
    },
  ),
  Switch: (props: Props): ReactElement =>
    createElement(
      "label",
      {},
      createElement("input", {
        type: "checkbox",
        role: "switch",
        "aria-label": props["label"] as string,
        checked: props["value"] as boolean,
        readOnly: true,
        onClick: () => (props["onChange"] as (next: boolean) => void)(!(props["value"] as boolean)),
      }),
      props["isInvalid"] === true
        ? createElement("span", {}, props["errorMessage"] as ReactNode)
        : null,
    ),
  TextField: field,
  TextArea: field,
  Link: (props: Props): ReactElement =>
    createElement("a", { href: props["href"] }, props["children"] as ReactNode),
  Heading: (props: Props): ReactElement => heading(props["level"], props["children"]),
  Alert: (props: Props): ReactElement =>
    createElement(
      "div",
      { "data-tone": props["tone"] },
      createElement("strong", {}, props["title"] as ReactNode),
      createElement("span", {}, props["description"] as ReactNode),
    ),
  SegmentedControl: (props: Props): ReactElement =>
    createElement(
      "div",
      { role: "radiogroup", "aria-label": props["label"] },
      (props["items"] as { id: string; label: string }[]).map((item) =>
        createElement(
          "button",
          {
            key: item.id,
            type: "button",
            role: "radio",
            "aria-checked": item.id === props["selectedKey"],
            onClick: () => (props["onSelectionChange"] as (key: string) => void)(item.id),
          },
          item.label,
        ),
      ),
    ),
};
