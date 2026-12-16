import { defineConfig } from 'vite'

export default defineConfig({
  // Materialized into a temp dir at e2e prep time. No build target: the prep step
  // runs `vite build` with Vite 6's default target and esbuild minifier, the setup
  // that mis-minified logical assignment in Vite 6 production builds.
})
