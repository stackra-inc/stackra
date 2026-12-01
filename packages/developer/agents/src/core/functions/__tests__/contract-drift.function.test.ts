/**
 * Stackra file contract:
 * Purpose: unit tests of `contractDrift`: a declared function missing from its component's files, one declared with another signature, and an interface block nothing can be read from; declarations normalises signatures.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: STA-1945 (FR-30, AC-33); ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { contractDrift } from "#core/functions/contract-drift.function";
import { declarations } from "#core/functions/declarations.function";

const plan = [
  "## Components",
  "",
  "### gate",
  "",
  "```text",
  "src/",
  "└── gate.ts",
  "```",
  "",
  "```ts",
  "export function run(args: string[]): number;",
  "export function lane(): string[];",
  "```",
  "",
  "### notes",
  "",
  "```ts",
  "const x = 1;",
  "```",
].join("\n");

/** The component's file, declaring the same functions. */
const readSame = (p: string): string | undefined =>
  p === "src/gate.ts"
    ? "export function run(\n  args: string[],\n): number {}\nexport function lane(): string[] {}\n"
    : undefined;

/** The component's file, with `run` changed and `lane` missing. */
const readChanged = (p: string): string | undefined =>
  p === "src/gate.ts" ? "export function run(args: string): number {}\n" : undefined;

describe("contractDrift", () => {
  it("passes a component whose files declare the same functions", () => {
    expect(contractDrift(plan, readSame)).toEqual([
      "component `notes`: interface block 1 (```ts) declares no function that can be read (FR-30)",
    ]);
  });

  it("names a missing and a changed function", () => {
    expect(contractDrift(plan, readChanged).slice(0, 2)).toEqual([
      "component `gate` declares `run(args:string[]):number`, but `src/gate.ts` has `run(args:string):number` (FR-30)",
      "component `gate` declares `lane`, which no file of its folder tree has (FR-30)",
    ]);
  });
});

describe("declarations", () => {
  it("reads TypeScript, Python and Go functions, comments aside", () => {
    const found = declarations(
      "// function hidden(): void\nexport async function a<T>(x: T,): Promise<T> {\ndef b(y):\nfunc (s *S) c() error {\n",
    );
    expect([...found.keys()]).toEqual(["a", "b", "c"]);
    expect(found.get("a")).toBe("a(x:T):Promise<T>");
  });
});
