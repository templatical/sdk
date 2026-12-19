---
"@templatical/renderer": patch
---

Columns of multi-column sections stay side by side on desktop in clients that read `<style>` but skip media queries, such as Outlook on the web (#1572). The rule lifting the inline column width cap now applies only below 480px.
