import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { inlineStyleCssPlugin } from '../../packages/editor/scripts/inline-style-css-plugin.ts';
import { readBuildInfo } from './scripts/build-info.ts';

const packagesDir = resolve(import.meta.dirname, '../../packages');
const editorEntry = resolve(packagesDir, 'editor/src/index.ts');

export default defineConfig({
    // The SDK version and commit this build runs, shown in the settings menu
    // and the Export dialog (src/host/BuildInfo.vue).
    define: {
        __PG_BUILD_INFO__: JSON.stringify(
            readBuildInfo(resolve(import.meta.dirname, '../..')),
        ),
    },
    plugins: [
        vue({
            template: {
                compilerOptions: {
                    // the editor registers its vanilla-colorful picker as <tpl-hex-color-picker>
                    isCustomElement: (tag) => tag === 'tpl-hex-color-picker',
                },
            },
        }),
        tailwindcss(),
        // Editor consumes `virtual:editor-css`; playground resolves workspace
        // editor source directly so it needs the plugin too. `ownedRoots`
        // keeps the playground's own CSS (Tailwind preflight included) out of
        // the editor's shadow root, so the canvas renders as it does for npm
        // and CDN installs. The media library renders inside the editor.
        inlineStyleCssPlugin({
            fallbackSourcePath: resolve(packagesDir, 'editor/src/styles/index.css'),
            ownedRoots: [
                resolve(packagesDir, 'editor/src'),
                resolve(packagesDir, 'media-library/src'),
            ],
        }),
    ],
    resolve: {
        // Deduplicate vue and @vue/reactivity so they share one reactive system.
        // Core package imports from @vue/reactivity; editor components import from vue.
        dedupe: ['vue', '@vue/reactivity'],
        alias: [
            // Exact: a string alias for `@templatical/types` is a prefix and
            // resolves `@templatical/types/internal` to `index.ts/internal`.
            {
                find: /^@templatical\/types\/internal$/,
                replacement: resolve(packagesDir, 'types/src/internal.ts'),
            },
            {
                find: /^@templatical\/types$/,
                replacement: resolve(packagesDir, 'types/src/index.ts'),
            },
            {
                find: /^@templatical\/quality\/internal$/,
                replacement: resolve(packagesDir, 'quality/src/internal.ts'),
            },
            {
                find: /^@templatical\/quality$/,
                replacement: resolve(packagesDir, 'quality/src/index.ts'),
            },
            // Resolve workspace packages to source for dev — avoids needing pre-built dist
            {
                find: '@templatical/editor/src',
                replacement: resolve(packagesDir, 'editor/src'),
            },
            {
                find: '@templatical/editor',
                replacement: resolve(packagesDir, 'editor/src/index.ts'),
            },
            {
                find: '@templatical/core',
                replacement: resolve(packagesDir, 'core/src/index.ts'),
            },
            {
                find: '@templatical/ai-kit/client',
                replacement: resolve(packagesDir, 'ai-kit/src/client/index.ts'),
            },
            {
                find: '@templatical/ai-kit/testing',
                replacement: resolve(packagesDir, 'ai-kit/src/testing/index.ts'),
            },
            {
                find: '@templatical/ai-kit',
                replacement: resolve(packagesDir, 'ai-kit/src/index.ts'),
            },
            {
                find: '@templatical/renderer',
                replacement: resolve(packagesDir, 'renderer/src/index.ts'),
            },
            {
                find: '@templatical/import-beefree',
                replacement: resolve(packagesDir, 'import-beefree/src/index.ts'),
            },
            {
                find: '@templatical/import-unlayer',
                replacement: resolve(packagesDir, 'import-unlayer/src/index.ts'),
            },
            {
                find: '@templatical/import-html',
                replacement: resolve(packagesDir, 'import-html/src/index.ts'),
            },
            {
                find: '@templatical/import-mjml',
                replacement: resolve(packagesDir, 'import-mjml/src/index.ts'),
            },
            {
                find: '@templatical/import-topol',
                replacement: resolve(packagesDir, 'import-topol/src/index.ts'),
            },
            {
                find: '@templatical/import-stripo',
                replacement: resolve(packagesDir, 'import-stripo/src/index.ts'),
            },
            {
                find: '@templatical/import-chamaileon',
                replacement: resolve(packagesDir, 'import-chamaileon/src/index.ts'),
            },
            {
                find: '@templatical/import-easy-email-pro',
                replacement: resolve(packagesDir, 'import-easy-email-pro/src/index.ts'),
            },
            {
                find: '@templatical/media-library',
                replacement: resolve(packagesDir, 'media-library/src/index.ts'),
            },
            // Last: `@` is a prefix, so it must follow the package aliases.
            { find: '@', replacement: resolve(import.meta.dirname, 'src') },
        ],
    },
    build: {
        outDir: 'dist',
        rolldownOptions: {
            output: {
                manualChunks(id: string) {
                    // The editor has a single static importer, so without a pin
                    // Rolldown folds its CSS into the entry's host stylesheet,
                    // which inline-style-css rejects as a mixed asset.
                    if (id === editorEntry) {
                        return 'editor';
                    }
                    // Vue runtime — cached across navigations
                    if (id.includes('/vue/') || id.includes('@vue/reactivity')) {
                        return 'vue-runtime';
                    }
                    // VueUse — shared across playground pages
                    if (id.includes('@vueuse/')) {
                        return 'vueuse';
                    }
                },
            },
        },
    },
});
