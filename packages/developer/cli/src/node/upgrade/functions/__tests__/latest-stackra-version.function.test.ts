/**
 * Stackra file contract:
 * Purpose: unit tests of `latestStackraVersion`: it answers the `latest` of `@stackra/cli` from the catalogue at the
 *          origin it is given, and refuses a registry without it or a `latest` that is not an exact version, naming
 *          `--to`.
 * Boundary: test only; `httpCatalogueClient` is mocked, so no network is reached.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 10); ADR 0199 (decision 2); STA-145.
 */
import type { CatalogueItem } from "@stackra/skills/contracts";

import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";
import { latestStackraVersion } from "#node/upgrade/functions/latest-stackra-version.function";

vi.mock("#node/functions/http-catalogue-client.function", () => ({ httpCatalogueClient: vi.fn() }));

/** Makes the mocked client answer `item` for every name, recording the names asked. */
function answer(item: Partial<CatalogueItem> | null): string[] {
  const asked: string[] = [];
  vi.mocked(httpCatalogueClient).mockReturnValue({
    item: async (name: string) => {
      asked.push(name);
      return item as CatalogueItem | null;
    },
    tarball: async () => {
      throw new Error("not read");
    },
  });
  return asked;
}

const ACCESS = { origin: "https://npm.test/", token: undefined };

describe("latestStackraVersion", () => {
  it("answers @stackra/cli's latest at the app's registry", async () => {
    const asked = answer({ name: "@stackra/cli", latest: "0.37.0" });
    expect(await latestStackraVersion(ACCESS)).toBe("0.37.0");
    expect(asked).toEqual(["@stackra/cli"]);
    expect(httpCatalogueClient).toHaveBeenCalledWith(ACCESS);
  });

  it("refuses a registry without the CLI and a latest that is not exact", async () => {
    answer(null);
    await expect(latestStackraVersion(ACCESS)).rejects.toThrow(
      "https://npm.test/ has no @stackra/cli",
    );
    answer({ name: "@stackra/cli", latest: "next" });
    await expect(latestStackraVersion(ACCESS)).rejects.toThrow("not an exact version: pass --to");
  });
});
