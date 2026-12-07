/**
 * Stackra file contract:
 * Purpose: hold `stackra new app:* --targets` to ADR 0249 (STA-3664): `parseTargets` returns a kind's targets in its
 *          order, its default without the flag, and refuses the flag on a kind without targets, an empty list, an
 *          unknown target, a target the kind cannot build and a list without a required one; `scaffold` writes each
 *          target, and a combination, to the app's `stackra.config.ts` (never into the comment above the list), adds
 *          the desktop target's `node` runtime, leaves the template's list alone without the flag, and writes nothing
 *          when the targets are refused.
 * Boundary: renders into temp directories; never writes this checkout.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0249 (decision 1); ADR 0295 (decision 2); STA-3664.
 */
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { parseTargets } from "#node/scaffold/functions/parse-targets.function";
import { scaffold } from "#node/scaffold/functions/scaffold.function";

/** Renders `kind` into a fresh temp repository, unformatted. */
const render = (kind: string, targets?: string) =>
  scaffold({
    kind,
    name: "shop",
    root: mkdtempSync(join(tmpdir(), "scaffold-targets-")),
    format: false,
    description: "The shop.",
    summary: "Reach for it in tests.",
    ...(targets === undefined ? {} : { targets }),
  });

/** The `targets` list the app's `stackra.config.ts` holds, as written. */
const configTargets = (dest: string): string =>
  /^\s*targets:\s*(\[[^\]]*\])/m.exec(readFileSync(join(dest, "stackra.config.ts"), "utf8"))?.[1] ??
  "";

/** The member's `stackra.runtimes`. */
const runtimes = (dest: string): unknown =>
  (
    JSON.parse(readFileSync(join(dest, "package.json"), "utf8")) as {
      stackra?: { runtimes?: unknown };
    }
  ).stackra?.runtimes;

describe("parseTargets", () => {
  it("returns the targets in the kind's order without repeats, or its default", () => {
    expect(parseTargets("app:console", "desktop, web,web")).toEqual(["web", "desktop"]);
    expect(parseTargets("app:console", ["PWA"])).toEqual(["pwa"]);
    expect(parseTargets("app:console", undefined)).toEqual(["web"]);
    expect(parseTargets("app:desktop", undefined)).toEqual(["desktop"]);
    expect(parseTargets("package", undefined)).toBeUndefined();
  });

  it("refuses the flag where it does not apply and every target the kind cannot take", () => {
    expect(() => parseTargets("app:docs", "web")).toThrow(
      /--targets applies to app:console and app:desktop only, not app:docs/,
    );
    expect(() => parseTargets("app:mobile", "web")).toThrow(/not app:mobile/);
    expect(() => parseTargets("service", "web")).toThrow(/not service/);
    expect(() => parseTargets("app:console", " , ")).toThrow(/names no target/);
    expect(() => parseTargets("app:console", "web,electron")).toThrow(
      /electron is not a build target; app:console takes web, pwa, desktop/,
    );
    expect(() => parseTargets("app:console", "ios")).toThrow(/app:console cannot build ios/);
    expect(() => parseTargets("app:desktop", "web,pwa")).toThrow(/always builds desktop/);
  });
});

describe("scaffold --targets", () => {
  it("writes each target, and the three together, to stackra.config.ts", () => {
    for (const [targets, written] of [
      ["web", '["web"]'],
      ["pwa", '["pwa"]'],
      ["desktop", '["desktop"]'],
      ["desktop,pwa,web", '["web","pwa","desktop"]'],
    ] as const) {
      const { dest } = render("app:console", targets);
      expect(configTargets(dest)).toBe(written);
      // The comment that shows the future defineApp call keeps its own example.
      expect(readFileSync(join(dest, "stackra.config.ts"), "utf8")).toContain(
        "defineApp({ targets: [Target.Web]",
      );
    }
  });

  it("adds node for the desktop target's main process, and only for it", () => {
    expect(runtimes(render("app:console", "web,pwa").dest)).toEqual(["browser"]);
    expect(runtimes(render("app:console", "web,desktop").dest)).toEqual(["node", "browser"]);
    expect(runtimes(render("app:desktop", "desktop,pwa").dest)).toEqual(["node", "browser"]);
    expect(configTargets(render("app:desktop", "desktop,pwa").dest)).toBe('["pwa","desktop"]');
  });

  it("keeps the template's list without the flag", () => {
    expect(configTargets(render("app:console").dest)).toBe('["web"]');
    expect(configTargets(render("app:desktop").dest)).toBe('["desktop"]');
  });

  it("writes nothing when the targets are refused", () => {
    const root = mkdtempSync(join(tmpdir(), "scaffold-targets-"));
    expect(() =>
      scaffold({
        kind: "app:console",
        name: "shop",
        root,
        format: false,
        description: "The shop.",
        summary: "Reach for it in tests.",
        targets: "web,tv",
      }),
    ).toThrow(/tv is not a build target/);
    expect(existsSync(join(root, "apps", "shop"))).toBe(false);
  });
});
