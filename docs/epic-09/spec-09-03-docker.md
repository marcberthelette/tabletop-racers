---
type: spec
status: Complete
epic: "09"
updated: 2026-12-18
---
# Spec 09-03: the server in Docker

**Status:** Complete — 2026-12-17
**Epic:** [[epic-09]]
**Deliverable:** running the server as a Docker service: `Dockerfile`, `compose.yaml`, `.dockerignore` and the `HOST` setting of `server/main.js`, started by `make server`.
**Pass:** later

## Outcome
The owner runs the game's server with `make server` on the box, which now starts it in Docker as a background service, and updates it with `git pull` and `make server` again, instead of installing Node and running it by hand. The server restarts by itself after a crash or a reboot, and its data stays in the same folder as today. Players see nothing different.

## Out of scope
A published image or a registry; the logging stack of `docs/ideas.md` (Prometheus, Loki, Grafana: it needs a new endpoint and a decision on the no-IP rule); more than one server; running the server in CI; anything players see.

## Contract
**Provides:** `make server` (build and start in the background, restart after a crash or a reboot), the data folder as a bind mount that must already exist, and `HOST` (default `127.0.0.1`; compose sets `0.0.0.0`). [[spec-14-02-lobby-server]] builds on it.

**Needs:** [[spec-09-01-server]] for the server it runs. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules
- **`make server` now runs Docker Compose** (owner answer #51). The target keeps its name and runs `docker compose up -d --build`: the server starts in the background and the command returns. It no longer runs Node directly and no longer checks the Node version (the image holds Node 24). It stops with a message if `docker` is missing. Docker Compose is the one way to run the server on the box; the browser tests start the server from code, as they do today.
- **The image is built on the box** (owner answer #52): `make server` (that is, `docker compose up -d --build`) builds it from the cloned repository. No registry, no registry token, no workflow and no publishing step; the agent never builds or pushes an image.
- **The container is disposable; only the data folder carries over.** `make server` rebuilds the image and, when the code or the `Dockerfile` changed, replaces the container (a few seconds down, the database closed cleanly first); with nothing changed it leaves the running container alone. Everything that must survive is in the data folder; the container's `/tmp` and Docker's own log of it are lost on purpose.
- **The tunnel is a second service in the same compose file** (owner answer #57, replacing #53). `cloudflare/cloudflared` runs beside the server, read-only, with no capabilities, no published port and no request logs (`--loglevel warn`), and starts once the server is healthy. It reaches the server as `server:8787` over Compose's network, so the hostname's service in Cloudflare is `http://server:8787`. Its token is read from `.env` (`TUNNEL_TOKEN`; compose stops with a message if it is missing), so `.env` is the one secret place: mode 600, ignored by git, kept out of the image, never written in `compose.yaml`. The rate-limit rule stays in Cloudflare.
- **Only the port on 127.0.0.1 is published.** The compose file publishes `127.0.0.1:8787:8787` and nothing else. Inside the container the server listens on all interfaces (`HOST=0.0.0.0`); outside it, as today, only the machine itself can reach it. A second copy stops because the port is in use.
- **The data is the same folder, outside the image** (owner answer #54). A bind mount of the data folder (`TABLETOP_RACERS_DATA`, default `~/tabletop-racers-data`) at `/data`: `db/`, `logs/`, `flags.log` and the `pepper` file, as in [[spec-09-01-server]]. The image never holds data, the pepper or any secret, and no secret goes in `compose.yaml` or `.env`. If the folder does not exist the container does not start: Docker must never make it, because it would make it owned by root.
- **Normal Docker, not rootless** (owner answer #55). The server user runs Docker as a member of the `docker` group, which is root on the box; the owner accepts this on the closed, disposable box, as epic 11 does. Rootless Docker is out: it maps the container's user to another ID and the mode 700 data folder becomes unreadable.
- **Never root.** The container runs as the server user's own user and group IDs (`SERVER_UID`, `SERVER_GID`, which the guide has the owner write into `.env`; compose stops with a message if either is missing), so the data folder keeps its owner and mode 700.
- **A small locked-down container.** Node 24 (the version the checks run on), a read-only root filesystem with the data folder the only place it can write, no added privileges, all Linux capabilities dropped, and the image holds only `server/`, `src/game/` and `package.json`.
- **It restarts and stops cleanly.** `restart: unless-stopped`; a stop signal closes the database (as `server/main.js` does on SIGTERM) within 10 seconds, so the SQLite file is never cut off mid-write. A health check asks `GET /api/v1/version` on the local port; Docker shows the container as unhealthy when it fails.
- **The log is standard output** (owner answer #56). The server prints a line a call (time, address, player ID, route, status) and Docker keeps it, to 3 files of 10 MB, so the log cannot fill the disk and needs no locking, rotation or retention code. This replaces the day files in `logs/` and spec 09-01's "no stored IPs" and "30 days" log rules; the privacy page (`public/privacy.html`) and the Settings note (`index.html`) say the log holds the IP address and the player ID, for statistics and security, that it rolls over by size with no fixed number of days, and that Opt out does not remove those lines. Limits by address stay in memory only; `flags.log` is unchanged.
- **Rules unchanged.** Backups copy only `db/`, made with SQLite's backup or `VACUUM INTO` from the host, never the pepper or the logs; a copy of the pepper is kept apart; update the server before `make publish` when `RULES_VERSION` changed. The guide states each again for Docker.
- **`make check` never needs Docker.** A test in `tests/gates/` reads `compose.yaml`, `Dockerfile`, `.dockerignore` and the `Makefile`, and fails if: `.env` can change the container name or the published port, `make server` runs anything but Docker Compose, a port is published on anything but `127.0.0.1`, the container can run as root or has no read-only filesystem, the data folder is not a bind mount, the image copies anything outside `server/`, `src/game/` and `package.json`, or `.env` or the data folder can enter the image.

## Decided by the agent
- Base image `node:24-slim`, pinned to the major version only, to match the Node 24 the checks use; a patch change needs no pull request.
- `HOST` is a new setting of `server/main.js`, default `127.0.0.1`, so `node server/main.js` and the tests behave as today; compose sets it to `0.0.0.0`.
- `compose.yaml` and `Dockerfile` at the repository root, a `.dockerignore` that lists nothing in and everything else out.
- The bind mount is declared with the long syntax and `create_host_path: false`, so a missing folder is an error rather than a root-owned folder.
- The health check runs every 30 seconds, times out at 5 and marks unhealthy after 3 failures; it uses Node's own `fetch`, so the image needs no `curl`.
- The container's `/tmp` is a small memory-backed folder, since nothing else may be written.
- Container name `tabletop-racers-server`; the `.env` already ignored by `.gitignore` holds only the two IDs and, if wanted, the data folder.
- The guide goes in the "Running it (the owner)" section of `docs/current/server.md`, replacing its Node steps: install Docker with the Compose plugin; the server user makes the data folder (`mkdir -m 700`) and writes `.env`; `docker compose up -d --build`; check `docker compose ps` shows "healthy"; update (`make server` again), stop, view and remove with their commands. The agent never runs `sudo`.
- `server/main.js` reads `HOST` where it now hardcodes `127.0.0.1`; its log line and header comment say so.
- The guide also says: stop the container before ever running `node server/main.js` on the same data folder, never both; a plain copy of `db/` is not a backup (WAL); take a `VACUUM INTO` backup before updating when `server/db.js` changed, since database moves only go forward; after a reboot the container runs the last built image, and if `.env` or the data folder is gone it stays down, which is intended.
- Behind Docker, a request with no `CF-Connecting-IP` header shows the bridge address, not the socket's; it already counts as one local address, so the code stays and `docs/current/server.md` notes it.
- A few seconds of downtime on update is accepted: the game plays offline and syncs later. The image holds no `npm` or `corepack`.
- A server that hangs but keeps running shows as "unhealthy" and is not restarted, since Docker's `restart` reacts only to the process exiting; no auto-heal tool.
- Docker Hub becomes a host the box pulls `node:24-slim` from on each build; the major-version tag stays, and pinning a digest is a one-line change if the owner wants the supply chain tighter.
- "Never both on one data folder" stays a guide rule, not a lock file: port 8787 already stops a second copy.
- First cutover: the guide has the owner stop the hand-run Node server before the first `make server`, and enable Docker at boot so the restart after a reboot holds.
- Not verified by the agent: the container is built and started by the owner on the first run, as with [[spec-11-04-box-runner]]; the agent checks the files with the gate test and `docker compose config`.

## Acceptance scenarios
- **First start.** Given Docker, a data folder owned by the server user and `.env` with its IDs, when the owner runs `make server`, then `docker compose ps` shows the server healthy, `http://127.0.0.1:8787/api/v1/version` answers, and the folder holds `db/` and `pepper`, owned by the server user, not root.
- **Restart keeps everything.** Given players with PINs, when the container is stopped and started, or the box rebooted, then every player, time and PIN is still there, and nothing was written outside the data folder.
- **Update.** Given a running server, when the owner pulls and runs `make server` again, then the new code runs on the same data, and an older database is moved forward as in spec 09-01.
- **Not reachable from outside.** Given the box on a network, when another machine connects to port 8787 of the box, then it is refused; only the tunnel (on the box) reaches the server.
- **No data folder.** Given the folder does not exist, when `make server` runs, then it stops with an error and makes no folder.
- **No IDs.** Given no `.env`, when `make server` runs, then it stops saying `SERVER_UID` and `SERVER_GID` are needed, and never starts as root.
- **Twice.** Given the server running, when `make server` is run from a second clone, then it stops because the port is in use or the name is taken.
- **Crash.** Given the server process dies, then Docker restarts it and the health check turns healthy again.
- **The files cannot slip.** Given a change to `compose.yaml` that publishes the port on all interfaces, or runs as root, or lets the pepper into the image, when `make check` runs, then the gate test fails.
- **The log.** Given a call from an address, when the server answers, then one line with the time, address, player ID, route and status is on standard output, and never a PIN, token or body (unit test); the privacy page says the log holds the IP address and ID and that Opt out does not remove them (unit test).
- **Same command, new engine.** Given the `Makefile`, when `make -n server` is read, then it runs `docker compose up -d --build` and never `node server/main.js`; no document tells the owner to install Node for the server.

## Definition of done
- [x] the gate test is written first and fails, then each scenario that can be tested without Docker passes as a test
- [x] `server/main.js` reads `HOST`, with a unit test that the default is `127.0.0.1`
- [x] the `server` target runs `docker compose up -d --build` (the gate test reads it), and `docs/current/server.md` and the header of `server/main.js` say so; finished specs keep their history
- [x] `docs/current/server.md` holds the Docker guide
- [x] the privacy page and the Settings note say what the log holds, and the privacy test checks it
- [x] the owner has built and started it once and seen "healthy"
- [x] `make check` passes

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 50 | Which epic | Epic 09, spec 09-03 (it rewrites the owner's steps of 09-01) |
| 51 | Docker beside `make server`, or in its place | In its place: `make server` stays and runs Docker Compose as a background service (`docker compose up -d`) |
| 52 | Where the image comes from | Built on the box from the clone; no registry, no token, no workflow |
| 53 | Cloudflare Tunnel in a container | No: it stays on the host, as set up |
| 54 | How the data is kept | A bind mount of the existing data folder, container run as the server user, never root, folder stays mode 700 |
| 56 | Where the log goes, and what it holds | Standard output, read with `docker logs`; each line has the IP address and the player ID, for statistics and security; the privacy page says so (2026-12-17) |
| 57 | The tunnel in the compose file | Yes: a second service, its token read from `.env` (2026-12-17; replaces #53) |
| 55 | How the server user runs Docker | Normal Docker, the user in the `docker` group, accepted on the closed box (as epic 11); not rootless |
