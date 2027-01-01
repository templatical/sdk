---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: So beheben Sie Inhalte, die eine E-Mail für Spamfilter verdächtig machen.
---

# Spamfilter

Diese Seite erklärt, wie Sie Inhalte ändern, die eine E-Mail für Spamfilter verdächtig machen. Spamfilter suchen nach Mustern, die in Werbemüll und Betrugsmails häufig sind, und solche Muster können auch in eine ganz ehrliche E-Mail geraten.

Die Korrektur garantiert nicht, dass Ihre E-Mail im Posteingang landet. Das hängt auch davon ab, wer sie verschickt und wie die Menschen auf Ihre E-Mails reagieren.

Wenn ein Problem die Schaltfläche **Zum Block springen** hat, beginnen Sie dort.

## Linktext mit einer anderen Adresse {#deliverability-link-text-domain-mismatch}

> *Der Linktext zeigt www.example.com, der Link führt aber zu click.example.net. Spamfilter werten solche Links als Phishing.*

**Was es bedeutet.** Im Text steht eine Webadresse, der Link öffnet aber eine andere.

**Warum es wichtig ist.** So täuschen Betrugsmails ihre Opfer. Spamfilter nehmen das deshalb sehr ernst.

**So beheben Sie es.** Schreiben Sie Wörter statt einer Adresse: „Zu unserer Website“ statt „www.example.com“. Oder gleichen Sie die Adresse im Text an den Link an.

## Gekürzter Link {#deliverability-url-shortener}

> *Dieser Link läuft über den URL-Kürzer bit.ly. Spamfilter behandeln gekürzte Links mit Misstrauen, weil sie das Ziel verbergen.*

**Was es bedeutet.** Der Link läuft über einen Dienst, der Adressen kürzt, etwa bit.ly.

**Warum es wichtig ist.** Kurzlinks verbergen ihr Ziel. Spamfilter und vorsichtige Menschen trauen ihnen nicht.

**So beheben Sie es.** Öffnen Sie den Kurzlink, kopieren Sie die vollständige Adresse aus dem Browser und verwenden Sie diese. In einer E-Mail sieht niemand, wie lang sie ist.

## Link auf eine Nummer statt auf einen Namen {#deliverability-ip-address-url}

> *Dieser Link führt zu einer Nummer (203.0.113.7) statt zu einem Website-Namen, und Spamfilter misstrauen dem.*

**Was es bedeutet.** Der Link führt zu einer Nummer wie 203.0.113.7 statt zu einem Namen wie www.example.com.

**Warum es wichtig ist.** Seriöse Websites haben einen Namen. Links auf reine Nummern sind typisch für schädliche E-Mails.

**So beheben Sie es.** Verwenden Sie die Adresse mit dem Namen der Website. Kennen Sie ihn nicht, fragen Sie Ihr technisches Team.

## Viele Bilder und wenig Text {#deliverability-low-text}

> *Diese E-Mail enthält Bilder, aber nur 40 Zeichen Text (weniger als 200). Manche Spamfilter bewerten bildlastige E-Mails mit wenig Text negativ, und wer Bilder blockiert, sieht fast nichts.*

**Was es bedeutet.** Ihre E-Mail besteht vor allem aus Bildern und enthält sehr wenig Text.

**Warum es wichtig ist.** Manche Spamfilter misstrauen solchen E-Mails, weil Spam seinen Text in Bildern versteckt. Wer Bilder ausgeschaltet hat, sieht fast nichts.

**So beheben Sie es.** Schreiben Sie Ihre Botschaft als normalen Text und ergänzen Sie sie mit Bildern. Steht Ihr Text in einem Bild, schreiben Sie ihn zusätzlich in die E-Mail.
