/**
 * Stackra file contract:
 * Purpose: tests of the server half of the attachments pipeline (STA-3331): `acceptAttachment` checks the bytes again
 *          (the client is never trusted), stores an accepted file in the product's `FileStore` under the scope, returns
 *          its wire reference with a `store:` key, turns an office file into text through the `OfficeConverter` port,
 *          refuses without storing anything, and logs or keeps no bytes itself; the memory `FileStore` and the mock
 *          converter behave as the ports say (a link only for a key in the same scope, removal).
 * Boundary: unit tier; the memory store and the mock converter, no storage and no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 28: the `FileStore` port); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { MemoryFileStoreDriver } from "#core/drivers/memory-file-store.driver";
import { MockOfficeConverterDriver } from "#core/drivers/mock-office-converter.driver";
import { acceptAttachment } from "#core/functions/accept-attachment.function";

/** The rules the product allows. */
const RULES: AssistantPublicConfig["attachments"] = {
  enabled: true,
  kinds: ["image", "pdf", "office"],
  maxFiles: 5,
  maxImages: 4,
  maxBytesPerFile: 1000,
  resizeLongEdge: 1568,
};

/** A PNG head padded to a few bytes. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

/** An office file's zip head. */
const DOCX = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 9, 9]);

describe("acceptAttachment", () => {
  it("stores an accepted image and returns its store reference", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      { name: "receipt.png", mediaType: "image/png", bytes: PNG },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), scope: "org_1" },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ref).toMatchObject({
      name: "receipt.png",
      mediaType: "image/png",
      bytes: PNG.length,
    });
    expect(result.link).toBe(`store:${result.key}`);
    expect(await files.url(result.key, { scope: "org_1", ttlSeconds: 60 })).toMatch(/^memory:/);
    expect(await files.url(result.key, { scope: "org_2", ttlSeconds: 60 })).toBeUndefined();
  });

  it("turns an office file into text through the converter", async () => {
    const result = await acceptAttachment(
      {
        name: "plan.docx",
        mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        bytes: DOCX,
      },
      {
        rules: RULES,
        files: new MemoryFileStoreDriver(),
        converter: MockOfficeConverterDriver.of("The plan, as text."),
        scope: "org_1",
      },
    );
    expect(result.ok && result.text).toBe("The plan, as text.");
  });

  it("refuses a file whose bytes are not what it claims, storing nothing", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      { name: "photo.jpg", mediaType: "image/jpeg", bytes: PNG },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), scope: "org_1" },
    );
    expect(result).toEqual({ ok: false, reason: "content_mismatch" });
    expect(files.size).toBe(0);
  });

  it("removes a stored file from the memory store", async () => {
    const files = new MemoryFileStoreDriver();
    const { key } = await files.put({
      scope: "org_1",
      name: "a.pdf",
      mediaType: "application/pdf",
      bytes: PNG,
    });
    await files.remove(key, { scope: "org_1" });
    expect(files.size).toBe(0);
  });
});
