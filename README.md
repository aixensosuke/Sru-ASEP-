# Academic Communication System

A student project exploring an academic dashboard, messages, a whiteboard, and a doubt forum.

## Preview the frontend

From the repository root:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory Code/public
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). You can also open the forum at [http://127.0.0.1:8000/forum.html](http://127.0.0.1:8000/forum.html). This serves the HTML, CSS, and JavaScript only. Accounts, saved data, and other API-backed functionality require the backend and are not part of this preview. Do not use real student accounts or data in the prototype. The AcadBot helper on the home and whiteboard pages is a local, rule-based guide to the demo, not a live AI or chat service.

- [Frontend pages and assets](Code/public/)
- [Backend source](Code/server/)

The forum frontend is a read-only preview: it can browse and filter questions from the existing API, but does not expose incomplete posting, answering or voting controls.

Calendar and settings do not have pages in this demo. The sidebar links only to frontend pages that are included.

The Messages page is a fictional local demo, not a messaging service. If browser storage cannot be read, it avoids overwriting saved data and keeps changes in the current tab. If writing fails, it displays a warning and continues to show the new message; later successful saves include all in-memory messages. Reloading before saving may discard those changes.
