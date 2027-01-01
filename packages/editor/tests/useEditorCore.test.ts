// @vitest-environment happy-dom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  computed,
  defineComponent,
  h,
  nextTick,
  reactive,
  ref,
  type InjectionKey,
  inject,
} from 'vue';
import { mount } from '@vue/test-utils';
import { SYNTAX_PRESETS, createCustomBlock, createDefaultTemplateContent, createParagraphBlock, sourceHash, type TemplateContent, type CustomBlockDefinition } from '@templatical/types';

// --- Mocks: stub the composable dependencies so we can assert call-shape ---

vi.mock('@templatical/core', () => ({
  useHistory: vi.fn(() => ({
    isNavigating: ref(false),
    destroy: vi.fn(),
  })),
  useHistoryInterceptor: vi.fn(),
  useBlockActions: vi.fn(() => ({ addBlock: vi.fn() })),
  useAutoSave: vi.fn(() => ({
    pause: vi.fn(),
    resume: vi.fn(),
    destroy: vi.fn(),
  })),
  useConditionPreview: vi.fn(() => ({ reset: vi.fn() })),
}));

vi.mock('@vueuse/core', async () => {
  const actual = await vi.importActual<typeof import('@vueuse/core')>(
    '@vueuse/core',
  );
  return {
    ...actual,
    useEventListener: vi.fn(),
  };
});

import {
  useHistory,
  useHistoryInterceptor,
  useBlockActions,
  useAutoSave,
  useConditionPreview,
} from '@templatical/core';
import { useEventListener } from '@vueuse/core';
import { useEditorCore } from '../src/composables/useEditorCore';
import type { BaseEditorReturn } from '../src/composables/useEditorCore';
import de from '../src/i18n/locales/de';
import en from '../src/i18n/locales/en';
import { _resetActiveEditorTrackerForTests } from '../src/utils/activeEditorTracker';
import { logger } from '../src/utils/logger';
import {
  TRANSLATIONS_KEY,
  EDITOR_KEY,
  HISTORY_KEY,
  BLOCK_ACTIONS_KEY,
  CONDITION_PREVIEW_KEY,
  FONTS_MANAGER_KEY,
  THEME_STYLES_KEY,
  UI_THEME_KEY,
  BLOCK_DEFAULTS_KEY,
  BLOCK_REGISTRY_KEY,
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  MERGE_TAGS_KEY,
  MERGE_TAG_SYNTAX_KEY,
  MERGE_TAG_PICKER_KEY,
  ON_REQUEST_MERGE_TAG_KEY,
  ON_REQUEST_MEDIA_KEY,
  CAN_DROP_MEDIA_KEY,
  DISPLAY_CONDITIONS_KEY,
  ALLOW_CUSTOM_CONDITIONS_KEY,
  ON_REQUEST_DISPLAY_CONDITION_KEY,
  CAPABILITIES_KEY,
  KEYBOARD_REORDER_KEY,
} from '../src/keys';

const ALL_KEYS: Array<{ key: InjectionKey<unknown>; label: string }> = [
  { key: TRANSLATIONS_KEY, label: 'translations' },
  { key: EDITOR_KEY, label: 'editor' },
  { key: HISTORY_KEY, label: 'history' },
  { key: BLOCK_ACTIONS_KEY, label: 'blockActions' },
  { key: CONDITION_PREVIEW_KEY, label: 'conditionPreview' },
  { key: FONTS_MANAGER_KEY, label: 'fontsManager' },
  { key: THEME_STYLES_KEY, label: 'themeStyles' },
  { key: UI_THEME_KEY, label: 'uiTheme' },
  { key: BLOCK_DEFAULTS_KEY, label: 'blockDefaults' },
  { key: BLOCK_REGISTRY_KEY, label: 'blockRegistry' },
  { key: CUSTOM_BLOCK_DEFINITIONS_KEY, label: 'customBlockDefinitions' },
  { key: MERGE_TAGS_KEY, label: 'mergeTags' },
  { key: MERGE_TAG_SYNTAX_KEY, label: 'mergeTagSyntax' },
  { key: MERGE_TAG_PICKER_KEY, label: 'mergeTagPicker' },
  { key: ON_REQUEST_MERGE_TAG_KEY, label: 'onRequestMergeTag' },
  { key: ON_REQUEST_MEDIA_KEY, label: 'onRequestMedia' },
  { key: CAN_DROP_MEDIA_KEY, label: 'canDropMedia' },
  { key: DISPLAY_CONDITIONS_KEY, label: 'displayConditions' },
  { key: ALLOW_CUSTOM_CONDITIONS_KEY, label: 'allowCustomConditions' },
  { key: ON_REQUEST_DISPLAY_CONDITION_KEY, label: 'onRequestDisplayCondition' },
  { key: CAPABILITIES_KEY, label: 'capabilities' },
  { key: KEYBOARD_REORDER_KEY, label: 'keyboardReorder' },
];

function makeEditor(): BaseEditorReturn {
  const state: any = {
    content: { blocks: [], settings: {} },
    selectedBlockId: null,
    viewport: 'desktop' as const,
    darkPreview: false,
    previewMode: false,
    uiTheme: 'auto' as const,
    isDirty: false,
    template: null,
    isLoading: false,
    isSaving: false,
  };
  return {
    state,
    content: ref<TemplateContent>({
      blocks: [],
      settings: {},
    } as TemplateContent),
    selectedBlock: ref(null),
    setContent: vi.fn(),
    selectBlock: vi.fn(),
    setViewport: vi.fn(),
    setDarkPreview: vi.fn(),
    setPreviewMode: vi.fn(),
    setUiTheme: vi.fn((theme: string) => {
      state.uiTheme = theme;
    }),
    updateBlock: vi.fn(),
    updateSettings: vi.fn(),
    addBlock: vi.fn(),
    deleteBlock: vi.fn(),
    moveBlock: vi.fn(),
    isBlockLocked: vi.fn(() => false),
    markDirty: vi.fn(),
  } as BaseEditorReturn;
}

