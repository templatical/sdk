import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

// Locale bundles live at `<package>/src/i18n/locales/<code>.ts` (the editor's
// and media-library's). Each is its own dynamic-import chunk.
const LOCALE_MODULE_RE = /[\\/]i18n[\\/]locales[\\/]([^\\/]+)\.ts$/

// The one locale counted in the lazy total. A session loads one UI locale, so
// counting every language would grow the figure with each translation added
// while no consumer ever downloads more than one.
export const COUNTED_LOCALE = 'en'

export interface BundleStats {
  version: string
  initialGzipBytes: number
  initialRawBytes: number
  initialFileCount: number
  lazyGzipBytes: number
  lazyRawBytes: number
  lazyFileCount: number
  /** Locale chunks other than `COUNTED_LOCALE`, left out of the lazy total. */
  otherLocalesGzipBytes: number
  otherLocalesFileCount: number
  generatedAt: string
}

/** The locale code a chunk's facade module belongs to, or null. */
export function localeOfModule(moduleId: string | null): string | null {
  if (!moduleId) return null
  return LOCALE_MODULE_RE.exec(moduleId)?.[1] ?? null
}

// Walks the static-import graph from the entry, gzips each chunk individually,
// and returns the totals. Static walk stops at dynamic import() boundaries:
// report what a real consumer's bundler will inline up front, not a
// bundlejs-style overcount. `chunkLocales` maps a chunk file name to its
// locale; locale chunks other than COUNTED_LOCALE stay out of the lazy total.
export function computeBundleStats(opts: {
  distDir: string
  entry: string
  pkgVersion: string
  chunkLocales: ReadonlyMap<string, string>
  now?: Date
}): BundleStats {
  const visited = new Set<string>()
  let initialRaw = 0
  let initialGzip = 0

  // `import … from "./x"`, `export … from "./x"` and the side-effect form
  // `import "./x"`; never `import("./x")`, which is a lazy boundary.
  const STATIC_IMPORT_RE =
    /(?:^|[\s;])(?:import|export)\s*(?:[^;("']*?from\s*)?["']\.\/([^"']+)["']/g

  const walk = (relFromDist: string) => {
    if (visited.has(relFromDist)) return
    visited.add(relFromDist)
    const raw = readFileSync(join(opts.distDir, relFromDist))
    initialRaw += raw.byteLength
    initialGzip += gzipSync(raw).byteLength
    const text = raw.toString('utf8')
    for (const m of text.matchAll(STATIC_IMPORT_RE)) walk(m[1])
  }

  walk(opts.entry)

  let lazyRaw = 0
  let lazyGzip = 0
  let lazyCount = 0
  let otherLocalesGzip = 0
  let otherLocalesCount = 0
  for (const f of readdirSync(opts.distDir)) {
    if (!f.endsWith('.js')) continue
    if (visited.has(f)) continue
    const raw = readFileSync(join(opts.distDir, f))
    const gzip = gzipSync(raw).byteLength
    const locale = opts.chunkLocales.get(f)
    if (locale !== undefined && locale !== COUNTED_LOCALE) {
      otherLocalesGzip += gzip
      otherLocalesCount++
      continue
    }
    lazyRaw += raw.byteLength
    lazyGzip += gzip
    lazyCount++
  }

  return {
    version: opts.pkgVersion,
    initialGzipBytes: initialGzip,
    initialRawBytes: initialRaw,
    initialFileCount: visited.size,
    lazyGzipBytes: lazyGzip,
    lazyRawBytes: lazyRaw,
    lazyFileCount: lazyCount,
    otherLocalesGzipBytes: otherLocalesGzip,
    otherLocalesFileCount: otherLocalesCount,
    generatedAt: (opts.now ?? new Date()).toISOString(),
  }
}

// Writes dist/bundle-stats.json. The marketing site fetches this from unpkg at
// build time to render the bundle-size pill. publish.yml polls that same
// unversioned URL after npm publish before triggering the rebuild, because
// unpkg caches the 302 to @<latest> (s-maxage=300).
export function bundleStatsPlugin(opts: {
  distDir: string
  entry: string
  pkgVersion: string
}): Plugin {
  const chunkLocales = new Map<string, string>()
  return {
    name: 'tpl-bundle-stats',
    apply: 'build',
    generateBundle(_options, bundle) {
      chunkLocales.clear()
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        const locale = localeOfModule(output.facadeModuleId)
        if (locale !== null) chunkLocales.set(output.fileName, locale)
      }
    },
    closeBundle() {
      try {
        const stats = computeBundleStats({ ...opts, chunkLocales })
        writeFileSync(
          join(opts.distDir, 'bundle-stats.json'),
          JSON.stringify(stats, null, 2),
        )
        this.info?.(
          `bundle-stats.json: initial ${(stats.initialGzipBytes / 1024).toFixed(1)} kB gz / ${stats.initialFileCount} files, lazy ${(stats.lazyGzipBytes / 1024).toFixed(1)} kB gz / ${stats.lazyFileCount} files (${stats.otherLocalesFileCount} other-locale chunks excluded)`,
        )
      } catch (err) {
        // Stats are observability output, not a build artifact consumers need.
        // If dist layout shifts or the entry walk fails, warn and let the
        // build continue rather than failing CI on a reporting plugin.
        const message = err instanceof Error ? err.message : String(err)
        this.warn?.(`bundle-stats: skipped (${message})`)
      }
    },
  }
}
