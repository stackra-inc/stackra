/**
 * Stackra file contract:
 * Purpose: unit tests of `composeServiceImagesOf` (STA-3273): a build that made one image per member gives each
 *          member's id; a build that made one image, a pinned image or a given image gives none.
 * Boundary: test only; a temporary environment folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { composeServiceImagesOf } from "#node/functions/compose-service-images-of.function";

/** An environment folder holding `image` as its build record, and a pin when `pinned`. */
function folderWith(image: object, pinned = false): { readonly deployDir: string } {
  const deployDir = mkdtempSync(join(tmpdir(), "stackra-images-"));
  writeFileSync(join(deployDir, "image.json"), JSON.stringify(image));
  if (pinned)
    writeFileSync(join(deployDir, "pin.json"), JSON.stringify({ image: "acme@sha256:aa" }));
  return { deployDir };
}

describe("composeServiceImagesOf", () => {
  const perMember = {
    reference: "stackra-acme-production-digest:abc",
    id: "sha256:d",
    services: {
      digest: { reference: "stackra-acme-production-digest:abc", id: "sha256:d" },
      example: { reference: "stackra-acme-production-example:abc", id: "sha256:e" },
    },
  };

  it("answers each member's image id from a build that made one per member", () => {
    expect(composeServiceImagesOf(folderWith(perMember))).toEqual({
      digest: "sha256:d",
      example: "sha256:e",
    });
  });

  it("answers none for one image, a pinned image or a given image", () => {
    expect(composeServiceImagesOf(folderWith({ reference: "r", id: "sha256:a" }))).toBeUndefined();
    expect(composeServiceImagesOf(folderWith(perMember, true))).toBeUndefined();
    expect(composeServiceImagesOf(folderWith(perMember), "acme@sha256:bb")).toBeUndefined();
  });
});
