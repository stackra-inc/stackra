/**
 * Stackra file contract:
 * Purpose: `acceptAttachment(file, ports)`, the server half of the attachments pipeline: check the received bytes
 *          again (type, size, content), keep an accepted file in the product's `FileStore` under the scope, and return
 *          its wire reference, its key, its `store:` link and, for an office file, its text from the `OfficeConverter`.
 * Boundary: the client is never trusted: the checks run on the bytes the server received. A refused file is never
 *           stored. The function logs nothing and keeps no bytes itself; the store's retention rule applies. The
 *           reference's id is the store key, so the `store:<key>` link and the attachment name the same file, and a
 *           key answers only in its scope.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `FileStore`; amendment of 2026-12-05: `store:<key>` links; the plan's
 *                     step 3.6); STA-3331.
 */
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { checkAttachment } from "#contracts/functions/check-attachment.function";
import type { FileStore } from "#contracts/ports/file-store.port";
import type { OfficeConverter } from "#contracts/ports/office-converter.port";
import type { AttachmentCheck } from "#contracts/types/attachment-check.type";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";

/** The bytes the content check reads. */
const HEAD = 512;

/**
 * Checks, stores and, for office files, converts one attachment.
 *
 * @param file - the received file: its name, declared media type and bytes.
 * @param ports - the product's rules, its `FileStore` and `OfficeConverter`, the scope, and the counts so far.
 * @returns the reference, key, link and text of an accepted file, or the refusal.
 * @example
 * await acceptAttachment({ name: "a.png", mediaType: "image/png", bytes }, { rules, files, converter, scope });
 */
export async function acceptAttachment(
  file: { readonly name: string; readonly mediaType: string; readonly bytes: Uint8Array },
  ports: {
    readonly rules: AssistantPublicConfig["attachments"];
    readonly files: FileStore;
    readonly converter: OfficeConverter;
    readonly scope: string;
    readonly current?: { readonly files?: number; readonly images?: number };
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
  const { key } = await ports.files.put({ scope: ports.scope, ...file });
  const text =
    check.kind === "office"
      ? await ports.converter.toText({ mediaType: file.mediaType, bytes: file.bytes })
      : undefined;
  return {
    ok: true,
    ref: { id: key, name: file.name, mediaType: file.mediaType, bytes: file.bytes.length },
    key,
    link: `store:${key}`,
    ...(text === undefined ? {} : { text }),
  };
}
