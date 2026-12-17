// The Racer name screen (spec 09-01): the name, picked from the two lists and swapped; whether best
// times are sent (Sync), held back (Pause) or never sent with everything deleted (Opt out); the PIN
// asked when Sync first starts; Log in and Log out; and "Delete my times". Opened from Settings,
// and once as the panel after the 8th finished race.
import { ADJECTIVES, NOUNS, makeName, readName, swapName } from "../game/names.js?v=bcf1789";
import { isPin, isStrongPin } from "../game/pin.js?v=bcf1789";
import { onTap } from "../input/tap.js?v=bcf1789";
import { ask } from "./dialog.js?v=bcf1789";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** What Settings says beside the name. */
export const CHOICE_WORDS = { sync: "Sync on", pause: "Sync off", optout: "Opted out" };

/**
 * @param {{
 *   account: import("../sync.js?v=bcf1789").AccountStore,
 *   sync: ReturnType<typeof import("../sync.js?v=bcf1789").createSync>,
 *   guarded: () => boolean,
 *   onBack: () => void,
 * }} options
 */
export function createOnlineScreen({ account, sync, guarded, onBack }) {
  const intro = byId("online-intro");
  const nameText = byId("online-name");
  const row = byId("name-row");
  const adjective = /** @type {HTMLSelectElement} */ (byId("name-adjective"));
  const noun = /** @type {HTMLSelectElement} */ (byId("name-noun"));
  const line = byId("online-line");
  const remove = /** @type {HTMLButtonElement} */ (byId("delete-times"));
  const pinRow = byId("pin-row");
  const pinNew = /** @type {HTMLInputElement} */ (byId("pin-new"));
  const loginRow = byId("login-row");
  const loginAdjective = /** @type {HTMLSelectElement} */ (byId("login-adjective"));
  const loginNoun = /** @type {HTMLSelectElement} */ (byId("login-noun"));
  const loginPin = /** @type {HTMLInputElement} */ (byId("login-pin"));
  const openLogin = byId("open-login");
  const logOut = byId("log-out");
  /** @type {HTMLElement[]} */
  const choices = [...document.querySelectorAll("[data-sync]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  /** What the last action said; the server's state speaks when there is none. */
  let said = "";
  /** The PIN field shows after Sync is tapped before the name is claimed; Log in after its button. */
  let asking = false;
  let loggingIn = false;

  for (const [select, words] of /** @type {const} */ ([
    [adjective, ADJECTIVES],
    [noun, NOUNS],
    [loginAdjective, ADJECTIVES],
    [loginNoun, NOUNS],
  ])) {
    select.replaceChildren(...words.map((w) => new Option(w, w)));
  }

  function render() {
    const now = account.get();
    const status = sync.status();
    const parts = readName(now.name);
    nameText.textContent = now.name;
    if (parts) {
      adjective.value = parts.adjective;
      noun.value = parts.noun;
      row.classList.toggle("swapped", parts.swapped);
    }
    for (const el of choices) {
      el.setAttribute("aria-pressed", String(el.dataset.sync === now.choice));
    }
    remove.disabled = now.token === null;
    pinRow.hidden = !(asking || status.needsPin) || now.token !== null;
    loginRow.hidden = !loggingIn || now.token !== null;
    openLogin.hidden = now.token !== null || loggingIn;
    logOut.hidden = now.token === null;
    line.textContent =
      status.available === false
        ? "Not available right now"
        : status.full
          ? "The server is full right now: your times stay on this phone"
          : said ||
            (status.loggedOut
              ? "Logged out on this phone: Sync is off"
              : status.taken
                ? `${status.taken} was taken: you are ${now.name}`
                : "");
  }

  /** Ask the server for a new name; a taken one leaves the old and names a free one. @param {string} name */
  async function rename(name) {
    said = "";
    const result = await sync.rename(name);
    if (!result.ok && result.reason === "taken") {
      said = `${name} is taken. ${result.suggestion} is free.`;
    }
    render();
  }

  const picked = () => {
    const parts = readName(account.get().name);
    void rename(makeName(adjective.value, noun.value, parts?.swapped ?? false));
  };
  adjective.addEventListener("change", picked);
  noun.addEventListener("change", picked);
  onTap(byId("name-swap"), () => {
    if (!guarded()) void rename(swapName(account.get().name));
  });

  for (const el of choices) {
    onTap(el, async () => {
      const choice = /** @type {import("../sync.js?v=bcf1789").Choice} */ (el.dataset.sync);
      const now = account.get();
      if (guarded()) return;
      if (choice === "sync" && !now.token) {
        // Not claimed yet: Sync starts once a PIN is picked.
        asking = true;
        loggingIn = false;
        said = "";
        render();
        pinNew.focus();
        return;
      }
      if (choice === now.choice) return;
      asking = false;
      if (
        choice === "optout" &&
        now.token &&
        !(await ask(
          "Opt out? Your name, times and ghosts are deleted from the server.",
          "Opt out",
          "Cancel",
        ))
      ) {
        return;
      }
      said = "";
      const done = sync.choose(choice);
      render();
      await done;
      if (choice === "optout") said = "Opted out: nothing is sent";
      render();
    });
  }

  onTap(remove, async () => {
    if (guarded() || remove.disabled) return;
    if (!(await ask("Delete your times and ghosts from the server?", "Delete", "Cancel"))) return;
    said = "";
    await sync.deleteTimes();
    if (account.get().pending.length === 0) said = "Your times on the server are deleted";
    render();
  });

  onTap(byId("pin-start"), async () => {
    if (guarded()) return;
    const pin = pinNew.value;
    if (!isStrongPin(pin)) {
      said = isPin(pin)
        ? "That PIN is too easy: no digit repeated 6 times or straight run"
        : "A PIN is 6 digits";
      render();
      return;
    }
    pinNew.value = "";
    asking = false;
    said = "";
    const done = sync.choose("sync", pin);
    render();
    await done;
    render();
  });

  onTap(openLogin, () => {
    if (guarded()) return;
    loggingIn = true;
    asking = false;
    said = "";
    render();
  });

  onTap(byId("login-cancel"), () => {
    if (guarded()) return;
    loggingIn = false;
    loginPin.value = "";
    said = "";
    render();
  });

  onTap(byId("login-go"), async () => {
    if (guarded()) return;
    const pin = loginPin.value;
    said = "";
    if (!isPin(pin)) said = "A PIN is 6 digits";
    else {
      const result = await sync.login(makeName(loginAdjective.value, loginNoun.value, false), pin);
      if (result.ok) {
        loggingIn = false;
        loginPin.value = "";
        said = `Logged in as ${account.get().name}`;
      } else if (result.reason === "wrong") said = "Wrong name or PIN";
      else if (result.reason === "locked") said = "Too many wrong PINs: try again later";
    }
    render();
  });

  onTap(logOut, async () => {
    if (guarded() || logOut.hidden) return;
    if (
      !(await ask(
        "Log out on this phone? Your times stay on the server; log back in with your name and PIN.",
        "Log out",
        "Cancel",
      ))
    ) {
      return;
    }
    await sync.logout();
    said = "Logged out on this phone";
    render();
  });

  onTap(byId("online-back"), () => {
    if (!guarded()) onBack();
  });

  return {
    render,
    /** @param {{ panel: boolean }} options the 8th-race panel says what Sync is first */
    show({ panel }) {
      said = "";
      asking = false;
      loggingIn = false;
      intro.hidden = !panel;
      render();
      void sync.pump().then(render);
    },
  };
}
