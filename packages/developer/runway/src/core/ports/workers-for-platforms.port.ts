/**
 * Stackra file contract:
 * Purpose: the `WorkersForPlatforms` port: the user Workers of a Cloudflare Workers for Platforms dispatch namespace,
 *          as the `cloudflare-wfp` destination needs them (ADR 0542 amendment of 2026-12-08, STA-3622): read a script
 *          (tags, migration tag, bound classes), upload one (metadata and modules, replacing it whole: a repeat upload
 *          of the same bundle leaves the same script), set its tags, write one secret, and remove it.
 * Boundary: an abstract class that is its own token. The account and the token belong to the driver, given when it is
 *           built: the token is read from the job's environment by its vault NAME, never configured as a value. The
 *           `cloudflare-api` driver calls the Cloudflare API; the `memory` driver keeps scripts in a map for tests and
 *           dry runs. No method returns a secret's text.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0263 (ports resolve by type); ADR 0173.
 */
import { Port } from "@stackra/contracts";

import type { WfpScript } from "#core/types/wfp-script.type";
import type { WfpScriptUpload } from "#core/types/wfp-script-upload.type";

/** The user Workers of dispatch namespaces. */
export abstract class WorkersForPlatforms extends Port {
  /** The script `name` of `namespace`, or `null` when there is none. */
  abstract script(namespace: string, name: string): Promise<WfpScript | null>;

  /** Uploads `upload` as the script `name` of `namespace`, creating or replacing it, and answers what is live. */
  abstract upload(namespace: string, name: string, upload: WfpScriptUpload): Promise<WfpScript>;

  /** Replaces the tags of the script `name` of `namespace`. */
  abstract tag(namespace: string, name: string, tags: readonly string[]): Promise<void>;

  /** Writes the secret `secret` (`text` never returned or logged) of the script `name` of `namespace`. */
  abstract secret(
    namespace: string,
    name: string,
    secret: { readonly name: string; readonly text: string },
  ): Promise<void>;

  /** Removes the script `name` of `namespace`; answers whether there was one. */
  abstract remove(namespace: string, name: string): Promise<boolean>;
}
