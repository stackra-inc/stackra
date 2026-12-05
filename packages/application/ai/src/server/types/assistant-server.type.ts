/**
 * Stackra file contract:
 * Purpose: `AssistantServer`, what `createAssistantServer` returns: `accept` for a WebSocket, `sse` for the
 *          server-sent-events fallback (the stream `GET` and each write `POST`), `mintTicket` for the host's
 *          ticket endpoint, `publicConfig` for the host's configuration endpoint, `upload` for its upload endpoint,
 *          and `fileUrl` for its `store:` links.
 * Boundary: a type only. The host owns its HTTP routes and socket library and calls these; the server owns the
 *           envelope, the thread log and the runs.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 13 and 28, amendment of 2026-12-05).
 */
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import type { AssistantCaller } from "#server/types/assistant-caller.type";
import type { AttachmentUpload } from "#server/types/attachment-upload.type";
import type { AssistantConnection } from "#server/types/assistant-connection.type";
import type { AssistantHandshake } from "#server/types/assistant-handshake.type";
import type { AssistantSocket } from "#server/types/assistant-socket.type";
import type { DecisionPress } from "#server/types/decision-press.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";

/** The assistant server. */
export interface AssistantServer {
  /** Accepts one socket; the host feeds the returned connection each inbound frame. */
  readonly accept: (socket: AssistantSocket, handshake: AssistantHandshake) => AssistantConnection;

  /**
   * Drops this process's state for a thread (record handles, asks, repeated sends) and its decision bindings in the
   * shared store; the host's erasure listener calls it for each erased thread on every instance.
   */
  readonly forget: (threadId: string) => Promise<void>;

  /**
   * Presses a decision from another surface (an MCP elicitation, a channel button, a push action, a named approver's
   * own app): `undefined` when it was accepted and its run resumes, the refusal code otherwise. A socket's `decide`
   * comes here with the source `in_app`.
   */
  readonly decide: (press: DecisionPress) => Promise<AssistantRefusal | undefined>;

  /**
   * The record id behind a handle (`r1`) an answer showed, for the thread's owner only; `undefined` for anyone else
   * or a handle the thread never gave. The host opens the record with it, through its own permission checks.
   */
  readonly record: (
    caller: AssistantCaller,
    threadId: string,
    handle: string,
  ) => Promise<string | undefined>;

  /**
   * Serves the SSE fallback: a `GET` (with `threadId` and `after` in the query, the ticket in `x-assistant-ticket`)
   * answers the event stream; a `POST` of one client message, naming its stream in `x-assistant-stream`, writes.
   */
  readonly sse: (request: Request, handshake: AssistantHandshake) => Promise<Response>;

  /**
   * Mints a sign-in ticket for `caller` and one thread (`null` for a new one): single use, valid 60 seconds. The host
   * serves it from its own authenticated endpoint.
   *
   * @throws RangeError when the server was built without a ticket key.
   */
  readonly mintTicket: (caller: AssistantCaller, threadId: string | null) => Promise<string>;

  /**
   * The public configuration `caller`'s client receives (`publicConfigFor`): the caller's effective configuration with
   * the dictation rules decided for the person from the bound `speechPolicy` (`speechMinorOf`, the answer
   * `SpeechService` enforces), so a minor's client never sees a cloud option; with no `speechPolicy` bound every
   * client's dictation stays on the device. The host serves it from its own authenticated endpoint, for the caller it
   * verified.
   */
  readonly publicConfig: (caller: AssistantCaller) => Promise<AssistantPublicConfig>;

  /**
   * A short-lived link to the file a `store:<key>` names, minted by the bound `FileStore` for `caller`'s person in
   * `caller`'s scope (the owner and scope `upload` and the send check use), or `undefined` for anyone else, an unknown
   * key or no store. The host's `openFile` and tools open `store:` links through it, never through the store directly.
   *
   * @param ttlSeconds - how long the link lives, 300 seconds by default.
   */
  readonly fileUrl: (
    caller: AssistantCaller,
    key: string,
    ttlSeconds?: number,
  ) => Promise<string | undefined>;

  /**
   * Checks, converts and keeps one attachment for `caller` (`acceptAttachment` over the bound `FileStore` and
   * `OfficeConverter`, with the caller's effective attachment rules, scope and person), rate limited like a write. The
   * host serves it from its own authenticated upload endpoint; the reference it answers is what the client names in
   * `send.attachments`.
   *
   * @param current - the files and images the person's message already holds, for the count limits.
   */
  readonly upload: (
    caller: AssistantCaller,
    file: { readonly name: string; readonly mediaType: string; readonly bytes: Uint8Array },
    current?: { readonly files?: number; readonly images?: number },
  ) => Promise<AttachmentUpload>;
}
