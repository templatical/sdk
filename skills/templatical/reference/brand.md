# Composing with project context

**Consulted by:** [build.md](build.md), and [edit.md](edit.md) when restyling
**Related:** [rules.md](rules.md), which constrains what these values may be
applied to

Layer the user's own context **on top of** these rules — brand guidelines, a
house system prompt, tone of voice, preferred fonts/palette, a mandatory
footer or links. When brand settings are provided, use them for colors, fonts,
and copy voice instead of generic defaults. This skill defines the _format_; the
user's context defines the _taste_.

## Design defaults (when the brief is thin)

- 600px width, generous side padding (~24px), clear hierarchy (one lead
  title, supporting paragraphs).
- One primary call-to-action button with a high-contrast background.
- Readable body text (14–16px), sufficient contrast, alt text on every image.
- A footer section (divider + social/menu) for anything campaign-like. The
  unsubscribe line comes from the layout shell (`init({ layout })`).
