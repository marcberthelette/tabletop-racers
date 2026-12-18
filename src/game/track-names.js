// Track names are never typed: they are picked from a world's three lists (spec 10-04). A name is
// one or two prefix words, one noun and no or one postfix word: "Sticky Toast", "Sticky Toast Run".
// Reading, making and drawing names are pure; a random function comes in as an argument.
// The lists are drafted for the owner to read: a word taken out of a list renames, at the next
// load, every saved track whose name holds it.

/** @typedef {{ prefixes: readonly string[], nouns: readonly string[], postfixes: readonly string[] }} NameLists */
/** @typedef {{ prefixes: string[], noun: string, postfix: string | null }} NameParts */

/** The longest name: two 7-letter prefixes, a 7-letter noun, a 7-letter postfix and three spaces. */
export const MAX_NAME_LENGTH = 31;

/** The breakfast table's lists. A word is in one list only, a single word of 1 to 7 letters. */
export const BREAKFAST_NAMES = Object.freeze({
  prefixes: Object.freeze([
    "Sticky",
    "Soggy",
    "Crispy",
    "Crunchy",
    "Buttery",
    "Syrupy",
    "Toasty",
    "Fluffy",
    "Gooey",
    "Jammy",
    "Sugary",
    "Salty",
    "Spicy",
    "Sweet",
    "Sour",
    "Creamy",
    "Frosty",
    "Warm",
    "Hot",
    "Cold",
    "Fresh",
    "Stale",
    "Burnt",
    "Crumbly",
    "Mushy",
    "Runny",
    "Soft",
    "Chewy",
    "Zesty",
    "Tangy",
    "Minty",
    "Nutty",
    "Fruity",
    "Smoky",
    "Greasy",
    "Lumpy",
    "Bumpy",
    "Wobbly",
    "Wonky",
    "Messy",
    "Slippy",
    "Speedy",
    "Zippy",
    "Giant",
    "Tiny",
    "Mighty",
    "Little",
    "Big",
    "Lucky",
    "Silly",
    "Sunny",
    "Sleepy",
    "Hungry",
    "Dizzy",
    "Jolly",
    "Perky",
    "Plucky",
    "Peppy",
    "Cheery",
    "Snappy",
    "Bouncy",
    "Breezy",
    "Fizzy",
    "Frothy",
    "Glazed",
    "Golden",
    "Hasty",
    "Rapid",
    "Brisk",
    "Rowdy",
  ]),
  nouns: Object.freeze([
    "Toast",
    "Spoon",
    "Waffle",
    "Bowl",
    "Fork",
    "Knife",
    "Plate",
    "Mug",
    "Cup",
    "Jug",
    "Pan",
    "Pot",
    "Kettle",
    "Toaster",
    "Muffin",
    "Bagel",
    "Pancake",
    "Crepe",
    "Donut",
    "Cereal",
    "Oats",
    "Honey",
    "Butter",
    "Jam",
    "Syrup",
    "Bacon",
    "Egg",
    "Omelet",
    "Yogurt",
    "Berry",
    "Banana",
    "Apple",
    "Orange",
    "Melon",
    "Grape",
    "Cherry",
    "Peach",
    "Pear",
    "Lemon",
    "Lime",
    "Raisin",
    "Cookie",
    "Biscuit",
    "Scone",
    "Pastry",
    "Napkin",
    "Tray",
    "Basket",
    "Saucer",
    "Ladle",
    "Whisk",
    "Grater",
    "Sieve",
    "Tin",
    "Jar",
    "Lid",
    "Straw",
    "Cocoa",
    "Latte",
    "Juice",
    "Milk",
    "Tea",
    "Coffee",
    "Sugar",
    "Salt",
    "Pepper",
    "Spatula",
    "Teacup",
    "Sausage",
  ]),
  postfixes: Object.freeze([
    "Run",
    "Dash",
    "Lap",
    "Rally",
    "Sprint",
    "Circuit",
    "Race",
    "Derby",
    "Trail",
    "Route",
    "Loop",
    "Chase",
    "Cruise",
    "Dive",
    "Drift",
    "Rush",
    "Spin",
    "Splash",
    "Slide",
    "Swerve",
    "Stretch",
    "Trek",
    "Voyage",
    "Zoom",
    "Track",
    "Course",
    "Raid",
    "Quest",
    "Hustle",
    "Gallop",
    "Jaunt",
    "Romp",
  ]),
});

/**
 * The parts of a name, or null when it is not made from the lists: the words in order, one space
 * between them, the lists' own spelling. Outer spaces do not count. Never throws.
 * @param {unknown} name
 * @param {NameLists} [lists]
 * @returns {NameParts | null}
 */
export function readTrackName(name, lists = BREAKFAST_NAMES) {
  if (typeof name !== "string") return null;
  const words = name.trim().split(" ");
  const inList = (/** @type {readonly string[]} */ list, /** @type {string | undefined} */ w) =>
    w !== undefined && list.includes(w);
  /** @type {string[]} */
  const prefixes = [];
  let at = 0;
  while (prefixes.length < 2 && inList(lists.prefixes, words[at])) prefixes.push(words[at++]);
  if (prefixes.length === 0 || !inList(lists.nouns, words[at])) return null;
  const noun = words[at++];
  const postfix = inList(lists.postfixes, words[at]) ? words[at++] : null;
  return at === words.length ? { prefixes, noun, postfix } : null;
}

/** @param {NameParts} parts */
export const joinName = ({ prefixes, noun, postfix }) =>
  [...prefixes, noun, ...(postfix === null ? [] : [postfix])].join(" ");

/** @param {readonly string[]} list @param {() => number} random */
const pick = (list, random) => list[Math.floor(random() * list.length)];

/**
 * A name drawn at random: a second prefix a quarter of the time, a postfix half of it.
 * @param {() => number} random numbers in [0, 1)
 * @param {NameLists} [lists]
 */
export function randomTrackName(random, lists = BREAKFAST_NAMES) {
  const first = pick(lists.prefixes, random);
  const prefixes = [first];
  if (random() < 0.25) {
    const rest = lists.prefixes.filter((w) => w !== first);
    prefixes.push(pick(rest, random));
  }
  const noun = pick(lists.nouns, random);
  const postfix = random() < 0.5 ? pick(lists.postfixes, random) : null;
  return joinName({ prefixes, noun, postfix });
}

/** How many draws to try before the first free name in list order is used. */
const DRAWS = 20;

/**
 * A random name that is not taken: up to 20 draws, then the first free "prefix noun" in list
 * order. The lists give far more names than the 50-track limit, so one always exists.
 * @param {() => number} random
 * @param {readonly string[]} taken lower-case names already used
 * @param {NameLists} [lists]
 */
export function freeName(random, taken, lists = BREAKFAST_NAMES) {
  const free = (/** @type {string} */ name) => !taken.includes(name.toLowerCase());
  for (let i = 0; i < DRAWS; i++) {
    const name = randomTrackName(random, lists);
    if (free(name)) return name;
  }
  for (const prefix of lists.prefixes) {
    for (const noun of lists.nouns) if (free(`${prefix} ${noun}`)) return `${prefix} ${noun}`;
  }
  return `${lists.prefixes[0]} ${lists.nouns[0]}`;
}
