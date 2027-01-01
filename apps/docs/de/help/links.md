---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: So beheben Sie Links in E-Mails, die ins Leere führen, einen Tippfehler enthalten oder nur auf Ihrem Computer funktionieren.
---

# Links

Diese Seite erklärt, wie Sie Links reparieren, die nach dem Versand nicht funktionieren. Ein Link kann auf Ihrem Computer klappen und bei allen anderen nicht.

Wenn ein Problem die Schaltfläche **Zum Block springen** hat, beginnen Sie dort. Der Link kann im Text, auf einer Schaltfläche, auf einem Bild, in einem Menü oder hinter einem Social-Media-Symbol stecken.

Schicken Sie sich nach der Korrektur eine Test-E-Mail und klicken Sie auf den Link.

## Gesperrter Skript-Link {#link-javascript-protocol}

> *Dieser Link enthält Programmcode („javascript:“) und wird vor dem Versand aus Sicherheitsgründen entfernt.*

**Was es bedeutet.** Der Link führt zu keiner Seite. Er enthält Programmcode.

**Warum es wichtig ist.** Code in Links ist ein bekannter Trick in schädlichen E-Mails. Deshalb wird er vor dem Versand entfernt, und der Link tut nichts.

**So beheben Sie es.** Geben Sie die Adresse einer normalen Webseite ein oder entfernen Sie den Link. Haben Sie ihn nicht selbst gesetzt, sagen Sie Ihrem technischen Team Bescheid.

## Nicht unterstützte Linkart {#link-unsupported-protocol}

> *Die meisten E-Mail-Programme öffnen keine Links, die mit „file:“ beginnen.*

**Was es bedeutet.** Die Adresse gehört weder zu einer Webseite noch zu einer E-Mail-Adresse oder Telefonnummer. Adressen mit `file:` am Anfang zeigen auf Ihren eigenen Computer.

**Warum es wichtig ist.** Die meisten E-Mail-Programme öffnen solche Links nicht.

**So beheben Sie es.** Verwenden Sie eine dieser Schreibweisen:

| Zum Öffnen | Schreiben Sie |
|---|---|
| Eine Webseite | `https://www.example.com` |
| Eine neue E-Mail | `mailto:hallo@example.com` |
| Ein Anruf | `tel:+4930123456` |
| Eine SMS | `sms:+4930123456` |

Möchten Sie eine Datei teilen, laden Sie sie zuerst hoch und verlinken Sie ihre Webadresse.

## Fehlerhafter E-Mail-Link {#link-malformed-mailto}

> *Die E-Mail-Adresse in diesem Link ist unvollständig oder enthält einen Tippfehler.*

**Was es bedeutet.** Der Link soll eine neue E-Mail öffnen, aber die Adresse darin ist unvollständig oder enthält einen Tippfehler.

**So beheben Sie es.** Schreiben Sie `mailto:` und direkt dahinter, ohne Leerzeichen, die vollständige Adresse: `mailto:hallo@example.com`.

## Fehlerhafter Telefon-Link {#link-malformed-tel}

> *Die Telefonnummer in diesem Link lässt sich nicht wählen.*

**Was es bedeutet.** Der Link soll einen Anruf starten, enthält aber Buchstaben oder andere Zeichen, die man nicht wählen kann, oder gar keine Nummer.

**So beheben Sie es.** Schreiben Sie `tel:` und dahinter die Nummer mit Ländervorwahl: `tel:+4930123456`. Wörter wie „Durchwahl“ gehören in den Text, nicht in den Link.

## Link zu einer Testseite {#link-localhost-or-staging}

> *staging.example.com sieht nach einer Testseite aus, die sich für die Leser vielleicht nicht öffnen lässt.*

**Was es bedeutet.** Die Adresse sieht nach einer internen Seite oder der Testversion einer Website aus.

**Warum es wichtig ist.** Bei Ihnen im Team öffnet er sich vielleicht, alle anderen sehen womöglich einen Fehler.

**So beheben Sie es.** Öffnen Sie die Seite auf Ihrer öffentlichen Website, kopieren Sie die Adresse und verwenden Sie diese. Ist die Adresse Ihrer Meinung nach öffentlich, fragen Sie Ihr technisches Team: Es kann die Liste für diese Prüfung anpassen.

## Unvollständige Webadresse {#link-relative-url}

> *Die Adresse „/angebote“ ist unvollständig, deshalb funktioniert der Link in einer E-Mail nicht.*

**Was es bedeutet.** Es steht nur das Ende der Adresse da, ohne den Namen der Website.

**Warum es wichtig ist.** Auf einer Website weiß der Browser, auf welcher Seite er ist. Eine E-Mail weiß das nicht, deshalb führt der Link ins Leere.

**So beheben Sie es.** Verwenden Sie die ganze Adresse mit `https://` am Anfang: `https://www.example.com/angebote`.
