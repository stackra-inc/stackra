/**
 * Stackra file contract:
 * Purpose: the "edit" demo of the web RecordPager: an edit drawer whose footer makes "Save and next" the primary
 *          action while the list has a next record, and whose pager asks before dropping unsaved edits.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           The ConfirmationProvider an app mounts at its root is mounted here, so the question opens in the preview.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import {
  Button,
  ConfirmationProvider,
  Drawer,
  RecordPager,
  RecordSaveActions,
  TextField,
  useCatalogueText,
  usePublishListOrder,
} from "@stackra/ui/react";
import { useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { RECORD_PAGER_KEYS } from "#src/demos/free/record-pager/record-pager-keys.constant";

/** The demo's keys. */
const K = RECORD_PAGER_KEYS.record_pager.edit;

/** The contacts the list shows, with their notes; sample data. */
const CONTACTS = [
  { id: "c-1", name: "Lina Haddad", note: "Prefers email." },
  { id: "c-2", name: "Omar Farouk", note: "Call after 4 pm." },
  { id: "c-3", name: "Sara Ahmed", note: "Invoices go to finance." },
  { id: "c-4", name: "Yusuf Kaya", note: "" },
];

/** The ids in the order the list shows them. */
const IDS = CONTACTS.map((contact) => contact.id);

/** RecordPager: save and move on through an edit drawer. */
export default function Edit() {
  const t = useCatalogueText(MESSAGES.en);
  usePublishListOrder("demo-contacts", IDS);
  const [notes, setNotes] = useState(() =>
    Object.fromEntries(CONTACTS.map((contact) => [contact.id, contact.note])),
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const show = (id: string) => {
    setOpenId(id);
    setDraft(notes[id] ?? "");
  };
  const contact = CONTACTS.find((one) => one.id === openId);
  const isDirty = openId !== null && draft !== (notes[openId] ?? "");
  const save = async () => {
    // A real form sends the edit to the server here.
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    if (openId !== null) setNotes((all) => ({ ...all, [openId]: draft }));
  };
  return (
    <ConfirmationProvider>
      <ul aria-label={t(K.list)} className="grid gap-1">
        {CONTACTS.map((one) => (
          <li key={one.id}>
            <Button variant="ghost" onPress={() => show(one.id)}>
              {one.name}
            </Button>
          </li>
        ))}
      </ul>
      <Drawer
        isOpen={contact !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpenId(null);
        }}
      >
        <Drawer.Header>
          <Drawer.Title>{contact?.name}</Drawer.Title>
          <RecordPager list="demo-contacts" recordId={openId} onMove={show} isDirty={isDirty} />
          <Drawer.Close label={t(K.close)} />
        </Drawer.Header>
        <Drawer.Body>
          <TextField label={t(K.note)} value={draft} onChange={setDraft} />
        </Drawer.Body>
        <Drawer.Footer>
          <RecordSaveActions
            list="demo-contacts"
            recordId={openId}
            onMove={show}
            onSave={save}
            isDisabled={!isDirty}
          />
        </Drawer.Footer>
      </Drawer>
    </ConfirmationProvider>
  );
}
