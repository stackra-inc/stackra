/**
 * Stackra file contract:
 * Purpose: unit tests of `composeRecipeLayerOf` and of the recipe layer in `resolveRootRunway` (STA-3273): a root
 *          with no recipe stack is untouched; a recipe stack becomes the recipe's stack under the file's own keys,
 *          without `recipe` and its block; an unknown recipe or a recipe problem is refused at its path; and the
 *          resolved root passes `parseRunway` and the Compose stack schema and renders a Compose document that
 *          names the vault folder Runway writes the database login to, with the runway's own values winning.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan A42 (layers); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { composeRecipeLayerOf } from "#core/functions/compose-recipe-layer-of.function";
import { composeStackRenderOf } from "#core/functions/compose-stack-render-of.function";
import { composeStackSettingsOf } from "#core/functions/compose-stack-settings-of.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { resolveRootRunway } from "#core/functions/resolve-root-runway.function";
import { zitadelRecipeRoot } from "#core/functions/__tests__/fixtures/zitadel-recipe-root.fixture";

/** The issues' paths `composeRecipeLayerOf` throws for `document`. */
function pathsOf(document: unknown): string[] {
  try {
    composeRecipeLayerOf(document);
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map(({ path }) => path);
    throw error;
  }
  return [];
}

describe("composeRecipeLayerOf", () => {
  it("leaves a root with no recipe stack as it is", () => {
    const document = { version: 3, targets: { compose: { stacks: { plain: { host: "ops" } } } } };
    const answer = composeRecipeLayerOf(document);
    expect(answer.layer).toEqual({});
    expect(answer.document).toBe(document);
    expect(composeRecipeLayerOf("not a mapping")).toEqual({ layer: {}, document: "not a mapping" });
  });

  it("fills a recipe stack and drops the recipe keys from the file's own stack", () => {
    const document = zitadelRecipeRoot(({ stack }) => {
      stack["keep"] = 2;
    });
    const { layer, document: own } = composeRecipeLayerOf(document);
    const stacks = (own as { targets: { compose: { stacks: Record<string, unknown> } } }).targets
      .compose.stacks;
    expect(stacks["identity"]).toEqual({ host: "ops", environments: ["staging"], keep: 2 });
    expect(
      (layer as { targets: { compose: { stacks: Record<string, object> } } }).targets.compose
        .stacks["identity"],
    ).toHaveProperty("services.zitadel");
    // The input is never changed.
    expect(
      (document as { targets: { compose: { stacks: { identity: object } } } }).targets.compose
        .stacks.identity,
    ).toHaveProperty("recipe", "zitadel");
  });

  it("refuses an unknown recipe and a recipe problem, each at its path", () => {
    expect(
      pathsOf(
        zitadelRecipeRoot(({ stack }) => {
          stack["recipe"] = "keycloak";
        }),
      ),
    ).toEqual(["targets.compose.stacks.identity.recipe"]);
    expect(
      pathsOf(
        zitadelRecipeRoot(({ stack }) => {
          stack["recipe"] = "toString";
        }),
      ),
    ).toEqual(["targets.compose.stacks.identity.recipe"]);
    expect(
      pathsOf(
        zitadelRecipeRoot(({ stack }) => {
          stack.zitadel["database"] = "missing-db";
        }),
      ),
    ).toEqual(["targets.compose.stacks.identity.zitadel.database"]);
  });
});

describe("resolveRootRunway with a recipe stack", () => {
  it("resolves to a root the schemas accept and a stack that renders with the runway's values winning", () => {
    const resolved = resolveRootRunway(
      zitadelRecipeRoot(({ stack }) => {
        stack["keep"] = 2;
        stack["services"] = { zitadel: { memory: "2g" } };
      }),
    );
    const root = parseRunway("root", resolved.value, "runway.yaml");
    const render = composeStackRenderOf(composeStackSettingsOf(root), "identity", "staging");
    expect(render.vaultPath).toBe("figentra-os/staging:/runtime/identity/db/migrator");
    expect(render.secrets).toEqual(["ZITADEL_DB_MIGRATOR_URL", "ZITADEL_MASTERKEY"]);
    expect(render.outputs).toEqual([
      { name: "STACKRA_ZITADEL_BOOTSTRAP_TOKEN", service: "zitadel", file: "/machinekey/pat" },
    ]);
    expect(render.ingress).toEqual({
      hostname: "id.staging.example.com",
      service: "http://identity-staging:8080",
      http2Origin: true,
    });
    expect(render.keep).toBe(2);
    expect(render.healthTimeoutSeconds).toBe(600);
    expect(render.document.services["zitadel"]).toMatchObject({ mem_limit: "2g", user: "0" });
    const source = (...path: string[]) =>
      resolved.entries.find((entry) => entry.path.join("/") === path.join("/"))?.source;
    const at = ["targets", "compose", "stacks", "identity"];
    expect(source(...at, "services", "zitadel", "image")).toBe(RunwayValueSource.Preset);
    expect(source(...at, "services", "zitadel", "memory")).toBe(RunwayValueSource.Root);
  });
});
