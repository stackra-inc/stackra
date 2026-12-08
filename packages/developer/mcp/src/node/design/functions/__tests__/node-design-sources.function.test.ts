/**
 * Stackra file contract:
 * Purpose: unit tests of `nodeDesignSources`: the installed `@stackra/ui` and `@stackra/tokens` are found walking up
 *          from the working directory (directly or as a pnpm store copy, the highest version of several compared
 *          numerically), then in a child folder (the highest version
 *          wins and the folder is named), and an environment variable wins over both; tokens installed beside ui are
 *          found; the `stackra-ui` skill is found in a project skill folder, under the home folder or through its
 *          variable, and `STACKRA_CONTRACT` overrides its contract; a missing source fails only its own read, with
 *          `source-unavailable` naming the variable to set; an invalid one is `source-invalid`; reads are cached.
 * Boundary: test only; throwaway folders in the OS temp directory, an empty environment.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { nodeDesignSources } from "#node/design/functions/node-design-sources.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { CONTRACT, iconRegistry, SKILL_MD, THEME_CSS, withDir, write } = DESIGN_FIXTURES;

/** The files of an installed `@stackra/ui` at `prefix`. */
const ui = (prefix: string, version = "0.36.0") => ({
  [`${prefix}/package.json`]: JSON.stringify({ name: "@stackra/ui", version }),
  [`${prefix}/src/react/icon/ui-icons.constant.ts`]: iconRegistry(["check", "list"]),
  [`${prefix}/src/native/icon/ui-icons.constant.ts`]: iconRegistry(["check"]),
});

/** The files of an installed `@stackra/tokens` at `prefix`. */
const tokens = (prefix: string, version = "0.36.0") => ({
  [`${prefix}/package.json`]: JSON.stringify({ name: "@stackra/tokens", version }),
  [`${prefix}/assets/public/themes/stackra/web.css`]: THEME_CSS,
});

/** The `stackra-ui` skill at `prefix`. */
const skill = (prefix: string) => ({
  [`${prefix}/SKILL.md`]: SKILL_MD,
  [`${prefix}/references/components.json`]: JSON.stringify(CONTRACT),
});

describe("nodeDesignSources", () => {
  it("finds the packages and the skill walking up from the working directory", () => {
    withDir((dir) => {
      write(dir, {
        ...ui("node_modules/@stackra/ui"),
        ...tokens("node_modules/@stackra/tokens"),
        ...skill(".claude/skills/stackra-ui"),
        "apps/web/src/.keep": "",
      });
      const sources = nodeDesignSources({
        env: {},
        cwd: join(dir, "apps/web/src"),
        home: join(dir, "home"),
      });

      expect(sources.icons()).toMatchObject({
        web: ["check", "list"],
        native: ["check"],
        version: "0.36.0",
        location: { dir: join(dir, "node_modules/@stackra/ui"), workspaceChild: null },
      });
      expect(sources.tokens()).toMatchObject({ version: "0.36.0", skippedBlocks: 1 });
      expect(sources.components().components).toHaveLength(6);
      expect(sources.rules().map((rule) => rule.number)).toEqual([1, 2]);
      // Reads are cached: the same object comes back.
      expect(sources.components()).toBe(sources.components());
    });
  });

  it("finds a pnpm store copy, then a child folder where the highest version wins", () => {
    withDir((dir) => {
      write(dir, ui("node_modules/.pnpm/@stackra+ui@0.36.0/node_modules/@stackra/ui"));
      expect(nodeDesignSources({ env: {}, cwd: dir }).icons().version).toBe("0.36.0");
    });
    // Several store copies: the highest version wins numerically, not by folder name (0.9.0 sorts after 0.34.0).
    withDir((dir) => {
      write(dir, {
        ...ui("node_modules/.pnpm/@stackra+ui@0.34.0/node_modules/@stackra/ui", "0.34.0"),
        ...ui("node_modules/.pnpm/@stackra+ui@0.9.0/node_modules/@stackra/ui", "0.9.0"),
      });
      expect(nodeDesignSources({ env: {}, cwd: dir }).icons().version).toBe("0.34.0");
    });
    withDir((dir) => {
      write(dir, {
        ...ui("a/node_modules/@stackra/ui", "0.34.0"),
        ...ui("b/node_modules/@stackra/ui", "0.36.1"),
        ...tokens("b/node_modules/@stackra/tokens", "0.36.1"),
      });
      const sources = nodeDesignSources({ env: {}, cwd: dir });
      expect(sources.icons().location).toEqual({
        dir: join(dir, "b/node_modules/@stackra/ui"),
        version: "0.36.1",
        workspaceChild: join(dir, "b"),
      });
      expect(sources.tokens().version).toBe("0.36.1");
    });
  });

  it("finds tokens installed beside ui, and lets the variables win", () => {
    withDir((dir) => {
      write(dir, {
        ...ui("store/@stackra/ui"),
        ...tokens("store/@stackra/tokens", "0.36.2"),
        ...ui("node_modules/@stackra/ui", "0.1.0"),
        ...skill("kit/skills/stackra-ui"),
        "other/components.json": JSON.stringify({ ...CONTRACT, components: [] }),
      });
      const sources = nodeDesignSources({
        env: {
          STACKRA_UI_DIR: "store/@stackra/ui",
          STACKRA_UI_SKILL_DIR: join(dir, "kit/skills/stackra-ui"),
          STACKRA_CONTRACT: "other/components.json",
        },
        cwd: dir,
      });

      expect(sources.icons().version).toBe("0.36.0");
      expect(sources.tokens().version).toBe("0.36.2");
      expect(sources.components().components).toEqual([]);
      expect(sources.rules()).toHaveLength(2);
    });
  });

  it("finds the skill under the home folder", () => {
    withDir((dir) => {
      write(dir, { ...skill("home/.claude/skills/stackra-ui"), "work/.keep": "" });
      const sources = nodeDesignSources({
        env: {},
        cwd: join(dir, "work"),
        home: join(dir, "home"),
      });
      expect(sources.rules()).toHaveLength(2);
    });
  });

  it("fails only the read whose source is missing or invalid, naming the variable to set", () => {
    withDir((dir) => {
      write(dir, { ...tokens("node_modules/@stackra/tokens"), "bad/components.json": "{ nope" });
      const sources = nodeDesignSources({ env: {}, cwd: dir, home: join(dir, "home") });

      expect(sources.tokens().version).toBe("0.36.0");
      expect(() => sources.icons()).toThrow(
        expect.objectContaining({
          code: "source-unavailable",
          message: expect.stringMatching(/STACKRA_UI_DIR/),
        }),
      );
      expect(() => sources.rules()).toThrow(
        expect.objectContaining({
          code: "source-unavailable",
          message: expect.stringMatching(/STACKRA_UI_SKILL_DIR/),
        }),
      );
      const invalid = nodeDesignSources({
        env: { STACKRA_CONTRACT: "bad/components.json" },
        cwd: dir,
      });
      expect(() => invalid.components()).toThrow(
        expect.objectContaining({ code: "source-invalid" }),
      );
      const pointedAway = nodeDesignSources({ env: { STACKRA_TOKENS_DIR: "nowhere" }, cwd: dir });
      expect(() => pointedAway.tokens()).toThrow(
        expect.objectContaining({ message: expect.stringMatching(/STACKRA_TOKENS_DIR/) }),
      );
    });
  });
});
