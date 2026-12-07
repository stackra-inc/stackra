/**
 * Stackra file contract:
 * Purpose: unit tests of `EncorePrepareCommand`: in a service folder it pins `encore.dev` to the default catalog's
 *          version, writes tsconfig `paths` from `imports` with no `baseUrl` (keeping the header comments, above the
 *          object or inside its braces), and a second
 *          run changes nothing; the root package.json's neutral `stackra.engine` key wins over the catalog, the
 *          deprecated `stackra.encore` still works, and two root keys that disagree are refused (STA-3270); at the
 *          workspace root, or in a folder whose stackra.config.ts does not call defineService, it refuses and writes
 *          nothing (STA-3462, R10).
 * Boundary: test only; writes a temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (decision 2, amendment of 2026-11-09).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { EncorePrepareCommand } from "#node/commands/encore-prepare.command";

let root = "";
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** The `stackra.config.ts` of a service, which the command requires (R10). */
const SERVICE_CONFIG =
  'import { defineService } from "@stackra/contracts";\n\nexport default defineService({});\n';

/** Creates the service folder `path` under the temporary workspace, with its `stackra.config.ts`. */
function serviceFolder(path: string): string {
  const service = join(root, path);
  mkdirSync(service, { recursive: true });
  writeFileSync(join(service, "stackra.config.ts"), SERVICE_CONFIG);
  return service;
}

