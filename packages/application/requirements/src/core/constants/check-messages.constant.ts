/**
 * Stackra file contract:
 * Purpose: `CHECK_MESSAGES`, what a member reads when an automatic check fails, per reason code, in English and
 *          Arabic.
 * Boundary: data only; the checkers attach the message for their code. A code with no entry here carries no message,
 *           and the UI shows its generic failure text.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("checks where possible"); ADR 0545 (decision 6).
 */
import type { LocalizedText } from "@stackra/contracts";

/** Reason code to message. */
export const CHECK_MESSAGES: Readonly<Record<string, LocalizedText>> = Object.freeze({
  connection_missing: {
    en: "No store connection yet. Invite our publishing account or connect a key, then run the check again.",
    ar: "لا يوجد اتصال بالمتجر بعد. ادعُ حساب النشر لدينا أو اربط مفتاحًا، ثم شغّل الفحص مرة أخرى.",
  },
  connection_failing: {
    en: "The store connection exists but does not work. Check the invite or the key, then run the check again.",
    ar: "الاتصال بالمتجر موجود لكنه لا يعمل. راجع الدعوة أو المفتاح، ثم شغّل الفحص مرة أخرى.",
  },
  team_unknown: {
    en: "We could not read which team the connection reaches. Run the connection check first.",
    ar: "تعذّر معرفة الفريق الذي يصل إليه الاتصال. شغّل فحص الاتصال أولًا.",
  },
  team_is_platform: {
    en: "The connection reaches the platform's own Apple team. Connect your organisation's team instead.",
    ar: "يصل الاتصال إلى فريق Apple التابع للمنصة. اربط فريق مؤسستك بدلًا منه.",
  },
  platform_team_unset: {
    en: "This check is not set up yet on our side. Contact support and we will finish it.",
    ar: "لم يُضبط هذا الفحص لدينا بعد. تواصل مع الدعم وسنكمله.",
  },
  platform_names_unset: {
    en: "This check is not set up yet on our side. Contact support and we will finish it.",
    ar: "لم يُضبط هذا الفحص لدينا بعد. تواصل مع الدعم وسنكمله.",
  },
  seller_is_platform: {
    en: "The listing or your recorded legal name is the platform's, not your organisation's. Use your organisation's legal name.",
    ar: "صفحة التطبيق أو الاسم القانوني المسجّل يخص المنصة لا مؤسستك. استخدم الاسم القانوني لمؤسستك.",
  },
  legal_name_missing: {
    en: "Record your organisation's legal name on the enrolment item first.",
    ar: "سجّل الاسم القانوني لمؤسستك في بند التسجيل أولًا.",
  },
  listing_missing: {
    en: "We could not find your store listing yet. Create it, then run the check again.",
    ar: "لم نعثر على صفحة تطبيقك في المتجر بعد. أنشئها ثم شغّل الفحص مرة أخرى.",
  },
  seller_mismatch: {
    en: "The listing does not name your organisation as seller and copyright holder. Fix it in the store, then run the check again.",
    ar: "لا تذكر صفحة التطبيق مؤسستك بصفتها البائع وصاحبة حقوق النشر. صحّح ذلك في المتجر ثم شغّل الفحص مرة أخرى.",
  },
  checker_unknown: {
    en: "This check is not available. Contact support.",
    ar: "هذا الفحص غير متاح. تواصل مع الدعم.",
  },
});
