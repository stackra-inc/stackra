/**
 * Stackra file contract:
 * Purpose: unit tests of the images a Compose deploy runs (R4-H2, STA-3273): `parseComposeImages` reads one image or
 *          `<member>=<image>,…` and refuses a malformed entry or a member named twice; `formatComposeImages` writes
 *          the same text back; `composeImagesOf` answers the given images first, then the pin (a member map or one
 *          image), then the last build's images by member key; `composeMembersOf` names each member by key beside
 *          its engine service, and falls back to the service names for older facts.
 * Boundary: test only; temporary repositories; no Docker.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { COMPOSE_FACTS } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import {
  CHANNELS_IMAGE_ID,
  composeRepository,
  IMAGE_ID,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { composeImagesOf } from "#node/functions/compose-images-of.function";
import { formatComposeImages } from "#node/functions/format-compose-images.function";
import { parseComposeImages } from "#node/functions/parse-compose-images.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";

describe("parseComposeImages and formatComposeImages", () => {
  it("reads one image or one per member, and writes the same text back", () => {
    expect(parseComposeImages("sha256:aa")).toEqual({ image: "sha256:aa" });
    const map = parseComposeImages("digest=sha256:aa, example=sha256:bb");
    expect(map).toEqual({
      image: "sha256:aa",
      members: { digest: "sha256:aa", example: "sha256:bb" },
    });
    expect(formatComposeImages(map)).toBe("digest=sha256:aa,example=sha256:bb");
    expect(formatComposeImages({ image: "sha256:aa" })).toBe("sha256:aa");
  });

  it("refuses an entry with no member or image, and a member named twice", () => {
    expect(() => parseComposeImages("digest=sha256:aa,=sha256:bb")).toThrow(
      /is not <member>=<image>/,
    );
    expect(() => parseComposeImages("digest=sha256:aa,digest=sha256:bb")).toThrow(/twice/);
  });
});

describe("composeImagesOf", () => {
  it("answers the given images, then the pin, then the last build's by member key", () => {
    const root = composeRepository({ image: true });
    const context = readComposeContext(root, "production");
    expect(composeImagesOf(context)).toEqual({
      image: IMAGE_ID,
      members: { catalogue: IMAGE_ID, channels: CHANNELS_IMAGE_ID },
    });
    writeFileSync(
      join(context.deployDir, "pin.json"),
      JSON.stringify({ images: { catalogue: "sha256:11", channels: "sha256:22" } }),
    );
    expect(composeImagesOf(context)?.members).toEqual({
      catalogue: "sha256:11",
      channels: "sha256:22",
    });
    writeFileSync(join(context.deployDir, "pin.json"), JSON.stringify({ image: "sha256:33" }));
    expect(composeImagesOf(context)).toEqual({ image: "sha256:33" });
    expect(composeImagesOf(context, "catalogue=sha256:44,channels=sha256:55")?.image).toBe(
      "sha256:44",
    );
    expect(composeImagesOf(readComposeContext(composeRepository(), "production"))).toBeUndefined();
  });
});

describe("composeMembersOf", () => {
  it("names each member by key beside its engine service, and falls back to service names", () => {
    expect(
      composeMembersOf({
        ...COMPOSE_FACTS,
        members: [{ member: "shop", service: "orders" }],
      }),
    ).toEqual([{ member: "shop", service: "orders" }]);
    expect(composeMembersOf(COMPOSE_FACTS)).toEqual([
      { member: "catalogue", service: "catalogue" },
      { member: "channels", service: "channels" },
    ]);
  });
});
