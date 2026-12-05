/**
 * Stackra file contract:
 * Purpose: holds `TenantInviteInput`'s published shape (its entry in the committed `stackra.manifest.json`, which gen
 *          writes from the decorators and field types) equal to the zod schema the forms and drivers run
 *          (`TENANT_INVITE_INPUT_SCHEMA`) and to the OS action's rules (review M3): the email's 3 to 254 characters
 *          and its pattern, the role's 1 to 64 characters, and `kind`'s two `TenantMemberKind` values; and checks the
 *          schema refuses what those rules refuse.
 * Boundary: test only; reads the committed manifest and the registered schema, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 10 and 26); STA-3298 (review M3).
 */
import { readFileSync } from "node:fs";

import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { TENANT_INVITE_EMAIL_PATTERN } from "#contracts/constants/tenant-invite-email-pattern.constant";
import { TenantMemberKind } from "#contracts/enums/tenant-member-kind.enum";
import { TenantInviteInput } from "#contracts/schemas/tenant-invite-input.schema";

/** A JSON Schema node as the manifest writes one. */
type Node = {
  readonly $ref?: string;
  readonly type?: string;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
  readonly enum?: readonly string[];
  readonly required?: readonly string[];
  readonly properties?: Readonly<Record<string, Node>>;
};

/** The committed manifest's schemas. */
const schemas = (
  JSON.parse(
    readFileSync(new URL("../../../../stackra.manifest.json", import.meta.url), "utf8"),
  ) as { readonly schemas: Readonly<Record<string, Node>> }
).schemas;

/** A node with its `$ref` followed. */
const resolve = (node: Node | undefined): Node | undefined =>
  node?.$ref === undefined ? node : schemas[node.$ref.replace("#/schemas/", "")];

describe("TenantInviteInput", () => {
  const published = schemas["tenancy.TenantInviteInput"];

  it("publishes the email, role and kind rules the runtime schema enforces", () => {
    expect(published?.required).toEqual(["email", "role", "kind"]);
    const email = resolve(published?.properties?.["email"]);
    expect(email).toMatchObject({ type: "string", minLength: 3, maxLength: 254 });
    expect(email?.pattern).toBe(TENANT_INVITE_EMAIL_PATTERN.source);
    expect(resolve(published?.properties?.["role"])).toMatchObject({ minLength: 1, maxLength: 64 });
    expect(resolve(published?.properties?.["kind"])?.enum).toEqual(Enum.values(TenantMemberKind));
  });

  it("runs a schema that refuses exactly what the published rules refuse", () => {
    const schema = schemaOf(TenantInviteInput);
    const valid = { email: "ana@example.com", role: "staff", kind: "internal" };
    expect(schema.safeParse(valid).success).toBe(true);
    expect(schema.safeParse({ ...valid, email: "a@" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, email: `${"a".repeat(250)}@b.co` }).success).toBe(false);
    expect(schema.safeParse({ ...valid, email: "no-at.example.com" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, role: "r".repeat(65) }).success).toBe(false);
    expect(schema.safeParse({ ...valid, kind: "owner" }).success).toBe(false);
    expect(Enum.values(TenantMemberKind)).toEqual(["internal", "external"]);
  });
});
