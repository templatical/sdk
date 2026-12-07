import type { Ref } from "vue";

// Pending requests per flag. The flag is shared per editor, so the count has
// to be too: keying on the ref itself keeps the injection key a plain
// `Ref<boolean>` and gives a headless caller's private ref its own count.
const pendingByFlag = new WeakMap<Ref<boolean>, number>();

/**
 * Runs `request` with `flag` set, and clears it only when no other request
 * on the same flag is still pending.
 *
 * A boolean set and cleared per request is wrong once requests overlap: a
 * host `onRequest` that cancels an earlier chooser for a newer one settles the
 * earlier request first, and clearing the flag then leaves the newer chooser
 * open with useRichTextEditor's click-outside guard off, so a click on it
 * ends the edit and the chosen tag is dropped.
 */
export async function trackRequesting<T>(
  flag: Ref<boolean>,
  request: () => Promise<T>,
): Promise<T> {
  pendingByFlag.set(flag, (pendingByFlag.get(flag) ?? 0) + 1);
  flag.value = true;
  try {
    return await request();
  } finally {
    const remaining = (pendingByFlag.get(flag) ?? 1) - 1;
    if (remaining > 0) {
      pendingByFlag.set(flag, remaining);
    } else {
      pendingByFlag.delete(flag);
      flag.value = false;
    }
  }
}
