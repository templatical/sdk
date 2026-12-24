import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  THEME_MODE_INDEPENDENT_TOKENS,
  THEME_OVERRIDE_TOKENS,
} from "@templatical/types/internal";

/**
 * One table drives `ThemeOverrides` and the editor's inline styles. It has to
 * name every `--tpl-user-*` hook the stylesheet reads, apart from the `dark-`
 * variants, and nothing else. A dark hook with no base key could not be set
 * through `themeOverrides.dark`.
 */
describe("THEME_OVERRIDE_TOKENS matches the editor token surface", () => {
  const surface = JSON.parse(
    readFileSync(
      join(import.meta.dirname, "../etc/theme-tokens.surface.json"),
      "utf8",
    ),
  ) as string[];
  const light = surface
    .filter(
      (name) =>
        name.startsWith("--tpl-user-") && !name.startsWith("--tpl-user-dark-"),
    )
    .map((name) => name.slice("--tpl-user-".length))
    .sort();
  const dark = surface
    .filter((name) => name.startsWith("--tpl-user-dark-"))
    .map((name) => name.slice("--tpl-user-dark-".length))
    .sort();
  const tokens = Object.values(THEME_OVERRIDE_TOKENS).sort();

  it("lists every non-dark --tpl-user-* name, and no other", () => {
    expect(light.length).toBeGreaterThan(30);
    expect(tokens).toEqual(light);
  });

  it("gives every --tpl-user-dark-* name a base entry", () => {
    expect(dark.length).toBeGreaterThan(20);
    expect(dark).toContain("on-primary");
    const missing = dark.filter((name) => !tokens.includes(name));
    expect(missing).toEqual([]);
  });

  it("marks exactly the tokens with no dark hook as mode-independent", () => {
    const independent = tokens.filter((name) => !dark.includes(name)).sort();
    expect([...THEME_MODE_INDEPENDENT_TOKENS].sort()).toEqual(independent);
    expect(independent).toContain("radius");
  });

  it("maps primarySubtle to the primary-subtle token", () => {
    expect(THEME_OVERRIDE_TOKENS.primarySubtle).toBe("primary-subtle");
    expect(THEME_OVERRIDE_TOKENS.borderSubtle).toBe("border-subtle");
    expect(THEME_OVERRIDE_TOKENS.onPrimary).toBe("on-primary");
  });
});
