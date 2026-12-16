---
"@templatical/editor": patch
---

The opt-in HTML block canvas preview omits tags matching the configured merge-tag syntax's `logic` pattern. The `liquid` preset also omits comment bodies. A block with no visible body content after stripping shows a compact placeholder. Blocks longer than 100,000 characters show the static placeholder without syntax matching or HTML parsing in the canvas. Base styles cap wide tables and images at the email column, and the frame shrinks when its content gets shorter. Stored content and export are unchanged.
