/**
 * Stackra file contract:
 * Purpose: `SHELL_MESSAGES`, the shell's own words (its chrome, not a product's screens) in every language the line
 *          ships: English and Arabic. A new language is a new entry here with every key `en` has.
 * Boundary: data only; `messagesOf` picks one. Product screens bring their own text.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2); the Arabic voice rules (plain, direct, no transliteration).
 */
import type { ShellMessages } from "#src/shell/types/shell-messages.type";

/** The shell's words, by language. */
export const SHELL_MESSAGES: Readonly<Record<string, ShellMessages>> = Object.freeze({
  en: {
    home: "Home",
    loading: "Loading…",
    emptyTitle: "No screens yet",
    emptyBody:
      "Add a package with a ./native entry to this app's mobile entry in runway.yaml, then build again.",
    problemsTitle: "Some screens could not load",
  },
  ar: {
    home: "الرئيسية",
    loading: "جارٍ التحميل…",
    emptyTitle: "لا توجد شاشات بعد",
    emptyBody:
      "أضف حزمة فيها مدخل ‎./native‎ إلى مدخل التطبيق في ملف runway.yaml، ثم ابنِ التطبيق من جديد.",
    problemsTitle: "تعذّر تحميل بعض الشاشات",
  },
});
