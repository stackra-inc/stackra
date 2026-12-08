---
"@stackra/ui": minor
"@stackra/shortcuts": minor
---

Two new parts for record drawers and stepped flows, on web and native (STA-3747).

`RecordPager` lets a person move through a list without going back to it. A list publishes the order it shows right
now (every page, after search, filters and sort) with `usePublishListOrder(key, ids)`, or hands a table's
`onRowOrderChange` the stable `useListOrderPublisher(key)`; `<RecordPager list={key} recordId={id} onMove={show} />`
in `Drawer.Header`, which now places it at the row's end, shows "5 of 7" with previous and next buttons. On the web, K
and J do the same: the new standard bindings `record.previous` (`k`) and `record.next` (`j`) in `STANDARD_SHORTCUTS`,
so a person can remap them, and the buttons' tooltips name them. The pager follows the list as it is filtered and
sorted, hides for a record outside the view, and asks before dropping unsaved edits (`isDirty`, with the caller's
`confirmLeave` or else the nearest `ConfirmationProvider`; with neither, a dirty record does not move). The router stays
the app's: `onMove` gets the next id, and `swapPathId(pathname, from, to)` (from `.`) builds the same route for it.
`RecordSaveActions` makes "Save and next" the primary action of an edit drawer while there is a next record, with Save
beside it. `useRecordPager` and `useListOrder` give the same state for a custom layout.

`SuccessState` is the last step of a drawer or wizard: an outcome icon with its word and a heading that says what was
done, the counts (created, updated, skipped, failed) as a `KpiGroup`, each failure with its reason, what happens next
and links to the new records. When nothing failed and there is an `onFinish`, it closes itself after
`closeAfterSeconds` (10 by default, 0 keeps it open); the countdown is text beside Keep open, heard once by a screen
reader, held while the tab or app is hidden, and stopped for good by any press or key in the step.

The built-in icon registries now hold `chevron-up` on web and native. New words in the `ui` catalogue
(`ui::record_pager.*`, `ui::success_state.*`) in all seven languages.
