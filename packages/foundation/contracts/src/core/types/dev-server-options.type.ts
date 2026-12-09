/**
 * Stackra file contract:
 * Purpose: `DevServerOptions`, the Vite `server` block of a member's dev server (port, host, strict port, open, the
 *          HMR port and, for https, the TLS key pair), structurally a Vite `ServerOptions`. `@stackra/runway`'s
 *          `devServer(member)` builds it and `@stackra/vite-plugin`'s `viteConfig` takes it.
 * Boundary: type only; declared here so neither package needs the other, nor Vite, to name it. The key pair is a
 *           Node `Buffer`; the type erases at build time.
 * Moved: from `@stackra/runway/node` (STA-3931), which still re-exports it, so @stackra/vite-plugin depends on this
 *        package alone and not on runway and its tree.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1), ADR 0295 (decision 5), ADR 0003 (tooling never installs a runtime).
 */

/** A Vite dev server block. */
export type DevServerOptions = {
  /** The member's dev port, lane offset applied. */
  readonly port: number;
  /** The member's dev host. */
  readonly host: string;
  /** Always true: a taken port fails instead of drifting from the facts every other tool reads. */
  readonly strictPort: true;
  /** Whether `stackra dev` opens a browser. */
  readonly open: boolean;
  /** HMR on the port after the dev port. */
  readonly hmr: { readonly port: number };
  /** The TLS key pair `stackra dev` made, present when the member serves https in dev. */
  readonly https?: { readonly cert: Buffer; readonly key: Buffer };
};
