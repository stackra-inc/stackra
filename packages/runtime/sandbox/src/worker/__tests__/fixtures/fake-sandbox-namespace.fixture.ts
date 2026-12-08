/**
 * Stackra file contract:
 * Purpose: a stand-in for the Cloudflare Sandbox SDK's Durable Object namespace and an R2 bucket, for the
 *          `cloudflare_containers` driver's tests: each object is an in-memory filesystem whose `exec` understands the
 *          exact shell lines the driver sends (the owner marker, `timeout -s KILL` around `echo`, `false`, `sleep`,
 *          `cat`, `env`, `base64`, the folder listing script, `mkdir`, and `tar` packed as JSON), so the shared
 *          conformance suite runs against the driver with no workerd.
 * Boundary: test only. Any other line exits 127, so the sandbox has no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (fixtures); ADR 0269; ADR 0543.
 */
import { LIST_FOLDER_SCRIPT } from "#core/constants/list-folder-script.constant";
import { base64Bytes } from "#core/functions/base64-bytes.function";
import { bytesBase64 } from "#core/functions/bytes-base64.function";
import type { CloudflareSandboxStubLike } from "#worker/types/cloudflare-sandbox-stub-like.type";
import type { SandboxNamespaceLike } from "#worker/types/sandbox-namespace-like.type";
import type { SnapshotBucketLike } from "#worker/types/snapshot-bucket-like.type";

/** The words of a line `shellQuote` made, with a leading `printf … |` stdin pipe dropped. */
function wordsOf(line: string): string[] {
  const body = line.startsWith("printf %s ") ? line.slice(line.indexOf(" | ") + 3) : line;
  const words: string[] = [];
  for (const match of body.matchAll(/'((?:[^']|'\\'')*)'/g))
    words.push((match[1] ?? "").replaceAll("'\\''", "'"));
  return words;
}

/** Resolves after `ms` milliseconds. */
const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** One fake sandbox object. */
class FakeSandbox implements CloudflareSandboxStubLike {
  readonly files = new Map<string, Uint8Array>();
  env: Readonly<Record<string, string>> = {};

  readonly exec = async (
    line: string,
  ): Promise<{ readonly stdout: string; readonly stderr: string; readonly exitCode: number }> => {
    const words = wordsOf(line);
    const ok = (stdout = "") => ({ stdout, stderr: "", exitCode: 0 });
    const fail = (exitCode: number) => ({ stdout: "", stderr: "fail", exitCode });
    const [program, ...args] = words;
    if (program === "cat") {
      const file = this.files.get(args[0] ?? "");
      return file === undefined ? fail(1) : ok(new TextDecoder().decode(file));
    }
    if (program === "sh" && args[0] === "-c") {
      const [script = "", , ...rest] = args.slice(1);
      if (script.includes('printf %s "$2" > "$3"')) {
        this.files.set(rest[2] ?? "", new TextEncoder().encode(rest[1] ?? ""));
        return ok();
      }
      if (script.startsWith("mkdir -p")) return ok();
      if (script === LIST_FOLDER_SCRIPT) {
        const folder = (rest[0] ?? "").replace(/\/$/, "");
        const children = new Map<string, string>();
        for (const [path, bytes] of this.files) {
          if (!path.startsWith(`${folder}/`)) continue;
          const [name = "", ...deeper] = path.slice(folder.length + 1).split("/");
          children.set(name, deeper.length === 0 ? `f\t${bytes.byteLength}` : "d\t0");
        }
        if (children.size === 0) return fail(2);
        return ok([...children].map(([name, kind]) => `${kind}\t${folder}/${name}\n`).join(""));
      }
      return fail(127);
    }
    if (program === "timeout") {
      const limit = Number.parseInt(args[2] ?? "0", 10) * 1000;
      const [command, ...rest] = args.slice(3);
      if (command === "echo") return ok(`${rest.join(" ")}\n`);
      if (command === "true") return ok();
      if (command === "false") return fail(1);
      if (command === "cat") return this.exec(`'cat' '${rest[0] ?? ""}'`);
      if (command === "env")
        return ok(
          Object.entries(this.env)
            .map(([n, v]) => `${n}=${v}\n`)
            .join(""),
        );
      if (command === "sleep") {
        await wait(Math.min(Number(rest[0]) * 1000, limit));
        return fail(137);
      }
      return fail(127);
    }
    if (program === "base64") {
      const file = this.files.get(args[1] ?? "");
      return file === undefined ? fail(1) : ok(`${bytesBase64(file)}\n`);
    }
    if (program === "tar" && args[0] === "-czf") {
      const folder = args[3] ?? "";
      const packed = Object.fromEntries(
        [...this.files]
          .filter(([path]) => path.startsWith(`${folder}/`))
          .map(([path, bytes]) => [path.slice(folder.length), bytesBase64(bytes)]),
      );
      this.files.set(args[1] ?? "", new TextEncoder().encode(JSON.stringify(packed)));
      return ok();
    }
    if (program === "tar" && args[0] === "-xzf") {
      const packed = JSON.parse(new TextDecoder().decode(this.files.get(args[1] ?? ""))) as Record<
        string,
        string
      >;
      for (const [path, text] of Object.entries(packed))
        this.files.set(`${args[3] ?? ""}${path}`, base64Bytes(text));
      return ok();
    }
    return fail(127);
  };

  readonly writeFile = async (path: string, content: string) => {
    this.files.set(path, base64Bytes(content));
  };

  readonly setEnvVars = async (env: Readonly<Record<string, string>>) => {
    this.env = { ...this.env, ...env };
  };

  readonly exposePort = async (port: number, options: { readonly hostname: string }) => ({
    url: `https://${port}-sandbox.${options.hostname}`,
  });

  readonly destroy = async () => {
    this.files.clear();
    this.env = {};
  };
}

/** A namespace of fake sandboxes, by object name. */
export function fakeSandboxNamespace(): SandboxNamespaceLike & {
  readonly objects: Map<string, FakeSandbox>;
} {
  const objects = new Map<string, FakeSandbox>();
  return {
    objects,
    idFromName: (name: string) => name,
    get: (id: unknown) => {
      const name = String(id);
      const existing = objects.get(name);
      if (existing !== undefined) return existing;
      const created = new FakeSandbox();
      objects.set(name, created);
      return created;
    },
  };
}

/** An R2 bucket in memory. */
export function fakeBucket(): SnapshotBucketLike & { readonly keys: () => string[] } {
  const objects = new Map<string, { bytes: Uint8Array; meta: Record<string, string> }>();
  return {
    keys: () => [...objects.keys()],
    put: async (key, value, options) => {
      objects.set(key, { bytes: value.slice(), meta: { ...options?.customMetadata } });
    },
    get: async (key) => {
      const object = objects.get(key);
      return object === undefined
        ? null
        : { arrayBuffer: async () => object.bytes.slice().buffer, customMetadata: object.meta };
    },
  };
}
