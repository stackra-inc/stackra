/**
 * Stackra file contract:
 * Purpose: the "unsaved" demo of the drawers addressed by the URL: a note editor that marks its drawer as holding
 *          edits, so Close, Cancel, Escape and ⌘[ ask inside the drawer ("Discard unsaved changes?") before they drop
 *          the edit; Save closes it without asking.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); STA-3051 (unsaved edits ask
 *          inside the drawer); WCAG 2.2 SC 3.3.4.
 */
import {
  Button,
  OverlayDrawer,
  ResourceDrawer,
  Text,
  TextField,
  useCatalogueText,
  useDrawerLayer,
} from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ROUTE_DRAWER_KEYS } from "#src/demos/free/route-drawer/route-drawer-keys.constant";

/** The demo's keys. */
const K = ROUTE_DRAWER_KEYS.route_drawer;

/** The note editor: an edited note marks the drawer as holding unsaved edits. */
function NoteEditor() {
  const t = useCatalogueText(MESSAGES.en);
  const layer = useDrawerLayer();
  const [note, setNote] = useState("");
  return (
    <ResourceDrawer
      title={t(K.note_title)}
      primary={{ label: t(K.save), onPress: layer.forceClose }}
    >
      <div className="grid gap-3">
        <Text tone="muted">{t(K.note_body)}</Text>
        <TextField
          label={t(K.note_label)}
          value={note}
          onChange={(value) => {
            setNote(value);
            layer.setDirty(value !== "");
          }}
        />
      </div>
    </ResourceDrawer>
  );
}

/** The Route drawer demo: unsaved. */
export default function Unsaved() {
  const t = useCatalogueText(MESSAGES.en);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setIsOpen(true)}>
        {t(K.open_note)}
      </Button>
      <OverlayDrawer isOpen={isOpen} onOpenChange={setIsOpen} kind="playground-note" isForm>
        <NoteEditor />
      </OverlayDrawer>
    </>
  );
}
