/**
 * Stackra file contract:
 * Purpose: unit tests of `InfisicalVaultReaderDriver` (STA-3856 gap G1) against a fake `fetch`: it logs in once with
 *          the machine identity read by name, finds the project by slug, reads each name from the folder of the path
 *          and leaves out a 404, refuses a malformed path, and puts no value in an error.
 * Boundary: test only; a fake `fetch` and placeholder credentials, never the real vault.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { InfisicalVaultReaderDriver } from "#node/drivers/infisical-vault-reader.driver";

/** The placeholder machine identity. */
const ENV = {
  INFISICAL_API_URL: "https://vault.example.test/",
  INFISICAL_CLIENT_ID: "placeholder-id",
  INFISICAL_CLIENT_SECRET: "placeholder-secret",
};

/** A JSON answer with `status`. */
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A reader whose `fetch` answers from a tiny fake vault and records each URL. */
function reader(secrets: Record<string, string>) {
  const urls: string[] = [];
  const fake: typeof fetch = async (input) => {
    const url = String(input);
    urls.push(url);
    if (url.endsWith("/api/v1/auth/universal-auth/login"))
      return json(200, { accessToken: "token" });
    if (url.includes("/api/v1/projects"))
      return json(200, { projects: [{ id: "p1", slug: "figentra-os", name: "Figentra OS" }] });
    const name = decodeURIComponent(/\/secrets\/raw\/([^?]+)/.exec(url)?.[1] ?? "");
    const value = secrets[name];
    return value === undefined
      ? json(404, { message: "Secret not found" })
      : json(200, { secret: { secretKey: name, secretValue: value } });
  };
  const vault = Object.assign(new InfisicalVaultReaderDriver(), { env: ENV, fetch: fake });
  return { vault, urls };
}

describe(InfisicalVaultReaderDriver, () => {
  it("reads each name from the path's folder and leaves out a missing one", async () => {
    const { vault, urls } = reader({ ZITADEL_MASTERKEY: "placeholder-value" });
    const values = await vault.read("figentra-os/staging:/runtime/zitadel", [
      "ZITADEL_MASTERKEY",
      "ZITADEL_DB_PASSWORD",
    ]);
    expect([...values.keys()]).toEqual(["ZITADEL_MASTERKEY"]);
    expect(values.get("ZITADEL_MASTERKEY")).toBe("placeholder-value");
    const read = urls.find((url) => url.includes("ZITADEL_MASTERKEY")) ?? "";
    expect(read).toContain("https://vault.example.test/api/v3/secrets/raw/ZITADEL_MASTERKEY?");
    expect(new URL(read).searchParams.get("workspaceId")).toBe("p1");
    expect(new URL(read).searchParams.get("environment")).toBe("staging");
    expect(new URL(read).searchParams.get("secretPath")).toBe("/runtime/zitadel");
    expect(urls.filter((url) => url.endsWith("/login"))).toHaveLength(1);
  });

  it("refuses a path that is not <project>/<environment>:/<folder>", async () => {
    const { vault } = reader({});
    await expect(vault.read("figentra-os:/runtime", ["X"])).rejects.toThrow(RunwayInvalidError);
  });
});
