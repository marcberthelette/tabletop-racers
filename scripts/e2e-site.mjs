// The built game with the built-in tracks of before spec 40-02 (tests/old-tracks.js), in dist-e2e/:
// the browser tests that drive those layouts keep them as their own data. e2e/new-tracks.spec.js
// plays the real dist/. Run after scripts/build.mjs.
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { urlVersion, versionModule } from "./version-urls.mjs";

const old = readFileSync("tests/old-tracks.js", "utf8").replace(
  "../src/game/track.js",
  "./track.js",
);
// What the game asks of tracks.js besides the tracks: these old ones replace none.
const retired = `
export const RETIRED_CODES = [];
export const REDRAWN_IDS = [];
export const replacementOf = () => null;
`;
const { ref } = JSON.parse(readFileSync("dist/version.json", "utf8"));
rmSync("dist-e2e", { recursive: true, force: true });
cpSync("dist", "dist-e2e", { recursive: true });
writeFileSync("dist-e2e/src/game/tracks.js", versionModule(old + retired, urlVersion(ref)));
