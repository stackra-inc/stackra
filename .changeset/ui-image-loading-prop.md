---
"@stackra/ui": minor
---

`Image` and `Thumbnail` take a `loading` prop, `"eager"` or `"lazy"` (STA-3686). It reaches the rendered `<img>`, so
the first picture of a hero above the fold can load at once and stop holding back the page's largest paint. The
default stays `"lazy"` (or `"eager"` with `isPriority`), so existing screens do not change. Unlike `isPriority` it
does not raise the fetch priority or skip the fade-in. React Native has no lazy loading, so the native components
accept the prop and ignore it.
