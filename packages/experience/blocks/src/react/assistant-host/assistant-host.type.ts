/**
 * Stackra file contract:
 * Purpose: `AssistantHost`, what the page around the assistant does for it: open a route, open a record by its handle,
 *          run a page action or an action with a form's values, open an artifact or a dashboard widget, and start a
 *          guide. Every member is optional: a block whose verb the host does not handle shows no control for it.
 * Boundary: a type only. The assistant never navigates, writes or opens anything itself; it hands the verb to the host,
 *           which runs it under the person's own permissions (ADR 0021, ADR 0110 decision 3). A record handle is the
 *           server's `r<n>` alias, never a database id.
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 32 and the approved plan's public API sketch); ADR 0110 (decision 3).
 */
import type { Json } from "@stackra/contracts";

/** What the host does for the assistant. */
export interface AssistantHost {
  /**
   * Opens a path on the app's own origin (`/orders/1042`), or an `https:` URL whose origin is in `allowedOrigins`. The
   * widget refuses every other target a model names (`javascript:`, `data:`, `//host`, `/\host`, a route key) before
   * it reaches this verb, and shows the destination's host name beside an external link.
   */
  readonly navigate?: ((href: string) => void) | undefined;
  /** The `https:` origins `navigate` may open (`https://help.example.com`); none allows no external link. */
  readonly allowedOrigins?: readonly string[] | undefined;
  /** Opens the record a handle (`r1`) names; a target that is not a handle never reaches it. */
  readonly openRecord?: ((handle: string) => void) | undefined;
  /** Runs an action the page offers, by its key; only a key in `pageActions` reaches it. */
  readonly runPageAction?: ((key: string) => void) | undefined;
  /** The page action keys the page offers now; an `answer.actions` page action naming another key draws no button. */
  readonly pageActions?: readonly string[] | undefined;
  /**
   * Runs an action with a form's values (`answer.form`), through the host's own client. The button's label is the
   * model's, so the host must apply the action's own approval floor (a write waits for a person, ADR 0021) and never
   * treat the press as consent to a write.
   */
  readonly runAction?: ((key: string, input: Readonly<Record<string, Json>>) => void) | undefined;
  /**
   * Opens a file kept in the product's storage by its key, from a `store:<key>` file link (the server's `FileStore`
   * key). The key comes from a model, so the host must mint the link through `FileStore.url` with the signed-in
   * person and scope, which answers nothing for another person's file, and never open a key directly; without this
   * verb a stored file shows its name only.
   */
  readonly openFile?: ((key: string) => void) | undefined;
  /** Opens an artifact by its id. */
  readonly openArtifact?: ((artifactId: string) => void) | undefined;
  /** Opens a dashboard widget by its key, with the answer's filters. */
  readonly openWidget?:
    | ((widgetKey: string, filters?: Readonly<Record<string, Json>>) => void)
    | undefined;
  /** Starts the guide at an anchor of the page. */
  readonly startGuide?: ((anchor: string) => void) | undefined;
}
