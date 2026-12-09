/**
 * Stackra file contract:
 * Purpose: `WfpScriptUpload`, one user Worker upload: its metadata and its module parts, which the API driver sends as
 *          one multipart request.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */
import type { WfpModule } from "#core/types/wfp-module.type";
import type { WfpScriptMetadata } from "#core/types/wfp-script-metadata.type";

/** Describes one user Worker upload: the metadata part and the module parts the API driver sends together. */
export interface WfpScriptUpload {
  /** The metadata part. */
  readonly metadata: WfpScriptMetadata;

  /** The module parts; the main module is one of them. */
  readonly modules: readonly WfpModule[];
}
