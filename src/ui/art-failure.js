// The message when an art file cannot be loaded (spec 35-02): it names the file and offers a retry,
// and nothing is drawn until every file is there.
import { onTap } from "../input/tap.js";
import { loadArt } from "../render/art.js";

/** Load the art of these folders, asking the player to retry for as long as it fails. @param {string[]} folders */
export async function loadArtOrAsk(folders) {
  for (;;) {
    try {
      await loadArt(folders);
      return;
    } catch (error) {
      await askRetry(/** @type {Error} */ (error).message);
    }
  }
}

/** @param {string} names @returns {Promise<void>} */
function askRetry(names) {
  const box = document.createElement("div");
  box.id = "art-failure";
  box.setAttribute("role", "alertdialog");
  const text = document.createElement("p");
  text.textContent = `The game could not load: ${names}`;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Retry";
  box.append(text, button);
  document.body.append(box);
  return new Promise((resolve) => {
    onTap(button, () => {
      box.remove();
      resolve();
    });
  });
}
