import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Mechanical guards for the `DESIGN.md` rules a source scan can actually check.
 *
 * These exist because every rule below had already been broken in a way nobody
 * could see: the utilities compiled to nothing, or resolved to a framework
 * default, so the editor looked plausible and the design system was fiction.
 * A reviewer cannot catch any of them by reading a diff — the class string looks
 * correct in all four cases.
 *
 * Each `describe` names the rule it enforces and why the failure is invisible.
 */

const SRC = join(import.meta.dirname, "..", "src");

function listSourceFiles(): string[] {
  const entries = readdirSync(SRC, { recursive: true, withFileTypes: true });
  return entries
    .filter(
      (entry) =>
        entry.isFile() &&
        /\.(vue|ts|css)$/.test(entry.name) &&
        !entry.name.endsWith(".d.ts"),
    )
    .map((entry) =>
      relative(SRC, join(entry.parentPath ?? SRC, entry.name))
        .split(sep)
        .join("/"),
    )
    .sort();
}

const FILES = listSourceFiles();

/** Every `pattern` match in the tree, as actionable `path:line  match` strings. */
function offenders(
  pattern: RegExp,
  skip: (relPath: string) => boolean = () => false,
): string[] {
  const hits: string[] = [];
  for (const relPath of FILES) {
    if (skip(relPath)) continue;
    const lines = readFileSync(join(SRC, relPath), "utf8").split("\n");
    lines.forEach((line, i) => {
      for (const match of line.matchAll(pattern)) {
        hits.push(`${relPath}:${i + 1}  ${match[0]}`);
      }
    });
  }
  return hits;
}

const INDEX_CSS = () => readFileSync(join(SRC, "styles", "index.css"), "utf8");

