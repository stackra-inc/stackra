/**
 * Stackra file contract:
 * Purpose: `ClusterRender`, the files `DatabaseCluster.render` writes for a cluster: the Pigsty inventory, the OpenTofu
 *          inputs and any other file, each with its repository path.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 2.
 */
/** The rendered files of one cluster; never a secret value. */
export interface ClusterRender {
  /** The Pigsty inventory (`pigsty/<key>.yml`) as YAML text. */
  readonly inventory: string;
  /** The OpenTofu inputs (`data-<key>.auto.tfvars.json`) as JSON text. */
  readonly tfvars: string;
  /** Every file to write, the two above included. */
  readonly files: readonly { readonly path: string; readonly contents: string }[];
}
