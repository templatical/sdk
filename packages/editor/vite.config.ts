import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { bundleStatsPlugin } from './scripts/bundle-stats-plugin.ts'
import { inlineStyleCssPlugin } from './scripts/inline-style-css-plugin.ts'

const pkg = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'),
) as { version: string }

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
    bundleStatsPlugin({
      distDir: resolve(import.meta.dirname, 'dist'),
      entry: 'templatical-editor.js',
      pkgVersion: pkg.version,
    }),
    inlineStyleCssPlugin({
      fallbackSourcePath: resolve(import.meta.dirname, 'src/styles/index.css'),
    }),
  ],
  resolve: {
    // Dedupe Vue runtime + reactivity. Both `vue` (full runtime) and
    // `@vue/reactivity` (used by `@templatical/core`) must resolve to a single
    // physical instance in the bundle — otherwise the editor ships two
    // reactivity systems with separate dep-tracking WeakMaps, and refs created
    // in core never trigger re-renders in editor components (interactivity
    // silently dies). Vue re-exports the entire @vue/reactivity surface, so
    // when both are bundled together the bundler emits one shared module.
    dedupe: ['vue', '@vue/reactivity'],
    alias: [
      // Exact: a string alias for `@templatical/types` is a prefix and would
      // resolve `@templatical/types/internal` to `index.ts/internal`.
      {
        find: /^@templatical\/types\/internal$/,
        replacement: resolve(import.meta.dirname, '../types/src/internal.ts'),
      },
      {
        find: /^@templatical\/types$/,
        replacement: resolve(import.meta.dirname, '../types/src/index.ts'),
      },
      {
        // Compile media-library source against this Vue, not the published
        // dist (which externalizes `vue`). Same alias the CDN config uses.
        find: '@templatical/media-library',
        replacement: resolve(
          import.meta.dirname,
          '../media-library/src/editor-modal.ts',
        ),
      },
    ],
  },
  build: {
    cssMinify: 'esbuild',
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'TemplaticalEditor',
      fileName: 'templatical-editor',
      cssFileName: 'style',
      formats: ['es'],
    },
    cssCodeSplit: false,
    rolldownOptions: {
      // Bundle Vue, @templatical/core, @templatical/types, @templatical/media-library
      // and all transitive Vue libs inline so the editor ships as a self-contained
      // drop-in. The only externals are optional peers the consumer opts into.
      external: ['@templatical/quality', '@templatical/renderer'],
    },
  },
})
