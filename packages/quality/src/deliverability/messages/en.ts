import type { PluralString } from "@templatical/types";

const en = {
  "deliverability.link-text-domain-mismatch": {
    message:
      "The link text shows {textHost}, but the link goes to {linkHost}. Spam filters flag links like this as phishing.",
    suggestion:
      "Make the text match the destination, or use words instead of an address.",
  },
  "deliverability.url-shortener": {
    message:
      "This link goes through the URL shortener {host}. Spam filters treat shortener links with suspicion because they hide the destination.",
    suggestion: "Link to the destination instead.",
  },
  "deliverability.ip-address-url": {
    message:
      "This link leads to a number ({host}) instead of a website name, which spam filters distrust.",
    suggestion: "Use the address with the website's name.",
  },
  "deliverability.low-text": {
    message: {
      one: "This email has images but only {count} character of text (under {min}). Some spam filters score image-heavy emails with little text, and readers who block images see almost nothing.",
      other:
        "This email has images but only {count} characters of text (under {min}). Some spam filters score image-heavy emails with little text, and readers who block images see almost nothing.",
    } as PluralString,
    suggestion: "Add text that carries the message.",
  },
};

export default en;
