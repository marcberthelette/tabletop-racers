// The Account screen (spec 07-07). A guest sees "Guest", Log in and New; a logged-in player sees
// their racer name, one Sync slider (Sync, Pause, Opt out), Delete my times, Log out and Privacy.
// Log in and New are pop-ups over it. Opened from the menu or Settings, and once as the guest
// screen after the 8th finished race, where Back returns to the finish panel.
import { ADJECTIVES, NOUNS, makeName, readName } from "../game/names.js";
import { isPin, newPin } from "../game/pin.js";
import { onTap } from "../input/tap.js";
import { SYNC_CHOICES, isGuest } from "../storage.js";
import { ask } from "./dialog.js";
import { makeTicks, setSlider, tapAnywhere } from "./slider.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** What the Sync slider's stops are called, in order. */
const STOPS = /** @type {const} */ (["Sync", "Pause", "Opt out"]);
const UNAVAILABLE = "Not available right now";
const FULL = "The server is full right now: your times stay on this phone";

/**
 * The label on an Account icon: the racer name, or "Guest", after the pointer has rested on it for
 * 0.4 s or when keyboard focus reaches it. A touch screen has no hover: the screen it opens shows it.
 * The text comes from the name stored on the phone, never from a server reply.
 * @param {HTMLElement} button @param {HTMLElement} tip
 * @param {import("../sync.js").AccountStore} account
 */
export function labelAccountIcon(button, tip, account) {
  let timer = 0;
  const show = () => {
    const now = account.get();
    tip.textContent = isGuest(now) ? "Guest" : now.name;
    tip.hidden = false;
  };
  const hide = () => {
    clearTimeout(timer);
    tip.hidden = true;
  };
  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    clearTimeout(timer);
    timer = window.setTimeout(show, 400);
  });
  button.addEventListener("pointerleave", hide);
  button.addEventListener("pointerdown", hide);
  button.addEventListener("focus", () => button.matches(":focus-visible") && show());
  button.addEventListener("blur", hide);
}

/**
 * @param {{
 *   account: import("../sync.js").AccountStore,
 *   sync: ReturnType<typeof import("../sync.js").createSync>,
 *   guarded: () => boolean,
 *   arm: () => void,
 * }} options `arm` starts the tap guard a screen change gives
 */
