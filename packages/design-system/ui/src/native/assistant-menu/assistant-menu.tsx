/**
 * Stackra file contract:
 * Purpose: the native `AssistantMenu`: a `AssistantButton` that opens the assistant's text actions in the house `Menu`: Improve (rewrite,
 *          shorten, expand, fix grammar), Translate (to Arabic, or to English when the text has Arabic letters), Tone
 *          and More (continue writing, the slot's contributed actions); on an empty text only "Draft with AI".
 * Boundary: reports the action chosen through `onAction`; it runs nothing. The sections are the web menu's.
 * Runtime: react-native
 * Governing contract: ADR 0507 (the assistant action menu); ADR 0466 (decision 4).
 */
import type { ReactElement } from "react";

import { AssistantActionKind } from "#contracts/enums/assistant-action-kind.enum";
import type { MenuSection } from "#contracts/types/menu-section.type";
import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { Menu } from "#native/menu/menu";
import { AssistantButton } from "#native/assistant-button/assistant-button";
import type { AssistantMenuProps } from "#native/assistant-menu/assistant-menu.props";

/** K: the assistant words. */
const K = ASSISTANT_KEYS.ui.assistant;
/** Arabic letters: their presence turns Translate towards English. */
const ARABIC = /[\u0600-\u06FF]/u;
/** No contributed actions. */
const NONE: readonly never[] = [];
/** The kinds in each section. */
const IMPROVE = new Set<string>(["rewrite", "shorten", "expand", "fix_grammar"]);
const TONE = new Set<string>(["formal", "friendly"]);

/** The assistant's action menu on a text. */
export function AssistantMenu({
  onAction,
  kinds = AssistantActionKind,
  actions = NONE,
  hasContinue = false,
  text = "",
  label,
  isIconOnly,
  size = "sm",
  status,
  className,
}: AssistantMenuProps): ReactElement {
  const t = useAssistantText();
  const wordOf = (kind: string) =>
    kind === "translate"
      ? t(ARABIC.test(text) ? K.translate_en : K.translate_ar)
      : t(K[kind as Exclude<AssistantActionKind, "translate">]);
  const pick = (filter: (kind: string) => boolean) =>
    kinds.filter(filter).map((kind) => ({ id: kind, label: wordOf(kind) }));
  const sections: MenuSection[] =
    text.trim() === ""
      ? [
          {
            id: "draft",
            title: t(K.actions),
            isTitleHidden: true,
            items: [{ id: "draft", label: t(K.draft) }],
          },
        ]
      : [
          { id: "improve", title: t(K.section_improve), items: pick((kind) => IMPROVE.has(kind)) },
          {
            id: "translate",
            title: wordOf("translate"),
            isTitleHidden: true,
            items: pick((kind) => kind === "translate"),
          },
          { id: "tone", title: t(K.section_tone), items: pick((kind) => TONE.has(kind)) },
          {
            id: "more",
            title: t(K.section_more),
            items: [
              ...(hasContinue ? [{ id: "continue", label: t(K.continue) }] : []),
              ...actions.map((action) => ({
                id: action.id,
                label: action.label,
                description: action.description,
              })),
            ],
          },
        ].filter((section) => section.items.length > 0);
  return (
    <Menu sections={sections} onAction={onAction} align="end">
      <AssistantButton
        label={label ?? t(K.ask)}
        isIconOnly={isIconOnly}
        size={size}
        status={status}
        {...(className === undefined ? {} : { className })}
      />
    </Menu>
  );
}
