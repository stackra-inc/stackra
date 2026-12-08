/**
 * Stackra file contract:
 * Purpose: `WHITE_LABEL_PUBLISHING_WORDS`, the console's mobile settings text on how a member's app reaches the stores
 *          (ADR 0545 decision 7), in English and Arabic: with its own Apple and Google accounts the member gets its own
 *          app, name and icon and is its seller; without them it appears inside the product's app (the picker app,
 *          under Figentra's account) or uses the installable web app; Figentra never publishes a member's branded app
 *          under its own accounts; and the next steps are tracked in the Requirements Center.
 * Boundary: data only; bundle-safe (`.`), so the console's web and native mobile settings render it directly. The
 *           words are the default copy: a product may replace them in its own words files, but not the meaning,
 *           which is the ADR's. The Arabic follows the Arabic voice guide (contemporary MSA, short clauses, the member
 *           as the subject) and is read by a human before it ships.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 7); STA-3734; STA-3735 (the Requirements Center).
 */

/** The text of one language. */
type PublishingWords = {
  /** The section title. */
  readonly title: string;
  /** With the member's own store accounts. */
  readonly ownAccounts: string;
  /** Without them: the product's picker app. */
  readonly pickerApp: string;
  /** Without them: the installable web app. */
  readonly webApp: string;
  /** The rule Figentra keeps. */
  readonly policy: string;
  /** Where the member goes next. */
  readonly next: string;
};

/** The console's mobile settings text, by language. */
export const WHITE_LABEL_PUBLISHING_WORDS: Readonly<Record<"en" | "ar", PublishingWords>> =
  Object.freeze({
    en: Object.freeze({
      title: "Your app in the stores",
      ownAccounts:
        "With your own Apple and Google developer accounts, you get your own app with your name and icon, and you are its seller.",
      pickerApp:
        "Without your own accounts, your business appears inside the product's app, which Figentra publishes.",
      webApp: "Or add your installable web app to the home screen. It needs no store review.",
      policy:
        "Figentra never publishes your branded app under its own store accounts: Apple and Google ask the brand's owner to publish it.",
      next: "Track each step, from enrolment to your first submission, in the Requirements Center.",
    }),
    ar: Object.freeze({
      title: "تطبيقك على المتاجر",
      ownAccounts:
        "بحساباتك الخاصة لدى Apple وGoogle تحصل على تطبيقك باسمك وأيقونتك، وتكون أنت البائع المسجَّل له.",
      pickerApp: "ومن دون حسابات خاصة بك، يظهر نشاطك داخل تطبيق المنتج الذي تنشره فيجنترا.",
      webApp: "أو أضِف تطبيق الويب القابل للتثبيت إلى شاشتك الرئيسية، دون مراجعة من المتاجر.",
      policy:
        "لا تنشر فيجنترا تطبيقك الذي يحمل علامتك تحت حساباتها في المتاجر، فـApple وGoogle تطلبان أن ينشره مالك العلامة.",
      next: "تابِع كل خطوة، من التسجيل حتى أول إرسال للمراجعة، في مركز المتطلبات.",
    }),
  });
