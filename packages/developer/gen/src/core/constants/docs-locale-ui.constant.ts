/**
 * Stackra file contract:
 * Purpose: `DOCS_LOCALE_UI`, what a generated docs site needs per language beyond its pages: the Fumadocs interface
 *          strings (search, table of contents, previous and next, the language and theme switches, the sidebar, copy
 *          buttons, the image viewer and the type table), the labels of the tab and group gen adds (the API
 *          reference), and the web font, by base language code.
 * Boundary: data only. A language not listed keeps Fumadocs's English strings and the site's default font. The
 *           interface strings are keyed as fumadocs-ui looks them up: @fuma-translate's `text(note)` and
 *           `text(note)(aria-label)` keys, the list in fumadocs-ui's `dist/.translations/keys.js` (16.17.9). A key
 *           Fumadocs does not ask for is never shown, so a Fumadocs upgrade that renames keys must update this list;
 *           the gen unit test refuses a key that is not in its copy of that list and a key left untranslated, and the
 *           docs e2e suite checks Arabic labels on Arabic pages (STA-3395). Arabic strings follow the family glossary
 *           and voice guide: Modern Standard Arabic, imperative verbs on buttons, Western digits, product names
 *           (GitHub, Markdown) in Latin script.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (Fumadocs docs sites); brand family/i18n/ar-voice.md (§5 numerals, §7 RTL); STA-3395.
 */
import type { DocsLocaleUi } from "#core/types/docs-locale-ui.type";

/** Per base language code: Fumadocs strings, gen's own labels, and the font. */
export const DOCS_LOCALE_UI: Readonly<Record<string, DocsLocaleUi>> = {
  ar: {
    // In the order of fumadocs-ui's keys.js. Left out on purpose: "Layout Tab(layout tab trigger)" (no layout tabs on
    // these sites) and "displayName" (the switch shows each locale's own label from the DocsConfig).
    translations: {
      "Ask AI(AI chat button)": "اسأل الذكاء الاصطناعي",
      "Back to Home(404 page)": "العودة إلى الصفحة الرئيسية",
      "Choose a language(language switcher)": "اختر اللغة",
      // Fumadocs's own name for the switch; root.tsx replaces it with "<language> — اختر اللغة" (WCAG 2.5.3).
      "Choose a language(language switcher)(aria-label)": "اختر اللغة",
      "Close Banner(banner)(aria-label)": "أغلق الإعلان",
      "Close Search(search dialog)(aria-label)": "أغلق البحث",
      "Close Sidebar(aria-label)": "أغلق الشريط الجانبي",
      "Close Sidebar(sidebar)(aria-label)": "أغلق الشريط الجانبي",
      "Close(image zoom)(aria-label)": "أغلق",
      "Collapse Sidebar(sidebar)(aria-label)": "اطوِ الشريط الجانبي",
      "Copied Anchor Link(heading anchor)(aria-label)": "نُسخ رابط العنوان",
      "Copied Link(accordion)(aria-label)": "نُسخ الرابط",
      "Copied Markdown(page actions)": "نُسخ Markdown",
      "Copied Text(code block)(aria-label)": "نُسخ النص",
      "Copy Anchor Link(heading anchor)(aria-label)": "انسخ رابط العنوان",
      "Copy Link(accordion)(aria-label)": "انسخ الرابط",
      "Copy Markdown(page actions)": "انسخ Markdown",
      "Copy Text(code block)(aria-label)": "انسخ النص",
      "Dark(theme switcher)(aria-label)": "داكن",
      "Default(type table)": "القيمة الافتراضية",
      "Edit on GitHub(edit page)": "حرّر الصفحة على GitHub",
      "Hide Sidebar(sidebar)": "أخفِ الشريط الجانبي",
      "Image Viewer(image zoom)(aria-label)": "عارض الصور",
      "Last updated on(page footer)": "آخر تحديث",
      "Light(theme switcher)(aria-label)": "فاتح",
      "Next Image(image zoom)(aria-label)": "الصورة التالية",
      "Next Page(pagination)": "التالي",
      "No Headings(table of contents)": "لا عناوين",
      "No results found(search dialog)": "لا نتائج",
      "On this page(table of contents)": "في هذه الصفحة",
      "Open Search(search trigger)(aria-label)": "افتح البحث",
      "Open Sidebar(sidebar)(aria-label)": "افتح الشريط الجانبي",
      "Open in ChatGPT(page actions)": "افتح في ChatGPT",
      "Open in Claude(page actions)": "افتح في Claude",
      "Open in Cursor(page actions)": "افتح في Cursor",
      "Open in GitHub(page actions)": "افتح في GitHub",
      "Open in Scira AI(page actions)": "افتح في Scira AI",
      "Open(page actions)": "افتح",
      "Page Not Found(404 page)": "الصفحة غير موجودة",
      "Parameters(type table)": "المعاملات",
      "Previous Image(image zoom)(aria-label)": "الصورة السابقة",
      "Previous Page(pagination)": "السابق",
      "Prop(type table)": "الخاصية",
      // The prompt a page action sends to an assistant; {url} is the page's address, kept as Fumadocs fills it in.
      "Read {url}, I want to ask questions about it.(page actions)":
        "اقرأ {url}، أريد أن أسأل عنه.",
      "Returns(type table)": "القيمة المُرجَعة",
      "Search failed(search dialog)": "تعذّر البحث",
      // Shown with the earlier results still listed; {query} is the query those results are for.
      "Search failed, showing results for {query}(search dialog)":
        "تعذّر البحث، وهذه نتائج البحث عن {query}",
      "Search(search dialog)": "ابحث",
      "Search(search trigger)": "ابحث",
      "Show Sidebar(sidebar)": "أظهر الشريط الجانبي",
      "System(theme switcher)(aria-label)": "حسب النظام",
      "Table of Contents(inline table of contents)": "المحتويات",
      "The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.(404 page)":
        "ربما حُذفت الصفحة التي تبحث عنها أو تغيّر اسمها، أو أنها غير متاحة مؤقتًا.",
      "Toggle Menu(mobile menu)(aria-label)": "القائمة",
      "Toggle Theme(theme switcher)(aria-label)": "غيّر المظهر",
      "Type(type table)": "النوع",
      "View as Markdown(page actions)": "اعرض بصيغة Markdown",
    },
    labels: { "API reference": "مرجع الواجهة البرمجية", Services: "الخدمات" },
    font: {
      family: "IBM Plex Sans Arabic",
      href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap",
    },
  },
};
