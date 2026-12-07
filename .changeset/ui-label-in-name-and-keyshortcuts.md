---
"@stackra/ui": patch
---

Avatars, picker options and buttons now pass WCAG 2.5.3 (Label in Name) checks and announce their keys
(STA-3480). The web `Avatar` paints its initials as CSS generated content from `data-initials` (marked
`data-slot="avatar-initials"`), so an avatar inside a named control, such as an account menu trigger named
"Account menu for Casey Member", no longer leaves "CM" as visible DOM text outside the control's name; the sidebar
rail's monogram does the same. An option with a description in `Select`, `ComboBox`, `Autocomplete`, `EntityPicker`
and `Listbox` is now named by its label and description together, so axe's `label-content-name-mismatch` rule passes
it; before, a React Aria label slot named it by the label alone. The web `Button` now forwards an
`aria-keyshortcuts` the caller passes, on a button and on a link, so a key the app binds itself (a global Ctrl+K /
⌘K search drawn with a `ShortcutHint` child) is announced; before, React Aria dropped it and the shortcut ref stripped
it. A `shortcut` or `action` binding still announces its own keys and wins over it. A test that read an avatar's
initials from `textContent` reads `data-initials` instead.