describe("EncorePrepareCommand", () => {
  it("pins encore.dev and mirrors imports into tsconfig paths, then changes nothing", async () => {
    root = mkdtempSync(join(tmpdir(), "stackra-cli-encore-"));
    const service = serviceFolder("services/orders");
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.8\n");
    writeFileSync(
      join(service, "package.json"),
      JSON.stringify({
        name: "@figentra/service-orders",
        imports: { "#src/*": ["./src/*", "./src/*.ts"], "#stackra/*": "./.stackra/gen/*" },
        dependencies: { "encore.dev": "catalog:" },
      }),
    );
    writeFileSync(
      join(service, "tsconfig.json"),
      // an older prepare's baseUrl, which TypeScript 7 refuses: prepare removes it
      '// header\n{ "extends": "@stackra/typescript-config/node", "compilerOptions": { "baseUrl": "." } }\n',
    );

    const first = await runCommandForTest([EncorePrepareCommand], ["encore:prepare", "--json"], {
      cwd: service,
    });
    expect(first.json).toEqual({ ok: true, data: { changed: ["package.json", "tsconfig.json"] } });
    const pkg = JSON.parse(readFileSync(join(service, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies["encore.dev"]).toBe("1.58.8");
    const tsconfig = readFileSync(join(service, "tsconfig.json"), "utf8");
    expect(tsconfig.startsWith("// header\n")).toBe(true);
    expect(JSON.parse(tsconfig.replace(/^\/\/.*\n/, ""))).toEqual({
      extends: "@stackra/typescript-config/node",
      compilerOptions: {
        // each key's first target only: Encore reads no further (ADR 0091 rule 4, corrected 2026-11-10)
        paths: { "#src/*": ["./src/*"], "#stackra/*": ["./.stackra/gen/*"] },
      },
    });
    // laid out as the formatter leaves it: a short array on its line
    expect(tsconfig).toContain('    "#src/*": ["./src/*"],\n');

    const second = await runCommandForTest([EncorePrepareCommand], ["encore:prepare", "--json"], {
      cwd: service,
    });
    expect(second.json).toEqual({ ok: true, data: { changed: [] } });
  });

  it("keeps Encore's own ~encore/* path, which a typed service's generated http.ts needs (STA-2934)", async () => {
    root = mkdtempSync(join(tmpdir(), "stackra-cli-encore-"));
    const service = serviceFolder("services/notes");
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.8\n");
    writeFileSync(
      join(service, "package.json"),
      JSON.stringify({
        name: "@figentra/service-notes",
        imports: { "#src/*": "./src/*" },
        dependencies: { "encore.dev": "1.58.8" },
      }),
    );
    writeFileSync(
      join(service, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: { paths: { "~encore/*": ["./encore.gen/*"], "#old/*": ["./old/*"] } },
      }),
    );
    await runCommandForTest([EncorePrepareCommand], ["encore:prepare", "--json"], { cwd: service });
    expect(JSON.parse(readFileSync(join(service, "tsconfig.json"), "utf8"))).toEqual({
      compilerOptions: { paths: { "#src/*": ["./src/*"], "~encore/*": ["./encore.gen/*"] } },
    });
  });

  it("keeps a file contract written inside the tsconfig's braces, where the formatter leaves it", async () => {
    root = mkdtempSync(join(tmpdir(), "stackra-cli-encore-"));
    const service = serviceFolder("services/messaging");
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.8\n");
    writeFileSync(
      join(service, "package.json"),
      JSON.stringify({
        name: "@figentra/service-messaging",
        imports: { "#src/*": "./src/*" },
        dependencies: { "encore.dev": "1.58.8" },
      }),
    );
    // NOTIFY's services write the contract as the object's first lines
    writeFileSync(
      join(service, "tsconfig.json"),
      [
        "{",
        "  // Stackra file contract:",
        "  // Purpose: TypeScript settings of the messaging service: the service preset.",
        '  "extends": "@stackra/typescript-config/service"',
        "}",
        "",
      ].join("\n"),
    );

    await runCommandForTest([EncorePrepareCommand], ["encore:prepare", "--json"], { cwd: service });
    expect(readFileSync(join(service, "tsconfig.json"), "utf8")).toBe(
      [
        "{",
        "  // Stackra file contract:",
        "  // Purpose: TypeScript settings of the messaging service: the service preset.",
        '  "extends": "@stackra/typescript-config/service",',
        '  "compilerOptions": {',
        '    "paths": {',
        '      "#src/*": ["./src/*"]',
        "    }",
        "  }",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("pins the version of the root's stackra.engine key, ahead of the catalog, and refuses two keys that disagree", async () => {
    root = mkdtempSync(join(tmpdir(), "stackra-cli-encore-"));
    const service = serviceFolder("services/billing");
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.8\n");
    const pin = (stackra: Record<string, string>): void =>
      writeFileSync(join(root, "package.json"), JSON.stringify({ name: "root", stackra }));
    writeFileSync(
      join(service, "package.json"),
      JSON.stringify({
        name: "@figentra/service-billing",
        dependencies: { "encore.dev": "1.58.8" },
      }),
    );
    const pinned = (): string | undefined =>
      (
        JSON.parse(readFileSync(join(service, "package.json"), "utf8")) as {
          dependencies: Record<string, string>;
        }
      ).dependencies["encore.dev"];

    pin({ engine: "1.58.10" });
    await runCommandForTest([EncorePrepareCommand], ["encore:prepare"], { cwd: service });
    expect(pinned()).toBe("1.58.10");
    // Two keys that disagree are refused, and the service is left as it was.
    pin({ engine: "1.58.11", encore: "1.58.9" });
    const refused = await runCommandForTest([EncorePrepareCommand], ["encore:prepare"], {
      cwd: service,
    });
    expect(refused.exitCode).not.toBe(0);
    // The error box wraps the line, so only its start is matched.
    expect(`${refused.stdout}${refused.stderr}`).toMatch(
      /stackra\.engine to 1\.58\.11 and stackra\.encore to/,
    );
    expect(pinned()).toBe("1.58.10");
    // The deprecated key still works for one release.
    pin({ encore: "1.58.9" });
    await runCommandForTest([EncorePrepareCommand], ["encore:prepare"], { cwd: service });
    expect(pinned()).toBe("1.58.9");
  });

  it("refuses at the workspace root and in a folder that is not a service, and writes nothing (R10)", async () => {
    root = mkdtempSync(join(tmpdir(), "stackra-cli-encore-"));
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.8\n");
    const rootJson = JSON.stringify({ name: "root", private: true });
    writeFileSync(join(root, "package.json"), rootJson);
    const atRoot = await runCommandForTest([EncorePrepareCommand], ["encore:prepare", "--json"], {
      cwd: root,
    });
    expect(atRoot.exitCode).not.toBe(0);
    expect(`${atRoot.stdout}${atRoot.stderr}`).toMatch(/runs in a service/);
    // The root package.json gains no runtime pin, and no tsconfig is written.
    expect(readFileSync(join(root, "package.json"), "utf8")).toBe(rootJson);
    expect(existsSync(join(root, "tsconfig.json"))).toBe(false);

    // A package is not a service either.
    const pkg = join(root, "packages/kit");
    mkdirSync(pkg, { recursive: true });
    writeFileSync(
      join(pkg, "stackra.config.ts"),
      'import { definePackage } from "@stackra/contracts";\n\nexport default definePackage({});\n',
    );
    const pkgJson = JSON.stringify({ name: "@figentra/kit", imports: { "#src/*": "./src/*" } });
    writeFileSync(join(pkg, "package.json"), pkgJson);
    const inPackage = await runCommandForTest([EncorePrepareCommand], ["encore:prepare"], {
      cwd: pkg,
    });
    expect(inPackage.exitCode).not.toBe(0);
    expect(readFileSync(join(pkg, "package.json"), "utf8")).toBe(pkgJson);
  });
});
