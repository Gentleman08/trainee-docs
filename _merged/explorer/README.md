# DevOps Explorer

An animated, step-by-step explorer for the `_merged` notes, styled as a
blueprint console: topic list on the left, an isometric map (or sequence
diagram) in the middle, step details on the right, and an event log with
Play / Step / Back / speed controls at the bottom.

Open `explorer.html` (double-click). Works offline. Keyboard: Space play/pause,
→ step, ← back, / search.

## What is in it

- **Animated flows** (94): 1 to 5 for each of the 27 study topics. Click any
  event-log row to see its fields.
- **Every topic** (30) also has Notes (all 261 notes word for word, with
  section read tracking), Quiz and Projects tabs.
- The three practice collections (Tasks, Labs, Edge cases) have no flows; they
  open straight to their sheets.

## Files

| Path | Contents |
|------|----------|
| `explorer.html`, `explorer.js` | The app |
| `scenarios/*.js` | Animated flows, one file per topic group |
| `content.js` | Topics, quizzes, mini projects |
| `notes/*.js`, `manifest.js` | Notes generated from the markdown (rebuild with `interactive/tools/build.py`, then copy here) |
| `lib/mermaid.min.js` | Mermaid 11.4.1 (MIT) |
| `dns-field-guide.html` | Standalone DNS guide |

## Adding a flow

Add an object to the topic's array in a `scenarios/*.js` file:

```js
{ id:"x", title:"…", sub:"…", overview:"…", props:[["Key","Value"]], notes:["path/to/note.md"],
  nodes:{ a:{k:"laptop", l:"Label", s:"10.0.0.5", p:[x,y]} },   // x,y: 0–100
  steps:[ { t:"Title", s:"Subtitle", d:"Explanation", f:[["Field","Value"]], tip:"Gotcha",
            m:[ ["a","b","TYPE","info","size",[["field","value"]], dtMs] ] } ] }
```

Node kinds: laptop, server, dns, dc, router, switch, firewall, lb, cloud, db,
disk, proc, kernel, container, k8s, repo, pipeline, registry, bucket, vault,
func, user. Progress is stored in this browser's local storage.
