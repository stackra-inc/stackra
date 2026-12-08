/**
 * Stackra file contract:
 * Purpose: `WfpScriptMetadata`, the `metadata` part of a user Worker upload into a dispatch namespace, in the
 *          Cloudflare API's form: the main module, the compatibility date and flags, the bindings, the tags, the
 *          binding kinds kept from the live script and the Durable Object migrations still to apply.
 * Boundary: a type only. `renderWfpMetadata` builds it with no secret; the provider adds the secrets as `secret_text`
 *           bindings just before the upload.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */
import type { WfpBinding } from "#core/types/wfp-binding.type";

/** The metadata of one upload. */
export interface WfpScriptMetadata {
  /** The module the runtime starts (`worker.js`). */
  readonly main_module: string;

  /** The Workers compatibility date. */
  readonly compatibility_date: string;

  /** The compatibility flags (`nodejs_compat` among them). */
  readonly compatibility_flags: readonly string[];

  /** Every binding of the script. */
  readonly bindings: readonly WfpBinding[];

  /** The script's tags: the tenant, app, environment, commit and bundle hash, then the settings' own. */
  readonly tags: readonly string[];

  /** Binding kinds the upload keeps from the live script when it does not name them. */
  readonly keep_bindings?: readonly string[];

  /** The Durable Object migrations after the live tag, when a class is new. */
  readonly migrations?: {
    readonly old_tag?: string;
    readonly new_tag: string;
    readonly steps: readonly { readonly new_sqlite_classes: readonly string[] }[];
  };
}
