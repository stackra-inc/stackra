/**
 * Stackra file contract:
 * Purpose: `fakeRequirementChecklists()`, fictional Requirements Center data for this package's tests: an App Store
 *          checklist with an attested text requirement in progress (with steps, a link, documents and a wait), an
 *          attested confirmation blocked by it, an automatic support URL check that failed and is waiting on the
 *          store, and a privacy URL that is done; and a Google Play checklist that is ready.
 * Boundary: test-only data, no real organisation, number or person; not exported by the `./testing` entry. Every
 *           text is written in English and Arabic, as the server's catalogue is.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0305 (one declaration per file); STA-3735.
 */
import type { RequirementItem } from "#contracts/types/requirement-item.type";
import type { RequirementsStoreChecklist } from "#contracts/types/requirements-store-checklist.type";

/** The fields every fictional requirement shares, overridden per item. */
const BASE: RequirementItem = {
  id: "",
  stores: ["app_store"],
  title: { en: "", ar: "" },
  description: { en: "", ar: "" },
  status: "not_started",
  required: true,
  checkKind: "attested",
  attestation: null,
  answer: null,
  steps: [],
  documents: [],
  typicalWait: null,
  dependsOn: [],
  blockedBy: [],
  nextStep: null,
  lastCheck: null,
  supportConversationId: null,
  updatedAt: null,
};

/**
 * Fictional checklists for both stores.
 *
 * @example
 * const [appStore, googlePlay] = fakeRequirementChecklists();
 */
export function fakeRequirementChecklists(): readonly RequirementsStoreChecklist[] {
  const duns: RequirementItem = {
    ...BASE,
    id: "duns_number",
    stores: ["app_store", "google_play"],
    title: { en: "D-U-N-S number", ar: "رقم D-U-N-S" },
    description: {
      en: "The stores use it to confirm your organisation.",
      ar: "تستخدمه المتاجر للتحقق من مؤسستك.",
    },
    status: "in_progress",
    attestation: {
      question: { en: "Your D-U-N-S number", ar: "رقم D-U-N-S الخاص بك" },
      answerKind: "text",
    },
    steps: [
      {
        title: { en: "Look up your number", ar: "ابحث عن رقمك" },
        body: {
          en: "Search for your organisation by its legal name.",
          ar: "ابحث عن مؤسستك باسمها القانوني.",
        },
        link: {
          label: { en: "Open the lookup", ar: "افتح صفحة البحث" },
          url: "https://example.com/lookup",
        },
      },
      {
        title: { en: "Request a number", ar: "اطلب رقمًا" },
        body: { en: "If none is found, request one.", ar: "إن لم تجد رقمًا، فاطلب واحدًا." },
        link: null,
      },
    ],
    documents: [{ en: "Certificate of incorporation", ar: "شهادة التأسيس" }],
    typicalWait: { minDays: 5, maxDays: 30 },
    nextStep: { en: "Enter your number", ar: "أدخل رقمك" },
    updatedAt: "2026-12-01T09:30:00Z",
  };
  const enrolment: RequirementItem = {
    ...BASE,
    id: "apple_enrolment",
    title: { en: "Apple Developer enrolment", ar: "التسجيل في برنامج مطوري Apple" },
    attestation: {
      question: {
        en: "Your organisation is enrolled in the Apple Developer Program",
        ar: "مؤسستك مسجّلة في برنامج مطوري Apple",
      },
      answerKind: "confirm",
    },
    typicalWait: { minDays: 2, maxDays: 2 },
    dependsOn: ["duns_number"],
    blockedBy: ["duns_number"],
    nextStep: { en: "Enrol your organisation", ar: "سجّل مؤسستك" },
  };
  const support: RequirementItem = {
    ...BASE,
    id: "support_url",
    stores: ["app_store", "google_play"],
    title: { en: "Support page", ar: "صفحة الدعم" },
    status: "waiting_on_store",
    checkKind: "automatic",
    lastCheck: {
      passed: false,
      code: "support_url.unreachable",
      message: { en: "The page did not answer.", ar: "لم تستجب الصفحة." },
      at: "2026-12-07T08:00:00Z",
    },
    nextStep: { en: "Publish your support page", ar: "انشر صفحة الدعم" },
    supportConversationId: "conv_42",
  };
  const privacy: RequirementItem = {
    ...BASE,
    id: "privacy_url",
    title: { en: "Privacy policy", ar: "سياسة الخصوصية" },
    status: "done",
    required: false,
    attestation: {
      question: { en: "Your privacy policy's address", ar: "عنوان سياسة الخصوصية" },
      answerKind: "url",
    },
    answer: "https://example.com/privacy",
  };
  const play: RequirementItem = {
    ...BASE,
    id: "play_verification",
    stores: ["google_play"],
    title: { en: "Play organisation verification", ar: "التحقق من المؤسسة في Google Play" },
    status: "done",
    checkKind: "automatic",
    lastCheck: { passed: true, code: "ok", message: null, at: "2026-12-06T12:00:00Z" },
  };
  return [
    {
      store: "app_store",
      ready: false,
      missing: ["duns_number", "apple_enrolment", "support_url"],
      items: [duns, enrolment, support, privacy],
    },
    { store: "google_play", ready: true, missing: [], items: [play] },
  ];
}
