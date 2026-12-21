import type { SdkError } from "@templatical/types";

/** Request validation refusals whose response body omits the in-process code. */
export const requestRefusals = new WeakSet<SdkError>();
