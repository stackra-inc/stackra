/**
 * Stackra file contract:
 * Purpose: tests of the server half of the attachments pipeline (STA-3331, review M4 to M6): `acceptAttachment` checks
 *          the bytes again (the client is never trusted), refuses an image above the pixel cap before storing it,
 *          stores an accepted file under the scope and the person with an unguessable key and safe served headers
 *          (text as a `text/plain` download, `nosniff`, even when its bytes are HTML), turns an office file into text
 *          before storing anything, caps that text, and refuses a conversion that fails or runs past its time limit
 *          (or an office file with no converter bound) without storing anything; the memory `FileStore` answers a link only to the same person in the same scope.
 * Boundary: unit tier; the memory store and the mock converter, no storage and no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 28: the `FileStore` port); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { ATTACHMENT_LIMITS } from "#contracts/constants/attachment-limits.constant";
import { MemoryFileStoreDriver } from "#core/drivers/memory-file-store.driver";
import { MockOfficeConverterDriver } from "#core/drivers/mock-office-converter.driver";
import { acceptAttachment } from "#core/functions/accept-attachment.function";

/** The rules the product allows. */
const RULES: AssistantPublicConfig["attachments"] = {
  enabled: true,
  kinds: ["image", "pdf", "office", "text"],
  maxFiles: 5,
  maxImages: 4,
  maxBytesPerFile: 1000,
  resizeLongEdge: 1568,
};

/** A PNG head of the given size. */
const png = (width: number, height: number) => {
  const head = new Uint8Array(40);
  head.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(head.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return head;
};

/** An office file's zip head. */
const DOCX = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 9, 9]);

/** The Word media type. */
const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The person and scope every upload is bound to. */
const WHO = { scope: "org_1", owner: "usr_1" } as const;

describe("acceptAttachment", () => {
  it("stores an accepted image under the scope and person, with an unguessable key", async () => {
    const files = new MemoryFileStoreDriver();
    const bytes = png(800, 600);
    const result = await acceptAttachment(
      { name: "receipt.png", mediaType: "image/png", bytes },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), ...WHO },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ref).toMatchObject({
      name: "receipt.png",
      mediaType: "image/png",
      bytes: bytes.length,
    });
    expect(result.link).toBe(`store:${result.key}`);
    expect(result.key).toMatch(/^att\/[0-9a-f-]{36}$/u);
    expect(await files.url(result.key, { ...WHO, ttlSeconds: 60 })).toMatch(/^memory:/u);
    expect(
      await files.url(result.key, { scope: "org_1", owner: "usr_2", ttlSeconds: 60 }),
    ).toBeUndefined();
    expect(
      await files.url(result.key, { scope: "org_2", owner: "usr_1", ttlSeconds: 60 }),
    ).toBeUndefined();
  });

  it("refuses a decompression bomb before storing it", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      { name: "bomb.png", mediaType: "image/png", bytes: png(30_000, 30_000) },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), ...WHO },
    );
    expect(result).toEqual({ ok: false, reason: "image_too_large" });
    expect(files.size).toBe(0);
  });

  it("serves text as a plain download with nosniff, even when its bytes are HTML", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      {
        name: "page.html",
        mediaType: "text/plain",
        bytes: new TextEncoder().encode("<script>x()</script>"),
      },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), ...WHO },
    );
    if (!result.ok) throw new Error(result.reason);
    expect(files.served(result.key)).toEqual({
      contentType: "text/plain; charset=utf-8",
      disposition: "attachment",
      noSniff: true,
    });
  });

  it("refuses an office file when no converter is bound, storing nothing", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      { name: "plan.docx", mediaType: WORD, bytes: DOCX },
      { rules: RULES, files, ...WHO },
    );
    expect(result).toEqual({ ok: false, reason: "conversion_failed" });
    expect(files.size).toBe(0);
  });

  it("turns an office file into capped text before storing it", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      { name: "plan.docx", mediaType: WORD, bytes: DOCX },
      {
        rules: RULES,
        files,
        converter: MockOfficeConverterDriver.of(
          "x".repeat(ATTACHMENT_LIMITS.office.maxTextLength + 10),
        ),
        ...WHO,
      },
    );
    expect(result.ok && result.text?.length).toBe(ATTACHMENT_LIMITS.office.maxTextLength);
    expect(files.size).toBe(1);
  });

  it("refuses a conversion that fails or runs past its limit, storing nothing", async () => {
    const files = new MemoryFileStoreDriver();
    const failing = await acceptAttachment(
      { name: "plan.docx", mediaType: WORD, bytes: DOCX },
      { rules: RULES, files, converter: MockOfficeConverterDriver.failing(), ...WHO },
    );
    const slow = await acceptAttachment(
      { name: "plan.docx", mediaType: WORD, bytes: DOCX },
      {
        rules: RULES,
        files,
        converter: MockOfficeConverterDriver.of("late", 50),
        ...WHO,
        timeoutMs: 5,
      },
    );
    expect(failing).toEqual({ ok: false, reason: "conversion_failed" });
    expect(slow).toEqual({ ok: false, reason: "conversion_failed" });
    expect(files.size).toBe(0);
  });

  it("refuses text whose head is clean but whose tail is binary, storing nothing", async () => {
    const files = new MemoryFileStoreDriver();
    const bytes = new Uint8Array(900);
    bytes.fill(0x61);
    bytes.set([0x00, 0x01], 800);
    const result = await acceptAttachment(
      { name: "notes.txt", mediaType: "text/plain", bytes },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), ...WHO },
    );
    expect(result).toEqual({ ok: false, reason: "content_mismatch" });
    expect(files.size).toBe(0);
  });

  it("refuses a file whose bytes are not what it claims, storing nothing", async () => {
    const files = new MemoryFileStoreDriver();
    const result = await acceptAttachment(
      { name: "photo.jpg", mediaType: "image/jpeg", bytes: png(10, 10) },
      { rules: RULES, files, converter: new MockOfficeConverterDriver(), ...WHO },
    );
    expect(result).toEqual({ ok: false, reason: "content_mismatch" });
    expect(files.size).toBe(0);
  });

  it("removes a stored file only for its owner", async () => {
    const files = new MemoryFileStoreDriver();
    const { key } = await files.put({
      ...WHO,
      name: "a.pdf",
      mediaType: "application/pdf",
      served: { contentType: "application/pdf", disposition: "attachment", noSniff: true },
      bytes: new Uint8Array(1),
    });
    await files.remove(key, { scope: "org_1", owner: "usr_2" });
    expect(files.size).toBe(1);
    await files.remove(key, WHO);
    expect(files.size).toBe(0);
  });
});
