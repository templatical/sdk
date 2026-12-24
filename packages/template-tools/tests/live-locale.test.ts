import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(resolve(here, rel), "utf8");

// The companion half — that rules.md tells the agent to match
// settings.locale to the copy's own language — asserts this skill's
// content, so it lives with it:
// skills/templatical/tests/template-locale.test.ts.
describe("live-mode locale", () => {
  const html = read("../live/index.html");

  it("passes a locale to init()", () => {
    const call = /init\(\{([\s\S]*?)\n\s*\}\);/.exec(html)?.[1];
    expect(call).toBeDefined();
    expect(call).toContain("uiLocale: readLocale()");
    expect(call).toContain("    locale: readLocale()");
  });

  // Runs the harness's own applyTheme against a stand-in document, once
  // with a 1.0 editor (setUiTheme only) and once with a 0.x one (setTheme).
  function applyThemeWith(editor: Record<string, unknown>, theme: string) {
    const start = html.indexOf("function applyTheme(stored)");
    const end = html.indexOf("\n      }\n", start);
    expect(start).toBeGreaterThan(-1);
    const source = html.slice(start, end + "\n      }".length);
    const document = {
      documentElement: { setAttribute() {}, removeAttribute() {} },
      querySelector: () => null,
    };
    new Function(
      "document",
      "editor",
      "theme",
      `${source}\napplyTheme(theme);`,
    )(document, editor, theme);
  }

  it("switches the UI theme with setUiTheme on a 1.0 editor", () => {
    const calls: string[] = [];
    applyThemeWith({ setUiTheme: (t: string) => calls.push(t) }, "dark");
    expect(calls).toEqual(["dark"]);
  });

  it("falls back to setTheme on a 0.x editor", () => {
    const calls: string[] = [];
    applyThemeWith({ setTheme: (t: string) => calls.push(t) }, "light");
    expect(calls).toEqual(["light"]);
  });

  it("calls only setUiTheme when an editor has both", () => {
    const ui: string[] = [];
    const legacy: string[] = [];
    applyThemeWith(
      {
        setUiTheme: (t: string) => ui.push(t),
        setTheme: (t: string) => legacy.push(t),
      },
      "dark",
    );
    expect([ui, legacy]).toEqual([["dark"], []]);
  });

  // Nothing stored: the browser that opens the harness belongs to the person
  // hand-editing in it. A hardcoded tag would be wrong for everyone but one
  // audience. A stored tpl-live-locale overrides that, from the settings menu.
  it("falls back to the viewer's browser language", () => {
    const start = html.indexOf("function readLocale");
    expect(start).toBeGreaterThan(-1);
    const fn = html.slice(start, start + 800);
    expect(fn).toMatch(/navigator\?\.language \|\| undefined/);
    expect(fn).toContain("tpl-live-locale");
  });

  it("offers every editor locale and system, light, and dark", () => {
    expect(html).toContain("getSupportedLocales");
    expect(html).toContain("Intl.DisplayNames");
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('id="live-locale"');
    expect(html).toContain('value="auto"');
    expect(html).toContain('value="light"');
    expect(html).toContain('value="dark"');
    expect(html).not.toContain('id="btn-theme"');
  });
});
