/**
 * Stackra file contract:
 * Purpose: tests of the attachment checks both halves run (STA-3331): `sniffMediaType` names PNG, JPEG, GIF, WebP, PDF,
 *          the zip container of office files and plain UTF-8 text from the first bytes, and nothing for unknown binary;
 *          `checkAttachment` refuses while attachments are off, an empty file, a kind the product did not allow, a file
 *          over the size cap, one file or image too many, and a file whose bytes are not what its type claims (a renamed
 *          executable, a PNG called JPEG), and accepts the rest with its kind; `fitWithin` scales an image's long edge
 *          down to 1,568 or 2,576 pixels, keeping the ratio, and never scales up.
 * Boundary: unit tier, pure; the byte heads are written out by hand.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 28: `FileStore`; the plan's step 3.6); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { checkAttachment } from "#contracts/functions/check-attachment.function";
import { fitWithin } from "#contracts/functions/fit-within.function";
import { sniffMediaType } from "#contracts/functions/sniff-media-type.function";

/** Bytes from numbers and text. */
const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === "string" ? [...new TextEncoder().encode(part)] : part,
    ),
  );

/** The heads of the formats under test. */
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0]);
const PDF = bytes("%PDF-1.7\n");
const ZIP = bytes([0x50, 0x4b, 0x03, 0x04]);
const EXE = bytes([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);

/** The rules the product allows. */
const RULES: AssistantPublicConfig["attachments"] = {
  enabled: true,
  kinds: ["image", "pdf", "text", "office"],
  maxFiles: 2,
  maxImages: 1,
  maxBytesPerFile: 1000,
  resizeLongEdge: 1568,
};

describe("sniffMediaType", () => {
  it.each([
    [PNG, "image/png"],
    [JPEG, "image/jpeg"],
    [bytes("GIF89a"), "image/gif"],
    [bytes("RIFF", [0, 0, 0, 0], "WEBP"), "image/webp"],
    [PDF, "application/pdf"],
    [ZIP, "application/zip"],
    [bytes("Order,Total\n1042,40\n"), "text/plain"],
    [bytes("طلب رقم ١٠٤٢"), "text/plain"],
    [EXE, undefined],
    [bytes([0xc3, 0x28]), undefined],
  ])("names %#", (head, type) => {
    expect(sniffMediaType(head)).toBe(type);
  });
});

/** A candidate file of this type, head and size. */
const file = (mediaType: string, head: Uint8Array, size = 100) => ({
  name: "f",
  mediaType,
  bytes: size,
  head,
});

describe("checkAttachment", () => {
  it("accepts an allowed file whose bytes match its type, with its kind", () => {
    expect(checkAttachment(file("image/png", PNG), RULES)).toEqual({ ok: true, kind: "image" });
    expect(
      checkAttachment(
        file("application/vnd.openxmlformats-officedocument.wordprocessingml.document", ZIP),
        RULES,
      ),
    ).toEqual({ ok: true, kind: "office" });
    expect(checkAttachment(file("text/plain", bytes("hello")), RULES)).toEqual({
      ok: true,
      kind: "text",
    });
  });

  it.each([
    ["disabled", file("image/png", PNG), { ...RULES, enabled: false }, {}],
    ["empty", file("image/png", PNG, 0), RULES, {}],
    ["kind_not_allowed", file("text/csv", bytes("a,b")), RULES, {}],
    ["kind_not_allowed", file("application/x-msdownload", EXE), RULES, {}],
    ["too_large", file("application/pdf", PDF, 1001), RULES, {}],
    ["too_many", file("application/pdf", PDF), RULES, { files: 2, images: 0 }],
    ["too_many", file("image/png", PNG), RULES, { files: 1, images: 1 }],
    ["content_mismatch", file("image/jpeg", PNG), RULES, {}],
    ["content_mismatch", file("application/pdf", EXE), RULES, {}],
    ["content_mismatch", file("text/plain", EXE), RULES, {}],
  ] as const)("refuses as %s", (reason, candidate, rules, current) => {
    expect(checkAttachment(candidate, rules, current)).toEqual({ ok: false, reason });
  });
});

describe("fitWithin", () => {
  it("scales the long edge down and keeps the ratio", () => {
    expect(fitWithin(4000, 3000, 1568)).toEqual({ width: 1568, height: 1176, scaled: true });
    expect(fitWithin(3000, 6000, 2576)).toEqual({ width: 1288, height: 2576, scaled: true });
  });

  it("never scales up", () => {
    expect(fitWithin(800, 600, 1568)).toEqual({ width: 800, height: 600, scaled: false });
  });
});
