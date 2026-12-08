/**
 * Stackra file contract:
 * Purpose: `useDemoRequirements()`, the Requirements Center demos' stand-in for a host: fictional App Store and Google
 *          Play checklists in English and Arabic, and the six actions, each a short fake round trip that moves the
 *          requirement on (start, attest, waiting, check, done, support) and recomputes the store's readiness.
 * Boundary: demo state only, no network; every organisation, number and address is fictional. A real host loads
 *           `GET /app/requirements` and posts each action to `@stackra/requirements` instead.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0545; STA-3735.
 */
import type {
  RequirementActions,
  RequirementItem,
  RequirementsStoreChecklist,
} from "@stackra/ui/contracts";
import { useState } from "react";

/** How long the stand-in for the server's round trip takes, in ms. */
// oxlint-disable-next-line stackra/no-literal-duration -- a demo's fake network round trip, not motion
const ROUND_TRIP_MS = 700;

/** The fields every fictional requirement shares. */
const BASE: RequirementItem = {
  id: "",
  stores: ["app_store", "google_play"],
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

/** The fictional requirements, as the server would list them. */
const ITEMS: readonly RequirementItem[] = [
  {
    ...BASE,
    id: "duns_number",
    title: { en: "D-U-N-S number", ar: "رقم D-U-N-S" },
    description: {
      en: "Apple and Google use it to confirm your organisation is real.",
      ar: "تستخدمه Apple وGoogle للتحقق من أن مؤسستك حقيقية.",
    },
    status: "in_progress",
    attestation: {
      question: { en: "Your D-U-N-S number", ar: "رقم D-U-N-S الخاص بك" },
      answerKind: "text",
    },
    steps: [
      {
        title: { en: "Look up your organisation", ar: "ابحث عن مؤسستك" },
        body: { en: "Search by your legal name and address.", ar: "ابحث باسمك القانوني وعنوانك." },
        link: {
          label: { en: "Open the lookup", ar: "افتح صفحة البحث" },
          url: "https://example.com/duns",
        },
      },
      {
        title: { en: "Request a number if none is found", ar: "اطلب رقمًا إن لم تجده" },
        body: {
          en: "It is free and usually arrives by email.",
          ar: "الطلب مجاني ويصل عادةً بالبريد الإلكتروني.",
        },
        link: null,
      },
    ],
    documents: [{ en: "Certificate of incorporation", ar: "شهادة التأسيس" }],
    typicalWait: { minDays: 5, maxDays: 30 },
    nextStep: { en: "Enter your number", ar: "أدخل رقمك" },
  },
  {
    ...BASE,
    id: "apple_enrolment",
    stores: ["app_store"],
    title: { en: "Apple Developer enrolment", ar: "التسجيل في برنامج مطوري Apple" },
    attestation: {
      question: {
        en: "My organisation is enrolled in the Apple Developer Program",
        ar: "مؤسستي مسجّلة في برنامج مطوري Apple",
      },
      answerKind: "confirm",
    },
    typicalWait: { minDays: 2, maxDays: 2 },
    dependsOn: ["duns_number"],
    blockedBy: ["duns_number"],
    nextStep: { en: "Enrol your organisation", ar: "سجّل مؤسستك" },
  },
  {
    ...BASE,
    id: "support_url",
    title: { en: "Support page", ar: "صفحة الدعم" },
    checkKind: "automatic",
    status: "in_progress",
    lastCheck: {
      passed: false,
      code: "support_url.unreachable",
      message: { en: "The page did not answer.", ar: "لم تستجب الصفحة." },
      at: "2026-12-07T08:00:00Z",
    },
    nextStep: { en: "Publish your support page", ar: "انشر صفحة الدعم" },
  },
  {
    ...BASE,
    id: "privacy_url",
    title: { en: "Privacy policy", ar: "سياسة الخصوصية" },
    required: false,
    attestation: {
      question: { en: "Your privacy policy's address", ar: "عنوان سياسة الخصوصية" },
      answerKind: "url",
    },
    nextStep: { en: "Add the address", ar: "أضف العنوان" },
  },
];

/** The store checklists of `items`, readiness recomputed. */
function checklistsOf(items: readonly RequirementItem[]): RequirementsStoreChecklist[] {
  return (["app_store", "google_play"] as const).map((store) => {
    const own = items
      .filter((item) => item.stores.includes(store))
      .map((item) => ({
        ...item,
        blockedBy: item.dependsOn.filter(
          (id) => items.find((each) => each.id === id)?.status !== "done",
        ),
      }));
    const missing = own
      .filter((item) => item.required && item.status !== "done")
      .map((item) => item.id);
    return { store, ready: missing.length === 0, missing, items: own };
  });
}

/** The demo's checklists and actions. */
export function useDemoRequirements(): {
  readonly checklists: readonly RequirementsStoreChecklist[];
  readonly actions: Required<RequirementActions>;
} {
  const [items, setItems] = useState<readonly RequirementItem[]>(ITEMS);
  /** A fake round trip that then changes one requirement. */
  const change = (id: string, patch: Partial<RequirementItem>) =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        setItems((all) =>
          all.map((item) =>
            item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item,
          ),
        );
        resolve();
      }, ROUND_TRIP_MS);
    });
  return {
    checklists: checklistsOf(items),
    actions: {
      onStart: (id) => change(id, { status: "in_progress" }),
      onAttest: (id, answer) => change(id, { answer }),
      onMarkWaiting: (id) => change(id, { status: "waiting_on_store" }),
      onComplete: (id) => change(id, { status: "done", nextStep: null }),
      onRunCheck: (id) =>
        change(id, {
          lastCheck: { passed: true, code: "ok", message: null, at: new Date().toISOString() },
        }),
      onContactSupport: (id) =>
        change(id, { supportConversationId: "conv_demo" }).then(() => "conv_demo"),
    },
  };
}
