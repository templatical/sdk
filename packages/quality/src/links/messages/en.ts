const en = {
  "link.javascript-protocol": {
    message:
      'This link contains program code ("{protocol}:") and is removed for safety before sending.',
    suggestion: "Enter a web address, or remove the link.",
  },
  "link.unsupported-protocol": {
    message: 'Most email apps don\'t open links that start with "{protocol}:".',
    suggestion: "Start the link with https:, mailto:, tel: or sms:.",
  },
  "link.malformed-mailto": {
    message:
      "The email address in this link is incomplete or has a typing mistake.",
    suggestion: "Write it like this: mailto:hello@example.com",
  },
  "link.malformed-tel": {
    message: "The phone number in this link can't be dialed.",
    suggestion: "Write it like this: tel:+4930123456",
  },
  "link.localhost-or-staging": {
    message:
      "{host} looks like a test website that your readers may not be able to open.",
    suggestion: "Use the address of the public website.",
  },
  "link.relative-url": {
    message:
      'The address "{url}" is incomplete, so the link won\'t work in an email.',
    suggestion: "Use the whole address, starting with https://",
  },
};

export default en;
