<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';

// The frozen 0.x snapshot: every page says which version it documents and
// where the current docs and the upgrade guide are.
const { lang } = useData();
const de = computed(() => lang.value === 'de');
const base = computed(() =>
  de.value ? 'https://docs.templatical.com/de/' : 'https://docs.templatical.com/',
);
</script>

<template>
  <div class="v0-banner" role="note">
    <template v-if="de">
      Dies ist die Dokumentation für Templatical 0.x, eingefroren auf 0.67.8. Aktuell ist
      Templatical 1.0:
      <a :href="base">Dokumentation 1.x</a> ·
      <a :href="`${base}guide/migrating-to-1`">Migration von 0.x</a>
    </template>
    <template v-else>
      These are the docs for Templatical 0.x, frozen at 0.67.8. Templatical 1.0 is the current
      release:
      <a :href="base">1.x docs</a> ·
      <a :href="`${base}guide/migrating-to-1`">Migrating from 0.x</a>
    </template>
  </div>
</template>

<style scoped>
.v0-banner {
  padding: 8px 24px;
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
  color: var(--vp-c-text-1);
  background: var(--vp-c-warning-soft);
  border-bottom: 1px solid var(--vp-c-divider);
}
.v0-banner a {
  font-weight: 600;
  color: var(--vp-c-brand-1);
  text-decoration: underline;
}
</style>
