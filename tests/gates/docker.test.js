// Gate (spec 09-03): the files that run the server in Docker keep their rules, so `make check`
// catches a slip without Docker: a port open to the network, a container that runs as root, a
// secret or the data folder inside the image, or `make server` running anything but Compose.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const read = (/** @type {string} */ name) =>
  readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
/** The file without its comment lines. @param {string} text */
const code = (text) => text.replace(/^\s*#.*$/gm, "");

const compose = code(read("compose.yaml"));
const dockerfile = code(read("Dockerfile"));
const ignore = code(read(".dockerignore"));
const makefile = read("Makefile");
/** The recipe lines of the `server` target. */
const recipe = /^server:\s*\n((?:\t.*\n?)*)/m.exec(makefile)?.[1] ?? "";

/** Every item of a YAML list under a key, the `- item` lines after `key:`. @param {string} key */
function list(key) {
  const block = new RegExp(`^( *)${key}:\\s*\\n((?:\\1 +-.*\\n?)*)`, "m").exec(compose);
  return (block?.[2] ?? "")
    .split("\n")
    .map((l) =>
      l
        .replace(/^\s*-\s*/, "")
        .replace(/^["']|["']$/g, "")
        .trim(),
    )
    .filter(Boolean);
}

test("make server runs Docker Compose and never Node directly", () => {
  assert.match(recipe, /docker compose up -d --build/);
  assert.doesNotMatch(recipe, /node /);
  assert.match(recipe, /docker/, "stops with a message when docker is missing");
  assert.match(recipe, /command -v docker/);
});

test("make reset-player runs inside the server's container, and CI never runs it (spec 09-07)", () => {
  const reset = /^reset-player:\s*\n((?:\t.*\n?)*)/m.exec(makefile)?.[1] ?? "";
  assert.match(reset, /docker compose exec -T server node server\/reset-player\.js "\$\(PLAYER\)"/);
  assert.match(reset, /test -n "\$\(PLAYER\)"/, "stops with usage when no name is given");
  assert.doesNotMatch(reset, /^\t(?!@|docker compose exec).*node /m);
  const workflows = readdirSync(new URL("../../.github/workflows/", import.meta.url));
  for (const name of workflows) {
    assert.doesNotMatch(read(`.github/workflows/${name}`), /reset-player/, name);
  }
});

test("no guide tells the owner to install Node for the server", () => {
  assert.doesNotMatch(read("docs/current/server.md"), /Install Node/i);
});

test("the port is published on 127.0.0.1 alone, fixed, and .env cannot change it or the name", () => {
  assert.deepEqual(list("ports"), ["127.0.0.1:8787:8787"]);
  assert.match(compose, /^\s*container_name:\s*tabletop-racers-server\s*$/m);
  for (const line of compose.match(/^\s*container_name:.*$/gm) ?? [])
    assert.doesNotMatch(line, /\$/);
  assert.doesNotMatch(compose, /network_mode:\s*["']?host/);
  assert.doesNotMatch(compose, /^\s*expose:/m);
});

test("the container never runs as root and needs the server user's IDs", () => {
  const user = /^\s*user:\s*["']?(.+?)["']?\s*$/m.exec(compose)?.[1] ?? "";
  assert.match(user, /\$\{SERVER_UID:\?[^}]+\}:\$\{SERVER_GID:\?[^}]+\}/);
  assert.doesNotMatch(user, /\b0\b|root/);
  assert.doesNotMatch(dockerfile, /^USER\s+(0|root)\b/m);
  assert.doesNotMatch(compose, /privileged:\s*true/);
});

test("the container is locked down: read-only, no capabilities, no new privileges", () => {
  assert.match(compose, /^\s*read_only:\s*true\s*$/m);
  assert.deepEqual(list("cap_drop"), ["ALL"]);
  assert.doesNotMatch(compose, /cap_add:/);
  assert.ok(list("security_opt").includes("no-new-privileges:true"));
  assert.ok(list("tmpfs").some((t) => t.startsWith("/tmp")));
});

test("the data folder is a bind mount at /data that Docker never creates", () => {
  assert.match(compose, /type:\s*bind/);
  assert.match(compose, /target:\s*\/data\s*$/m);
  assert.match(compose, /create_host_path:\s*false/);
  assert.match(compose, /TABLETOP_RACERS_DATA:\s*\/data\s*$/m);
  assert.match(compose, /HOST:\s*["']?0\.0\.0\.0["']?\s*$/m);
});

test("it restarts, stops within 10 seconds, has a health check and a capped log", () => {
  assert.match(compose, /restart:\s*unless-stopped/);
  assert.match(compose, /stop_grace_period:\s*10s/);
  assert.match(compose, /healthcheck:[\s\S]*\/api\/v1\/version/);
  assert.match(compose, /max-size:\s*["']?10m/);
  assert.match(compose, /max-file:\s*["']?3/);
});

test("the image copies only server/, src/game/ and package.json, and runs Node 24", () => {
  assert.match(dockerfile, /^FROM node:24-slim\s*$/m);
  const copies = [...dockerfile.matchAll(/^(?:COPY|ADD)\s+(?:--\S+\s+)*(.+)$/gm)].map((m) =>
    m[1].trim().split(/\s+/),
  );
  const sources = copies.flatMap((parts) => parts.slice(0, -1).map((p) => p.replace(/\/$/, "")));
  assert.ok(sources.length > 0);
  for (const source of sources) {
    assert.ok(["package.json", "server", "src/game"].includes(source), `copies ${source}`);
  }
  assert.doesNotMatch(dockerfile, /^ADD\s+https?:/m);
  assert.doesNotMatch(dockerfile, /\.env|pepper|tabletop-racers-data/);
});

test(".dockerignore leaves everything out except the three things the image holds", () => {
  const lines = ignore
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  assert.equal(lines[0], "*");
  assert.deepEqual(
    lines.slice(1).sort(),
    ["!package.json", "!server", "!src/game"],
    "only these come back in",
  );
});

/** One service's block of compose.yaml. @param {string} name */
const service = (name) =>
  new RegExp(`^  ${name}:\\s*\\n((?:   .*\\n|\\s*\\n)*)`, "m").exec(compose)?.[1] ?? "";

test("the tunnel runs beside the server on Compose's network, locked down, with its token from .env", () => {
  const tunnel = service("tunnel");
  assert.match(tunnel, /image:\s*cloudflare\/cloudflared/);
  assert.match(
    tunnel,
    /TUNNEL_TOKEN:\s*["']?\$\{TUNNEL_TOKEN:\?[^}]+\}["']?\s*$/m,
    "token read from .env",
  );
  assert.match(tunnel, /restart:\s*unless-stopped/);
  assert.match(tunnel, /read_only:\s*true/);
  assert.match(tunnel, /cap_drop:\s*\n\s*- ALL/);
  assert.match(tunnel, /no-new-privileges:true/);
  assert.match(tunnel, /service_healthy/, "starts after the server is healthy");
  assert.doesNotMatch(tunnel, /^\s*ports:/m, "publishes nothing");
  assert.doesNotMatch(tunnel, /network_mode/);
  assert.doesNotMatch(tunnel, /\bvolumes:/, "mounts nothing");
  assert.match(tunnel, /--loglevel\s+warn/, "no request logs");
  assert.doesNotMatch(tunnel, /container_name:.*\$/);
});

test("no secret is in compose.yaml, and .env is not read into the image", () => {
  assert.doesNotMatch(compose, /env_file/);
  // The one secret is the tunnel's token, named here and read from .env, never written out.
  const withoutToken = compose.replace(/TUNNEL_TOKEN:\s*["']?\$\{TUNNEL_TOKEN:\?[^}]+\}["']?/, "");
  assert.doesNotMatch(withoutToken, /pepper|PIN|TOKEN|SECRET|PASSWORD/i);
  assert.doesNotMatch(dockerfile, /ARG\s+(SERVER_|.*SECRET|.*TOKEN)/);
});
