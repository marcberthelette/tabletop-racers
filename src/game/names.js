// Racer names: one adjective and one noun from the two lists below, in either order, so a name
// can never be an insult (spec 09-01). The game and the server read names with the same rules.
// One word for each letter, A to Z, in each list: a start the owner will grow. Names made from
// the longer lists before (2026-12-17) are no longer valid.

export const ADJECTIVES = Object.freeze([
  "Awkward",
  "Bonkers",
  "Cranky",
  "Dizzy",
  "Eccentric",
  "Funky",
  "Goofy",
  "Hyper",
  "Itchy",
  "Jiggly",
  "Kooky",
  "Loopy",
  "Mushy",
  "Nutty",
  "Ornery",
  "Pudgy",
  "Quirky",
  "Rowdy",
  "Silly",
  "Twitchy",
  "Uppity",
  "Vroomy",
  "Wacky",
  "Xeroxed",
  "Yappy",
  "Zany",
]);

export const NOUNS = Object.freeze([
  "Avocado",
  "Banana",
  "Cucumber",
  "Dumpling",
  "Eggplant",
  "Flamingo",
  "Gnome",
  "Hamster",
  "Iguana",
  "Jellybean",
  "Kazoo",
  "Llama",
  "Meatball",
  "Narwhal",
  "Octopus",
  "Pickle",
  "Quokka",
  "Raccoon",
  "Sloth",
  "Taco",
  "Unicorn",
  "Velociraptor",
  "Walrus",
  "Xylophone",
  "Yeti",
  "Zucchini",
]);

const ADJECTIVE = new Set(ADJECTIVES);
const NOUN = new Set(NOUNS);

/**
 * The parts of a racer name, or null when it is not one adjective and one noun from the lists,
 * written with one space between them.
 * @param {string} name
 * @returns {{ adjective: string, noun: string, swapped: boolean } | null}
 */
export function readName(name) {
  if (typeof name !== "string") return null;
  const words = name.split(" ");
  if (words.length !== 2) return null;
  const [first, second] = words;
  if (ADJECTIVE.has(first) && NOUN.has(second)) {
    return { adjective: first, noun: second, swapped: false };
  }
  if (NOUN.has(first) && ADJECTIVE.has(second)) {
    return { adjective: second, noun: first, swapped: true };
  }
  return null;
}

/**
 * A name from its parts: the adjective first unless swapped.
 * @param {string} adjective @param {string} noun @param {boolean} swapped
 */
export const makeName = (adjective, noun, swapped) =>
  swapped ? `${noun} ${adjective}` : `${adjective} ${noun}`;

/** The same name in the other order. Only for a valid name. @param {string} name */
export function swapName(name) {
  const parts = /** @type {NonNullable<ReturnType<typeof readName>>} */ (readName(name));
  return makeName(parts.adjective, parts.noun, !parts.swapped);
}

/** What makes a name unique: one player holds it in both orders. Only for a valid name. @param {string} name */
export function racerKey(name) {
  const parts = /** @type {NonNullable<ReturnType<typeof readName>>} */ (readName(name));
  return `${parts.adjective} ${parts.noun}`.toLowerCase();
}

/**
 * A random name, adjective first.
 * @param {() => number} random numbers in [0, 1)
 */
export const randomName = (random) =>
  makeName(
    ADJECTIVES[Math.floor(random() * ADJECTIVES.length)],
    NOUNS[Math.floor(random() * NOUNS.length)],
    false,
  );
