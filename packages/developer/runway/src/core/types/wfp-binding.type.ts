/**
 * Stackra file contract:
 * Purpose: `WfpBinding`, one binding of a user Worker upload in the Cloudflare API's metadata form (`bindings[]` of
 *          a Workers script upload): Hyperdrive, D1, KV, R2, a queue producer, a Durable Object namespace, a Secrets
 *          Store secret, the version metadata, a plain-text var and a secret.
 * Boundary: a type only. A `secret_text` binding carries a value: it exists only inside one upload's metadata, which
 *           the API driver sends and never logs; a plan or a record names the binding, never the text.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */

/** One binding of an upload. */
export type WfpBinding =
  | { readonly type: "hyperdrive"; readonly name: string; readonly id: string }
  | { readonly type: "d1"; readonly name: string; readonly id: string }
  | { readonly type: "kv_namespace"; readonly name: string; readonly namespace_id: string }
  | { readonly type: "r2_bucket"; readonly name: string; readonly bucket_name: string }
  | { readonly type: "queue"; readonly name: string; readonly queue_name: string }
  | {
      readonly type: "durable_object_namespace";
      readonly name: string;
      readonly class_name: string;
    }
  | {
      readonly type: "secrets_store_secret";
      readonly name: string;
      readonly store_id: string;
      readonly secret_name: string;
    }
  | { readonly type: "version_metadata"; readonly name: string }
  | { readonly type: "plain_text"; readonly name: string; readonly text: string }
  | { readonly type: "secret_text"; readonly name: string; readonly text: string };
