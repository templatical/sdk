import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { inlineStyleCssPlugin } from './scripts/inline-style-css-plugin.ts';

export default defineConfig({
    plugins: [
        tailwindcss(),
        vue({
            template: {
                compilerOptions: {
                    // The editor registers its picker as a native web component.
                    isCustomElement: (tag) => tag === 'tpl-hex-color-picker',
                },
            },
        }),
        inlineStyleCssPlugin({
            fallbackSourcePath: resolve(import.meta.dirname, 'src/styles/index.css'),
        }),
    ],
    publicDir: false,
    // Vite's lib mode does not replace `process.env.NODE_ENV`. Some deps
    // (vue-draggable-plus/sortablejs) reference it unguarded — define it explicitly.
    define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
        outDir: resolve(import.meta.dirname, 'dist/cdn'),
        emptyOutDir: true,
        minify: true,
        target: 'es2022',
        sourcemap: true,
        cssMinify: 'esbuild',
        lib: {
            entry: resolve(import.meta.dirname, 'src/index.ts'),
            formats: ['es'],
            fileName: () => 'editor.js',
            cssFileName: 'editor',
        },
        rolldownOptions: {
            // CDN bundle is self-contained — don't externalize peerDeps.
            external: [],
            output: {
                chunkFileNames: 'chunks/[name]-[hash].js',
                // THIRD-PARTY DEPENDENCIES ONLY — never group first-party source.
                //
                // Forcing our own modules into a named chunk creates static import
                // edges between otherwise-independent lazy subgraphs, which silently
                // makes a lazy chunk eager.
                //
                // The failure also moves: removing only `features` promoted
                // `media-library` to eager (41.2 -> 65.7 KB) and grew the eager
                // payload by 32.7 KB; removing that too promoted `quality` instead.
                // Grouping source is what creates the bridge, so the rule is a ban,
                // not a list to curate.
                //
                // Third-party groups stay because they earn their keep on caching:
                // tiptap alone is 145 KB gzip, and keeping it in a content-addressed
                // chunk of its own means an editor-only release doesn't invalidate it
                // for repeat visitors.
                //
                // Guarded by `tests/cdn-chunk-granularity.test.ts` — it enumerates
                // `defineAsyncComponent` call sites from source and fails if any of
                // them lands in a chunk reachable from the entry by static import.
                manualChunks: (id) => {
                    if (id.includes('@lucide/vue')) {
                        return 'icons';
                    }
                    if (
                        id.includes('node_modules/vue/') ||
                        id.includes('node_modules/@vue/')
                    ) {
                        return 'vue';
                    }
                    if (
                        id.includes('@tiptap/') ||
                        id.includes('prosemirror')
                    ) {
                        return 'tiptap';
                    }
                    if (id.includes('htmlparser2')) {
                        return 'htmlparser';
                    }
                    if (id.includes('dompurify')) {
                        return 'dompurify';
                    }
                    if (
                        id.includes('vue-draggable-plus') ||
                        id.includes('sortablejs')
                    ) {
                        return 'draggable';
                    }
                    return undefined;
                },
            },
            treeshake: {
                moduleSideEffects: 'no-external',
                propertyReadSideEffects: false,
            },
        },
    },
    resolve: {
        alias: [
            {
                find: /^@templatical\/types\/internal$/,
                replacement: resolve(import.meta.dirname, '../types/src/internal.ts'),
            },
            {
                find: /^@templatical\/types$/,
                replacement: resolve(import.meta.dirname, '../types/src/index.ts'),
            },
            {
                find: '@templatical/media-library',
                replacement: resolve(import.meta.dirname, '../media-library/src/editor-modal.ts'),
            },
            {
                find: '@templatical/quality',
                replacement: resolve(import.meta.dirname, '../quality/src/index.ts'),
            },
            {
                find: '@templatical/renderer',
                replacement: resolve(import.meta.dirname, '../renderer/src/index.ts'),
            },
            {
                find: '@templatical/core',
                replacement: resolve(import.meta.dirname, '../core/src/index.ts'),
            },
        ],
    },
});
