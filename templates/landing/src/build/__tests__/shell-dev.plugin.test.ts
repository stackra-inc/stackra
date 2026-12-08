/**
 * Stackra file contract:
 * Purpose: proves `shellDev` turns a `DevSurface` descriptor into the page's startup record (the bundle entries as
 *          `/@fs` bundles, the locales, the local API), the seed page document, one copy of each shared module and the
 *          app root on the dev server's allow list; runs on its own without a descriptor; and refuses another
 *          surface's descriptor.
 * Boundary: the plugin's hooks called directly; a temporary descriptor file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0436 (decision 6, amendment of 2026-12-04); ADR 0022 (test placement).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { shellDev } from "../shell-dev.plugin";

let dir: string;
const SHARED = [{ specifier: "react", default: true }, { specifier: "@stackra/ui/react" }];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "shell-dev-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Writes a descriptor with `overrides` and answers its path. */
function descriptor(overrides: Record<string, unknown> = {}): string {
  const file = join(dir, "dev-surface.json");
  writeFileSync(
    file,
    JSON.stringify({
      product: "acme",
      surface: "landing",
      root: "/repo/acme",
      entries: ["/repo/acme/.stackra/surfaces/landing/bundle-entry.ts"],
      ...overrides,
    }),
  );
  return file;
}

type Hook = (...args: unknown[]) => unknown;
const hook = (plugin: object, name: string) => (plugin as Record<string, Hook>)[name] as Hook;

describe("shellDev", () => {
  it("writes the startup record with the package entries and keeps one copy of each shared module", () => {
    const plugin = shellDev({ surface: "landing", shared: SHARED, descriptor: descriptor() });
    const config = hook(plugin, "config")() as {
      resolve: { dedupe: string[] };
      server: { fs: { allow: string[] } };
    };
    expect(config.resolve.dedupe).toEqual(["react", "@stackra/ui"]);
    expect(config.server.fs.allow.slice(0, 3)).toEqual([
      process.cwd(),
      "/repo/acme",
      "/repo/acme/.stackra/surfaces/landing",
    ]);
    const [tag] = hook(plugin, "transformIndexHtml")() as {
      attrs: { id: string };
      children: string;
    }[];
    expect(tag?.attrs.id).toBe("stackra-startup");
    expect(JSON.parse(tag?.children ?? "")).toEqual({
      product: "acme",
      surface: "landing",
      locales: { default: "en", enabled: ["en"] },
      bundles: ["/@fs/repo/acme/.stackra/surfaces/landing/bundle-entry.ts"],
    });
  });

  it("writes the local API base into the startup record", () => {
    const plugin = shellDev({
      surface: "landing",
      shared: SHARED,
      descriptor: descriptor({ api: "http://localhost:4000/" }),
    });
    const [tag] = hook(plugin, "transformIndexHtml")() as { children: string }[];
    expect(JSON.parse(tag?.children ?? "").api).toBe("http://localhost:4000/");
  });

  it("writes the surface's preset into the startup record", () => {
    const plugin = shellDev({
      surface: "landing",
      shared: SHARED,
      descriptor: descriptor({ preset: "portal" }),
    });
    const [tag] = hook(plugin, "transformIndexHtml")() as { children: string }[];
    expect(JSON.parse(tag?.children ?? "").preset).toBe("portal");
  });

  it("writes a landing site's seed document", () => {
    const page = join(dir, "home.json");
    writeFileSync(page, '{"type":"hero","props":{"title":"</script>"}}');
    const plugin = shellDev({
      surface: "landing",
      shared: SHARED,
      descriptor: descriptor({ surface: "landing", entries: [], document: page }),
    });
    const tags = hook(plugin, "transformIndexHtml")() as {
      attrs: { id: string };
      children: string;
    }[];
    expect(tags[1]?.attrs.id).toBe("stackra-document");
    expect(tags[1]?.children).not.toContain("</script>");
    expect(JSON.parse(tags[1]?.children ?? "")).toEqual({
      type: "hero",
      props: { title: "</script>" },
    });
  });

  it("runs on its own without a descriptor and refuses another surface's", () => {
    const alone = shellDev({ surface: "landing", shared: SHARED, descriptor: "" });
    expect(hook(alone, "config")()).toEqual({});
    expect(hook(alone, "transformIndexHtml")()).toEqual([]);
    expect(() =>
      shellDev({
        surface: "landing",
        shared: SHARED,
        descriptor: descriptor({ surface: "console" }),
      }),
    ).toThrow(/console surface's; this shell serves landing/);
  });
});
