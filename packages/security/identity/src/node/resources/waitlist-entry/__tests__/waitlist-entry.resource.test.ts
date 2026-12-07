/**
 * Stackra file contract:
 * Purpose: unit tests of `WaitlistEntryResource` (STA-3546): the admin page with gen's list and View reads and the
 *          invite action as Create; the list's columns, its one indexed filter and its oldest-first sort; the invite
 *          form's one field; the View page's entries; Admit on rows and in the bulk bar.
 * Boundary: test only; reads the recorded tree through @stackra/panel's `describeResource`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0307 (rules 1 to 13); STA-3546.
 */
import { kindOf } from "@stackra/container";
import { ApiArea, SortDirection } from "@stackra/contracts";
import { describeResource } from "@stackra/panel";
import { describe, expect, it } from "@stackra/testing";

import { AdmitWaitlistEntryAction } from "#node/actions/admit-waitlist-entry.action";
import { InviteToSignupAction } from "#node/actions/invite-to-signup.action";
import { WaitlistEntryResource } from "#node/resources/waitlist-entry/waitlist-entry.resource";

/** The `key` of each node that has one, else its kind. */
const keys = (nodes: readonly object[] | undefined) =>
  nodes?.map((node) => ("key" in node ? node.key : (node as { kind: string }).kind));

describe("WaitlistEntryResource", () => {
  it("is the admin resource with gen's reads and the invite action as Create", () => {
    expect(kindOf(WaitlistEntryResource)?.kind).toBe("resource");
    expect(kindOf(WaitlistEntryResource)?.options).toEqual({
      area: ApiArea.Admin,
      operations: { list: true, get: true, create: InviteToSignupAction },
    });
  });

  it("records the list's columns, its status filter and its oldest-first sort", () => {
    const { table } = describeResource(WaitlistEntryResource);
    expect(keys(table?.columns)).toEqual(["email", "status", "invited", "admittedAt", "createdAt"]);
    expect(table?.columns[0]).toMatchObject({ copyable: true });
    expect(keys(table?.filters)).toEqual(["status"]);
    expect(table?.defaultSort).toEqual({ key: "createdAt", direction: SortDirection.Asc });
  });

  it("records the invite form and the View page", () => {
    const { form, infolist } = describeResource(WaitlistEntryResource);
    expect(keys(form?.fields)).toEqual(["email"]);
    expect(keys(infolist?.entries)).toEqual([
      "email",
      "status",
      "invited",
      "admittedAt",
      "admittedBy",
      "createdAt",
    ]);
  });

  it("places Admit on the rows and in the bulk bar", () => {
    expect(describeResource(WaitlistEntryResource).actions).toEqual([
      expect.objectContaining({ kind: "run", action: AdmitWaitlistEntryAction, bulk: true }),
    ]);
  });
});
