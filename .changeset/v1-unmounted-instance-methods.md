---
"@templatical/editor": major
---

Breaking changes:

- After `editor.unmount()`, every other instance method throws `SdkError` with `code: "unmounted"`, or rejects with it when it returns a promise. `getContent()` and `getLocale()` no longer answer from the config, `insertBlock()` no longer returns `null`, and `setUiTheme()`, `setMergeTags()`, `setContent()`, `setLocale()`, `refreshPreview()`, `isDirty()` and `getCustomBlockStylesheet()` no longer return quietly. Replace calls on an unmounted instance with calls on the instance a new `init()` returns, and drop the reference when you unmount it; check `error.code === "unmounted"` where a late call can't be avoided.
- The same rule covers a handle that a later `init()` on the same container replaced, and a handle a later `init()` overtook before it mounted (it used to answer from its own config as if not yet ready). Use the handle the later `init()` returned and drop the superseded one; the superseded handle's `unmount()` is still a no-op.

`unmount()` stays safe to call more than once. Methods called before the editor is ready keep their behaviour: `create()`, `load()`, `save()` and `renderCustomBlock()` reject with `not_ready`, and the synchronous methods answer from the config.
