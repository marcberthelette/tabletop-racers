// The art files (spec 35-02): nothing is drawn until every file is there.
import { expect, test } from "@playwright/test";
import { hold, open, ready, tap } from "./helpers.js";

test("failure: a car file that does not load is named, and Retry loads it", async ({ page }) => {
  await open(page);
  let fail = true;
  await page.route("**/assets/cars/toy/top.svg*", (route) =>
    fail ? route.fulfill({ status: 500 }) : route.fallback(),
  );
  await page.reload();
  await expect(page.locator("#art-failure")).toContainText("cars/toy/top.svg");
  fail = false;
  await tap(page, "Retry");
  await expect(page.locator("#art-failure")).toHaveCount(0);
  await ready(page);
  expect((await page.evaluate(() => window.__game.scene())).carArt.length).toBeGreaterThan(0);
});

test("a texture cut from the sheet is the file drawn alone, pixel for pixel", async ({ page }) => {
  await hold(page, "landscape");
  await page.goto("/?test");
  await ready(page);
  const differing = await page.evaluate(async () => {
    const path = "./src/render/art.js";
    const art = await import(path);
    await art.loadArt(Object.keys(art.ART_FILES));
    const pixels = (source, width, height) => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [width, height];
      const draw = canvas.getContext("2d", { willReadFrequently: true });
      draw?.drawImage(source, 0, 0);
      return draw?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
    };
    const wrong = [];
    for (const [folder, names] of Object.entries(art.ART_FILES)) {
      for (const name of names) {
        const cut = art.artTexture(folder, name).source.resource;
        const sized = art
          .artSvg(folder, name)
          .replace(/<svg\b[^>]*>/, (root) =>
            root
              .replace(/ width="[^"]*"/, ` width="${cut.width}"`)
              .replace(/ height="[^"]*"/, ` height="${cut.height}"`),
          );
        const alone = new Image();
        alone.src = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
        await alone.decode();
        const [a, b] = [cut, alone].map((s) => pixels(s, cut.width, cut.height));
        // Edges are smoothed; a shade or two there is the same picture.
        let off = 0;
        for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 8) off += 1;
        if (off > a.length / 1000 || !a.some((v) => v > 0)) wrong.push(`${name}: ${off}`);
      }
    }
    return wrong;
  });
  expect(differing).toEqual([]);
});

test("failure: a file that is no picture is named", async ({ page }) => {
  await page.route("**/assets/cars/toy/top.svg*", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"><rect></svg>',
    }),
  );
  await hold(page, "landscape");
  await page.goto("/?test");
  await expect(page.locator("#art-failure")).toContainText("could not load: cars/toy/top.svg");
});
