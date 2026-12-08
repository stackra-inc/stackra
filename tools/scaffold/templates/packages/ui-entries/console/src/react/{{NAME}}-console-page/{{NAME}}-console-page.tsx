/**
 * Stackra file contract:
 * Purpose: `{{PASCAL}}ConsolePage`, the example page the `./console` entry adds: a title and a line, in the design
 *          system's language (the console line's provider gives it; Arabic reads right to left). Replace it with the
 *          product's screens.
 * Boundary: renders only, with free `@stackra/ui` components (ADR 0469); its words come from
 *           `{{CONSTANT}}_MESSAGES`.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 2); ADR 0268 (R15); ADR 0469.
 */
import { Heading, Stack, Text, useDesignSystem } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { {{CAMEL}}MessagesFor } from "#core/functions/{{NAME}}-messages-for.function";

/** The example console page. */
export function {{PASCAL}}ConsolePage(): ReactElement {
  const messages = {{CAMEL}}MessagesFor(useDesignSystem().locale);
  return (
    <Stack gap="md">
      <Heading level={1}>{messages.title}</Heading>
      <Text>{messages.consoleBody}</Text>
    </Stack>
  );
}
