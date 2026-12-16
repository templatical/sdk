import {
  mobileOverrideFields,
  type Block,
  type MobileOverrides,
} from "./blocks";
import { isSection } from "./guards";
import { safeClone } from "./clone";
import { resolveHero } from "./hero";

/**
 * Why a `mobile` field does not render: the block type does not take it
 * (`type`), its value is unusable (`value`), or it is a hero section's padding,
 * which sizes the hero box and keeps its desktop value (`hero`).
 */
export type MobileOverrideIgnoredReason = "type" | "value" | "hero";

export interface ResolvedMobileOverrides {
  /** The fields that render, with their values. */
  applied: MobileOverrides;
  /** Fields set on the block that do not render, in the order they were set. */
  ignored: { field: string; reason: MobileOverrideIgnoredReason }[];
}

const ALIGNS: ReadonlySet<unknown> = new Set(["left", "center", "right"]);

function isUsable(field: string, value: unknown): boolean {
  if (field === "fontSize")
    return typeof value === "number" && Number.isFinite(value) && value > 0;
  if (field === "textAlign") return ALIGNS.has(value);
  if (field !== "padding" || typeof value !== "object" || value === null)
    return false;
  const spacing = value as Record<string, unknown>;
  return (["top", "right", "bottom", "left"] as const).every(
    (side) =>
      typeof spacing[side] === "number" && Number.isFinite(spacing[side]),
  );
}

/**
 * Split a block's `mobile` overrides into the ones that render and the ones
 * that do not, with the reason. The renderer and the editor's mobile canvas
 * apply `applied`; the `structure.mobile-override-ignored` rule reports
 * `ignored`. A block hidden on mobile applies nothing and reports nothing.
 */
export function resolveMobileOverrides(block: Block): ResolvedMobileOverrides {
  const result: ResolvedMobileOverrides = { applied: {}, ignored: [] };
  const mobile: unknown = block.mobile;
  if (typeof mobile !== "object" || mobile === null || Array.isArray(mobile))
    return result;
  if (block.visibility?.mobile === false) return result;
  const supported: readonly string[] = mobileOverrideFields(block.type);
  for (const [field, value] of Object.entries(mobile)) {
    if (value === undefined) continue;
    if (!supported.includes(field)) {
      result.ignored.push({ field, reason: "type" });
    } else if (!isUsable(field, value)) {
      result.ignored.push({ field, reason: "value" });
    } else if (
      field === "padding" &&
      isSection(block) &&
      resolveHero(block)?.applied
    ) {
      result.ignored.push({ field, reason: "hero" });
    } else {
      (result.applied as Record<string, unknown>)[field] = value;
    }
  }
  return result;
}

/**
 * The desktop field each `mobile` field replaces, by block type. `null` means
 * the block has no single field for it (title and paragraph sizes live in the
 * level or in inline marks, paragraph alignment in each `<p>`), so the canvas
 * shows it through CSS and the editor offers its own mobile control.
 */
const DESKTOP_FIELD: Readonly<
  Record<keyof MobileOverrides, Readonly<Record<string, string>>>
> = {
  padding: {},
  fontSize: { button: "fontSize", menu: "fontSize", table: "fontSize" },
  textAlign: {
    title: "textAlign",
    menu: "textAlign",
    table: "textAlign",
    button: "align",
    image: "align",
    social: "align",
    video: "align",
  },
};

/**
 * The block field a `mobile` field replaces on the mobile canvas:
 * `styles.padding` for padding, the block's own size or alignment field
 * otherwise, or `null` when the block has none.
 */
export function mobileDesktopField(
  type: string,
  field: keyof MobileOverrides,
): string | null {
  if (!mobileOverrideFields(type).includes(field)) return null;
  if (field === "padding") return "styles.padding";
  return Object.hasOwn(DESKTOP_FIELD[field], type)
    ? DESKTOP_FIELD[field][type]
    : null;
}

type Json = Record<string, unknown>;

/** `safeClone` throws on `undefined`; an absent value stays absent. */
function cloneValue(value: unknown): unknown {
  return value === undefined ? undefined : safeClone(value);
}

function writeField(target: Json, path: string, value: unknown): void {
  if (path !== "styles.padding") {
    target[path] = value;
    return;
  }
  target.styles = { ...(target.styles as Json), padding: value };
}

/**
 * The block as a phone shows it: each applied `mobile` value copied onto the
 * field it replaces (see `mobileDesktopField`). Returns the block itself when
 * nothing applies. Fields without a desktop field stay in `mobile` only.
 */
export function applyMobileOverrides<T extends Block>(block: T): T {
  const { applied } = resolveMobileOverrides(block);
  let view: Json | null = null;
  for (const [field, value] of Object.entries(applied)) {
    const path = mobileDesktopField(block.type, field as keyof MobileOverrides);
    if (!path) continue;
    view ??= { ...(block as unknown as Json) };
    writeField(view, path, cloneValue(value));
  }
  return (view as unknown as T | null) ?? block;
}
