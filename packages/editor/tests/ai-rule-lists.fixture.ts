import {
  AI_ALT_TEXT_RULES,
  AI_FIXABLE_RULES,
} from "../src/utils/aiFixableRules";

type Element<T> = T extends readonly (infer U)[] ? U : never;
type Widened<T> = [string] extends [T] ? true : false;

const fixable: Widened<Element<typeof AI_FIXABLE_RULES>> = true;
const alt: Widened<Element<typeof AI_ALT_TEXT_RULES>> = true;
void [fixable, alt];
