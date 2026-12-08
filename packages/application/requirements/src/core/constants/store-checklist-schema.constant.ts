/**
 * Stackra file contract:
 * Purpose: `STORE_CHECKLIST_SCHEMA`, the zod shape of one store's checklist (`StoreChecklist`) as the list query
 *          returns it over HTTP.
 * Boundary: data only; output validation and the generated OpenAPI contract read it. Texts are locale records, dates
 *           ISO 8601 strings.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { AttestationAnswerKind } from "#contracts/enums/attestation-answer-kind.enum";
import { RequirementCheckKind } from "#contracts/enums/requirement-check-kind.enum";
import { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import { RequirementStore } from "#contracts/enums/requirement-store.enum";

/** A text per locale. */
const TEXT = z.record(z.string(), z.string());

/** One store's checklist. */
export const STORE_CHECKLIST_SCHEMA = z.object({
  store: z.enum(Enum.values(RequirementStore)),
  ready: z.boolean(),
  missing: z.array(z.string()),
  items: z.array(
    z.object({
      id: z.string(),
      stores: z.array(z.enum(Enum.values(RequirementStore))),
      title: TEXT,
      description: TEXT,
      status: z.enum(Enum.values(RequirementStatus)),
      required: z.boolean(),
      checkKind: z.enum(Enum.values(RequirementCheckKind)),
      attestation: z
        .object({ question: TEXT, answerKind: z.enum(Enum.values(AttestationAnswerKind)) })
        .nullable(),
      answer: z.string().nullable(),
      steps: z.array(
        z.object({
          title: TEXT,
          body: TEXT,
          link: z.object({ label: TEXT, url: z.string() }).nullable(),
        }),
      ),
      documents: z.array(TEXT),
      typicalWait: z.object({ minDays: z.number().int(), maxDays: z.number().int() }).nullable(),
      dependsOn: z.array(z.string()),
      blockedBy: z.array(z.string()),
      nextStep: TEXT.nullable(),
      lastCheck: z
        .object({ passed: z.boolean(), code: z.string(), message: TEXT.nullable(), at: z.string() })
        .nullable(),
      supportConversationId: z.string().nullable(),
      updatedAt: z.string().nullable(),
    }),
  ),
});
