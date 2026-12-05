/**
 * Stackra file contract:
 * Purpose: `acceptAttachment(file, ports)`, the server half of the attachments pipeline: check the received bytes
 *          again (type, size, content, and an image's pixel count), turn an office file into capped text through the
 *          `OfficeConverter` within a time limit, then keep the file in the product's `FileStore` for this person in
 *          this scope with safe served headers, and return its wire reference, its key, its `store:` link and the text.
 * Boundary: the client is never trusted: every check runs on the bytes the server received. Nothing is stored until
 *           every check and the conversion have passed, so a refused file or a failed conversion leaves no orphan. A
 *           conversion that throws or runs past `timeoutMs` (default `ATTACHMENT_LIMITS.office.timeoutMs`) is refused
 *           as `conversion_failed`, as is every office file when no converter is bound; its text is cut at
 *           `maxTextLength`. The time limit is a race on the event loop, so only an out-of-process converter may be
 *           bound (a converter that runs synchronously here would block the timer). Text and CSV are checked to their
 *           last byte (`isTextFile`). The served headers come from the checked media type (`servedHeadersOf`), never
 *           the client's name. The function logs nothing and keeps no bytes itself. `AssistantServer.upload` is its
 *           caller on the server, for the verified person and scope.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `FileStore`; amendment of 2026-12-05: `store:<key>` links; the plan's
 *                     step 3.6); STA-3331 (review M4 to M6).
 */
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { ATTACHMENT_LIMITS } from "#contracts/constants/attachment-limits.constant";
import { checkAttachment } from "#contracts/functions/check-attachment.function";
import { checkImagePixels } from "#contracts/functions/check-image-pixels.function";
import { isTextFile } from "#contracts/functions/is-text-file.function";
import { servedHeadersOf } from "#contracts/functions/served-headers-of.function";
import type { FileStore } from "#contracts/ports/file-store.port";
import type { OfficeConverter } from "#contracts/ports/office-converter.port";
import type { AttachmentCheck } from "#contracts/types/attachment-check.type";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";

/** The bytes the content check reads. */
const HEAD = 512;

/** The office text within the limits, or `undefined` when the conversion failed or ran out of time. */
async function officeText(
  converter: OfficeConverter,
  file: { readonly mediaType: string; readonly bytes: Uint8Array },
  timeoutMs: number,
): Promise<string | undefined> {
  const { maxExpandedBytes, maxEntries, maxTextLength } = ATTACHMENT_LIMITS.office;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(undefined);
    }, timeoutMs);
  });
  try {
    const text = await Promise.race([
      converter.toText({
        ...file,
        limits: { maxExpandedBytes, maxEntries, maxTextLength },
        signal: controller.signal,
      }),
      late,
    ]);
    return text?.slice(0, maxTextLength);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks, converts and stores one attachment.
 *
 * @param file - the received file: its name, declared media type and bytes.
 * @param ports - the product's rules, its `FileStore` and `OfficeConverter` (an office file is refused as
 *   `conversion_failed` without one), the scope and person it belongs to, the counts so far, and an optional
 *   conversion time limit.
 * @returns the reference, key, link and text of an accepted file, or the refusal.
 * @example
 * await acceptAttachment({ name: "a.png", mediaType: "image/png", bytes }, { rules, files, converter, scope, owner });
 */
export async function acceptAttachment(
  file: { readonly name: string; readonly mediaType: string; readonly bytes: Uint8Array },
  ports: {
    readonly rules: AssistantPublicConfig["attachments"];
    readonly files: FileStore;
    readonly converter?: OfficeConverter | undefined;
    readonly scope: string;
    readonly owner: string;
    readonly current?: { readonly files?: number; readonly images?: number };
    readonly timeoutMs?: number;
  },
): Promise<
  | {
      readonly ok: true;
      readonly ref: AttachmentRef;
      readonly key: string;
      readonly link: string;
      readonly text?: string;
    }
  | Extract<AttachmentCheck, { readonly ok: false }>
> {
  const check = checkAttachment(
    {
      name: file.name,
      mediaType: file.mediaType,
      bytes: file.bytes.length,
      head: file.bytes.subarray(0, HEAD),
    },
    ports.rules,
    ports.current,
  );
  if (!check.ok) return check;
  // The head sniff sees only 512 bytes: text and CSV are checked to the end.
  if ((check.kind === "text" || check.kind === "csv") && !isTextFile(file.bytes))
    return { ok: false, reason: "content_mismatch" };
  if (check.kind === "image") {
    const pixels = checkImagePixels(file.bytes);
    if (!pixels.ok) return pixels;
  }
  let text: string | undefined;
  if (check.kind === "office") {
    // With no converter bound an office file can never be read, so it is refused before anything is stored.
    if (ports.converter === undefined) return { ok: false, reason: "conversion_failed" };
    text = await officeText(
      ports.converter,
      { mediaType: file.mediaType, bytes: file.bytes },
      ports.timeoutMs ?? ATTACHMENT_LIMITS.office.timeoutMs,
    );
    if (text === undefined) return { ok: false, reason: "conversion_failed" };
  }
  const { key } = await ports.files.put({
    scope: ports.scope,
    owner: ports.owner,
    name: file.name,
    mediaType: file.mediaType,
    served: servedHeadersOf(file.mediaType),
    bytes: file.bytes,
  });
  return {
    ok: true,
    ref: { id: key, name: file.name, mediaType: file.mediaType, bytes: file.bytes.length },
    key,
    link: `store:${key}`,
    ...(text === undefined ? {} : { text }),
  };
}
