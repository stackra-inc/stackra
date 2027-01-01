/**
 * Stackra file contract:
 * Purpose: the "project-settings" demo of the web SettingsPage: a fictional project's full settings page in English,
 *          with every area in the side menu, the danger zone last, a project switcher and a settings search above it, a
 *          breadcrumb, History and close in the header, and a General form whose name makes the page dirty (Save,
 *          Discard, and the leave question before another section or Escape). Each section is a `#<id>` deep link.
 * Boundary: a demo with no props: the shared board in `board/` and the page's own words in English.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3855.
 */
import { ProjectSettingsBoard } from "#src/demos/free/settings-page/board/project-settings-board";

/** SettingsPage: a project's settings, in English. */
export default function ProjectSettings() {
  return <ProjectSettingsBoard />;
}
