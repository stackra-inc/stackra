/**
 * Stackra file contract:
 * Purpose: `AssistantProviderProps`, what a host hands `AssistantProvider`: the client, the workspace's settings, the current screen and
 *          page context, the actions modules contribute, and the product's own
 *          assistant (its mark and words).
 * Boundary: an interface in its own file beside the component (ADR 0305).
 * Runtime: browser
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantActionItem, AssistantIdentity } from "@stackra/ui/contracts";
import type { ReactNode } from "react";

import type { PageContext } from "#core/schemas/page-context.schema";
import type { AssistantClient } from "#react/assistant/assistant-client.type";
import type { AssistantSettings } from "#react/assistant/assistant-settings.type";

/** The assistant provider's props. */
export interface AssistantProviderProps extends AssistantIdentity {
  /** Runs the tasks: the host's AI service client, or `createMockAssistantClient()` offline. */
  readonly client: AssistantClient;
  /** The workspace's switch by screen and field (dashboard data). Defaults to on everywhere. */
  readonly settings?: AssistantSettings | undefined;
  /** The current screen's key, for the settings and the tasks. */
  readonly screen?: string | undefined;
  /** The current screen's name, as the panel shows it ("Orders"). */
  readonly screenLabel?: string | undefined;
  /** The page the person is on (ADR 0490), sent with each task. */
  readonly page?: PageContext | undefined;
  /** Actions modules add to the text action menu; the client answers them by id. */
  readonly actions?: readonly AssistantActionItem[] | undefined;
  /** False to leave out the Ask AI panel (a host that draws its own). Defaults to true. */
  readonly hasPanel?: boolean | undefined;
  /** The app the provider wraps, which can then use the assistant's slots. */
  readonly children: ReactNode;
}
