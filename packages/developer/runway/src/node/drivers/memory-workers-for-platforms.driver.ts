/**
 * Stackra file contract:
 * Purpose: `MemoryWorkersForPlatformsDriver`, the in-memory driver of the `WorkersForPlatforms` port: keeps each
 *          namespace's scripts in a map (the last upload, its tags, its migration tag, its bound classes and the names
 *          of its secrets), counts the uploads, and lists every call, so the `cloudflare-wfp` destination's tests and
 *          a dry run see what a deploy would do with no Cloudflare account.
 * Boundary: calls nothing outside the process. A secret's text is dropped as soon as it arrives: only its name is
 *           kept, so a test can assert what was written and nothing can read a value back (ADR 0173). The secret
 *           texts inside an upload's metadata are replaced by `***` when it is stored.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { Driver } from "@stackra/container";

import { WorkersForPlatforms } from "#core/ports/workers-for-platforms.port";
import type { WfpScript } from "#core/types/wfp-script.type";
import type { WfpScriptUpload } from "#core/types/wfp-script-upload.type";

/** One stored script. */
interface Stored {
  readonly upload: WfpScriptUpload;
  tags: readonly string[];
  readonly secrets: Set<string>;
}

/**
 * Dispatch namespaces in memory.
 *
 * @example
 * const api = new MemoryWorkersForPlatformsDriver();
 * await api.upload("agentic-apps", "shop-production", upload);
 * api.uploads; // 1
 */
export class MemoryWorkersForPlatformsDriver extends Driver(WorkersForPlatforms) {
  /** Every script, by `<namespace>/<name>`. */
  readonly scripts = new Map<string, Stored>();

  /** Every call, as `<method> <namespace>/<name>`, in order. */
  readonly calls: string[] = [];

  /** How many uploads were made. */
  uploads = 0;

  /** Reads a stored script, or `null`. */
  override async script(namespace: string, name: string): Promise<WfpScript | null> {
    this.calls.push(`script ${namespace}/${name}`);
    const stored = this.scripts.get(`${namespace}/${name}`);
    if (stored === undefined) return null;
    const { metadata } = stored.upload;
    return {
      id: name,
      tags: [...stored.tags],
      ...(metadata.migrations === undefined ? {} : { migrationTag: metadata.migrations.new_tag }),
      classes: metadata.bindings.flatMap((binding) =>
        binding.type === "durable_object_namespace" ? [binding.class_name] : [],
      ),
    };
  }

  /** Stores the upload whole, secret texts masked, and counts it. */
  override async upload(
    namespace: string,
    name: string,
    upload: WfpScriptUpload,
  ): Promise<WfpScript> {
    this.calls.push(`upload ${namespace}/${name}`);
    this.uploads += 1;
    const key = `${namespace}/${name}`;
    const before = this.scripts.get(key);
    // A migration applies once: an upload without new steps keeps the live tag.
    const migrations = upload.metadata.migrations ?? before?.upload.metadata.migrations;
    const masked: WfpScriptUpload = {
      modules: upload.modules,
      metadata: {
        ...upload.metadata,
        ...(migrations === undefined ? {} : { migrations }),
        bindings: upload.metadata.bindings.map((binding) =>
          binding.type === "secret_text" ? { ...binding, text: "***" } : binding,
        ),
      },
    };
    const secrets = new Set(
      upload.metadata.bindings.flatMap((binding) =>
        binding.type === "secret_text" ? [binding.name] : [],
      ),
    );
    this.scripts.set(key, { upload: masked, tags: [...upload.metadata.tags], secrets });
    return (await this.script(namespace, name)) as WfpScript;
  }

  /** Replaces a stored script's tags. */
  override async tag(namespace: string, name: string, tags: readonly string[]): Promise<void> {
    this.calls.push(`tag ${namespace}/${name}`);
    const stored = this.scripts.get(`${namespace}/${name}`);
    if (stored !== undefined) stored.tags = [...tags];
  }

  /** Records a secret's name; its text is dropped. */
  override async secret(
    namespace: string,
    name: string,
    secret: { readonly name: string; readonly text: string },
  ): Promise<void> {
    this.calls.push(`secret ${namespace}/${name} ${secret.name}`);
    this.scripts.get(`${namespace}/${name}`)?.secrets.add(secret.name);
  }

  /** Removes a stored script; answers whether there was one. */
  override async remove(namespace: string, name: string): Promise<boolean> {
    this.calls.push(`remove ${namespace}/${name}`);
    return this.scripts.delete(`${namespace}/${name}`);
  }
}
