/**
 * Stackra file contract:
 * Purpose: `AssistantSettings`, the whole assistant switch of one workspace: the workspace level, then each screen, then each field on it.
 * Boundary: a type only; a dashboard edits it and the host passes it to `AssistantProvider`; `resolveAssistantEnabled` reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantSetting } from "#react/assistant/assistant-setting.type";

/** The workspace's assistant switch, by screen and field. */
export interface AssistantSettings extends AssistantSetting {
  /** Per screen key, with that screen's fields by name. */
  readonly screens?:
    | Readonly<
        Record<
          string,
          AssistantSetting & {
            readonly fields?: Readonly<Record<string, AssistantSetting>> | undefined;
          }
        >
      >
    | undefined;
}
