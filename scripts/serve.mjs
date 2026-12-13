// A small static file server for development and the browser tests: serve.mjs [DIR] [PORT] [HOST]
// HOST 0.0.0.0 serves the Wi-Fi network too, so a phone on it can open the game (`make start WIFI=1`).
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "dist");
const port = Number(process.argv[3] ?? 4173);
const host = process.argv[4] ?? "127.0.0.1";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname));
  let file = join(root, path.endsWith("/") ? `${path}index.html` : path);
  if (!file.startsWith(root + "/") && file !== root) file = "";
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end("not found");
    return;
  }
  response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
});
server.listen(port, host, () => {
  const { port: open } = /** @type {import("node:net").AddressInfo} */ (server.address());
  if (host === "127.0.0.1") {
    console.log(`serving ${root} at http://127.0.0.1:${open}`);
    return;
  }
  // The addresses other devices on the network reach this computer by.
  const urls = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal)
    .map((a) => `http://${a?.address}:${open}`);
  const where = urls.length ? `open ${urls.join(" or ")} on a phone` : "no network address found";
  console.log(`serving ${root} on the Wi-Fi network: ${where}`);
});
