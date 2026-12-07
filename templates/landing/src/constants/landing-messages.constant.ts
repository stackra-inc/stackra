/**
 * Stackra file contract:
 * Purpose: `LANDING_MESSAGES`, the few words the landing shell's own chrome shows, by language: the header's
 *          navigation label, the notice for a part of the site that did not load, and the page shown at a path with no
 *          document, section or route. Every other word on the page is the content's or a package's.
 * Boundary: data only; `messagesFor` picks a language, falling back to English. A new language is a new entry here.
 * Runtime: browser
 * Governing contract: ADR 0268 (R15: no user-facing string in code paths); ADR 0080 (English and Arabic first).
 */
import type { LandingMessages } from "#src/types/landing-messages.type";

/** The chrome's words by language (the base subtag: `ar`, not `ar-EG`). */
export const LANDING_MESSAGES: Readonly<Record<string, LandingMessages>> = Object.freeze({
  en: {
    navigation: "Site",
    failedTitle: "A part of this site did not load",
    notFoundTitle: "This page does not exist",
    notFoundDescription: "Check the address, or go back to the home page.",
    home: "Home",
  },
  ar: {
    navigation: "الموقع",
    failedTitle: "تعذّر تحميل جزء من هذا الموقع",
    notFoundTitle: "هذه الصفحة غير موجودة",
    notFoundDescription: "تحقّق من العنوان، أو عُد إلى الصفحة الرئيسية.",
    home: "الرئيسية",
  },
});
