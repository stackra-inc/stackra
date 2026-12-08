/**
 * Stackra file contract:
 * Purpose: unit tests of `newToolInput`: given the CLI's kinds, `kind` is an enum of exactly those (an `app:*` kind
 *          passes, a kind the list lacks and a flag are refused) and the JSON Schema lists them; without a list, or with
 *          an empty one, any kind that is not a flag passes, so the CLI's own usage check decides; the name stays
 *          kebab-case and extra keys are refused.
 * Boundary: test only; pure schemas, nothing runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5); STA-3659.
 */
import { describe, expect, it } from "@stackra/testing";
import { z } from "zod";

import { newToolInput } from "#node/functions/new-tool-input.function";

/** The kinds a CLI might pass, in its order (a member kind, the app kinds and a feature kind). */
const KINDS = ["package", "service", "app:console", "app:mobile", "action"];

describe("newToolInput", () => {
  it("takes exactly the kinds the CLI passes, the app kinds with their colon included", () => {
    const input = newToolInput(KINDS);

    expect(input.parse({ kind: "app:console", name: "admin" })).toEqual({
      kind: "app:console",
      name: "admin",
    });
    expect(input.parse({ kind: "action", name: "cancel-order", flags: ["--member", "x"] })).toEqual(
      { kind: "action", name: "cancel-order", flags: ["--member", "x"] },
    );
    // A kind the CLI does not list, and a flag in the kind's place, are refused before anything runs.
    expect(input.safeParse({ kind: "app:web", name: "site" }).success).toBe(false);
    expect(input.safeParse({ kind: "--force", name: "x" }).success).toBe(false);
  });

  it("lists the kinds in the tool's JSON Schema, in the CLI's order and without duplicates", () => {
    // zod types the JSON Schema loosely (`Record<string, _JSONSchema>`), so the read shape goes through unknown.
    const schema = z.toJSONSchema(newToolInput([...KINDS, "service"]), {
      io: "input",
    }) as unknown as {
      properties: { kind: { enum?: string[] } };
      required: string[];
    };

    expect(schema.properties.kind.enum).toEqual(KINDS);
    expect(schema.required).toEqual(["kind", "name"]);
  });

  it("takes any kind that is not a flag when no list is given, so the CLI decides", () => {
    for (const input of [newToolInput(), newToolInput([])]) {
      expect(input.safeParse({ kind: "app:web", name: "site" }).success).toBe(true);
      expect(input.safeParse({ kind: "--force", name: "x" }).success).toBe(false);
      expect(input.safeParse({ kind: "service --over", name: "x" }).success).toBe(false);
      expect(input.safeParse({ kind: "", name: "x" }).success).toBe(false);
    }
  });

  it("keeps the name kebab-case and refuses keys the tool does not have", () => {
    const input = newToolInput(KINDS);

    expect(input.safeParse({ kind: "service", name: "Billing" }).success).toBe(false);
    expect(input.safeParse({ kind: "service", name: "-x" }).success).toBe(false);
    expect(input.safeParse({ kind: "service", name: "billing", force: true }).success).toBe(false);
  });
});
