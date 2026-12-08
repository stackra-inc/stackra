/**
 * Stackra file contract:
 * Purpose: `{{PASCAL}}Screen`, the example screen the `./native` entry adds: a title and a line in the design
 *          system's language (the mobile template's provider gives it; Arabic reads right to left). Replace it with
 *          the product's screens.
 * Boundary: renders only, with free `@stackra/ui` native components (ADR 0469); its words come from
 *           `{{CONSTANT}}_MESSAGES`.
 * Runtime: react-native
 * Governing contract: ADR 0436 (decision 2); ADR 0439; ADR 0268 (R15); ADR 0469.
 */
import { Heading, Screen, Stack, Text, useDesignSystem } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { {{CAMEL}}MessagesFor } from "#core/functions/{{NAME}}-messages-for.function";

/** The example screen. */
export function {{PASCAL}}Screen(): ReactElement {
  const messages = {{CAMEL}}MessagesFor(useDesignSystem().locale);
  return (
    <Screen isScrollable>
      <Stack gap="md">
        <Heading level={1}>{messages.title}</Heading>
        <Text>{messages.nativeBody}</Text>
      </Stack>
    </Screen>
  );
}