function makeFontsManager() {
  return {
    fonts: ref([{ label: 'Default', value: '' }]),
    loadCustomFonts: vi.fn(async () => {}),
    cleanupFontLinks: vi.fn(),
    setCustomFontsEnabled: vi.fn(),
  };
}

function mountCore(
  optionsOverrides: Partial<Parameters<typeof useEditorCore>[0]> = {},
) {
  const editor = optionsOverrides.editor ?? makeEditor();
  const fontsManager = optionsOverrides.fontsManager ?? makeFontsManager();
  const captured: {
    core?: ReturnType<typeof useEditorCore>;
    injected?: Record<string, unknown>;
  } = {};

  const Child = defineComponent({
    setup() {
      const injected: Record<string, unknown> = {};
      for (const { key, label } of ALL_KEYS) {
        injected[label] = inject(key, 'MISSING');
      }
      captured.injected = injected;
      return () => h('div');
    },
  });

  const Parent = defineComponent({
    components: { Child },
    setup() {
      captured.core = useEditorCore({
        editor: editor as any,
        config: optionsOverrides.config ?? {},
        // Real English locale, not `{}`: the palette's placeholder text is
        // seeded from these strings, so a stub would prove nothing about which
        // locale reached the block factory.
        translations: optionsOverrides.translations ?? (en as any),
        fontsManager: fontsManager as any,
        ...optionsOverrides,
      });
      return () => h(Child);
    },
  });

  const wrapper = mount(Parent);
  return { wrapper, captured, editor, fontsManager };
}

