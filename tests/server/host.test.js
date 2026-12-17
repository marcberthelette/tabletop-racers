// Where the server listens (spec 09-03): 127.0.0.1 unless HOST says otherwise, which the Docker
// image does, since only the container's published port on 127.0.0.1 is reachable from outside.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";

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
      child.once("exit", () => reject(new Error("the server stopped")));
    });
  } finally {
    child.kill("SIGTERM");
  }
}

test("by default the server listens on 127.0.0.1 alone", async () => {
  const line = await firstLine({ PORT: "48791", HOST: "" });
  assert.match(line, /on http:\/\/127\.0\.0\.1:48791,/);
});

test("HOST changes where it listens: the Docker image sets 0.0.0.0", async () => {
  const line = await firstLine({ PORT: "48792", HOST: "0.0.0.0" });
  assert.match(line, /on http:\/\/0\.0\.0\.0:48792,/);
});
