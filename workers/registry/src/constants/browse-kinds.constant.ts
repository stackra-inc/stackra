/**
 * Stackra file contract:
 * Purpose: `BROWSE_KINDS`: the order and the English and Arabic labels of item kinds in the registry browser (the
 *          namespace tabs and the home page's kind chips).
 * Boundary: a constant only. It labels kinds; it never decides which kinds may be published (`STACKRA_KINDS` and the
 *           publish checks do). A kind not named here still shows, after these, under its own name, so a new kind
 *           needs no browser change; a namespace may rename a tab in its display configuration.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); ADR 0297 (locales); STA-3774.
 */
import type { LocalisedText } from "#src/interfaces/localised-text.interface";

/** Item kinds in tab order, each with its plural label per locale. */
export const BROWSE_KINDS: readonly (readonly [kind: string, label: LocalisedText])[] = [
  ["package", { en: "Packages", ar: "الحزم" }],
  ["template", { en: "Templates", ar: "القوالب" }],
  ["workflow", { en: "Workflows", ar: "سير العمل" }],
  ["agent", { en: "Agents", ar: "الوكلاء" }],
  ["skill", { en: "Skills", ar: "المهارات" }],
  ["mcp", { en: "MCP servers", ar: "خوادم MCP" }],
  ["plugin", { en: "Plugins", ar: "الإضافات" }],
  ["contract", { en: "Contracts", ar: "العقود" }],
  ["docs", { en: "Docs", ar: "التوثيق" }],
];
