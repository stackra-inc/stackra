/**
 * Stackra file contract:
 * Purpose: `ComposeStackRender`, what `composeStackRenderOf` answers for one stack in one environment (STA-3856 gap
 *          G1): the Compose document, the host it runs on and the folder it lives in there, the vault folder and the
 *          secret names it reads, the services and their images, the outputs copied into the vault, the tunnel route, the health wait and how many good
 *          revisions stay.
 * Boundary: type only; names, paths and images, never a secret value. `ComposeStackPlan` adds the rendered text and
 *           its revision.
 * Runtime: isomorphic
 * Governing contract: ADR 0173; STA-3856.
 */
import type { ComposeIngressRule } from "#core/types/compose-ingress-rule.type";
import type { ComposeStackDocument } from "#core/types/compose-stack-document.type";

/** One stack in one environment, rendered. */
export type ComposeStackRender = {
  /** The stack's key in `targets.compose.stacks`. */
  readonly stack: string;
  /** The runway environment. */
  readonly environment: string;
  /** The Compose project name (`stackra-<stack>-<environment>`). */
  readonly project: string;
  /** The SSH host the stack runs on. */
  readonly host: {
    /** The host's key in `targets.compose.hosts`. */
    readonly key: string;
    /** The SSH alias the deploying machine resolves. */
    readonly ssh: string;
    /** Whether the host's commands run through `sudo -n`. */
    readonly sudo: boolean;
  };
  /** The stack's folder on the host (`<dir>/<project>`). */
  readonly folder: string;
  /** The vault folder the names are read from, `<project>/<environment>:<path>`. */
  readonly vaultPath: string;
  /** Every vault secret name the stack reads, sorted, each once. */
  readonly secrets: readonly string[];
  /** The services and their pinned images, in the runway's order. */
  readonly services: readonly { readonly name: string; readonly image: string }[];
  /** The Compose document. */
  readonly document: ComposeStackDocument;
  /** The values services write once they run, each copied into the vault under `name` (never printed). */
  readonly outputs: readonly {
    /** The vault name the value is written under (`STACKRA_ZITADEL_BOOTSTRAP_TOKEN`). */
    readonly name: string;
    /** The service whose container holds the file. */
    readonly service: string;
    /** The file's absolute path inside the container. */
    readonly file: string;
  }[];
  /** The tunnel route, when the stack declares one. */
  readonly ingress?: ComposeIngressRule;
  /** How long the health wait may take, in seconds. */
  readonly healthTimeoutSeconds: number;
  /** How many good revisions stay on the host. */
  readonly keep: number;
};
