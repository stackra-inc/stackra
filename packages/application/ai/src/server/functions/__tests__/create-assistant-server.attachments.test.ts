/**
 * Stackra file contract:
 * Purpose: tests of the assistant server's attachment path: `upload` checks and keeps a file in the bound `FileStore`
 *          for the caller's person and scope (`acceptAttachment`), refuses a disguised file, an office file with no
 *          converter, and everything when no store is bound; a `send` naming the uploaded file reaches the model as a
 *          `store:` link that the history shown back drops; a `send` naming another person's file, a made-up key, or
 *          more files than the configuration allows is refused before any model call; `attachmentsLine` and
 *          `withoutTurnLines` write and strip the line.
 * Boundary: test only; the model is AI SDK's mock, the stores are the memory drivers, the sockets are in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11 and 28; the amendment of 2026-12-05 for the
 *                     joined branches).
 */
import { describe, expect, it } from "@stackra/testing";

import { MemoryFileStoreDriver } from "#core/drivers/memory-file-store.driver";
import { attachmentsLine } from "#server/functions/attachments-line.function";
import { withoutTurnLines } from "#server/functions/without-turn-lines.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { HUMAN, OTHER, cookieSocket, serverOf, streamedText } = kit;

/** A PNG head of 800 by 600 pixels. */
function png(): Uint8Array {
  const head = new Uint8Array(40);
  head.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(head.buffer);
  view.setUint32(16, 800);
  view.setUint32(20, 600);
  return head;
}

const hello = { type: "hello", threadId: null } as const;
const isState = (frame: { type: string }) => frame.type === "state";

describe("AssistantServer.upload", () => {
  it("keeps an accepted image for the caller's person and scope, and refuses a disguised file", async () => {
    const files = new MemoryFileStoreDriver();
    const { server } = await serverOf([], { files });
    const accepted = await server.upload(
      { actor: HUMAN },
      { name: "receipt.png", mediaType: "image/png", bytes: png() },
    );
    if (!accepted.ok) throw new Error(accepted.reason);
    expect(accepted.link).toBe(`store:${accepted.ref.id}`);
    expect(accepted.ref).toMatchObject({ name: "receipt.png", mediaType: "image/png" });
    const who = { scope: "platform", ttlSeconds: 60 };
    expect(await files.url(accepted.ref.id, { ...who, owner: HUMAN.id })).toBeDefined();
    expect(await files.url(accepted.ref.id, { ...who, owner: OTHER.id })).toBeUndefined();
    const disguised = await server.upload(
      { actor: HUMAN },
      { name: "x.png", mediaType: "image/png", bytes: new TextEncoder().encode("<html>") },
    );
    expect(disguised).toEqual({ ok: false, reason: "content_mismatch" });
    expect(files.size).toBe(1);
  });

  it("answers disabled with no store bound, and refuses an office file with no converter", async () => {
    const { server } = await serverOf([]);
    await expect(
      server.upload({ actor: HUMAN }, { name: "a.png", mediaType: "image/png", bytes: png() }),
    ).resolves.toEqual({ ok: false, reason: "disabled" });
    const withOffice = await serverOf([], {
      files: new MemoryFileStoreDriver(),
      config: {
        ...kit.CONFIG,
        public: {
          ...kit.CONFIG.public,
          attachments: { ...kit.CONFIG.public.attachments, kinds: ["image", "office"] },
        },
      },
    });
    const docx = await withOffice.server.upload(
      { actor: HUMAN },
      {
        name: "plan.docx",
        mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, 9, 9]),
      },
    );
    expect(docx).toEqual({ ok: false, reason: "conversion_failed" });
  });
});

describe("a send that names attachments", () => {
  it("reaches the model as a store link, which the history shown back drops", async () => {
    const files = new MemoryFileStoreDriver();
    const { server, conversations } = await serverOf([streamedText("A receipt.")], { files });
    const accepted = await server.upload(
      { actor: HUMAN },
      { name: "receipt.png", mediaType: "image/png", bytes: png() },
    );
    if (!accepted.ok) throw new Error(accepted.reason);
    const { socket, send } = cookieSocket(server);
    await send(hello);
    const threadId = socket.of("ready")[0]?.threadId ?? "";
    await send({
      type: "send",
      clientId: "c1",
      text: "What is this?",
      attachments: [accepted.ref],
      mode: "ask",
    });
    await socket.waitFor(isState);
    const stored = await conversations.messages(threadId);
    const prompt = stored.find((message) => message.role === "user");
    expect(String(prompt?.content)).toContain(`store:${accepted.ref.id}`);
    expect(String(prompt?.content)).toContain("What is this?");
    const reloaded = cookieSocket(server);
    await reloaded.send({ type: "hello", threadId, history: true });
    const turns = reloaded.socket.of("history")[0]?.turns ?? [];
    expect(JSON.stringify(turns)).not.toContain("store:");
    expect(JSON.stringify(turns)).toContain("What is this?");
  });

  it("refuses another person's file, a made-up key and too many files before any model call", async () => {
    const files = new MemoryFileStoreDriver();
    const { server, model } = await serverOf([streamedText("never")], { files });
    const theirs = await server.upload(
      { actor: OTHER },
      { name: "theirs.png", mediaType: "image/png", bytes: png() },
    );
    if (!theirs.ok) throw new Error(theirs.reason);
    const { socket, send } = cookieSocket(server);
    await send(hello);
    const made = { ...theirs.ref, id: "att/00000000-0000-4000-8000-000000000000" };
    const many = Array.from({ length: 6 }, () => theirs.ref);
    for (const [clientId, attachments] of [
      ["c1", [theirs.ref]],
      ["c2", [made]],
      ["c3", many],
    ] as const) {
      await send({ type: "send", clientId, text: "Look", attachments, mode: "ask" });
      expect(socket.of("refused").at(-1)).toMatchObject({ code: "invalid_message", ref: clientId });
    }
    expect(model.doStreamCalls).toHaveLength(0);
  });
});

describe("attachmentsLine and withoutTurnLines", () => {
  it("write each file as a JSON name, type, size and store link, and strip the line again", () => {
    const line = attachmentsLine([
      { id: "att/1", name: 'a"]\n\nb.png', mediaType: "image/png", bytes: 10 },
      { id: "att/2", name: "c.pdf", mediaType: "application/pdf", bytes: 20 },
    ]);
    expect(line).toBe(
      '[attachments "a\\"]\\n\\nb.png" image/png 10 bytes store:att/1; "c.pdf" application/pdf 20 bytes store:att/2]\n\n',
    );
    expect(attachmentsLine([])).toBe("");
    expect(withoutTurnLines(`[page app/route]\n\n${line}Hello`)).toBe("Hello");
    expect(withoutTurnLines(`${line}Hello`)).toBe("Hello");
    expect(withoutTurnLines("Hello [attachments x]\n\n")).toBe("Hello [attachments x]\n\n");
  });
});
