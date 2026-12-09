---
"@stackra/ui": minor
---

Adds `SettingsPage`, the full-page settings frame of one scope, on web and native (STA-3855). Project settings move out of the Settings dialog into a page inside each project; the dialog keeps only You and Organisation.

- A side menu of grouped sections (icons, badges, `aria-current` on the current one, a `nav` landmark), with a `danger` group tone for the danger zone, and slots above it for a scope or project switcher and a settings search (`filterSettingsGroups` filters the groups for it).
- A content header with a breadcrumb slot, an actions slot (History) and a close button that Escape also presses; a footer note slot ("Shared with the project's members.").
- Deep-linkable sections: `routing="hash"` (the default) makes each section `#<id>` and follows the fragment, back button included; `routing="route"` follows each section's `href` through the app's `RouterProvider`.
- A sticky `SaveBar` while `isDirty` ("Changes wait for Save", Save, Discard), and one unsaved-changes question before every way out: a menu entry, the picker, the back button, close, Escape and a tab close. The `ref` hands the same question to the app's router blocker.
- Below `collapseBelow` (default `md`) the menu becomes a section picker at the top of the content; phones always use the picker. Right to left, light and dark, and the page's words in all seven languages (`ui::settings_page.*`).
