/**
 * Stackra file contract:
 * Purpose: proves `shellBuild` adds one entry per shared dependency, loads each as a re-export (with the default for a
 *          CommonJS module), and writes `shell.json` and `import-map.json` from the built entries; a build that lost a
 *          shared entry, or that requires a shared dependency at runtime, fails.
 * Boundary: the plugin's hooks called directly with a fake bundle; no Vite build runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0436 (decision 4); ADR 0481 (decision 2); ADR 0022 (test placement).
 */
import { describe, expect, it, vi } from "vitest";

import { shellBuild } from "../shell-build.plugin";

const plugin = shellBuild({
  surface: "landing",
  version: "3.2.1",
  shared: [{ specifier: "react", default: true }, { specifier: "@stackra/ui/react" }],
});

type Hook = (...args: unknown[]) => unknown;
const call = (name: string, context: object, ...args: unknown[]) =>
  (plugin[name as keyof typeof plugin] as Hook).call(context, ...args);

/** `this.error` of a plugin context. */
const error = (message: string): never => {
  throw new Error(message);
};

/** A chunk of the fake bundle. */
const chunk = (
  fileName: string,
  name: string,
  facadeModuleId: string,
  importedCss: string[] = [],
  code = "",
) => ({
  type: "chunk",
  isEntry: true,
  code,
  fileName,
  name,
  facadeModuleId,
  viteMetadata: { importedCss: new Set(importedCss) },
});

describe("shellBuild", () => {
  it("adds one entry per shared dependency and re-exports it", () => {
    const config = call("config", {}) as {
      build: { rolldownOptions: { input: Record<string, string> } };
    };
    expect(config.build.rolldownOptions.input).toEqual({
      main: "index.html",
      "shared/react": "virtual:shell-shared/react",
      "shared/stackra_ui_react": "virtual:shell-shared/@stackra/ui/react",
    });
    const id = call("resolveId", {}, "virtual:shell-shared/react") as string;
    expect(call("load", {}, id)).toBe('export * from "react";\nexport { default } from "react";\n');
    expect(call("load", {}, call("resolveId", {}, "virtual:shell-shared/@stackra/ui/react"))).toBe(
      'export * from "@stackra/ui/react";\n',
    );
  });

  it("writes shell.json and import-map.json", () => {
    const emitFile = vi.fn();
    call(
      "generateBundle",
      {
        emitFile,
        error: (message: string) => {
          throw new Error(message);
        },
      },
      {},
      {
        a: chunk("assets/main.1.js", "main", "/app/index.html", ["assets/main.2.css"]),
        b: chunk("assets/shared/react.3.js", "shared/react", "\0virtual:shell-shared/react"),
        c: chunk(
          "assets/shared/stackra_ui_react.4.js",
          "shared/stackra_ui_react",
          "\0virtual:shell-shared/@stackra/ui/react",
        ),
      },
    );
    const files = Object.fromEntries(
      emitFile.mock.calls.map((emitted) => {
        const file = emitted[0] as { fileName: string; source: string };
        return [file.fileName, JSON.parse(file.source) as unknown];
      }),
    );
    const imports = {
      react: "assets/shared/react.3.js",
      "@stackra/ui/react": "assets/shared/stackra_ui_react.4.js",
    };
    expect(files["shell.json"]).toEqual({
      surface: "landing",
      line: "3",
      version: "3.2.1",
      entry: "assets/main.1.js",
      css: ["assets/main.2.css"],
      importMap: { imports },
    });
    expect(files["import-map.json"]).toEqual({ imports });
  });

  it("fails a build that lost a shared entry", () => {
    expect(() =>
      call(
        "generateBundle",
        { emitFile: vi.fn(), error },
        {},
        { a: chunk("assets/main.1.js", "main", "/i.html") },
      ),
    ).toThrow(/react/);
  });

  it("fails a build in which a chunk requires a shared dependency at runtime", () => {
    const shim =
      "var p=function(e){throw Error('Calling `require` for \"'+e+'\"')};export{p as o};";
    const bundle = (code: string) => ({
      a: chunk("assets/main.1.js", "main", "/i.html"),
      b: chunk("assets/shared/react.3.js", "shared/react", "\0virtual:shell-shared/react"),
      c: chunk(
        "assets/shared/stackra_ui_react.4.js",
        "shared/stackra_ui_react",
        "\0virtual:shell-shared/@stackra/ui/react",
      ),
      r: {
        ...chunk("assets/chunks/rolldown-runtime.5.js", "rolldown-runtime", "", [], shim),
        isEntry: false,
      },
      d: { ...chunk("assets/chunks/react.6.js", "react", "", [], code), isEntry: false },
    });
    expect(() =>
      call("generateBundle", { emitFile: vi.fn(), error }, {}, bundle("var t=o(`react`);")),
    ).toThrow("assets/chunks/react.6.js requires react at runtime");
    expect(() =>
      call("generateBundle", { emitFile: vi.fn(), error }, {}, bundle("label(`reactive`);")),
    ).not.toThrow();
  });
});
