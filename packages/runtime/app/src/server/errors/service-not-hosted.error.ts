/**
 * Stackra file contract:
 * Purpose: `ServiceNotHostedError`, the refusal a call meets when it reaches a service member this process does not
 *          host (`STACKRA_HOSTED_SERVICES`, STA-3273): the engine routes a member's calls to the process that hosts it,
 *          so this marks a wiring fault, never a client's.
 * Boundary: a refusal of kind `Unavailable`, no details; `createApp`'s placeholder app raises it from `handlers.run`.
 * Runtime: node
 * Governing contract: ADR 0140 (envelope and kinds); STA-3273.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * A call reached a member this process does not host.
 *
 * @example
 * throw ServiceNotHostedError.create();
 */
export class ServiceNotHostedError extends Refusal({ kind: ErrorKind.Unavailable }) {}
