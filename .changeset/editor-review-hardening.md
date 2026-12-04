---
"@templatical/editor": patch
---

Fix `@templatical/editor` defects found in a full review of the package.

Breaking changes:

- `init()` on a container that already has a shadow root the host attached now throws `[Templatical] Container shadow root is not owned by the editor.` instead of clearing that root. Mount the editor into an element that has no shadow root, such as a child of that host. A second `init()` on a container the editor itself mounted still reuses its shadow root, including after a Vite HMR reload or with a second copy of the SDK on the page.

Fixes:

- Re-initialising a container with `shadowDom: false` after a shadow-DOM mount shows the new editor instead of leaving it hidden behind the old shadow root.
- A throwing `onChange` callback no longer stops autosave.
- The editor instance's render methods exist before the first mount, and `setMergeTags` reaches later `setContent`, `create` and `insertBlock` calls.
- The MJML attached to a test email is rendered in the language being edited.
- The first Backspace or Delete next to a merge-tag or logic-tag chip selects it, and the second deletes it.
- The HTML sanitizer uses its own DOMPurify instance, so a host's global DOMPurify configuration no longer strips editor markup, and SVG `<style>` elements are removed from custom block icons.
- A failed custom block render leaves a fixed comment that no longer includes the block's type name.
- The AI rewrite preview falls back to plain text when the page's Trusted Types policy blocks the HTML parser, and a rewrite no longer replaces a paragraph that changed while it ran.
- A class-based templates provider keeps its methods and `this` under collaboration.
- Toolbar results that arrive late (an image measurement, a hero measurement, a display-condition picker, a custom block's data-source fetch) are dropped when the language, section, block or template changed in the meantime, including a reload of the same template.
- A frozen templates provider (`Object.freeze({ load, create, save })`) works with collaboration instead of throwing on the first load.
- Display-condition groups named like `Object.prototype` members (`constructor`) render as groups.
- Custom-block number, image and select fields are labelled for screen readers.
- Retranslation confirmations cancel when the set of fields changed while the dialog was open.
- Focused controls have a visible outline in forced-colors (high-contrast) mode.
