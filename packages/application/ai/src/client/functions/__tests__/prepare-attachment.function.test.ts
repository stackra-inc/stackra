/**
 * Stackra file contract:
 * Purpose: tests of the client half of the attachments pipeline (STA-3331): `prepareAttachment` reads the first bytes,
 *          refuses with the same checks as the server before anything uploads, and scales an image down to the
 *          configured long edge through the host's `ImageResizer` (and leaves a small one, or a PDF, untouched).
 * Boundary: unit tier; the file and the resizer are fakes, so no canvas and no DOM.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (the plan's step 3.6: client resize to 1,568 or 2,576
 *                     pixels); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { prepareAttachment } from "#client/functions/prepare-attachment.function";

/** The rules the product allows. */
const RULES: AssistantPublicConfig["attachments"] = {
  enabled: true,
  kinds: ["image", "pdf"],
  maxFiles: 5,
  maxImages: 4,
  maxBytesPerFile: 10_000,
  resizeLongEdge: 1568,
};

/** A fake file of these bytes. */
const fileOf = (name: string, type: string, data: number[] | string) => {
  const content = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return { name, type, size: content.length, bytes: async () => content };
};

/** A fake resizer: measures as given and records the size asked for. */
const resizerOf = (width: number, height: number) => {
  const asked: { width: number; height: number }[] = [];
  return {
    asked,
    resizer: {
      measure: async () => ({ width, height }),
      resize: async (_file: unknown, size: { width: number; height: number }) => {
        asked.push(size);
        return fileOf("small.png", "image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      },
    },
  };
};

/** A PNG's bytes. */
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];

describe("prepareAttachment", () => {
  it("scales a large image down to the long edge through the host's resizer", async () => {
    const { resizer, asked } = resizerOf(4000, 3000);
    const result = await prepareAttachment(
      fileOf("photo.png", "image/png", PNG),
      RULES,
      {},
      resizer,
    );
    expect(result.ok).toBe(true);
    expect(asked).toEqual([{ width: 1568, height: 1176 }]);
  });

  it("leaves a small image and a PDF as they are", async () => {
    const { resizer, asked } = resizerOf(800, 600);
    expect(
      (await prepareAttachment(fileOf("a.png", "image/png", PNG), RULES, {}, resizer)).ok,
    ).toBe(true);
    expect(
      (await prepareAttachment(fileOf("a.pdf", "application/pdf", "%PDF-1.7"), RULES, {}, resizer))
        .ok,
    ).toBe(true);
    expect(asked).toEqual([]);
  });

  it("refuses before upload with the server's checks", async () => {
    expect(
      await prepareAttachment(fileOf("a.exe", "image/png", [0x4d, 0x5a, 0, 0]), RULES, {}),
    ).toEqual({
      ok: false,
      reason: "content_mismatch",
    });
  });
});
