/**
 * Stackra file contract:
 * Purpose: `{{PASCAL}}LandingSection`, the example home page section the `./landing` entry adds: a title and a line,
 *          in the design system's language (the landing line's provider gives it; Arabic reads right to left), under
 *          the anchor `#{{NAME}}` its header link points at. Replace it with the product's sections.
 * Boundary: renders only, with free `@stackra/ui` components (ADR 0469; a landing page is public); its words come from
 *           `{{CONSTANT}}_MESSAGES`.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 2); ADR 0440 (decision 4); ADR 0268 (R15); ADR 0469.
 */
import { Heading, Stack, Text, useDesignSystem } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { {{CAMEL}}MessagesFor } from "#core/functions/{{NAME}}-messages-for.function";

/** The example landing section. */
export function {{PASCAL}}LandingSection(): ReactElement {
  const messages = {{CAMEL}}MessagesFor(useDesignSystem().locale);
  return (
    <div id="{{NAME}}">
      <Stack gap="md" align="center">
        <Heading level={2}>{messages.title}</Heading>
        <Text>{messages.landingBody}</Text>
      </Stack>
    </div>
  );
}
