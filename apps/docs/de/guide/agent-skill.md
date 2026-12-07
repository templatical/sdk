---
title: KI-Agent-Skill
description: Ein kostenloser, quelloffener Agent Skill, der Templatical-E-Mail-Vorlagen aus einem Prompt schreibt, bearbeitet, importiert und validiert, sie live im echten Editor anzeigt, und eine @templatical/editor-Integration installiert, aufsetzt, deren Fehler behebt oder sie auf ein neueres Release aktualisiert — ohne Backend oder API-Schlüssel.
---

# KI-Agent-Skill

Templatical bietet einen [Agent Skill](https://agentskills.io) — **kostenlos, quelloffen und vollständig in Ihrem eigenen KI-Coding-Agenten ausgeführt:** `templatical`. Bitten Sie ihn um eine E-Mail, und er schreibt, bearbeitet, importiert, validiert oder zeigt eine Vorlage live an; fragen Sie ihn etwas zur SDK, und er installiert sie, bindet sie ein, setzt eine Integration auf, behebt deren Fehler oder aktualisiert sie auf ein neueres Release. Ein Skill — und er entscheidet selbst, welche Aufgabe eine Anfrage braucht.

Es gibt kein Backend und keinen API-Schlüssel: Ihr Agent ist die Inferenz. Nichts wird an Templatical gesendet.

## Installation

```bash
npx skills add templatical/sdk
```

Für ein Update:

```bash
npx skills update templatical
```

Falls Ihr Agent den Skill danach nicht aufgreift, prüfen Sie, ob er in der Skill-Liste des Agenten aktiviert ist.

## Der frühere Skill `templatical-email` {#previous-skill}

Der Skill erschien zuvor als `templatical-email`. Diese Installationsbefehle dafür funktionieren nicht mehr:

```text
/plugin marketplace add templatical/sdk
/plugin install templatical-email@templatical
cp -r skills/templatical-email ~/.agents/skills/
npx claudepluginhub templatical/sdk --plugin templatical-email
```

Der Skill wurde in `templatical` umbenannt, und `npx skills add templatical/sdk` ist sein einziger Installationsbefehl.

Entfernen Sie zuerst die alte Kopie, damit Agenten sie nicht zusammen mit `templatical` laden:

- Wenn Sie über die Plugin-Befehle von Claude Code oder `npx claudepluginhub` installiert haben, führen Sie diese Befehle in Claude Code aus:

  ```text
  /plugin uninstall templatical-email@templatical
  /plugin marketplace remove templatical
  ```

  Das Repository stellt keinen Marketplace mehr bereit, daher verweist der Marketplace-Eintrag `templatical` ins Leere.

- Wenn Sie den Ordner `templatical-email` in ein Skills-Verzeichnis kopiert oder per Symlink eingebunden haben (`~/.agents/skills/`, `~/.claude/skills/`, `~/.cursor/skills/`, `~/.gemini/skills/` oder im Projekt `.agents/skills/`, `.claude/skills/` oder `.cursor/skills/`), löschen Sie ihn aus jedem dieser Verzeichnisse. Für `~/.agents/skills/`:

  ```bash
  rm -rf ~/.agents/skills/templatical-email
  ```

Installieren Sie danach den umbenannten Skill:

```bash
npx skills add templatical/sdk
```

## Fähigkeiten

- **Bauen** Sie eine Vorlage aus einem Briefing — „mach mir eine Produktlaunch-E-Mail", „gestalte eine Willkommens-E-Mail".
- **Bearbeiten** Sie eine bestehende Vorlage als gezielte Änderung, nicht als Neuschrieb.
- **Importieren** Sie eine Vorlage aus nahezu jeder Quelle — mit eigenen Konvertern für Unlayer, Beefree, Stripo, Topol, Chamaileon, Easy Email Pro, MJML und HTML, und für alles andere bildet er die Quelle von Hand auf das Block-Schema ab.
- **Validieren** Sie das JSON einer Vorlage gegen das Block-Schema und erhalten Sie präzise Fehler pro Block zurück.
- **Exportieren** Sie eine Vorlage als versandfertiges MJML oder HTML.
- **Sehen Sie sie live** im echten Templatical-Editor in Ihrem Browser an — sie bleibt synchron, während Sie weiter prompten, Änderungen von Hand eingeschlossen.
- **Integrieren** Sie den Editor in eine Anwendung — Stack erkennen, die Änderung vorschlagen und abwarten, bevor irgendetwas geschrieben wird.
- **Setzen Sie** eine vorgeschlagene Integration in Ihr Repository um, installiert mit Ihrem eigenen Paketmanager und geprüft gegen Ihren laufenden Dev-Server.
- **Definieren Sie einen benutzerdefinierten Block** aus einer Beschreibung: Felder und ein Liquid-Template, geprüft gegen ein Schema und auf E-Mail-Client-Sicherheit, dann im Live-Editor in seinen Grenzfall-Zuständen dargestellt. Ein Block, der Daten lädt, lässt sich über ein Rezept mit echten Endpunktdaten füllen, dessen Zugangsdaten eine Umgebungsvariable sind, sodass das Geheimnis nicht auf die Seite gelangt. Der Skill schreibt den Block in Ihre Codebasis und ändert einen bestehenden.
- **Diagnostizieren** Sie eine Integration, die nicht wie erwartet funktioniert, anhand einer Tabelle verifizierter Fallstricke.
- **Aktualisieren** Sie eine Integration auf ein neueres Release: Er liest jeden Changelog-Eintrag zwischen Ihrer installierten Version und dem Ziel, wendet die Breaking Changes, die Ihren Code betreffen, mit der Ersetzung an, die der jeweilige Eintrag nennt, und prüft das Ergebnis mit Ihrem eigenen Typecheck und Build sowie dem Validator.
- **Beantworten Sie eine Frage** zur SDK, indem diese Dokumentationsseite direkt abgerufen wird.

Die mechanischen Schritte — validieren, rendern, importieren, Live-Vorschau — sind [`@templatical/template-tools`](/de/api/template-tools). Der Skill steuert diese CLI; dieselben Befehle laufen ohne Agenten aus einer Shell.

::: tip KI direkt im Editor
Der [KI-Assistent im Editor](/de/backend/ai) funktioniert mit jedem eigenen Provider an `init()`. Der Provider-Vertrag (`@templatical/types`), das `@templatical/ai-kit`-Kit und die Editor-Oberfläche sind MIT-lizenziert. Mit diesem Agent-Skill bringen Sie auch Ihren eigenen Coding-Agenten mit.
:::

## Beispiele

### Eine E-Mail bauen, validieren und exportieren — ohne Integration

Beschreiben Sie die gewünschte E-Mail. Zum Beispiel:

> Gib mir eine Produktlaunch-E-Mail für eine Outdoor-Marke — ein Hero-Bild, eine kurze Einleitung und einen „Jetzt shoppen"-Button, in Waldgrün und mit einem warmen, neutralen Hintergrund.

Der Agent wird:

1. das Block-Schema und die mitgelieferten Beispiele des Skills lesen,
2. ein vollständiges Template als `{ blocks, settings }`-JSON erzeugen,
3. den Validator selbst ausführen und die gemeldeten Struktur- oder Barrierefreiheitsprobleme beheben — so lange, bis das Template besteht,
4. Ihnen die fertige E-Mail übergeben: **MJML/HTML zum Versand** exportieren, oder das JSON mit `editor.setContent(json)` in Ihre eigene Editor-Integration laden.

Das ist eine komplette E-Mail, von Anfang bis Ende, ohne eine Integration zu bauen. Sie können sie vor dem Export auch live ansehen — siehe das nächste Beispiel.

### Live ansehen und von Hand bearbeiten

Bitten Sie darum, es **live zu zeigen** (oder „live in der Vorschau", „im Live-Modus bauen"), und der Skill:

1. öffnet eine Live-Vorschau in Ihrem Browser, die Ihr aktuelles Template im echten Editor zeigt.
2. aktualisiert sie bei jeder Änderung, die Sie prompten, **live** — ohne Neuladen.
3. lässt Sie auch **im Browser von Hand bearbeiten**; der Agent erkennt, wenn Sie abgewichen sind, und fragt, ob er auf Ihrer Version aufbauen oder sie ersetzen soll, bevor er überschreibt.

Bauen Sie zuerst in reinem JSON und wechseln Sie mitten in der Sitzung zu einer Live-Vorschau — sie knüpft genau dort an, wo Sie stehen. Der Live-Modus ist lokal und für einen einzelnen Nutzer und benötigt nichts außer einem Coding-Agenten, der auf Ihrem eigenen Rechner läuft.

### Eine bestehende Vorlage importieren

Haben Sie bereits eine Vorlage in einem anderen Editor? Der Skill wandelt **Unlayer**-, **Beefree**-, **Stripo**-, **Topol**-, **Chamaileon**-, **Easy Email Pro**-, **MJML**- und **HTML**-E-Mails in Templatical-JSON um — zeigen Sie ihm die Datei, und er schreibt eine funktionierende Vorlage plus einen kurzen Bericht darüber, was sauber konvertiert wurde und was auf rohes HTML zurückgefallen ist (der Import ist naturgemäß verlustbehaftet). Sehen Sie sie sich anschließend live an und verfeinern Sie die groben Stellen zu nativen Blöcken.

**Kein Konverter für Ihre Quelle? Es funktioniert trotzdem.** Der Skill kennt das Block-Schema und kann deshalb eine unbekannte Vorlage lesen und von Hand übertragen — eine WordPress-Block-Vorlage, einen Mailchimp- oder Klaviyo-Export, eine handgeschriebene HTML-E-Mail, sogar einen Screenshot oder ein PDF davon. Er liest die Quelle, plant die Abbildung, baut die Blöcke und validiert das Ergebnis wie jede andere Vorlage. Langsamer und weniger exakt als ein Konverter — und es lohnt sich, ausdrücklich danach zu fragen.

Die Liste der Konverter wächst, deshalb fragt der Skill die CLI, was verfügbar ist, anstatt es anzunehmen — Sie müssen das nie vorab prüfen.

Um die Konverter stattdessen direkt in Ihrem eigenen Code zu verwenden, siehe die Migrationsleitfäden: [Unlayer](/de/guide/migration-from-unlayer), [Beefree](/de/guide/migration-from-beefree), [Stripo](/de/guide/migration-from-stripo), [Topol](/de/guide/migration-from-topol), [Chamaileon](/de/guide/migration-from-chamaileon), [Easy Email Pro](/de/guide/migration-from-easy-email-pro), [MJML](/de/guide/migration-from-mjml), [HTML](/de/guide/migration-from-html).

### Den Editor integrieren — oder eine bestehende Integration diagnostizieren

Bitten Sie ihn, eine komplett neue Integration aufzusetzen, einer bestehenden einen Save/Load-Provider hinzuzufügen, oder zu erklären, warum ein Editor, der in einem Modal eingebunden ist, seine Dialoge an der falschen Stelle rendert. Bei einer neuen Integration:

1. **Erkennt er Ihren Stack** — Paketmanager, Framework, Bundler, TypeScript, und ob `@templatical/editor` bereits installiert ist, und in welcher Version.
2. **Schlägt er die Änderung vor und wartet** — die hinzuzufügenden Pakete, die zu erstellenden oder zu bearbeitenden Dateien, den Mount-Punkt — bevor er irgendetwas anfasst.
3. **Setzt er sie um**, installiert dabei mit Ihrem eigenen Paketmanager.
4. **Überprüft er, indem er Ihren Dev-Server startet** und dessen Konsolen- und Netzwerkausgabe liest — nicht, indem er Sie bittet, selbst nachzusehen.
5. **Berichtet er**, was sich geändert hat, was unangetastet blieb, und was noch gebraucht wird — ein Provider oder eine optionale Peer-Abhängigkeit.

Eine bestehende Integration zu diagnostizieren durchläuft dieselben Schritte rückwärts: Er liest Ihren `init()`-Aufruf, die Bundler-Konfiguration und das CSS-Setup, und prüft jedes davon gegen eine Tabelle verifizierter Fallstricke — ein fehlender `style.css`-Import, ein gefangener `position: fixed`-Vorfahre, ein Container ohne Höhe, und mehr.

### Auf ein neueres Release aktualisieren

Bitten Sie ihn, „Templatical zu aktualisieren", oder Sie von Ihrer installierten Version auf die neueste zu bringen. Vor 1.0 kann ein Minor-Release einen Export entfernen, eine Option umbenennen oder einen Standardwert ändern, deshalb arbeitet der Skill mit dem Changelog, nicht aus dem Gedächtnis. Dabei:

1. **Ermittelt er beide Versionen**: die installierte aus Ihrem Lockfile und das Ziel aus der `llms-meta.json` der Doku-Seite oder aus der Version, die Sie nennen.
2. **Liest er jeden [Changelog](/de/changelog)-Eintrag dazwischen** und durchsucht Ihren Code nach jedem Export, jeder `init()`-Option und jedem Typ, den der Eintrag nennt.
3. **Schlägt er die Änderung vor und wartet**: ein Installationsbefehl, der jedes `@templatical/*`-Paket auf dieselbe Version bringt, und jede Codeänderung, zitiert aus ihrem Changelog-Eintrag.
4. **Prüft er das Ergebnis** mit Ihrem eigenen Typecheck und Build, `template-tools validate` auf einer Ihrer gespeicherten Vorlagen und Ihrem Dev-Server.
5. **Berichtet er** jeden Eintrag als angewendet, nicht zutreffend oder als Ihre Entscheidung.

Mit einem älteren Release gespeicherte Vorlagen laden und rendern weiter: Felder kommen mit einem Laufzeit-Fallback ins Vorlagenmodell. Fehlt einer Vorlage ein Feld, das das Schema inzwischen verlangt, setzt der Skill den Wert ein, den die Laufzeit dafür bereits verwendet hat, und nur in den Vorlagen, die Sie ihm geben.

Die Frage „Was würde bei einem Update brechen?" endet nach Schritt 2, ohne Änderungen.

## Gut zu wissen

### Bringen Sie Ihr eigenes Branding mit

Ergänzen Sie Ihren eigenen Kontext, und der Agent verwendet ihn anstelle generischer Standardwerte: Markenfarben und -schriften, Tonalität, einen eigenen System-Prompt. Ein verpflichtender Footer oder eine Abmeldezeile gehört in Ihre Layout-Hülle, nicht in jedes Template: Der Editor wendet sie über `init({ layout })` an, ein Server-Rendering über `renderToMjml(content, { layout })`. Das `render` der CLI exportiert nur das Template. Das lohnt sich einmalig, wenn Sie mehr als eine E-Mail erzeugen möchten.

### Nie `custom` ausgeben

Benutzerdefinierte Blöcke sind zur Laufzeit registrierte Erweiterungen des Konsumenten — der Skill kann nicht wissen, was ein solcher Block tut. Beim Erstellen einer Vorlage gibt er nie `type: "custom"` aus. Einen benutzerdefinierten Blocktyp in Ihrer Codebasis zu definieren und zu registrieren ist eine eigene Aufgabe, der Weg für benutzerdefinierte Blöcke weiter oben. Wie die Registrierung funktioniert, steht unter [Benutzerdefinierte Blöcke](/de/guide/custom-blocks).

### `countdown` nur mit Provider ausgeben

Geben Sie `countdown` nur aus, wenn der Host `countdown: { imageUrl }` konfiguriert. Ohne diese Konfiguration rendert der Block als Marker für einen nicht renderbaren Block. Das SDK liefert keinen GIF-Server mit. Hat der Host keine Bild-URL-Quelle, bieten Sie einen statischen Ersatz an — einen Titel oder Absatz mit dem Datum oder eine Zeile „Noch X Tage“. Siehe [Countdown](/de/guide/countdown).

### Nie `slot` oder `wrapper` ausgeben

`slot` und `wrapper` sind Layout-Markierungen auf `init({ layout })`, keine Kampagnenblöcke. Nie `type: "slot"` oder `type: "wrapper"` ausgeben. Siehe [Layout](/de/guide/layout).

### Native Blöcke bevorzugen

`html` nur als letzte Option — rohes HTML lässt sich danach nicht mehr visuell bearbeiten.

### `settings.locale` an den Text anpassen

`settings.locale` wird zu `<html lang>`. Auf die Sprache des erzeugten Texts setzen; deutschen Text nicht auf `"en"` defaulten. Für `ar`/`he`/`fa`/`ur`/… zusätzlich `direction: "rtl"` setzen (oder weglassen — diese Locales gelten als RTL).

### Form eines Templates

Der Vertrag ist `reference/schema.json` im Skill, auch ausgegeben von `npx @templatical/template-tools schema`. Keine Blockfelder von dieser Seite erfinden. Ein leeres Template ist `{ blocks, settings }`:

```json
{
  "blocks": [],
  "settings": {
    "width": 600,
    "backgroundColor": "#ffffff",
    "textColor": "#1a1a1a",
    "linkUnderline": true,
    "fontFamily": "Arial",
    "locale": "en"
  }
}
```
