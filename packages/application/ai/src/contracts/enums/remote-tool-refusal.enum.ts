/**
 * Stackra file contract:
 * Purpose: `RemoteToolRefusal`, why a `RemoteToolSource` listed or called no tool of an outside MCP server: the server
 *          is outside the egress bound, the tool is not granted, the server answered with an error status, a message
 *          that is not MCP, a JSON-RPC error or a body too large, it took too long, or nothing answered.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). A refusal carries no response body, header, error message
 *           or credential, only the code and, where there is one, the HTTP status or the JSON-RPC error code, so it is
 *           safe to show to the tenant and to hand to a model.
 * Runtime: isomorphic
 * Governing contract: ADR 0492 (one AI runtime); ADR 0450 (decision 3, the egress bound); wave-3 plan Q14 (the MCP
 *                     client lives in @stackra/ai); STA-3540; STA-3557.
 */
import { Enum } from "@stackra/contracts";

/**
 * Why a remote tool was not listed or called.
 *
 * @example
 * if (!result.ok && result.refusal === RemoteToolRefusal.NotAllowed) explainTheGrant();
 */
export const RemoteToolRefusal = Enum.of({
  /** The server's URL is outside the egress bound: not https, a private host, a denied host, or not an allowed one. */
  EgressRefused: "egress_refused",
  /** The tool is not on the server row's allow-list; nothing was sent to the server. */
  NotAllowed: "not_allowed",
  /** The server answered with a status outside 2xx, a redirect included (redirects are never followed). */
  HttpError: "http_error",
  /** The answer is not an MCP message: not JSON-RPC, no answer to the request, or a result of the wrong shape. */
  ProtocolError: "protocol_error",
  /** The server answered with a JSON-RPC error (an unknown tool, bad arguments); the refusal carries its code. */
  ServerError: "server_error",
  /** The answer is larger than the policy's byte limit. */
  TooLarge: "too_large",
  /** The server did not answer within the policy's time limit. */
  Timeout: "timeout",
  /** Nothing answered: the host does not resolve, the connection failed, or the memory driver holds no such server. */
  Unreachable: "unreachable",
});

/** One of the codes above. */
export type RemoteToolRefusal = Enum.Value<typeof RemoteToolRefusal>;
