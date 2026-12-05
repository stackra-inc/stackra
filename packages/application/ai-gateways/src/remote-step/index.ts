/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./remote-step` entry of @stackra/ai-gateways: the gateway that runs a step on a
 *          remote worker over signed HTTP (`createRemoteStepGateway`), the worker's handler
 *          (`createRemoteStepHandler`) and the signature helpers, until `stackra gen` writes the entry barrels
 *          (STA-339).
 * Boundary: names each re-export and declares nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); ADR 0538 (decision 29).
 */
export { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
export { createRemoteStepGateway } from "#remote-step/functions/create-remote-step-gateway.function";
export { createRemoteStepHandler } from "#remote-step/functions/create-remote-step-handler.function";
export { isStepAnswer } from "#remote-step/functions/is-step-answer.function";
export { isStepSigned } from "#remote-step/functions/is-step-signed.function";
export { memoryClaim } from "#remote-step/functions/memory-claim.function";
export { stepSignature } from "#remote-step/functions/step-signature.function";
export type { RemoteStep } from "#remote-step/types/remote-step.type";
export type { RemoteStepAnswer } from "#remote-step/types/remote-step-answer.type";
export type { RemoteStepGatewayOptions } from "#remote-step/types/remote-step-gateway-options.type";
export type { RemoteStepHandlerOptions } from "#remote-step/types/remote-step-handler-options.type";
export type { StepSigning } from "#remote-step/types/step-signing.type";
