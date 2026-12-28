<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useData } from 'vitepress';
import { version } from '../../../../packages/editor/package.json';

// The frozen 0.x snapshot: every page says which version it documents and
// where the current docs and the upgrade guide are.
const { lang } = useData();
const de = computed(() => lang.value === 'de');
const base = computed(() =>
  de.value ? 'https://docs.templatical.com/de/' : 'https://docs.templatical.com/',
);

// From 960px VitePress fixes its navbar and sidebar below
// --vp-layout-top-height, so there the banner is fixed too and reports its
// height. Below 960px the navbar scrolls with the page: the banner stays in the
// flow and the variable stays 0, or VitePress would push the navbar down twice.
const banner = ref<HTMLElement | null>(null);
let observer: ResizeObserver | null = null;
const wide = () => window.matchMedia('(min-width: 960px)').matches;
const setHeight = () => {
  const height = wide() ? (banner.value?.offsetHeight ?? 0) : 0;
  document.documentElement.style.setProperty('--vp-layout-top-height', `${height}px`);
};
onMounted(() => {
  setHeight();
  observer = new ResizeObserver(setHeight);
  if (banner.value) observer.observe(banner.value);
  window.addEventListener('resize', setHeight);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener('resize', setHeight);
  document.documentElement.style.removeProperty('--vp-layout-top-height');
});
</script>

<template>
  <div ref="banner" class="v0-banner" role="note">
    <template v-if="de">
      Dies ist die Dokumentation für Templatical 0.x, eingefroren auf {{ version }}. Aktuell ist
      Templatical 1.0:
      <a :href="base">Dokumentation 1.x</a> ·
      <a :href="`${base}guide/migrating-to-1`">Migration von 0.x</a>
    </template>
    <template v-else>
      These are the docs for Templatical 0.x, frozen at {{ version }}. Templatical 1.0 is the current
      release:
      <a :href="base">1.x docs</a> ·
      <a :href="`${base}guide/migrating-to-1`">Migrating from 0.x</a>
    </template>
  </div>
</template>

<style>
/* The one-line height, so the first paint before the banner measures itself
   leaves room for it on desktop. */
:root {
  --vp-layout-top-height: 0px;
}
@media (min-width: 960px) {
  :root {
    --vp-layout-top-height: 38px;
  }
}
</style>

<style scoped>
.v0-banner {
  padding: 8px 24px;
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
  color: var(--vp-c-text-1);
  /* The tint is translucent; laid over the page colour it stays opaque, so
     content scrolling under the fixed banner doesn't show through. */
  background:
    linear-gradient(var(--vp-c-warning-soft), var(--vp-c-warning-soft)),
    var(--vp-c-bg);
  border-bottom: 1px solid var(--vp-c-divider);
}
@media (min-width: 960px) {
  .v0-banner {
    position: fixed;
    top: 0;
    right: 0;
    left: 0;
    z-index: var(--vp-z-index-layout-top, 40);
  }
}
.v0-banner a {
  font-weight: 600;
  color: var(--vp-c-brand-1);
  text-decoration: underline;
}
</style>
