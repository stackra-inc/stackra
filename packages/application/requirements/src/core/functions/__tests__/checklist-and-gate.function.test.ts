/**
 * Stackra file contract:
 * Purpose: unit tests of `checklistOf`, `missingFor` and `blockedByOf` over the shipped store pack: an untouched
 *          scope has every required item missing; done items drop out of the gate; a store's checklist lists only its
 *          requirements (shared ones on both); blockers and next steps follow the progress; optional items never block.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735 ("publishing gate", "next step").
 */
import { describe, expect, it } from "@stackra/testing";

import base from "../../../../assets/data/requirements/stores.json" with { type: "json" };
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import { checklistOf } from "#core/functions/checklist-of.function";
import { missingFor } from "#core/functions/missing-for.function";
import { resolveCatalogue } from "#core/functions/resolve-catalogue.function";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";

const catalogue = resolveCatalogue(base, null, { disabled: [], optional: [] });
const at = new Date("2026-12-08T10:00:00Z");

/** A snapshot of `requirementId` at `status`. */
const snap = (
  requirementId: string,
  status: RequirementStatus,
  answer: string | null = null,
): ProgressSnapshot => ({
  requirementId,
  status,
  answer,
  lastCheck: null,
  supportConversationId: null,
  statusSince: at,
  updatedAt: at,
});

describe("checklistOf and missingFor", () => {
  it("lists each store's own requirements and the shared ones on both", () => {
    const apple = checklistOf(catalogue, [], "app_store").items.map((item) => item.id);
    const google = checklistOf(catalogue, [], "google_play").items.map((item) => item.id);
    expect(apple).toContain("duns_number");
    expect(google).toContain("duns_number");
    expect(apple).toContain("apple_org_enrolment");
    expect(apple).not.toContain("google_org_verification");
    expect(google).toContain("google_play_connection");
    expect(google).not.toContain("app_store_connection");
  });

  it("blocks publishing on every required item of an untouched scope, never on an optional one", () => {
    const checklist = checklistOf(catalogue, [], "app_store");
    expect(checklist.ready).toBe(false);
    expect(checklist.missing).not.toContain("first_submission");
    const gate = missingFor(catalogue, [], "app_store");
    expect(gate.map((item) => item.id)).toEqual(checklist.missing);
    expect(gate[0]).toEqual({ id: "duns_number", title: "D-U-N-S number" });
  });

  it("opens the gate once every required item of the store is done", () => {
    const required = catalogue.requirements.filter(
      (definition) => definition.required && definition.stores.includes("google_play"),
    );
    const snapshots = required.map((definition) => snap(definition.id, "done", "yes"));
    expect(missingFor(catalogue, snapshots, "google_play")).toEqual([]);
    expect(checklistOf(catalogue, snapshots, "google_play").ready).toBe(true);
    // the App Store still waits on its own items
    expect(missingFor(catalogue, snapshots, "app_store").length).toBeGreaterThan(0);
  });

  it("reports blockers and the next step from the progress", () => {
    const untouched = checklistOf(catalogue, [], "app_store").items.find(
      (item) => item.id === "apple_org_enrolment",
    );
    expect(untouched?.blockedBy).toEqual(["duns_number"]);
    expect(untouched?.status).toBe("not_started");
    expect(untouched?.nextStep?.["en"]).toBe("Start the enrolment");
    const items = checklistOf(
      catalogue,
      [snap("duns_number", "done", "123456789"), snap("apple_org_enrolment", "waiting_on_store")],
      "app_store",
    ).items;
    const enrolment = items.find((item) => item.id === "apple_org_enrolment");
    expect(enrolment?.blockedBy).toEqual([]);
    expect(enrolment?.nextStep?.["en"]).toBe("Pay the annual fee");
    expect(items.find((item) => item.id === "duns_number")).toMatchObject({
      nextStep: null,
      answer: "123456789",
      updatedAt: at.toISOString(),
    });
  });

  it("describes an attested item's question and an automatic one's lack of it", () => {
    const items = checklistOf(catalogue, [], "app_store").items;
    expect(items.find((item) => item.id === "privacy_policy_url")?.attestation?.answerKind).toBe(
      "url",
    );
    expect(items.find((item) => item.id === "app_store_connection")).toMatchObject({
      checkKind: "automatic",
      attestation: null,
    });
  });
});
