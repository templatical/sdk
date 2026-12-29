import { ref, shallowRef } from "vue";
import { CAPABILITIES_KEY } from "../../src/keys";

/**
 * Provides a collaboration capability holding at most one lock, another
 * session's, which it answers as the real one does: a `null` locale on either
 * side conflicts with every language.
 */
export function collaboratorLock(
  blockId: string,
  lock: { locale: string | null } | null,
) {
  const heldLock = shallowRef(lock);
  const activeLocale = ref<string | null>("de");
  const lockOf = (id: string, locale = activeLocale.value) => {
    const held = heldLock.value;
    if (!held || id !== blockId) return null;
    const blocks =
      held.locale === null || locale === null || held.locale === locale;
    return blocks ? { blockId: id, ...held } : null;
  };
  return {
    heldLock,
    activeLocale,
    provides: {
      [CAPABILITIES_KEY as symbol]: {
        collaboration: { lockOf, agentHighlightOf: () => null },
      },
    },
  };
}
