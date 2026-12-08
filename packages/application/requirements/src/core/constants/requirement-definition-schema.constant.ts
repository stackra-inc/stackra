/**
 * Stackra file contract:
 * Purpose: `REQUIREMENT_DEFINITION_SCHEMA`, the zod shape of one catalogue requirement (`RequirementDefinition`).
 * Boundary: data only; strict, so a typo in a pack's key is refused rather than ignored. Ids are snake_case; links are
 *           absolute `https:` URLs; a typical wait has `minDays <= maxDays`.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("requirements are configuration").
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { AttestationAnswerKind } from "#contracts/enums/attestation-answer-kind.enum";
import { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { LOCALIZED_TEXT_SCHEMA } from "#core/constants/localized-text-schema.constant";
import { REQUIREMENT_ID_SCHEMA } from "#core/constants/requirement-id-schema.constant";

/** An absolute `https:` URL: a store page, a guideline. */
const HTTPS_URL = z.url({ protocol: /^https$/ });

/** One requirement as a pack writes it. */
export const REQUIREMENT_DEFINITION_SCHEMA = z.strictObject({
  id: REQUIREMENT_ID_SCHEMA,
  stores: z.array(z.enum(Enum.values(RequirementStore))).min(1),
  title: LOCALIZED_TEXT_SCHEMA,
  description: LOCALIZED_TEXT_SCHEMA,
  steps: z.array(
    z.strictObject({
      title: LOCALIZED_TEXT_SCHEMA,
      body: LOCALIZED_TEXT_SCHEMA,
      link: z.strictObject({ label: LOCALIZED_TEXT_SCHEMA, url: HTTPS_URL }).nullable(),
    }),
  ),
  documents: z.array(LOCALIZED_TEXT_SCHEMA),
  typicalWait: z
    .strictObject({ minDays: z.number().int().min(0), maxDays: z.number().int().min(0) })
    .refine((wait) => wait.minDays <= wait.maxDays, { message: "minDays exceeds maxDays" })
    .nullable(),
  check: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("automatic"),
      checker: REQUIREMENT_ID_SCHEMA,
      legalNameFrom: REQUIREMENT_ID_SCHEMA.nullable(),
    }),
    z.strictObject({
      kind: z.literal("attested"),
      question: LOCALIZED_TEXT_SCHEMA,
      answerKind: z.enum(Enum.values(AttestationAnswerKind)),
    }),
  ]),
  dependsOn: z.array(REQUIREMENT_ID_SCHEMA),
  required: z.boolean(),
  order: z.number().int(),
});
