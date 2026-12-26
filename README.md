# Heinz Strunk Simulator

Ein kleines Pixelabenteuer in fünf Kapiteln: PC reparieren, Maulwürfe parieren, nach Ransbach fahren, Koffer knacken und im Finale die Mauer einreißen.

**Spielen:** [hackbert301009.github.io/spiel_heinz](https://hackbert301009.github.io/spiel_heinz/)

## Steuerung

| | Tastatur | Touch | Gamepad |
| --- | --- | --- | --- |
| Laufen | Pfeiltasten oder WASD | Steuerkreuz | Stick oder Steuerkreuz |
| A: ansprechen, schlagen, parieren, hupen | Leertaste | A | A |
| B: Koffer öffnen | B | B | B |
| Pause | Esc oder P | Pausenknopf | Start |

Geschosse mit goldenem Rand kannst du parieren, roten musst du ausweichen.

## Aufbau

Webseite und Spiel sind reines HTML, CSS und JavaScript, ohne Build-Schritt und ohne Abhängigkeiten.

| Pfad | Inhalt |
| --- | --- |
| `index.html`, `css/`, `js/main.js` | Webseite, Menüs, Spielstand |
| `js/engine.js` | Spielschleife, Figuren, Dialoge, Geschosse, HUD |
| `js/chapters/` | die fünf Kapitel und die Bonusmodi Dauerparieren und Endlosfahrt |
| `js/art.js`, `js/data.js` | Grafik; `data.js` enthält die Originalbilder aus `main.ts` |
| `js/audio.js` | Musik und Töne, live per Web Audio erzeugt |
| `js/input.js` | Tastatur, Touch und Gamepad |
| `main.py`, `main.ts`, `pxt.json`, … | das ursprüngliche MakeCode-Arcade-Projekt |

Lokal starten (ES-Module brauchen einen Webserver):

```sh
python3 -m http.server 8000
```

Danach <http://localhost:8000> öffnen.

## Das Original in MakeCode

Das ursprüngliche Spiel lässt sich weiterhin in MakeCode Arcade bearbeiten:

1. [arcade.makecode.com](https://arcade.makecode.com/) öffnen
2. **Importieren** und dann **Importiere URL** wählen
3. `https://github.com/hackbert301009/spiel_heinz` einfügen

`disableTargetTemplateFiles` in `pxt.json` verhindert, dass MakeCode die Webseite beim Speichern überschreibt.

## Hinweis

Inoffizielles, nicht kommerzielles Fanprojekt. Keine Verbindung zu Heinz Strunk oder seinem Verlag. Die Schriften Jersey 15 und Atkinson Hyperlegible stehen unter der SIL Open Font License (siehe `fonts/`).

#### Metadaten (verwendet für Suche, Rendering)

* for PXT/arcade
<script src="https://makecode.com/gh-pages-embed.js"></script><script>makeCodeRender("{{ site.makecode.home_url }}", "{{ site.github.owner_name }}/{{ site.github.repository_name }}");</script>
