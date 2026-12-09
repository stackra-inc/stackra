/**
 * Stackra file contract:
 * Purpose: the "arabic" demo of the web SettingsPage: the same project settings page in Arabic, right to left,
 *          whatever the page's locale: the side menu at the right, the danger zone last, the bar at the start of the
 *          current entry on the right, the close button and History at the left, and the page's own words (the menu's
 *          name, the picker, "Changes wait for Save", the leave question) from the `ui` catalogue in Arabic.
 * Boundary: a demo with no props: the shared board in `board/` inside an Arabic catalogue and a right-to-left block.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (right-to-left); ADR 0403
 *          (Arabic); STA-3855.
 */
import { Bidi } from "@stackra/ui/react";

import { ShowcaseI18n } from "#src/components/showcase-i18n/showcase-i18n";
import { ProjectSettingsBoard } from "#src/demos/free/settings-page/board/project-settings-board";

/** SettingsPage: a project's settings, in Arabic. */
export default function Arabic() {
  return (
    // The words in Arabic, and a right-to-left block that gives React Aria an Arabic locale for its keys.
    <ShowcaseI18n locale="ar">
      <Bidi isBlock dir="rtl" lang="ar">
        <ProjectSettingsBoard />
      </Bidi>
    </ShowcaseI18n>
  );
}
