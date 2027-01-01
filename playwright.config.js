import { defineConfig, devices } from "@playwright/test";

// PW_GPU=1 (the owner's box) draws the Android game on the graphics card through Vulkan instead of
// in software: about three times faster. Without a working card Chromium falls back to software.
const gpu = process.env.PW_GPU
  ? {
      channel: "chromium",
      launchOptions: {
        args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"],
      },
    }
  : {};

// Two phones: Android (Chromium) and iPhone (WebKit, the engine behind every iOS browser).
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://127.0.0.1:4173", trace: "retain-on-failure" },
  projects: [
    { name: "pixel", use: { ...devices["Pixel 7"], ...gpu } },
    { name: "iphone", use: { ...devices["iPhone 14"] } },
  ],
  webServer: [
    // The game, its built-in tracks those the tests drive: see scripts/e2e-site.mjs.
    {
      command: "node scripts/e2e-site.mjs && node scripts/serve.mjs dist-e2e 4173",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: !process.env.CI,
    },
    // The game as built, for the tests of the built-in tracks themselves.
    {
      command: "node scripts/serve.mjs dist 4175",
      url: "http://127.0.0.1:4175",
      reuseExistingServer: !process.env.CI,
    },
    // The game's own server, its database in memory, for the Sync tests (spec 09-01).
    {
      command: "node server/main.js",
      port: 4174,
      env: {
        PORT: "4174",
        TABLETOP_RACERS_DATA: ":memory:",
        TABLETOP_RACERS_TRACKS: "tests/old-tracks.js",
        // Every test plays from one address: lift the per-address and daily limits for them.
        TABLETOP_RACERS_LIMITS: JSON.stringify({
          ipCalls: 1e6,
          ipNew: 1e6,
          newPerDay: 1e6,
          // The lobby tests open many sockets and lobbies from the one address (spec 14-03).
          live: {
            sockets: 1e6,
            perAddress: 1e6,
            openLobbies: 1e6,
            lobbiesPerHour: 1e6,
            failedJoins: 1e6,
          },
        }),
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
