import type en from "./en";

const de: typeof en = {
  "localization.untranslated": {
    message: "Dieser Text ist noch nicht übersetzt ({field}).",
    suggestion:
      "Übersetze ihn oder lass ihn so, dann erscheint die Standardsprache.",
  },
  "localization.stale": {
    message: "Der Originaltext wurde nach der Übersetzung geändert ({field}).",
    suggestion: "Prüfe die Übersetzung und ändere oder behalte sie.",
  },
  "localization.merge-tags-differ": {
    message:
      "Die Merge-Tags in dieser Übersetzung weichen vom Original ab ({field}).",
    suggestion: "Verwende dieselben Merge-Tags, gleich oft.",
  },
};

export default de;
