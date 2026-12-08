/**
 * Stackra file contract:
 * Purpose: `{{CONSTANT}}_MESSAGES`, the words of {{PACKAGE}}'s example parts by language, English and Arabic:
 *          what the console page, the landing section and the mobile screen show. Every part reads its words here, by
 *          the design system's locale (`{{CAMEL}}MessagesFor`), so an Arabic page reads Arabic and mirrors.
 * Boundary: data only. A new language is a new entry with every English key; the test fails on a missing one.
 * Runtime: isomorphic
 * Governing contract: ADR 0268 (R15); ADR 0080 (English and Arabic first).
 */
import type { {{PASCAL}}Messages } from "#core/types/{{NAME}}-messages.type";

/** The words by language (the base subtag: `ar`, not `ar-EG`). */
export const {{CONSTANT}}_MESSAGES: Readonly<Record<string, {{PASCAL}}Messages>> = Object.freeze({
  en: {
    title: "{{TITLE}}",
    consoleBody: "This page is drawn by the package's console entry.",
    landingBody: "This section is drawn by the package's landing entry.",
    nativeBody: "This screen is drawn by the package's native entry.",
  },
  ar: {
    title: "{{TITLE}}",
    consoleBody: "يرسم هذه الصفحةَ مدخلُ لوحة التحكم في الحزمة.",
    landingBody: "يرسم هذا القسمَ مدخلُ صفحة الهبوط في الحزمة.",
    nativeBody: "يرسم هذه الشاشةَ مدخلُ تطبيق الهاتف في الحزمة.",
  },
});
