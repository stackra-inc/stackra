---
"@stackra/ui": minor
"@stackra/ai": minor
"@stackra/tokens": minor
"@stackra/panel": patch
"@stackra/app": patch
"@stackra/actions": patch
"@stackra/shortcuts": patch
"@stackra/collaboration": patch
"@stackra/cli": patch
"@stackra/gen": patch
---

The AI parts are generic now: Stackra names no product's assistant (STA-3880). Every `Tamo*` name is renamed to
`Assistant*` in the same release, with no deprecated alias, so update your imports when you bump. Stackra keeps one
neutral default (neutral words, a neutral mark, `--assistant-*` colours on the accent's hue), and a product gives its
assistant its own name, mark and words once with the new `AssistantIdentityProvider` (both `@stackra/ui` entries), or
with the same `mark` and `text` props on `AssistantProvider` (`@stackra/ai/react`).

**Exports** (`@stackra/ui` contracts, `./react`, `./native`; `@stackra/ai` contracts and `./react`):

| Before                         | Now                                 |
| ------------------------------ | ----------------------------------- |
| `MockTamoClientOptions`        | `MockAssistantClientOptions`        |
| `TamoActionItem`               | `AssistantActionItem`               |
| `TamoActionKind`               | `AssistantActionKind`               |
| `TamoAnswerPart`               | `AssistantAnswerPart`               |
| `TamoArtifactPart`             | `AssistantArtifactPart`             |
| `TamoAskBox`                   | `AssistantAskBox`                   |
| `TamoAskBoxContractProps`      | `AssistantAskBoxContractProps`      |
| `TamoAskBoxProps`              | `AssistantAskBoxProps`              |
| `TamoButton`                   | `AssistantButton`                   |
| `TamoButtonContractProps`      | `AssistantButtonContractProps`      |
| `TamoButtonProps`              | `AssistantButtonProps`              |
| `TamoChartCell`                | `AssistantChartCell`                |
| `TamoChartKind`                | `AssistantChartKind`                |
| `TamoChartPart`                | `AssistantChartPart`                |
| `TamoChartSeries`              | `AssistantChartSeries`              |
| `TamoClient`                   | `AssistantClient`                   |
| `TamoCollectionTools`          | `AssistantCollectionTools`          |
| `TamoCollectionToolsProps`     | `AssistantCollectionToolsProps`     |
| `TamoContext`                  | `AssistantContext`                  |
| `TamoDataPartType`             | `AssistantDataPartType`             |
| `TamoDraftReview`              | `AssistantDraftReview`              |
| `TamoDraftReviewContractProps` | `AssistantDraftReviewContractProps` |
| `TamoDraftReviewProps`         | `AssistantDraftReviewProps`         |
| `TamoFieldHint`                | `AssistantFieldHint`                |
| `TamoFormPart`                 | `AssistantFormPart`                 |
| `TamoGhostText`                | `AssistantGhostText`                |
| `TamoGhostTextContractProps`   | `AssistantGhostTextContractProps`   |
| `TamoGhostTextProps`           | `AssistantGhostTextProps`           |
| `TamoKpiMetric`                | `AssistantKpiMetric`                |
| `TamoKpiPart`                  | `AssistantKpiPart`                  |
| `TamoLauncher`                 | `AssistantLauncher`                 |
| `TamoLauncherContractProps`    | `AssistantLauncherContractProps`    |
| `TamoLauncherProps`            | `AssistantLauncherProps`            |
| `TamoMark`                     | `AssistantMark`                     |
| `TamoMarkContractProps`        | `AssistantMarkContractProps`        |
| `TamoMarkProps`                | `AssistantMarkProps`                |
| `TamoMarker`                   | `AssistantMarker`                   |
| `TamoMarkerContractProps`      | `AssistantMarkerContractProps`      |
| `TamoMarkerProps`              | `AssistantMarkerProps`              |
| `TamoMenu`                     | `AssistantMenu`                     |
| `TamoMenuContractProps`        | `AssistantMenuContractProps`        |
| `TamoMenuProps`                | `AssistantMenuProps`                |
| `TamoMetricFormat`             | `AssistantMetricFormat`             |
| `TamoPanel`                    | `AssistantPanel`                    |
| `TamoPanelContractProps`       | `AssistantPanelContractProps`       |
| `TamoPanelProps`               | `AssistantPanelProps`               |
| `TamoPartData`                 | `AssistantPartData`                 |
| `TamoPartKind`                 | `AssistantPartKind`                 |
| `TamoProvider`                 | `AssistantProvider`                 |
| `TamoProviderProps`            | `AssistantProviderProps`            |
| `TamoQuestionChoice`           | `AssistantQuestionChoice`           |
| `TamoQuestionPart`             | `AssistantQuestionPart`             |
| `TamoReportPart`               | `AssistantReportPart`               |
| `TamoReportSection`            | `AssistantReportSection`            |
| `TamoReviewContext`            | `AssistantReviewContext`            |
| `TamoRunContext`               | `AssistantRunContext`               |
| `TamoScope`                    | `AssistantScope`                    |
| `TamoSetting`                  | `AssistantSetting`                  |
| `TamoSettings`                 | `AssistantSettings`                 |
| `TamoSlot`                     | `AssistantSlot`                     |
| `TamoStatus`                   | `AssistantStatus`                   |
| `TamoStatusContractProps`      | `AssistantStatusContractProps`      |
| `TamoStatusLine`               | `AssistantStatusLine`               |
| `TamoStatusLineProps`          | `AssistantStatusLineProps`          |
| `TamoSuggestionsPart`          | `AssistantSuggestionsPart`          |
| `TamoTableCell`                | `AssistantTableCell`                |
| `TamoTableColumn`              | `AssistantTableColumn`              |
| `TamoTablePart`                | `AssistantTablePart`                |
| `TamoTasks`                    | `AssistantTasks`                    |
| `TamoWidgetRefPart`            | `AssistantWidgetRefPart`            |
| `createMockTamoClient`         | `createMockAssistantClient`         |
| `resolveTamoEnabled`           | `resolveAssistantEnabled`           |
| `useTamo`                      | `useAssistant`                      |
| `useTamoSlot`                  | `useAssistantSlot`                  |
| `useTamoTask`                  | `useAssistantTask`                  |

New: `AssistantIdentityProvider` and `AssistantIdentityProviderProps` (both entries), and the contracts
`AssistantIdentity`, `AssistantIdentityProviderContractProps`, `AssistantText`, `AssistantMarkSlot` and
`AssistantMarkState`. `AssistantProviderProps` takes `mark` and `text`. `AssistantMark` takes its own `mark`, which wins.

**Parts and slots** (folders, `data-slot` values, showcase slugs and playground routes, web and native):
`tamo-ask-box` → `assistant-ask-box`, `tamo-panel` → `assistant-panel`, `tamo-launcher` → `assistant-launcher`, `tamo-ghost-text` → `assistant-ghost-text`, `tamo-draft-review` → `assistant-draft-review`, `tamo-field-assist` → `assistant-field-assist`, `tamo-status-line` → `assistant-status-line`, `tamo-menu` → `assistant-menu`, `tamo-marker` → `assistant-marker`, `tamo-button` → `assistant-button`, `tamo-collection-tools` → `assistant-collection-tools`, `tamo-mark` → `assistant-mark`. The showcase entries `free/tamo-*` are `free/assistant-*`.

**Chat data parts** (`@stackra/ai`, on the wire): `data-tamo-<kind>` → `data-assistant-<kind>` for every kind (`table`,
`chart`, `kpi`, `form`, `question`, `suggestions`, `report`, `answer`, `artifact`, `widget_ref`). A host's AI service
sends the new names from this release on.

**Words** (`ui` catalogue, seven locales): the `tamo` group is `assistant` (`ui::tamo.*` → `ui::assistant.*`), and
`ui::shortcuts.ask_tamo` is `ui::shortcuts.ask_assistant`. The words are neutral ("Ask AI", "AI draft", "Working…");
a product's own words come through `AssistantIdentityProvider`'s `text`.

**Tokens** (`@stackra/tokens`, both themes, web and native): `tamo-glow-start` → `assistant-glow-start`,
`tamo-glow-mid` → `assistant-glow-mid`, `tamo-glow-end` → `assistant-glow-end`, `tamo-shimmer` → `assistant-shimmer`,
`tamo-mark` → `assistant-mark`, `tamo-mark-eyes` → `assistant-mark-glyph`, `tamo-name` → `assistant-name` (so
`--tamo-*` → `--assistant-*`, `--color-tamo-*` → `--color-assistant-*`, and the motion step `--duration-tamo-shimmer` /
`--ease-tamo-shimmer` → `--duration-assistant-shimmer` / `--ease-assistant-shimmer`). Their values move to the
accent's hue (252) at the same lightness, so contrast holds; a product's theme layer sets its own.

**Mark.** `AssistantMark` draws a neutral rounded tile with a four-point spark: it pulses while working (still under
reduced motion) and flattens to a bar on error. The previous character tile moved to the product that owns it.

The other packages only change comments and test fixtures that named the product.
