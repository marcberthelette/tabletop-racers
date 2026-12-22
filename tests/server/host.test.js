// Where the server listens (spec 09-03): 127.0.0.1 unless HOST says otherwise, which the Docker
// image does, since only the container's published port on 127.0.0.1 is reachable from outside.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import test from "node:test";

/**
 * A port nothing holds now: a fixed one can be in use on the CI machine.
 * @returns {Promise<number>}
 */
const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = /** @type {import("node:net").AddressInfo} */ (probe.address());
      probe.close(() => resolve(port));
    });
  });

/**
 * Start server/main.js with its database in memory, answer its first line, and stop it.
 * @param {Record<string, string>} env
 */
async function firstLine(env) {
  const child = spawn(process.execPath, ["server/main.js"], {
    env: { ...process.env, TABLETOP_RACERS_DATA: ":memory:", ...env },
  });
  try {
    return await new Promise((resolve, reject) => {
      child.stdout.once("data", (chunk) => resolve(String(chunk).split("\n")[0]));
      child.once("error", reject);
      let said = "";
      child.stderr.on("data", (chunk) => (said += chunk));
      child.once("exit", () => reject(new Error(`the server stopped: ${said}`)));
    });
  } finally {
    child.kill("SIGTERM");
  }
}

test("by default the server listens on 127.0.0.1 alone", async () => {
  const port = await freePort();
  const line = await firstLine({ PORT: String(port), HOST: "" });
  assert.ok(line.includes(`on http://127.0.0.1:${port},`), line);
});

test("HOST changes where it listens: the Docker image sets 0.0.0.0", async () => {
  const port = await freePort();
  const line = await firstLine({ PORT: String(port), HOST: "0.0.0.0" });
  assert.ok(line.includes(`on http://0.0.0.0:${port},`), line);
});