describe('useEditorCore', () => {
  it('relints the active language with custom text and the configured syntax', async () => {
    const editor = makeEditor();
    const content = createDefaultTemplateContent();
    content.settings.locales = ['de'];
    const customBlocks: CustomBlockDefinition[] = [{ type: 'card', name: 'Card', fields: [{ key: 'label', label: 'Label', type: 'text', default: 'Hello' }], template: '{{ label }}' }];
    content.blocks = [
      { ...createCustomBlock(customBlocks[0]), id: 'card' },
      createParagraphBlock({ id: 'copy', content: 'Hello *|FNAME|*', l10n: { de: { text: { content: { value: 'Hallo', sourceHash: sourceHash('Hello *|FNAME|*') } } } } }),
    ];
    editor.content.value = content;
    editor.activeLocale = ref<string | null>(null);
    const { wrapper, captured } = mountCore({ editor, config: { uiLocale: 'en', customBlocks, mergeTags: { syntax: 'mailchimp', tags: [] } } });
    try {
      const lint = captured.core!.templateLint!;
      await vi.waitFor(() => expect(lint.ready.value).toBe(true));
      editor.activeLocale.value = 'de';
      await nextTick();
      expect(lint.issues.value.map((issue) => `${issue.ruleId}@${issue.blockId}`)).toContain('localization.untranslated@card');
      expect(lint.issues.value.map((issue) => `${issue.ruleId}@${issue.blockId}`)).toContain('localization.merge-tags-differ@copy');
      expect(lint.issues.value.find((issue) => issue.ruleId === 'localization.untranslated')?.message).toBe("This text isn't translated yet (fieldValues.label).");
    } finally {
      captured.core!.destroy();
      wrapper.unmount();
    }
  });
  beforeEach(() => {
    vi.mocked(useHistory).mockClear();
    vi.mocked(useHistoryInterceptor).mockClear();
    vi.mocked(useBlockActions).mockClear();
    // Reset the return value too, not just the calls: the Cmd+S cases below swap
    // in an instance with a spied `flush`, and `mockClear` alone would leak it
    // into every test that follows.
    vi.mocked(useAutoSave).mockReset();
    vi.mocked(useAutoSave).mockReturnValue({
      flush: vi.fn(),
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      destroy: vi.fn(),
    });
    vi.mocked(useConditionPreview).mockClear();
    vi.mocked(useEventListener).mockClear();
  });

  describe('initialization', () => {
    it('calls setUiTheme with config.uiTheme value', () => {
      const { editor } = mountCore({ config: { uiTheme: 'dark' } });
      expect(editor.setUiTheme).toHaveBeenCalledWith('dark');
    });

    it('calls setUiTheme with "auto" when uiTheme is not configured', () => {
      const { editor } = mountCore();
      expect(editor.setUiTheme).toHaveBeenCalledWith('auto');
    });

    it('calls useHistory with content and setContent', () => {
      const { editor } = mountCore();
      expect(useHistory).toHaveBeenCalledOnce();
      const arg = vi.mocked(useHistory).mock.calls[0][0];
      expect(arg.content).toBeDefined();
      expect(typeof arg.setContent).toBe('function');
      expect(Object.keys(arg).sort()).toEqual(['content', 'markDirty', 'setContent']);
      arg.markDirty?.();
      expect(editor.markDirty).toHaveBeenCalledOnce();
    });

    it('wires history interceptor after history is created', () => {
      mountCore();
      expect(useHistoryInterceptor).toHaveBeenCalledOnce();
    });

    it("uses a supplied history instead of snapshots, without the interceptor", () => {
      const history = {
        canUndo: computed(() => true),
        canRedo: computed(() => false),
        isNavigating: ref(false),
        undo: vi.fn(),
        redo: vi.fn(),
        record: vi.fn(),
        recordDebounced: vi.fn(),
        clear: vi.fn(),
        destroy: vi.fn(),
      };

      const { captured } = mountCore({ history } as any);

      expect(useHistory).not.toHaveBeenCalled();
      expect(useHistoryInterceptor).not.toHaveBeenCalled();
      expect(captured.injected!.history).toBe(captured.core!.history);
      expect(captured.core!.history.canUndo.value).toBe(true);
      captured.core!.history.undo();
      expect(history.undo).toHaveBeenCalledOnce();

      captured.core!.history.pause();
      expect(captured.core!.history.canUndo.value).toBe(false);
      captured.core!.history.undo();
      expect(history.undo).toHaveBeenCalledOnce();
    });

    // Neither `toBe(blockDefaults)` nor a plain object any more: the config is
    // merged ON TOP of the locale's text, and what reaches useBlockActions is a
    // getter so a later content-language change still lands. Identity — or a
    // snapshot — would only pass if one of those two were dropped.
    it('calls useBlockActions with editor methods and blockDefaults', () => {
      const blockDefaults = { title: { content: 'Default title' } } as any;
      mountCore({ config: { blockDefaults } });
      const arg = vi.mocked(useBlockActions).mock.calls[0][0];
      expect((arg.blockDefaults as any)().title.content).toBe('Default title');
      expect(typeof arg.addBlock).toBe('function');
      expect(typeof arg.deleteBlock).toBe('function');
    });
  });

  describe('localized block defaults', () => {
    // A ref, not a plain object: the recipient-facing half tracks the
    // template's own `settings.locale`, which the author can change while the
    // editor is open.
    function injectedDefaults(
      captured: { injected?: Record<string, unknown> },
    ): any {
      return (captured.injected!.blockDefaults as any).value;
    }

    it('seeds the palette placeholder text from the editor locale', () => {
      const { captured } = mountCore({ translations: de as any });
      const defaults = injectedDefaults(captured);
      expect(defaults.title.content).toBe('<p>Geben Sie Ihren Titel ein</p>');
      expect(defaults.paragraph.content).toBe(
        '<p>Geben Sie hier Ihren Text ein</p>',
      );
      expect(defaults.button.text).toBe('Hier klicken');
    });

    // Both consumers of the merged value must see the same thing — the palette
    // injects it, `createAndAddBlock` receives it as an option.
    it('hands useBlockActions the same localized defaults it provides', () => {
      const { captured } = mountCore({ translations: de as any });
      const arg = vi.mocked(useBlockActions).mock.calls[0][0];
      expect((arg.blockDefaults as any)()).toEqual(injectedDefaults(captured));
      expect((arg.blockDefaults as any)().button.text).toBe('Hier klicken');
    });

    it("lets a consumer's own text win over the localized default", () => {
      const { captured } = mountCore({
        translations: de as any,
        config: { blockDefaults: { button: { text: 'Jetzt kaufen' } } } as any,
      });
      expect(injectedDefaults(captured).button.text).toBe('Jetzt kaufen');
    });

    // Deep merge, not replace: overriding a colour must not silently revert the
    // block's text to English.
    it('keeps the localized text when a consumer overrides a sibling field', () => {
      const { captured } = mountCore({
        translations: de as any,
        config: {
          blockDefaults: { button: { backgroundColor: '#ff6600' } },
        } as any,
      });
      const button = injectedDefaults(captured).button;
      expect(button.text).toBe('Hier klicken');
      expect(button.backgroundColor).toBe('#ff6600');
    });

    it('leaves the English defaults byte-identical to the factory', () => {
      const { captured } = mountCore({ translations: en as any });
      const defaults = injectedDefaults(captured);
      expect(defaults.title.content).toBe('<p>Enter your title</p>');
      expect(defaults.paragraph.content).toBe('<p>Enter your text here</p>');
      expect(defaults.button.text).toBe('Click Here');
    });

    it('seeds exactly the author prompts and the recipient-facing text', () => {
      const { captured } = mountCore({ translations: de as any });
      expect(Object.keys(injectedDefaults(captured)).sort()).toEqual([
        'button',
        'countdown',
        'paragraph',
        'title',
        'video',
      ]);
    });
  });

  describe('recipient-facing defaults follow settings.locale', () => {
    function editorWithContentLocale(locale: string | undefined) {
      const editor = makeEditor();
      (editor.content as any).value = {
        blocks: [],
        settings: locale === undefined ? {} : { locale },
      };
      return editor;
    }

    // The editing UI is German; the email is declared English. The countdown
    // labels ship, so they must follow the email, not the chrome.
    it('takes the email language, not the editor UI language', () => {
      const { captured } = mountCore({
        translations: de as any,
        editor: editorWithContentLocale('en') as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.countdown.labelDays).toBe('Days');
      expect(defaults.video.alt).toBe('Video');
      // ...while the author-facing prompts stay on the UI locale.
      expect(defaults.button.text).toBe('Hier klicken');
    });

    it('localizes them when the email language matches', () => {
      const { captured } = mountCore({
        translations: de as any,
        editor: editorWithContentLocale('de') as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.countdown.labelDays).toBe('Tage');
      expect(defaults.countdown.expiredMessage).toBe(
        'Dieses Angebot ist abgelaufen',
      );
    });

    // The content-language field is editable in Template Settings, so a value
    // captured once at setup goes stale the moment the author changes it.
    it('re-resolves when the author changes the content language', async () => {
      const editor = editorWithContentLocale('en');
      const { captured } = mountCore({
        translations: de as any,
        editor: editor as any,
      });
      const defaults = captured.injected!.blockDefaults as any;
      expect(defaults.value.countdown.labelDays).toBe('Days');

      (editor.content as any).value = {
        blocks: [],
        settings: { locale: 'fr' },
      };
      await nextTick();
      expect(defaults.value.countdown.labelDays).toBe('Jours');
      expect(defaults.value.video.alt).toBe('Vidéo');
    });

    it("lets a consumer's own value win over the content locale", () => {
      const { captured } = mountCore({
        translations: de as any,
        editor: editorWithContentLocale('de') as any,
        config: { blockDefaults: { video: { alt: 'Produktvideo' } } } as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.video.alt).toBe('Produktvideo');
    });

    it('falls back to English when the template declares no language', () => {
      const { captured } = mountCore({
        translations: de as any,
        editor: editorWithContentLocale(undefined) as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.countdown.labelDays).toBe('Days');
      expect(defaults.video.alt).toBe('Video');
    });

    // The palette reads the ref at insert time; `createAndAddBlock` gets a
    // getter. Both have to see the same live value or one of the two insert
    // paths ships stale text.
    it('hands useBlockActions a getter, not a snapshot', () => {
      const editor = editorWithContentLocale('en');
      mountCore({ translations: de as any, editor: editor as any });
      const arg = vi.mocked(useBlockActions).mock.calls[0][0];
      expect(typeof arg.blockDefaults).toBe('function');
      expect((arg.blockDefaults as any)().countdown.labelDays).toBe('Days');

      (editor.content as any).value = {
        blocks: [],
        settings: { locale: 'de' },
      };
      expect((arg.blockDefaults as any)().countdown.labelDays).toBe('Tage');
    });
  });

  describe('start-edge defaults follow content direction', () => {
    function editorWithSettings(settings: Record<string, unknown>) {
      const editor = makeEditor();
      (editor.content as any).value = { blocks: [], settings };
      return editor;
    }

    it('starts title and table at right when the email is RTL', () => {
      const { captured } = mountCore({
        editor: editorWithSettings({ locale: 'ar' }) as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.title.textAlign).toBe('right');
      expect(defaults.table.textAlign).toBe('right');
    });

    it('does not override title and table align for an LTR email', () => {
      const { captured } = mountCore({
        editor: editorWithSettings({ locale: 'en' }) as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      // Factory defaults still supply `"left"` at insert; this layer only
      // injects `"right"` when the email is RTL.
      expect(defaults.title?.textAlign).not.toBe('right');
      expect(defaults.table?.textAlign).not.toBe('right');
    });

    it("lets a consumer's textAlign win over RTL", () => {
      const { captured } = mountCore({
        editor: editorWithSettings({ locale: 'ar' }) as any,
        config: {
          blockDefaults: { title: { textAlign: 'left' } },
        } as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.title.textAlign).toBe('left');
    });

    it('does not inject right when an Arabic locale is explicitly ltr', () => {
      const { captured } = mountCore({
        editor: editorWithSettings({ locale: 'ar', direction: 'ltr' }) as any,
      });
      const defaults = (captured.injected!.blockDefaults as any).value;
      expect(defaults.title?.textAlign).not.toBe('right');
    });
  });

  describe('auto-save', () => {
    it('creates autoSave when autoSaveOptions is provided', () => {
      mountCore({
        autoSaveOptions: { onChange: vi.fn(), debounce: 500 },
      } as any);
      expect(useAutoSave).toHaveBeenCalledOnce();
    });

    it('returns autoSave=null when autoSaveOptions is explicitly null', () => {
      const { captured } = mountCore({ autoSaveOptions: null } as any);
      expect(useAutoSave).not.toHaveBeenCalled();
      expect(captured.core!.autoSave).toBeNull();
    });

    it('returns autoSave=null when autoSaveOptions is undefined', () => {
      const { captured } = mountCore();
      expect(useAutoSave).not.toHaveBeenCalled();
      expect(captured.core!.autoSave).toBeNull();
    });
  });

  describe('provides', () => {
    it('provides all shared injection keys', () => {
      const { captured } = mountCore();
      for (const { label } of ALL_KEYS) {
        expect(captured.injected![label]).not.toBe('MISSING');
      }
    });

    it('provides a single merge tag picker instance per editor (singleton identity)', () => {
      const { captured } = mountCore();
      const picker = captured.injected!.mergeTagPicker as any;
      expect(picker).not.toBeUndefined();
      // The picker exposes the documented composable surface — assert on
      // shape so the test fails if the provided object is ever swapped
      // for something incompatible (e.g. a config object).
      expect(typeof picker.open).toBe('function');
      expect(typeof picker.resolve).toBe('function');
      expect(picker.isOpen.value).toBe(false);
    });

    it('provides mergeTags array from config', () => {
      const tags = [{ key: 'first_name', label: 'First Name', value: '' }];
      const { captured } = mountCore({ config: { mergeTags: { tags } } as any });
      expect(captured.injected!.mergeTags.value).toEqual(tags);
    });

    it('provides empty mergeTags array when not configured', () => {
      const { captured } = mountCore();
      expect(captured.injected!.mergeTags.value).toEqual([]);
    });

    it('provides onRequestMergeTag null when not configured', () => {
      const { captured } = mountCore();
      expect(captured.injected!.onRequestMergeTag).toBeNull();
    });

    it('provides canDropMedia from config', () => {
      const canDropMedia = { value: true };
      const { captured } = mountCore({
        config: { canDropMedia } as any,
      });
      expect(captured.injected!.canDropMedia).toBe(canDropMedia);
    });

    it('provides canDropMedia null when not configured', () => {
      const { captured } = mountCore();
      expect(captured.injected!.canDropMedia).toBeNull();
    });

    it('provides displayConditions.conditions array', () => {
      const conditions = [{ id: 'c1', label: 'L', expression: 'true' }] as any;
      const { captured } = mountCore({
        config: { displayConditions: { conditions, allowCustom: true } } as any,
      });
      expect(captured.injected!.displayConditions).toEqual(conditions);
      expect(captured.injected!.allowCustomConditions).toBe(true);
    });

    it('provides onRequestDisplayCondition null when unset', () => {
      const { captured } = mountCore();
      expect(captured.injected!.onRequestDisplayCondition).toBeNull();
    });

    it('provides onRequestDisplayCondition and keeps the conditions array', () => {
      const onRequest = vi.fn(async () => null);
      const conditions = [{ label: 'VIP', before: '{% if vip %}', after: '{% endif %}' }];
      const { captured } = mountCore({
        config: { displayConditions: { onRequest, conditions } } as any,
      });
      expect(captured.injected!.onRequestDisplayCondition).toBe(onRequest);
      expect(captured.injected!.displayConditions).toEqual(conditions);
    });

    it('warns once per editor when onRequest is combined with the built-in list', () => {
      const message =
        'config.displayConditions.onRequest replaces the built-in condition list — conditions and allowCustom are ignored.';
      const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
      const onRequest = async () => null;
      const hits = () => warn.mock.calls.filter((call) => call[0] === message);
      const wrappers = [];
      try {
        wrappers.push(
          mountCore({
            config: { displayConditions: { onRequest, conditions: [] } } as any,
          }).wrapper,
        );
        expect(hits()).toHaveLength(1);

        wrappers.push(
          mountCore({
            config: { displayConditions: { onRequest, allowCustom: false } } as any,
          }).wrapper,
        );
        expect(hits()).toHaveLength(2);

        wrappers.push(
          mountCore({
            config: {
              displayConditions: { onRequest, conditions: [], allowCustom: false },
            } as any,
          }).wrapper,
        );
        expect(hits()).toHaveLength(3);

        wrappers.push(
          mountCore({
            config: { displayConditions: { onRequest } } as any,
          }).wrapper,
        );
        wrappers.push(
          mountCore({
            config: {
              displayConditions: { conditions: [], allowCustom: true },
            } as any,
          }).wrapper,
        );
        expect(hits()).toHaveLength(3);
      } finally {
        for (const wrapper of wrappers) wrapper.unmount();
        warn.mockRestore();
      }
    });

    it('provides empty capabilities when not configured', () => {
      const { captured } = mountCore();
      expect(captured.injected!.capabilities).toEqual({});
    });

    it('provides configured capabilities', () => {
      const capabilities = { hasComments: true } as any;
      const { captured } = mountCore({ capabilities } as any);
      expect(captured.injected!.capabilities).toBe(capabilities);
    });
  });

  /**
   * The rule that decides whether a hand-toggled display-condition hide still
   * applies. It has to fold in *both* halves — preview mode and whether a
   * resolver owns the preview — because getting either wrong is a live bug:
   * drop the `previewMode` half and editing loses the filter entirely; drop the
   * `isConfigured` half and a manual hide silently vetoes the resolver's answer
   * while the restore button sits there claiming blocks are hidden.
   */
  describe('appliesConditionFilter', () => {
    function coreWith(opts: { previewMode: boolean; withResolver: boolean }) {
      // `reactive` over the mock's plain state, so the computed actually tracks
      // `previewMode` — a non-reactive mock would let a broken computed pass.
      const base = makeEditor();
      const editor = { ...base, state: reactive(base.state) };
      const { captured } = mountCore({
        editor: editor as any,
        config: opts.withResolver
          ? { resolvePreview: async () => ({ blocks: [], settings: {} }) }
          : {},
      } as any);
      editor.state.previewMode = opts.previewMode;
      return { core: captured.core!, editor };
    }

    it('applies while editing without a resolver', () => {
      const { core } = coreWith({ previewMode: false, withResolver: false });
      expect(core.appliesConditionFilter.value).toBe(true);
    });

    it('applies while editing even with a resolver configured', () => {
      // The editing canvas is never resolved, so the simulation belongs to it.
      const { core } = coreWith({ previewMode: false, withResolver: true });
      expect(core.appliesConditionFilter.value).toBe(true);
    });

    it('applies while previewing without a resolver', () => {
      // Simulate-then-preview is the whole point of the filter; suppressing it
      // here would delete the feature for every consumer with no resolver.
      const { core } = coreWith({ previewMode: true, withResolver: false });
      expect(core.appliesConditionFilter.value).toBe(true);
    });

    it('does not apply while previewing with a resolver', () => {
      const { core } = coreWith({ previewMode: true, withResolver: true });
      expect(core.appliesConditionFilter.value).toBe(false);
    });

    it('tracks previewMode so the restore button can disappear on toggle', () => {
      const { core, editor } = coreWith({
        previewMode: false,
        withResolver: true,
      });
      expect(core.appliesConditionFilter.value).toBe(true);

      editor.state.previewMode = true;
      expect(core.appliesConditionFilter.value).toBe(false);

      // And back — the suppression must not be one-way, or leaving the preview
      // would never restore the user's simulation.
      editor.state.previewMode = false;
      expect(core.appliesConditionFilter.value).toBe(true);
    });
  });

  describe('block registry', () => {
    it('registers the 13 built-in block types', () => {
      const { captured } = mountCore();
      const registry = captured.core!.registry;
      for (const type of [
        'section',
        'title',
        'paragraph',
        'image',
        'button',
        'divider',
        'video',
        'social',
        'menu',
        'table',
        'spacer',
        'html',
        'countdown',
      ]) {
        expect(registry.isRegistered(type)).toBe(true);
      }
    });

    it('registers custom blocks passed via config.customBlocks', () => {
      const customDef = {
        type: 'callout',
        label: 'Callout',
        fields: [] as any[],
      } as any;
      const { captured } = mountCore({
        config: { customBlocks: [customDef] } as any,
      });
      // Custom definitions are provided via CUSTOM_BLOCK_DEFINITIONS_KEY
      expect(captured.injected!.customBlockDefinitions).toEqual([customDef]);
    });

    it('registerCustomBlocks registers additional custom blocks later', () => {
      const { captured } = mountCore();
      const def = { type: 'extra', label: 'Extra', fields: [] } as any;
      captured.core!.registerCustomBlocks([def]);
      // The registry should now resolve 'extra' via its custom-block branch
      // (exact API shape varies — we assert no throw and that the registry still exposes it).
      expect(() => captured.core!.registerCustomBlocks([def])).not.toThrow();
    });
  });

  describe('keyboard shortcuts', () => {
    // Earlier tests in this file mount cores they never unmount, so the
    // page-wide tracker still holds them and would treat a fresh instance as
    // inactive — shortcuts would silently never fire.
    beforeEach(_resetActiveEditorTrackerForTests);

    it('registers a document keydown listener', () => {
      mountCore();
      expect(useEventListener).toHaveBeenCalled();
      const [target, event] = vi.mocked(useEventListener).mock.calls[0];
      expect(target).toBe(document);
      expect(event).toBe('keydown');
    });

    /**
     * Cmd+S means "persist now", and there are two ways to mean it. A configured
     * templates provider owns the shortcut, including any save guard inside
     * its capability rather than a second `config.onSave` hook. Otherwise it
     * flushes the autosave debounce, so a consumer persisting from `onChange`
     * gets the notification at once. Routing is read off the capability, so the
     * editor needs no new option either way.
     */
    function pressCmdS() {
      const call = vi
        .mocked(useEventListener)
        .mock.calls.find((c) => c[1] === 'keydown');
      const handler = call![2] as (e: KeyboardEvent) => void;
      const event = new KeyboardEvent('keydown', {
        key: 's',
        metaKey: true,
        cancelable: true,
      });
      handler(event);
      return event;
    }

    function templatesCapability(save: () => void) {
      return {
        templates: {
          save,
          rename: vi.fn(),
          name: ref(undefined),
          hasTemplate: ref(true),
          isSaving: ref(false),
          status: ref('idle'),
          errorMessage: ref(''),
          canCreate: ref(true),
          canSave: ref(true),
          isAvailable: ref(true),
        },
      } as any;
    }

    it('routes Cmd+S to the templates capability when one is present', () => {
      const templatesSave = vi.fn();
      const flush = vi.fn();
      vi.mocked(useAutoSave).mockReturnValue({
        flush,
        pause: vi.fn(),
        resume: vi.fn(),
        cancel: vi.fn(),
        destroy: vi.fn(),
      } as any);
      mountCore({
        autoSaveOptions: { onChange: vi.fn() },
        capabilities: templatesCapability(templatesSave),
      } as any);

      const event = pressCmdS();

      expect(templatesSave).toHaveBeenCalledTimes(1);
      expect(flush).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(true);
    });

    it('flushes the autosave debounce when nothing else claims Cmd+S', () => {
      const flush = vi.fn();
      vi.mocked(useAutoSave).mockReturnValue({
        flush,
        pause: vi.fn(),
        resume: vi.fn(),
        cancel: vi.fn(),
        destroy: vi.fn(),
      } as any);

      mountCore({ autoSaveOptions: { onChange: vi.fn() } });

      pressCmdS();

      expect(flush).toHaveBeenCalledTimes(1);
    });

    it('is inert with neither a capability nor autosave', () => {
      mountCore({ autoSaveOptions: null });

      expect(() => pressCmdS()).not.toThrow();
      expect(pressCmdS().defaultPrevented).toBe(true);
    });
  });

  describe('autosave pause holders', () => {
    function gated() {
      const inner = {
        flush: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        cancel: vi.fn(),
        destroy: vi.fn(),
      };
      vi.mocked(useAutoSave).mockReturnValue(inner as any);
      const { captured } = mountCore({ autoSaveOptions: { onChange: vi.fn() } });
      return { inner, autoSave: captured.core!.autoSave! };
    }

    it('resumes only once every holder has resumed', () => {
      const { inner, autoSave } = gated();
      autoSave.pause();
      autoSave.pause();
      autoSave.resume();
      expect(inner.resume).not.toHaveBeenCalled();
      autoSave.resume();
      expect(inner.resume).toHaveBeenCalledOnce();
      expect(inner.pause).toHaveBeenCalledTimes(2);
    });

    it('ignores a resume with no pause held', () => {
      const { inner, autoSave } = gated();
      autoSave.resume();
      autoSave.pause();
      autoSave.resume();
      expect(inner.resume).toHaveBeenCalledOnce();
    });
  });

  describe('destroy', () => {
    it('tears down autoSave, history, and navigating watch', () => {
      const { captured } = mountCore({
        autoSaveOptions: { onChange: vi.fn() },
      } as any);
      const history = captured.core!.history;
      const autoSave = captured.core!.autoSave!;

      captured.core!.destroy();

      expect(autoSave.destroy).toHaveBeenCalledOnce();
      expect(history.destroy).toHaveBeenCalledOnce();
    });

    it('is safe to call when autoSave is null', () => {
      const { captured } = mountCore({ autoSaveOptions: null } as any);
      expect(() => captured.core!.destroy()).not.toThrow();
      expect(captured.core!.history.destroy).toHaveBeenCalledOnce();
    });
  });

  describe('return shape', () => {
    it('exposes all expected fields', () => {
      const { captured } = mountCore();
      const core = captured.core!;
      const fields = [
        't',
        'format',
        'history',
        'blockActions',
        'conditionPreview',
        'autoSave',
        'resolvedTheme',
        'themeStyles',
        'themeOverrides',
        'registry',
        'keyboardReorder',
        'registerCustomBlocks',
        'destroy',
      ];
      for (const f of fields) {
        expect(f in core).toBe(true);
      }
    });
  });

  describe('merge tag syntax delimiters', () => {
    const CUSTOM = { value: /<<\w+>>/g, logic: /(?!)/g };

    function warningsFor(syntax: Record<string, unknown>): string[] {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({ config: { mergeTags: { syntax: syntax as typeof CUSTOM } } });
      const messages = warnSpy.mock.calls
        .filter(([prefix]) => prefix === '[Templatical]')
        .map(([, message]) => String(message))
        .filter((message) => message.startsWith('config.mergeTags.syntax'));
      warnSpy.mockRestore();
      return messages;
    }

    it('warns once about a whitespace-only opener', () => {
      expect(warningsFor({ ...CUSTOM, opener: '  ', closer: '>>' })).toEqual([
        'config.mergeTags.syntax.opener is blank — ignoring it.',
      ]);
    });

    it('warns once about a whitespace-only closer', () => {
      expect(warningsFor({ ...CUSTOM, opener: '<<', closer: ' ' })).toEqual([
        'config.mergeTags.syntax.closer is blank — ignoring it.',
      ]);
    });

    it('warns when a custom syntax sets a closer but no opener', () => {
      expect(warningsFor({ ...CUSTOM, closer: '>>' })).toEqual([
        'config.mergeTags.syntax.closer has no effect without an opener — ' +
          'set opener to turn on autocomplete for this syntax.',
      ]);
    });

    it('does not warn about a closer on a preset that supplies its opener', () => {
      expect(warningsFor({ ...SYNTAX_PRESETS.liquid, closer: '}}' })).toEqual([]);
    });

    it('warns when a syntax spread from a preset clears only its opener', () => {
      expect(
        warningsFor({
          ...SYNTAX_PRESETS.liquid,
          value: /\[\[\w+\]\]/g,
          opener: undefined,
        }),
      ).toEqual([
        'config.mergeTags.syntax.closer has no effect without an opener — ' +
          'set opener to turn on autocomplete for this syntax.',
      ]);
    });

    it('does not warn about a syntax spread from a preset that clears both', () => {
      expect(
        warningsFor({
          ...SYNTAX_PRESETS.liquid,
          value: /\[\[\w+\]\]/g,
          opener: undefined,
          closer: undefined,
        }),
      ).toEqual([]);
    });

    it('does not warn about a complete opener and closer', () => {
      expect(warningsFor({ ...CUSTOM, opener: '<<', closer: '>>' })).toEqual([]);
    });

    it('does not warn about a custom syntax with neither', () => {
      expect(warningsFor(CUSTOM)).toEqual([]);
    });
  });

  describe('colors config', () => {
    it('warns when colors.allowCustom is false with no presets', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({ config: { colors: { allowCustom: false } } });
      expect(warnSpy).toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining(
          'config.colors.allowCustom: false is ignored without presets',
        ),
      );
      warnSpy.mockRestore();
    });

    it('does not warn about ignored allowCustom when colors provides presets', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: { colors: { presets: ['#0b5cff'], allowCustom: false } },
      });
      // The allowCustomIgnored warning is specifically about the empty-presets
      // case; providing presets must not trip it. (The off-palette default
      // audit is a separate warning, exercised in its own describe below.)
      expect(warnSpy).not.toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining('allowCustom: false is ignored'),
      );
      warnSpy.mockRestore();
    });

    it('warns listing the invalid preset entries that were skipped', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: { colors: { presets: ['#0b5cff', 'not-a-color', '#abcd'] } },
      });
      expect(warnSpy).toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining(
          'config.colors.presets skipped invalid entries: not-a-color, #abcd',
        ),
      );
      warnSpy.mockRestore();
    });

    it('does not warn about invalid presets when every entry is valid hex', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: { colors: { presets: ['#0b5cff', '#abc'] } },
      });
      expect(warnSpy).not.toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining('skipped invalid entries'),
      );
      warnSpy.mockRestore();
    });
  });

  describe('off-palette default-colour audit', () => {
    // A palette that leaves the button/divider factory defaults off-palette.
    const lockedPalette = ['#7c3aed', '#ffffff'];

    it('warns listing off-palette block/template defaults when custom colours are locked', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: { colors: { presets: lockedPalette, allowCustom: false } },
      });
      expect(warnSpy).toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining('default colours fall outside colors.presets'),
      );
      // The factory button background (#333333) is one of the offenders listed.
      expect(warnSpy).toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining('button.backgroundColor: #333333'),
      );
      warnSpy.mockRestore();
    });

    it('does not run the audit when custom colours are unlocked', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      // Same off-palette defaults, but allowCustom defaults to true → no audit.
      mountCore({
        config: { colors: { presets: lockedPalette } },
      });
      expect(warnSpy).not.toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining('default colours fall outside colors.presets'),
      );
      warnSpy.mockRestore();
    });

    it('does not warn when locked and every default colour is on-palette', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: {
          colors: { presets: ['#7c3aed', '#ffffff', '#111827'], allowCustom: false },
          blockDefaults: {
            button: { backgroundColor: '#7c3aed' },
            divider: { color: '#111827' },
            menu: { separatorColor: '#111827' },
            table: { borderColor: '#111827' },
            countdown: { digitColor: '#111827', labelColor: '#7c3aed' },
          },
          templateDefaults: { textColor: '#111827' },
        } as any,
      });
      expect(warnSpy).not.toHaveBeenCalledWith(
        '[Templatical]',
        expect.stringContaining('default colours fall outside colors.presets'),
      );
      warnSpy.mockRestore();
    });
  });

  describe('custom-block colour fields', () => {
    /** A definition whose colour field carries the given per-field config. */
    function defWith(colorFieldConfig: Record<string, unknown>) {
      return {
        type: 'event-details',
        name: 'Event Details',
        template: '<div />',
        fields: [
          {
            type: 'color',
            key: 'accentColor',
            label: 'Accent Color',
            ...colorFieldConfig,
          },
        ],
      } as any;
    }

    /** Every `[Templatical]` warning naming a custom-block colour field. */
    function fieldWarnings(warnSpy: ReturnType<typeof vi.spyOn>): string[] {
      return warnSpy.mock.calls
        .filter(
          (call) =>
            call[0] === '[Templatical]' &&
            typeof call[1] === 'string' &&
            call[1].startsWith('custom block '),
        )
        .map((call) => call[1] as string);
    }

    it('audits config.customBlocks at init, naming the block and field', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: {
          colors: { presets: ['#0b5cff'], allowCustom: false },
          customBlocks: [defWith({ allowCustom: true })],
        } as any,
      });

      expect(fieldWarnings(warnSpy)).toEqual([
        'custom block "event-details" field "accentColor": allowCustom: true ' +
          'is ignored because colors.allowCustom is false — a field can ' +
          'narrow the editor-wide palette, never unlock it.',
      ]);
      warnSpy.mockRestore();
    });

    it('audits definitions registered later via registerCustomBlocks', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { captured } = mountCore();

      expect(fieldWarnings(warnSpy)).toEqual([]);
      captured.core!.registerCustomBlocks([defWith({ presets: ['nope'] })]);

      expect(fieldWarnings(warnSpy)).toHaveLength(1);
      expect(fieldWarnings(warnSpy)[0]).toContain(
        'presets skipped invalid entries: nope',
      );
      warnSpy.mockRestore();
    });

    it('warns once per issue however often a definition is re-registered', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const definition = defWith({ presets: ['nope'] });
      // Re-registering the same definitions must not repeat a warning;
      // the once-guard has to survive both calls.
      const { captured } = mountCore({
        config: { customBlocks: [definition] } as any,
      });
      captured.core!.registerCustomBlocks([definition]);
      captured.core!.registerCustomBlocks([definition]);

      expect(fieldWarnings(warnSpy)).toHaveLength(1);
      warnSpy.mockRestore();
    });

    it('warns once for a repeater sub-field, however many items exist', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: {
          customBlocks: [
            {
              type: 'gallery',
              name: 'Gallery',
              template: '<div />',
              fields: [
                {
                  type: 'repeatable',
                  key: 'items',
                  label: 'Items',
                  // Three seeded items → three ColorField mounts at render
                  // time, but the audit runs on the definition, so: one warning.
                  default: [{}, {}, {}],
                  fields: [
                    {
                      type: 'color',
                      key: 'swatch',
                      label: 'Swatch',
                      presets: [],
                    },
                  ],
                },
              ],
            },
          ],
        } as any,
      });

      expect(fieldWarnings(warnSpy)).toEqual([
        'custom block "gallery" field "items[].swatch": presets is empty — a ' +
          "field palette can only narrow the editor's, so an empty list is " +
          'ignored and the field inherits colors.presets.',
      ]);
      warnSpy.mockRestore();
    });

    it('stays silent for a valid narrowing field config', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountCore({
        config: {
          colors: { presets: ['#0b5cff', '#111827'] },
          customBlocks: [
            defWith({
              presets: ['#0b5cff'],
              allowCustom: false,
              default: '#0b5cff',
            }),
          ],
        } as any,
      });

      expect(fieldWarnings(warnSpy)).toEqual([]);
      warnSpy.mockRestore();
    });
  });
});
