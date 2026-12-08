/**
 * Stackra file contract:
 * Purpose: the "preview" demo of the drawers addressed by the URL: an email editor whose live preview fills the screen
 *          beside the drawer with no scrim over it, and follows the subject as it is typed. Below 1024 px the drawer
 *          shows alone.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); STA-3051 (a preview beside the
 *          drawer, with no scrim).
 */
import {
  Button,
  Heading,
  OverlayDrawer,
  ResourceDrawer,
  Text,
  TextField,
  useCatalogueText,
} from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ROUTE_DRAWER_KEYS } from "#src/demos/free/route-drawer/route-drawer-keys.constant";

/** The demo's keys. */
const K = ROUTE_DRAWER_KEYS.route_drawer;

/** The Route drawer demo: preview. */
export default function Preview() {
  const t = useCatalogueText(MESSAGES.en);
  const [isOpen, setIsOpen] = useState(false);
  const [subject, setSubject] = useState(() => t(K.subject_default));
  return (
    <>
      <Button variant="secondary" onPress={() => setIsOpen(true)}>
        {t(K.open_email)}
      </Button>
      <OverlayDrawer
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        kind="playground-email"
        isForm
        previewLabel={t(K.preview_label)}
        preview={
          <div className="grid content-start gap-2 p-6">
            <Text type="small" tone="muted">
              {t(K.preview_from)}
            </Text>
            <Heading level={3}>{subject}</Heading>
          </div>
        }
      >
        <ResourceDrawer
          title={t(K.email_title)}
          primary={{ label: t(K.save), onPress: () => setIsOpen(false) }}
        >
          <TextField label={t(K.subject_label)} value={subject} onChange={setSubject} />
        </ResourceDrawer>
      </OverlayDrawer>
    </>
  );
}
