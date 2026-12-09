---
"@templatical/editor": patch
---

Editor buttons no longer submit a surrounding form. With `shadowDom: false` inside a host `<form>`, clicking chrome such as a block's Duplicate, Delete or drag handle, the spacing controls or the comment actions submitted that form, because those `<button>`s had no `type` and defaulted to `submit`. Every editor button now declares `type="button"`. The default shadow DOM mount was not affected.
