import type {
  ButtonBlock,
  CountdownBlock,
  DividerBlock,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  ParagraphBlock,
  SectionBlock,
  SocialBlock,
  SpacerBlock,
  TableBlock,
  TitleBlock,
  VideoBlock,
} from "./blocks";
import type { TemplateSettings } from "./template";

/** A block's fields without `id` and `type`, all optional: one `blockDefaults` entry. */
export type BlockDefaultsFor<T> = Partial<Omit<T, "id" | "type">>;

export interface BlockDefaults {
  title?: BlockDefaultsFor<TitleBlock>;
  paragraph?: BlockDefaultsFor<ParagraphBlock>;
  image?: BlockDefaultsFor<ImageBlock>;
  button?: BlockDefaultsFor<ButtonBlock>;
  divider?: BlockDefaultsFor<DividerBlock>;
  section?: BlockDefaultsFor<SectionBlock>;
  video?: BlockDefaultsFor<VideoBlock>;
  social?: BlockDefaultsFor<SocialBlock>;
  spacer?: BlockDefaultsFor<SpacerBlock>;
  html?: BlockDefaultsFor<HtmlBlock>;
  menu?: BlockDefaultsFor<MenuBlock>;
  table?: BlockDefaultsFor<TableBlock>;
  countdown?: BlockDefaultsFor<CountdownBlock>;
}

export type TemplateDefaults = Partial<TemplateSettings>;

// ---------------------------------------------------------------------------
// Built-in default values — single source of truth for factories & consumers
// ---------------------------------------------------------------------------

// `color` is intentionally omitted: a new Title inherits the document
// `textColor` (see `TemplateSettings`) unless the user sets a per-block color.
export const TITLE_BLOCK_DEFAULTS: BlockDefaultsFor<TitleBlock> = {
  content: "<p>Enter your title</p>",
  level: 2,
  textAlign: "left",
};

export const PARAGRAPH_BLOCK_DEFAULTS: BlockDefaultsFor<ParagraphBlock> = {
  content: "<p>Enter your text here</p>",
};

export const IMAGE_BLOCK_DEFAULTS: BlockDefaultsFor<ImageBlock> = {
  src: "",
  alt: "",
  width: "full",
  align: "center",
};

export const BUTTON_BLOCK_DEFAULTS: BlockDefaultsFor<ButtonBlock> = {
  text: "Click Here",
  url: "",
  backgroundColor: "#333333",
  textColor: "#ffffff",
  borderRadius: 6,
  fontSize: 15,
  buttonPadding: { top: 12, right: 24, bottom: 12, left: 24 },
  align: "center",
};

export const DIVIDER_BLOCK_DEFAULTS: BlockDefaultsFor<DividerBlock> = {
  lineStyle: "solid",
  color: "#e0e0e0",
  thickness: 1,
  width: "full",
};

export const SECTION_BLOCK_DEFAULTS: BlockDefaultsFor<SectionBlock> = {
  columns: "1",
};

export const VIDEO_BLOCK_DEFAULTS: BlockDefaultsFor<VideoBlock> = {
  url: "",
  thumbnailUrl: "",
  alt: "Video",
  width: "full",
  align: "center",
};

export const SOCIAL_BLOCK_DEFAULTS: BlockDefaultsFor<SocialBlock> = {
  iconStyle: "solid",
  iconSize: "medium",
  spacing: 10,
  align: "center",
};

export const SPACER_BLOCK_DEFAULTS: BlockDefaultsFor<SpacerBlock> = {
  height: 24,
};

export const HTML_BLOCK_DEFAULTS: BlockDefaultsFor<HtmlBlock> = {
  content: "",
};

// `color` is intentionally omitted: a new Menu inherits the document
// `textColor` unless the user sets a per-block color (or per-item `linkColor`).
export const MENU_BLOCK_DEFAULTS: BlockDefaultsFor<MenuBlock> = {
  fontSize: 15,
  textAlign: "center",
  separator: "|",
  separatorColor: "#e0e0e0",
  spacing: 10,
};

// `color` is intentionally omitted: a new Table inherits the document
// `textColor` unless the user sets a per-block color.
export const TABLE_BLOCK_DEFAULTS: BlockDefaultsFor<TableBlock> = {
  hasHeaderRow: true,
  borderColor: "#e0e0e0",
  borderWidth: 1,
  cellPadding: 8,
  fontSize: 15,
  textAlign: "left",
};

export const COUNTDOWN_BLOCK_DEFAULTS: BlockDefaultsFor<CountdownBlock> = {
  targetDate: "",
  timezone: "UTC",
  showDays: true,
  showHours: true,
  showMinutes: true,
  showSeconds: true,
  separator: ":",
  digitFontSize: 32,
  digitColor: "#1a1a1a",
  labelColor: "#6b7280",
  labelFontSize: 12,
  digitBackgroundColor: "#ffffff",
  labelDays: "Days",
  labelHours: "Hours",
  labelMinutes: "Minutes",
  labelSeconds: "Seconds",
  expiredMessage: "This offer has expired",
  expiredImageUrl: "",
  hideOnExpiry: false,
};

export const DEFAULT_BLOCK_DEFAULTS: Required<BlockDefaults> = {
  title: TITLE_BLOCK_DEFAULTS,
  paragraph: PARAGRAPH_BLOCK_DEFAULTS,
  image: IMAGE_BLOCK_DEFAULTS,
  button: BUTTON_BLOCK_DEFAULTS,
  divider: DIVIDER_BLOCK_DEFAULTS,
  section: SECTION_BLOCK_DEFAULTS,
  video: VIDEO_BLOCK_DEFAULTS,
  social: SOCIAL_BLOCK_DEFAULTS,
  spacer: SPACER_BLOCK_DEFAULTS,
  html: HTML_BLOCK_DEFAULTS,
  menu: MENU_BLOCK_DEFAULTS,
  table: TABLE_BLOCK_DEFAULTS,
  countdown: COUNTDOWN_BLOCK_DEFAULTS,
};

export const DEFAULT_TEMPLATE_DEFAULTS: TemplateDefaults = {
  width: 600,
  backgroundColor: "#ffffff",
  textColor: "#1a1a1a",
  linkUnderline: true,
  fontFamily: "Arial",
  locale: "en",
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

export function deepMergeDefaults<T extends object>(
  base: T,
  overrides: Partial<T>,
): T {
  const result = { ...base };

  for (const key of Object.keys(overrides) as Array<keyof T>) {
    const baseVal = base[key];
    const overrideVal = overrides[key];

    if (overrideVal === undefined) {
      continue;
    }

    if (isPlainObject(baseVal) && isPlainObject(overrideVal)) {
      result[key] = deepMergeDefaults(
        baseVal,
        overrideVal as Partial<typeof baseVal>,
      ) as T[keyof T];
    } else {
      result[key] = overrideVal as T[keyof T];
    }
  }

  return result;
}
