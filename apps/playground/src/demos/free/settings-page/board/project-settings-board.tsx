/**
 * Stackra file contract:
 * Purpose: `ProjectSettingsBoard`, the project settings page both SettingsPage demos draw: a fictional project's
 *          eleven settings areas (General, Mode and rules, App configuration, Connections, Custom domains, Email,
 *          Payments, AI in your app, Preview shares, Gallery listing, and the danger zone) in four groups, with a
 *          project switcher and a settings search above the menu, a breadcrumb, a History action, a close button, the
 *          footer note "Shared with the project's members.", and a General form whose name field makes the page dirty
 *          so the save bar and the leave question can be tried.
 * Boundary: shared by `../project-settings.tsx` (English) and `../arabic.tsx` (Arabic, right to left); it sits in a
 *           subfolder so the demo glob (`demos/free/<slug>/<id>.tsx`) does not take it for an example. @stackra/ui and
 *           local state only; every word comes from the `settings_page` catalogue in the language of the provider
 *           around it. The project and its names are fictional. Sections are `#<id>` deep links (hash routing).
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3855 (owner ruling 2026-12-09: project settings as a full page).
 */
import {
  Breadcrumbs,
  Button,
  Card,
  SearchField,
  Select,
  SettingsPage,
  Text,
  TextField,
  filterSettingsGroups,
  useCatalogueText,
} from "@stackra/ui/react";
import type { SettingsPageGroup } from "@stackra/ui/contracts";
import { useState, type ReactElement } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { SETTINGS_PAGE_KEYS } from "#src/demos/free/settings-page/settings-page-keys.constant";

/** The demo's keys. */
const K = SETTINGS_PAGE_KEYS.settings_page;

/** How long the fake save takes, so the busy state can be seen. */
const DELAY = 800;

/** The section ids, in menu order, with the key of each one's name; the danger zone's two come last. */
const SECTIONS = {
  project: [
    ["general", K.general, "sliders-horizontal"],
    ["mode-and-rules", K.mode_rules, "list-ordered"],
    ["app-configuration", K.app_configuration, "code"],
  ],
  delivery: [
    ["connections", K.connections, "link-2"],
    ["custom-domains", K.custom_domains, "link"],
    ["email", K.email, "message-circle"],
    ["payments", K.payments, "chart-column"],
  ],
  sharing: [
    ["ai", K.ai, "sparkles"],
    ["preview-shares", K.preview_shares, "share-2"],
    ["gallery-listing", K.gallery_listing, "images"],
  ],
  danger: [
    ["archive", K.archive, "file-archive"],
    ["delete", K.delete, "trash"],
  ],
} as const;

/** A project settings page with every area of a project, its switcher, search, header and save bar. */
export function ProjectSettingsBoard(): ReactElement {
  const t = useCatalogueText(MESSAGES.en);
  const [sectionId, setSectionId] = useState("general");
  const [query, setQuery] = useState("");
  const [project, setProject] = useState<string | null>("harbour");
  const [saved, setSaved] = useState(() => t(K.project_harbour));
  const [name, setName] = useState(saved);
  const [isOpen, setIsOpen] = useState(true);

  if (!isOpen)
    return (
      <Card className="items-start gap-3 p-4">
        <Text>{t(K.closed)}</Text>
        <Button variant="outline" size="sm" onPress={() => setIsOpen(true)}>
          {t(K.reopen)}
        </Button>
      </Card>
    );

  const group = (id: keyof typeof SECTIONS, label: string, tone?: "danger"): SettingsPageGroup => ({
    id,
    label,
    ...(tone === undefined ? {} : { tone }),
    sections: SECTIONS[id].map(([sectionKey, labelKey, icon]) => ({
      id: sectionKey,
      label: t(labelKey),
      icon,
    })),
  });
  const groups = [
    group("project", t(K.group_project)),
    group("delivery", t(K.group_delivery)),
    group("sharing", t(K.group_sharing)),
    group("danger", t(K.group_danger), "danger"),
  ];
  const shown = filterSettingsGroups(groups, query);
  const section = groups.flatMap((each) => each.sections).find((each) => each.id === sectionId);
  const sectionName = section?.label ?? t(K.general);
  const isDanger = sectionId === "archive" || sectionId === "delete";

  return (
    <SettingsPage
      groups={shown}
      sectionId={sectionId}
      onSectionChange={setSectionId}
      title={sectionName}
      description={
        sectionId === "general"
          ? t(K.general_description)
          : t(K.section_description, { section: sectionName })
      }
      breadcrumbs={
        <Breadcrumbs
          items={[
            { id: "projects", label: t(K.projects), onPress: () => {} },
            { id: "project", label: saved, onPress: () => {} },
            { id: "settings", label: t(K.settings), onPress: () => {} },
            { id: "section", label: sectionName },
          ]}
        />
      }
      actions={
        <Button variant="ghost" size="sm" startIcon="rotate-ccw">
          {t(K.history)}
        </Button>
      }
      onClose={() => setIsOpen(false)}
      switcher={
        <Select
          label={t(K.project_switcher)}
          items={[
            { id: "harbour", label: t(K.project_harbour) },
            { id: "lumen", label: t(K.project_lumen) },
          ]}
          value={project}
          onChange={setProject}
        />
      }
      search={<SearchField label={t(K.search)} value={query} onChange={setQuery} />}
      footerNote={t(K.footer)}
      isDirty={name !== saved}
      onDiscard={() => setName(saved)}
      onSave={() =>
        new Promise<void>((resolve) => {
          setTimeout(() => {
            setSaved(name);
            resolve();
          }, DELAY);
        })
      }
    >
      {shown.length === 0 ? <Text tone="muted">{t(K.no_match)}</Text> : null}
      {sectionId === "general" ? (
        <Card className="gap-4 p-4">
          <TextField label={t(K.project_name)} value={name} onChange={setName} />
        </Card>
      ) : (
        <Card className="gap-3 p-4">
          {isDanger ? <Text tone="danger">{t(K.danger_note)}</Text> : null}
          <Text tone="muted">{t(K.placeholder, { section: sectionName })}</Text>
        </Card>
      )}
    </SettingsPage>
  );
}
