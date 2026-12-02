---
"@templatical/template-tools": patch
---

Fix template-tools defects found in a full review of the package:

- `validate` reports a section column that isn't an array (`children: [null]`) instead of skipping it, and a block `type` that names an inherited object key (`toString`) gets the unknown-type error instead of a crash.
- `custom-block validate` no longer reports a false `liquid.unknown-item-key` when a nested `for` loop rebinds the outer loop's variable; the nested loop's `{% else %}` branch is still checked in the outer scope.
- `strings import` accepts `ul`, `ol` and `li` in a translation when the default uses the same tag, so a list default round-trips. A list the default doesn't have is still rejected.
- Piped output is no longer cut off: the CLI sets the exit code and lets stdout drain instead of exiting at once, which truncated a large `render` result at 64 KiB.
- A value flag given no operand, or followed by another option (`--cwd` at the end, `--format --json`), is a usage error (exit 2) naming the flag, instead of silently using the default; `edit` with a trailing `--cwd` edited the current directory. Write a value that starts with `-` as `--flag=value`.
- `edit` writes the template through a temporary file in the same directory and renames it into place, keeping the file's permissions, so a failed write no longer leaves an empty or partial template.
- `import` detects Stripo from real `class` attributes (not `data-class`, and unquoted values count), classifies JSON exports from the parsed object so a class name inside a JSON string isn't read as Stripo, and treats a `.json` file that isn't valid JSON as undetected.
