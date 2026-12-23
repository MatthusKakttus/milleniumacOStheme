# Notes for agents

## Performance

Millennium turns each class name in the CSS into `:is(.Name, .hash, …)`. Chromium can't index those, so every rule was tried on every element and scrolling stuttered. `js/selectors.js` rewrites them as plain selectors in the main window.

- Write CSS as usual, with readable class names. The rewrite is automatic.
- It only handles lists of plain classes and types. Avoid ending selectors in `*`, and avoid `:has()` on containers that scroll.
- On web pages, never start `:has()` from a bare type such as `div:has(…)`, or follow it with a pseudo-element: every change to the page then rechecks every element, and opening a Store menu took 2 seconds. Set a mark in `js/web-marks.js` instead.
- `backdrop-filter` is costly: use it only on small or visible elements. Large ones behind the sidebar need `html[data-tahoe-artwork]`. Never stack them: blur over Steam's own full-page blur halved the frame rate.
- The main window uses copies of the stylesheets, so reload Steam's UI to see CSS edits.
- In JS, write `obj['Browser']`, not `obj.Browser`, when the name is also a Steam class. Millennium rewrites those too.