describe("forced-colors keyboard focus", () => {
  it("outlines focused controls with a system color while keeping the normal ring", () => {
    const css = INDEX_CSS();
    expect(css).toMatch(
      /button:focus-visible,[\s\S]*?outline: none;\s*box-shadow: var\(--tpl-ring\);/,
    );
    expect(css).toMatch(
      /@media \(forced-colors: active\)\s*\{[\s\S]*?button:focus-visible,[\s\S]*?outline: 2px solid Highlight !important;/,
    );
  });
});

describe("design system conformance", () => {
  it("source tree was discovered (sanity check)", () => {
    // Guard against the walker silently returning [] (e.g. a wrong SRC path),
    // which would make every assertion below vacuously pass.
    expect(FILES.length).toBeGreaterThan(150);
  });

  describe("Tailwind variant ordering — the prefix comes first", () => {
    /**
     * `prefix(tpl)` requires `tpl:hover:bg-x`, never `hover:tpl:bg-x`. The
     * second form generates NO CSS at all, so the hover state silently does
     * nothing while the class string still reads like a working hover. 49 of
     * these had accumulated across 16 files before this guard existed.
     */
    it("no <variant>:tpl: utilities anywhere in source", () => {
      expect(offenders(/\b[a-z][a-z0-9-]*:tpl:/g)).toEqual([]);
    });

    it("the working form is actually in use (positive control)", () => {
      // Without this, the assertion above would also pass if every variant
      // utility were deleted rather than corrected.
      expect(offenders(/\btpl:hover:/g).length).toBeGreaterThan(20);
    });
  });

  describe("Focus ring on outlined fields", () => {
    it("merge and logic picker search inputs paint the house ring", () => {
      for (const rel of [
        "components/MergeTagPickerModal.vue",
        "components/LogicTagPickerModal.vue",
      ]) {
        const src = readFileSync(join(SRC, rel), "utf8");
        expect(src).toContain("tpl:focus:shadow-[var(--tpl-ring)]");
      }
    });
  });

  describe("Z-index — only utilities Tailwind actually emits", () => {
    /**
     * Tailwind 4 derives z-index utilities from the `--z-index-*` theme
     * namespace. A named layer declared as `--z-modal` therefore emits NO
     * utility at all, so `tpl:z-modal` compiles to nothing and the element
     * silently computes `z-index: auto` — while the class string still reads
     * like a stacking decision. Twelve of these had accumulated, and two
     * components (`SmallScreenNotice`, `.tpl-popover-root`) had already worked
     * around it with literal z-index values rather than the scale.
     *
     * The rule is to write a number Tailwind emits (`tpl:z-50`, `tpl:z-[100]`)
     * or nothing at all.
     *
     * Inside `.tpl-popover-root` the answer is usually nothing: it is one
     * stacking context, so DOM order decides and a large number only creates
     * ties — giving the link dialog a real `10000` puts the merge-tag
     * suggestion popup (inline 9999) behind it, measured.
     *
     * `TplModal` is the exception, and the reason "usually" is not "always":
     * within that context, paint order is teleport-anchor order, and a modal's
     * anchor is established when the editor mounts while a link dialog's is
     * established later, on entering edit mode. So a picker opened FROM the
     * dialog rendered behind it until `TplModal` took a small real `z-10`.
     * Ordering that DOM order gets wrong is what earns a number here — never
     * "raise it until it looks right".
     */
    it("no named z-index utilities — they compile to nothing", () => {
      expect(
        offenders(
          /\btpl:(?:[a-z][a-z0-9-]*:)*z-(?![0-9]|\[|auto\b)[a-z][a-z0-9-]*/g,
        ),
      ).toEqual([]);
    });

    it("no named z layer survives in the theme block", () => {
      // The tokens are what make the dead utilities look plausible; leaving
      // them behind invites the classes back.
      expect(INDEX_CSS()).not.toMatch(
        /--z-(?:panel|toast|overlay|popover|modal)\s*:/,
      );
    });

    it("numeric z utilities are actually in use (positive control)", () => {
      // Without this, the first assertion would also pass if every z utility
      // were deleted rather than corrected.
      expect(
        offenders(/\btpl:z-(?:[0-9]+|\[[0-9]+\])/g).length,
      ).toBeGreaterThan(8);
    });
  });

  describe("Token references — every var(--tpl-*) names a declared token", () => {
    /**
     * `var(--tpl-radius-md)` rendered every saved-block surface square, and
     * nothing could see it. It was never an SDK token: `prefix(tpl)` puts
     * Tailwind's own theme variables in the same `--tpl-*` namespace, so the
     * name meant Tailwind's `--radius-md`. Tailwind saw the reference and
     * emitted `:root, :host { --tpl-radius-md: calc(.375 * var(--tpl-base-size)) }`,
     * but `--tpl-base-size` is declared on `.tpl`, so at `:root` / `:host` that
     * declaration is invalid at computed-value time. Every descendant inherits
     * the invalid value and `border-radius` falls back to 0. The name is even in
     * the built stylesheet, so it reads as defined everywhere except in the
     * computed style.
     *
     * The rule: a `var(--tpl-*)` names a token declared in `styles/index.css`
     * or one of the runtime tokens below. A `--tpl-user-*` hook is read only in
     * `styles/index.css`, where the token layer resolves it; a component
     * reading one directly would bypass the `theme` option and the
     * `--tpl-user-dark-*` namespace.
     */

    /**
     * Set from script rather than declared in a stylesheet, and read with a
     * fallback for wherever they are not set. Each maps to the file that sets
     * it, which the stale-entry case below holds to the source.
     */
    const RUNTIME_TOKENS: Record<string, string> = {
      "--tpl-drop-text": "composables/useEditorCore.ts",
      "--tpl-doc-link-color": "utils/blockComponentResolver.ts",
      "--tpl-doc-link-underline": "utils/blockComponentResolver.ts",
      "--tpl-doc-paragraph-spacing": "utils/blockComponentResolver.ts",
      "--tpl-block-bg-layer": "utils/blockComponentResolver.ts",
      "--tpl-email-frame-width": "utils/blockComponentResolver.ts",
      "--tpl-mobile-font-size": "utils/mobileTextPresentation.ts",
      "--tpl-mobile-text-align": "utils/mobileTextPresentation.ts",
    };

    /** Every `--tpl-*` property `css` declares or registers, comments aside. */
    function declaredTokens(css: string): Set<string> {
      const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
      return new Set(
        [...code.matchAll(/(--tpl-[a-z0-9-]+)\s*[:{]/g)].map((m) => m[1]),
      );
    }

    /** `path:line  name` for each `var()` read in `source` that resolves to nothing. */
    function unresolvedReads(
      relPath: string,
      source: string,
      declared: Set<string>,
    ): string[] {
      const hits: string[] = [];
      source.split("\n").forEach((line, i) => {
        for (const [, name] of line.matchAll(/var\(\s*(--tpl-[a-z0-9-]+)/g)) {
          if (declared.has(name) || name in RUNTIME_TOKENS) continue;
          if (
            name.startsWith("--tpl-user-") &&
            relPath === "styles/index.css"
          ) {
            continue;
          }
          hits.push(`${relPath}:${i + 1}  ${name}`);
        }
      });
      return hits;
    }

    const DECLARED = declaredTokens(INDEX_CSS());

    it("every read names a declared token, a runtime token, or (in index.css) a hook", () => {
      const unresolved = FILES.flatMap((relPath) =>
        unresolvedReads(
          relPath,
          readFileSync(join(SRC, relPath), "utf8"),
          DECLARED,
        ),
      );
      expect(unresolved).toEqual([]);
    });

    it("flags the shape that shipped, and a hook read outside index.css", () => {
      const component = [
        '<div class="tpl:rounded-[var(--tpl-radius-md)] tpl:border-[var(--tpl-border)]">',
        ".tpl-x::after { border-radius: var(--tpl-radius-md); }",
        "<span :style=\"{ color: 'var(--tpl-user-primary)' }\">",
      ].join("\n");
      expect(unresolvedReads("components/X.vue", component, DECLARED)).toEqual([
        "components/X.vue:1  --tpl-radius-md",
        "components/X.vue:2  --tpl-radius-md",
        "components/X.vue:3  --tpl-user-primary",
      ]);
      // The same hook is the point of the token layer, where it belongs.
      expect(
        unresolvedReads(
          "styles/index.css",
          "--tpl-primary: var(--tpl-user-primary, red);",
          DECLARED,
        ),
      ).toEqual([]);
    });

    it("the scan sees the whole token layer (positive control)", () => {
      // Without this, the first case would also pass if the read pattern
      // stopped matching or the declaration parse came back empty.
      expect(offenders(/var\(\s*--tpl-[a-z0-9-]+/g).length).toBeGreaterThan(
        1000,
      );
      expect(DECLARED.size).toBeGreaterThan(40);
    });

    it("the runtime-token list has no stale entries", () => {
      for (const [token, setter] of Object.entries(RUNTIME_TOKENS)) {
        // Still set where the entry says…
        expect(readFileSync(join(SRC, setter), "utf8")).toContain(`"${token}"`);
        // …and still read, or the entry would only excuse a typo.
        expect(
          offenders(new RegExp(`var\\(\\s*${token}(?![a-z0-9-])`, "g")).length,
        ).toBeGreaterThan(0);
      }
    });
  });

  describe("Shadow Vocabulary — the five --tpl-shadow-* steps", () => {
    /**
     * DESIGN.md §5 defines depth as five tokens. Tailwind's own shadow scale
     * looks identical in light mode and never dark-themes: `tpl:shadow-xs` is a
     * fixed `rgba(0,0,0,0.05)`, while `--tpl-shadow-sm` deepens to alpha 0.2 in
     * dark mode. So a Tailwind-scale shadow loses its depth entirely on a dark
     * canvas — invisible in light-mode review.
     */
    it("no Tailwind-scale shadow utilities; depth comes from tokens", () => {
      // The negative lookahead is what lets bare `tpl:shadow` be caught without
      // also matching the correct `tpl:shadow-[var(--tpl-shadow-sm)]`.
      expect(
        offenders(
          /\btpl:(?:[a-z][a-z0-9-]*:)*shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl))?(?![-\w[])/g,
        ),
      ).toEqual([]);
    });

    it("tokenised shadows are actually in use (positive control)", () => {
      expect(offenders(/shadow-\[var\(--tpl-shadow/g).length).toBeGreaterThan(
        20,
      );
    });
  });

  describe("The On-Amber Rule — amber fills route through one token", () => {
    /**
     * `--tpl-on-primary` is an alias for the paper colour, so an amber fill reads
     * near-white in light and near-black in dark. Hard-coding `--tpl-bg` or
     * `--tpl-text` at a call site produces the same pixels today and quietly
     * opts that site out of the decision: light mode on amber is 2.80:1, an
     * accepted exception recorded in DESIGN.md, and if it is ever revisited it
     * has to be revisited in one place rather than seventeen.
     */
    it("no amber fill hard-codes its label colour", () => {
      const bad: string[] = [];
      for (const relPath of FILES) {
        readFileSync(join(SRC, relPath), "utf8")
          .split("\n")
          .forEach((line, i) => {
            if (!line.includes("bg-[var(--tpl-primary)]")) return;
            for (const token of ["--tpl-text", "--tpl-bg"]) {
              if (line.includes(`text-[var(${token})]`)) {
                bad.push(`${relPath}:${i + 1}  amber fill hard-codes ${token}`);
              }
            }
          });
      }
      expect(bad).toEqual([]);
    });

    it("the token tracks the paper colour in both modes", () => {
      const css = INDEX_CSS();
      // Light reads `--tpl-user-on-primary`. Dark redeclares the same token
      // from `--tpl-user-dark-on-primary` and still falls back to `var(--tpl-bg)`,
      // so an unset override uses the active theme's background.
      expect(css.match(/--tpl-on-primary:/g) ?? []).toHaveLength(2);
      expect(css).toContain(
        "--tpl-on-primary: var(--tpl-user-on-primary, var(--tpl-bg))",
      );
      expect(css).toContain(
        "--tpl-on-primary: var(--tpl-user-dark-on-primary, var(--tpl-bg))",
      );
    });

    it("the amber surfaces actually use it (positive control)", () => {
      // Primary buttons share `primaryBtnClass`, which is one occurrence.
      // Badges and a few compact fills still spell the token inline.
      expect(
        offenders(/text-\[var\(--tpl-on-primary\)\]/g).length,
      ).toBeGreaterThan(5);
    });
  });

  describe("The house tempo — 120ms spring", () => {
    /**
     * DESIGN.md §1 and PRODUCT.md principle 2 both state one curve at 120ms.
     * Tailwind's untouched defaults are 150ms in Material easing
     * (`cubic-bezier(.4, 0, .2, 1)`), so every bare `tpl:transition-*` used to
     * opt out of the house tempo by doing nothing. Overriding the two theme
     * defaults is what makes the rule true by default rather than per call site.
     */
    it("the theme overrides Tailwind's transition defaults", () => {
      const css = INDEX_CSS();
      expect(css).toContain("--default-transition-duration: 120ms");
      expect(css).toMatch(
        /--default-transition-timing-function:\s*cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)/,
      );
    });

    it("no duration-150 — it restates the default we replaced", () => {
      // An explicit 150 is now always an accident: it opts a call site back out
      // of the house tempo to the exact value Tailwind shipped.
      expect(offenders(/\btpl:(?:[a-z][a-z0-9-]*:)*duration-150\b/g)).toEqual(
        [],
      );
    });
  });

  describe("Elevation ramp — floating surfaces sit on paper", () => {
    /**
     * `--tpl-bg-elevated` (98%) is one step *below* `--tpl-bg` (99.5%) and only
     * 0.5% above `--tpl-canvas-bg` (97.5%), so a popover painted with it has no
     * tonal lift: it reads as the same tone as the header, and its separation
     * comes entirely from the shadow. Floating surfaces take `--tpl-bg`.
     *
     * Anchored surfaces keep `bg-elevated` deliberately — rails, docked panels
     * and wells are meant to recede so the canvas leads.
     */
    const FLOATING = [
      "components/ai/AiRewriteMenu.vue",
      "components/LogicTagPickerModal.vue",
      "components/MergeTagPickerModal.vue",
      "components/VersionHistoryMenu.vue",
      "components/ai/AiHeaderMenu.vue",
      "components/MergeTagSuggestionList.vue",
      "components/ColorPicker.vue",
    ];

    it("every floating surface paints --tpl-bg, not --tpl-bg-elevated", () => {
      const offending: string[] = [];
      for (const rel of FLOATING) {
        const src = readFileSync(join(SRC, rel), "utf8");
        // The floating container is the one carrying the shadow that lifts it.
        for (const line of src.split("\n")) {
          if (!/shadow-\[var\(--tpl-shadow-(lg|xl)\)\]/.test(line)) continue;
          if (line.includes("bg-[var(--tpl-bg-elevated)]")) {
            offending.push(`${rel}  lifted surface still on bg-elevated`);
          }
        }
      }
      expect(offending).toEqual([]);
    });

    it("an opaque surface never carries a backdrop blur", () => {
      // Blur behind an opaque fill renders nothing and costs a compositing
      // layer. Translucent surfaces keep theirs — that is the case it is for.
      const offending: string[] = [];
      for (const relPath of FILES) {
        const src = readFileSync(join(SRC, relPath), "utf8");
        src.split("\n").forEach((line, i) => {
          if (!/backdrop-filter:\s*blur/.test(line)) return;
          // Look at the surrounding declaration block for the paired fill.
          const ctx = src
            .split("\n")
            .slice(Math.max(0, i - 8), i + 3)
            .join("\n");
          const translucent =
            /color-mix\(|rgba?\([^)]*,\s*0?\.\d|--tpl-overlay/.test(ctx);
          const opaqueToken =
            /bg-\[var\(--tpl-(bg|bg-elevated|bg-hover|canvas-bg)\)\]|background-color:\s*var\(--tpl-(bg|bg-elevated)\)/.test(
              ctx,
            );
          if (opaqueToken && !translucent) {
            offending.push(`${relPath}:${i + 1}  blur behind an opaque fill`);
          }
        });
      }
      expect(offending).toEqual([]);
    });
  });

  describe("Comment composers — one shape for the same job", () => {
    /**
     * The new-comment and reply composers do the same thing and had inverted
     * structures: one bordered the wrapper and put its action inside, the other
     * bordered the textarea and stacked its actions beside it. That reads as two
     * different controls. Both now use the wrapper recipe, so the border, the
     * radius, the surface and the focus ring come from one place.
     */
    it("both composers use the bordered wrapper, not a bordered field", () => {
      const src = readFileSync(
        join(SRC, "components", "CommentsSidebar.vue"),
        "utf8",
      );
      // Two wrappers: the reply and the new comment.
      expect(
        src.match(/tpl-comments-input-wrapper tpl-focus-ring-host/g) ?? [],
      ).toHaveLength(2);
      // Scoped to the two composers. The `editBody` textareas are a different
      // pattern on purpose — an inline edit form with Save and Cancel in a row
      // beneath it, so the field is bordered in its own right and takes the
      // reset's ring directly, with nothing to double up against.
      const composers = (src.match(/<textarea[\s\S]*?\/>/g) ?? []).filter(
        (ta) => /v-model="(replyBody|newCommentBody)"/.test(ta),
      );
      expect(composers).toHaveLength(2);
      for (const ta of composers) {
        expect(ta).toContain("tpl:border-none");
        expect(ta).toContain("tpl:bg-transparent");
        expect(ta).toContain("tpl:outline-none");
      }
    });

    it("both send buttons share the send-button class", () => {
      const src = readFileSync(
        join(SRC, "components", "CommentsSidebar.vue"),
        "utf8",
      );
      // Reply send, reply cancel, new-comment send — plus the CSS rule itself.
      expect(
        (src.match(/tpl-comments-send-btn/g) ?? []).length,
      ).toBeGreaterThanOrEqual(4);
    });
  });

  describe("The Warm-Neutral Rule — no pure white or black", () => {
    /**
     * DESIGN.md 2: every neutral carries chroma 0.002-0.015 toward hue 60, and
     * "#000 and #fff do not appear in this system". A `text-white` reads as
     * correct in a diff and is a hair brighter than `--tpl-bg` in light mode —
     * but it is also frozen, so it cannot follow the theme, and on a dark surface
     * it is the one value the palette deliberately avoids.
     *
     * Two things are deliberately out of scope, because neither is a palette
     * neutral. `#fff` inside `mask: linear-gradient(#fff 0 0)` means "fully
     * opaque", not a colour. And a translucent `bg-black/30` is a scrim — a
     * darkening layer over arbitrary imagery or a modal backdrop — which is why
     * the rule matches only opaque forms. Hence the `(?!\/)` lookahead: an
     * opacity modifier marks the scrim case.
     */
    it("no opaque Tailwind white or black colour utilities", () => {
      expect(
        offenders(
          /\btpl:(?:[a-z][a-z0-9-]*:)*(?:bg|text|border|ring|fill|stroke|shadow|divide|outline)-(?:white|black)\b(?!\/)/g,
        ),
      ).toEqual([]);
    });
  });

  describe("Composite focus ring — one halo, not two", () => {
    /**
     * The `.tpl` reset gives every input, select, textarea and button a
     * `--tpl-ring` on `:focus-visible`. A composite control that renders the ring
     * on its wrapper via `:focus-within` therefore paints a second, concentric
     * halo on the field inside it — visible on every focus, and invisible in a
     * diff because the two rules live in different files.
     *
     * `tpl-focus-ring-host` on the wrapper suppresses the inner one.
     */
    it("every :focus-within ring wrapper is a declared focus-ring host", () => {
      const offending: string[] = [];
      for (const relPath of FILES) {
        const src = readFileSync(join(SRC, relPath), "utf8");
        // A component painting the ring on a `:focus-within` wrapper.
        const paints =
          /:focus-within\s*\{[^}]*box-shadow:\s*var\(--tpl-ring\)/s.test(src);
        if (!paints) continue;
        if (!src.includes("tpl-focus-ring-host")) {
          offending.push(
            `${relPath}  paints a :focus-within ring without tpl-focus-ring-host`,
          );
        }
      }
      expect(offending).toEqual([]);
    });

    it("the suppressing rule exists and is opt-in (positive control)", () => {
      const css = INDEX_CSS();
      expect(css).toContain(".tpl-focus-ring-host:focus-within");
      expect(css).toMatch(
        /\.tpl-focus-ring-host:focus-within\s*\n?\s*:is\(input, select, textarea\):focus-visible/,
      );
      // Two wrappers use it today; a bare `:focus-within :is(...)` rule without
      // the marker class would strip the ring from every input in the editor.
      expect(offenders(/tpl-focus-ring-host/g).length).toBeGreaterThanOrEqual(
        3,
      );
    });
  });

  describe("RTL extras are not scanned into the LTR CSS", () => {
    /**
     * Tailwind emits a utility the moment it appears in Vue/CSS source, even
     * behind a `v-if` / `:class` gate. An RTL-only class therefore ships in
     * every LTR session's stylesheet. Canvas `dir` already reverses flex
     * `row` along the inline axis, so the extra class is also a double-reverse
     * on an RTL canvas.
     */
    it("no tpl:flex-row-reverse — dir on the canvas reverses flex row", () => {
      expect(offenders(/\btpl:flex-row-reverse\b/g)).toEqual([]);
    });

    it("no tpl:rtl: variant — it would emit into every session's CSS", () => {
      expect(offenders(/\btpl:rtl:/g)).toEqual([]);
    });

    it("flex utilities are actually in use (positive control)", () => {
      expect(offenders(/\btpl:flex\b/g).length).toBeGreaterThan(20);
    });
  });

  describe("Reduced motion — respected on every animation", () => {
    /**
     * PRODUCT.md principle 2 and DESIGN.md's do-list both require it on *every*
     * animation. File-level granularity is deliberate: it is the strongest
     * check a source scan can make without parsing CSS, and it catches the real
     * failure mode (a component defines a keyframe animation and forgets the
     * guard entirely).
     */
    it("every file defining @keyframes also guards prefers-reduced-motion", () => {
      const withKeyframes = FILES.filter((relPath) =>
        readFileSync(join(SRC, relPath), "utf8").includes("@keyframes"),
      );
      expect(withKeyframes.length).toBeGreaterThan(2);

      const unguarded = withKeyframes.filter(
        (relPath) =>
          !readFileSync(join(SRC, relPath), "utf8").includes(
            "prefers-reduced-motion",
          ),
      );
      expect(unguarded).toEqual([]);
    });

    it("LoadingTrack's reduced-motion rule targets the bar's class", () => {
      const src = readFileSync(
        join(SRC, "components", "LoadingTrack.vue"),
        "utf8",
      );
      expect(src).toMatch(
        /prefers-reduced-motion: reduce[\s\S]*\.tpl-loading-track\s*\{/,
      );
      expect(src).not.toContain(".tpl-loading-track-fill");
    });

    it("does not blanket-kill every transition under .tpl", () => {
      // A 0.01ms duration on `*` destroys useful state change (focus ring,
      // hover lift) along with decorative motion. Named keyframes stay
      // guarded by the cases above.
      expect(INDEX_CSS()).not.toMatch(/transition-duration:\s*0\.01ms/);
    });
  });

  describe("Primary hover deepens, never fades", () => {
    it("no hover:opacity on a Signal Amber fill", () => {
      expect(
        offenders(
          /hover:opacity-\d+[^"'`]*bg-\[var\(--tpl-primary\)\]|bg-\[var\(--tpl-primary\)\][^"'`]*hover:opacity-\d+/g,
        ),
      ).toEqual([]);
    });
  });

  describe("Chrome type density — 10px or Label 12px", () => {
    it("does not sit on 11px between the two roles", () => {
      expect(offenders(/text-\[11px\]/g)).toEqual([]);
    });
  });
});
