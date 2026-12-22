---
type: notes
updated: 2026-12-22
---
# Track names and versions: the owner's direction

Said during the design review of [[spec-19-09-track-names-backend]]. Not yet designed.

- A track name is unique, and only its author can add versions to it or rename it.
- **Publish:** a new version under the same name. Original author only.
- **Publish as:** a new track under a new name; the original is untouched and nothing links the two.
- **Rename:** every version of the track takes the new name, on the phone and the server. With unchanged tiles no new version is made; with changed tiles the new version is published too.
- No history of old names is kept or shown: the result looks as if the track always had its latest name.