export function createAccountScreen({ account, sync, guarded, arm }) {
  const root = byId("account");
  const nameText = byId("account-name");
  const guestPart = byId("account-guest");
  const memberPart = byId("account-member");
  const askLine = byId("account-ask");
  const line = byId("account-line");
  const slider = /** @type {HTMLInputElement} */ (byId("slide-sync"));
  const syncValue = byId("sync-value");
  const remove = /** @type {HTMLButtonElement} */ (byId("delete-times"));
  const select = (/** @type {string} */ id) => /** @type {HTMLSelectElement} */ (byId(id));
  const input = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (byId(id));
  const loginAdjective = select("login-adjective");
  const loginNoun = select("login-noun");
  const loginPin = input("login-pin");
  const createAdjective = select("create-adjective");
  const createNoun = select("create-noun");
  const createPin = input("create-pin");
  const createAgain = input("create-again");
  const createGo = /** @type {HTMLButtonElement} */ (byId("create-go"));
  const loginGo = /** @type {HTMLButtonElement} */ (byId("login-go"));
  /** What the last action said on the screen; the server's state speaks when there is none. */
  let said = "";
  /** A call is in flight: Log in and New cannot start another, and a double tap does nothing. */
  let busy = false;

  for (const [el, words] of /** @type {const} */ ([
    [loginAdjective, ADJECTIVES],
    [loginNoun, NOUNS],
    [createAdjective, ADJECTIVES],
    [createNoun, NOUNS],
  ])) {
    el.replaceChildren(...words.map((w) => new Option(w, w)));
  }
  makeTicks(/** @type {Element} */ (document.querySelector("#row-sync .ticks")), STOPS.length);

  function render() {
    const now = account.get();
    const status = sync.status();
    const guest = isGuest(now);
    nameText.textContent = guest ? "Guest" : now.name;
    guestPart.hidden = !guest;
    memberPart.hidden = guest;
    const at = Math.max(0, SYNC_CHOICES.indexOf(now.choice));
    setSlider(slider, at, STOPS.length - 1, STOPS[at]);
    syncValue.textContent = STOPS[at];
    remove.disabled = guest;
    line.textContent =
      status.available === false
        ? UNAVAILABLE
        : status.full
          ? FULL
          : said || (status.loggedOut ? "Logged out: log in again to send your best times" : "");
  }

  /** The Sync slider: a handle is a choice once it is let go; Opt out asks first. */
  tapAnywhere(slider);
  slider.addEventListener("input", () => {
    syncValue.textContent = STOPS[Number(slider.value)] ?? "";
  });
  slider.addEventListener("change", async () => {
    const choice = SYNC_CHOICES[Number(slider.value)];
    const now = account.get();
    if (guarded() || busy || !choice || choice === now.choice || isGuest(now)) return render();
    if (
      choice === "optout" &&
      !(await ask(
        "Opt out? Your times on the server are deleted, and tracks you published stay, by a former racer. Times on this phone will be sent to the next account that logs in here.",
        "Opt out",
        "Cancel",
      ))
    ) {
      return render();
    }
    said = "";
    const done = sync.choose(choice);
    render();
    await done;
    if (choice === "optout") said = "Opted out: you are a guest, and nothing is sent";
    render();
  });

  onTap(remove, async () => {
    if (guarded() || remove.disabled) return;
    if (!(await ask("Delete your times and ghosts from the server?", "Delete", "Cancel"))) return;
    said = "";
    await sync.deleteTimes();
    if (account.get().pending.length === 0) said = "Your times on the server are deleted";
    render();
  });

  onTap(byId("log-out"), async () => {
    if (guarded() || isGuest(account.get())) return;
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

  // The pop-ups over the Account screen, which is shut while one shows.
  /** @param {"login" | "create"} which */
  const openPopup = (which) => {
    if (guarded() || busy) return;
    root.inert = true;
    document.body.dataset.dialog = which;
    if (which === "create") {
      const parts = readName(account.get().name);
      if (parts) {
        createAdjective.value = parts.adjective;
        createNoun.value = parts.noun;
      }
      byId("create-card").querySelector(".names")?.classList.toggle("swapped", !!parts?.swapped);
      createPin.value = createAgain.value = "";
      checkCreate();
    }
    byId(`${which}-line`).textContent = "";
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    arm();
  };
  /** @param {"login" | "create"} which */
  const closePopup = (which) => {
    if (document.body.dataset.dialog !== which) return;
    document.body.dataset.dialog = "account";
    root.inert = false;
    loginPin.value = createPin.value = createAgain.value = "";
    said = "";
    render();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    arm();
  };
  onTap(byId("open-login"), () => openPopup("login"));
  onTap(byId("open-create"), () => openPopup("create"));
  onTap(byId("login-back"), () => !guarded() && closePopup("login"));
  onTap(byId("create-back"), () => !guarded() && closePopup("create"));

  /** Create is on only for two matching strong PINs; the line says what to fix. */
  function checkCreate() {
    const result = newPin(createPin.value, createAgain.value);
    createGo.disabled = !result.ok || busy;
    byId("create-line").textContent = result.message;
  }
  createPin.addEventListener("input", checkCreate);
  createAgain.addEventListener("input", checkCreate);

  /** @param {boolean} on */
  const working = (on) => {
    busy = on;
    loginGo.disabled = on;
    checkCreate();
  };

  onTap(loginGo, async () => {
    if (guarded() || busy) return;
    const out = byId("login-line");
    const pin = loginPin.value;
    if (!isPin(pin)) {
      out.textContent = "A PIN is 6 digits";
      return;
    }
    out.textContent = "";
    working(true);
    const result = await sync.login(makeName(loginAdjective.value, loginNoun.value, false), pin);
    loginPin.value = "";
    working(false);
    if (result.ok) return closePopup("login");
    out.textContent =
      result.reason === "wrong"
        ? "Wrong name or PIN"
        : result.reason === "locked"
          ? "Too many wrong PINs: try again later"
          : UNAVAILABLE;
  });

  onTap(createGo, async () => {
    if (guarded() || busy || createGo.disabled) return;
    const out = byId("create-line");
    const parts = readName(account.get().name);
    const name = makeName(createAdjective.value, createNoun.value, parts?.swapped ?? false);
    const pin = createPin.value;
    out.textContent = "";
    working(true);
    const result = await sync.create(name, pin);
    createPin.value = createAgain.value = "";
    working(false);
    if (result.ok) {
      closePopup("create");
      if (result.taken) said = `${result.taken} was taken: you are ${account.get().name}`;
      render();
    } else out.textContent = result.reason === "full" ? FULL : UNAVAILABLE;
  });

  return {
    render,
    /** Close a pop-up over the screen at once, guard or not (spec 15-07). */
    dismiss() {
      closePopup("login");
      closePopup("create");
    },
    /** @param {{ panel: boolean, room?: boolean, note?: string }} options the 8th-race panel says why it is asking; a note is the first line shown */
    show({ panel, room, note }) {
      said = note ?? "";
      askLine.hidden = !panel;
      root.dataset.from = panel ? "panel" : room ? "room" : "menu";
      render();
      void sync.pump().then(render);
    },
  };
}
