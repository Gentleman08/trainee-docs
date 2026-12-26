# Trainee Notes · interactive

An interactive version of every note in `_merged` (261 notes, 30 topics), with
search across all notes, section-by-section reading progress, collapsible
sections, copy buttons, Mermaid diagrams, plus 121 quiz questions and 74
hands-on mini projects.

## Open it

Double-click `index.html` (Chrome, Edge or Firefox). No server or internet
needed; fonts fall back to system fonts when offline.

Progress (sections read, quiz answers, project steps) is saved in your
browser's local storage for this file. Clearing site data resets it.

## What is where

| Path | Contents |
|------|----------|
| `index.html`, `app.js` | The app |
| `content.js` | Hand-written topics, quizzes and mini projects (edit here) |
| `notes/*.js`, `manifest.js` | Generated from the markdown notes; do not edit by hand |
| `dns-field-guide.html` | Standalone interactive DNS guide (linked from Networking & DNS) |
| `lib/mermaid.min.js` | Mermaid 11.4.1 (MIT) for diagrams, loaded only when a note has one |
| `tools/build.py` | Rebuilds `notes/` and `manifest.js` from the markdown |

The original `.md` files are untouched and remain the source of truth.

## Rebuild after editing notes

Requires Python 3 with `markdown-it-py` and Node.js. From the `_merged` folder:

```
pip install markdown-it-py
python3 interactive/tools/build.py . interactive
```

New `.md` files must fall under a folder (or be listed) in a topic's
`include` list in `content.js`; the build stops and names any file no topic owns.
