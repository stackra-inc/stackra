/**
 * Stackra file contract:
 * Purpose: `BROWSE_KIND_NAMES`: the English and Arabic name of one item of each kind, for the kind badge in an item's
 *          card footer (STA-3826): "Package", "Template", "Agent", "MCP server". The plural tab and chip labels stay
 *          in BROWSE_KINDS.
 * Boundary: a constant only. It labels kinds; it never decides which kinds may be published. A kind not named here
 *           shows under its own name, so a new kind needs no browser change.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); ADR 0297 (locales); STA-3826.
 */
import type { LocalisedText } from "#src/interfaces/localised-text.interface";

/** One item's kind name per locale, by kind. */
export const BROWSE_KIND_NAMES: Readonly<Record<string, LocalisedText>> = {
  package: { en: "Package", ar: "حزمة" },
  template: { en: "Template", ar: "قالب" },
  workflow: { en: "Workflow", ar: "سير عمل" },
  agent: { en: "Agent", ar: "وكيل" },
  skill: { en: "Skill", ar: "مهارة" },
  mcp: { en: "MCP server", ar: "خادم MCP" },
  plugin: { en: "Plugin", ar: "إضافة" },
  contract: { en: "Contract", ar: "عقد" },
  docs: { en: "Docs", ar: "توثيق" },
};
