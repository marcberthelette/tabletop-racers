import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";

/** Start the server and give back its first line of output. @param {string[]} args */
function serve(args) {
  const child = spawn(process.execPath, ["scripts/serve.mjs", "dist", "0", ...args]);
  return new Promise((resolve, reject) => {
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
      if (out.includes("\n")) {
        child.kill();
        resolve(out);
      }
    });
    child.on("error", reject);
    setTimeout(() => {
      child.kill();
      reject(new Error(`no output: ${out}`));
    }, 5000);
  });
}

test("make start serves this computer only, unless asked for the Wi-Fi network", async () => {
  assert.match(await serve([]), /^serving .* at http:\/\/127\.0\.0\.1:\d+\n/);
  const wifi = await serve(["0.0.0.0"]);
  // The addresses depend on the computer's network; with none, it says so.
  assert.match(
    wifi,
    /^serving .* on the Wi-Fi network: (open (http:\/\/\d+\.\d+\.\d+\.\d+:\d+( or )?)+ on a phone|no network address found)\n/,
  );
  assert.doesNotMatch(wifi, /127\.0\.0\.1/);
});
