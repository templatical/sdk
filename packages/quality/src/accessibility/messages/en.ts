const en = {
  "a11y.img-missing-alt": {
    message: "Image is missing alt text.",
    suggestion: "Add a short description, or mark the image as decorative.",
  },
  "a11y.img-alt-is-filename": {
    message: 'Alt text looks like a filename ("{alt}").',
    suggestion: "Replace with a short description of what the image conveys.",
  },
  "a11y.img-alt-too-long": {
    message: "Alt text is {length} characters.",
    suggestion: "Keep alt text under {max} characters.",
  },
  "a11y.img-decorative-needs-empty-alt": {
    message: "Decorative image has alt text.",
    suggestion: "Either clear the alt text or unmark the image as decorative.",
  },
  "a11y.img-linked-no-context": {
    message: "This linked image's alt text doesn't say where the link goes.",
    suggestion: 'Say what opens, for example "Shop the spring sale".',
  },
  "a11y.heading-empty": {
    message: "Heading is empty.",
    suggestion: "Add text or remove the block.",
  },
  "a11y.heading-skip-level": {
    message: "This heading jumps from Heading {from} to Heading {to}.",
    suggestion: "Go down one level at a time.",
  },
  "a11y.heading-multiple-h1": {
    message: "The email has more than one main heading (Heading 1).",
    suggestion: "Use Heading 1 once, for the most important one.",
  },
  "a11y.link-empty": {
    message: "This block contains a link without any text.",
    suggestion: "Add text to the link, describe its image, or remove the link.",
  },
  "a11y.link-vague-text": {
    message: 'Link text "{text}" is vague.',
    suggestion: "Describe the destination instead.",
  },
  "a11y.link-href-empty": {
    message: "A link in this block leads nowhere.",
    suggestion: "Add its web address, or remove the link.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'A link that opens a new tab is missing a safety setting (rel="noopener").',
    suggestion: "Apply the fix to add it. Nothing changes for your readers.",
  },
  "a11y.link-nested-anchor": {
    message: "Two links overlap, so readers may end up in the wrong place.",
    suggestion: "Remove the link and add it once.",
  },
  "a11y.text-all-caps": {
    message: "A long text in capital letters is hard to read.",
    suggestion: "Write it in normal letters.",
  },
  "a11y.text-justified": {
    message:
      "Justified text has uneven gaps between words, which makes it hard to read.",
    suggestion: "Align it to the left.",
  },
  "a11y.text-low-contrast": {
    message:
      "This heading is hard to read because its color is too close to the background (contrast {ratio}).",
    suggestion:
      "Choose a darker or lighter color, for a contrast of at least {required}.",
  },
  "a11y.text-too-small": {
    message: "Text is {size}px.",
    suggestion: "Increase the size to at least {min}px.",
  },
  "a11y.button-vague-label": {
    message: 'Button label "{text}" is vague.',
    suggestion: "Describe the action.",
  },
  "a11y.button-touch-target": {
    message:
      "The button is about {height}px high, which is small for a finger.",
    suggestion: "Make it at least {min}px high.",
  },
  "a11y.button-low-contrast": {
    message:
      "The button text is hard to read because its color is too close to the button's (contrast {ratio}).",
    suggestion:
      "Choose a darker or lighter color, for a contrast of at least {required}.",
  },
  "a11y.missing-preheader": {
    message:
      "The preheader, the preview text after the subject line, is empty.",
    suggestion: "Write one short sentence in the template's settings.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Icon {iconIndex} has no alt text, so screen readers can't say where it leads.",
    suggestion: 'Add a name, for example "Our podcast".',
  },
};

export default en;
