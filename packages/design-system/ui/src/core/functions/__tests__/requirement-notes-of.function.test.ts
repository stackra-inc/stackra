/**
 * Stackra file contract:
 * Purpose: proves `requirementNotesOf` writes the next step, names the blocking requirements by title in the locale
 *          (falling back to the id), writes a fixed or ranged wait, and gives null for each line that does not apply.
 * Boundary: unit test of a pure function, with a stand-in translator that echoes the key and its values.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); STA-3735.
 */
import type { RequirementItem } from "#contracts/types/requirement-item.type";
import { requirementNotesOf } from "#core/functions/requirement-notes-of.function";

/** Echoes the key and its values, so the test does not depend on the catalogue's English. */
const t = (key: string, values?: Readonly<Record<string, unknown>>): string =>
  values === undefined ? key : `${key} ${JSON.stringify(values)}`;

/** A requirement with the given overrides. */
function item(overrides: Partial<RequirementItem> = {}): RequirementItem {
  return {
    id: "app_identity",
    stores: ["app_store"],
    title: { en: "App identity", ar: "هوية التطبيق" },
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
    ...overrides,
  };
}

const DUNS = item({ id: "duns_number", title: { en: "D-U-N-S number", ar: "رقم D-U-N-S" } });
const ENROL = item({ id: "apple_enrolment", title: { en: "Apple enrolment", ar: "تسجيل Apple" } });

describe("requirementNotesOf", () => {
  it("gives null for every line that does not apply", () => {
    expect(requirementNotesOf(item(), [], "en", t)).toEqual({
      nextStep: null,
      blockedBy: null,
      wait: null,
    });
  });

  it("writes the next step in the locale", () => {
    const notes = requirementNotesOf(
      item({ nextStep: { en: "Choose a name", ar: "اختر اسمًا" } }),
      [],
      "ar",
      t,
    );
    expect(notes.nextStep).toBe('ui::requirements.next_step {"step":"اختر اسمًا"}');
  });

  it("names the blocking requirements by title, the id when it is unknown", () => {
    const notes = requirementNotesOf(
      item({ blockedBy: ["duns_number", "apple_enrolment", "mystery"] }),
      [DUNS, ENROL],
      "en",
      t,
    );
    expect(notes.blockedBy).toBe(
      'ui::requirements.blocked_by {"items":"D-U-N-S number, Apple enrolment, and mystery"}',
    );
  });

  it("writes a fixed wait and a ranged wait", () => {
    expect(
      requirementNotesOf(item({ typicalWait: { minDays: 3, maxDays: 3 } }), [], "en", t).wait,
    ).toBe('ui::requirements.wait_days {"days":3}');
    expect(
      requirementNotesOf(item({ typicalWait: { minDays: 5, maxDays: 30 } }), [], "en", t).wait,
    ).toBe('ui::requirements.wait_range {"min":5,"max":30}');
  });
});
