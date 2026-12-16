// Stop unless Node is at least the given major version: `node scripts/node-version.mjs 24`.
const want = Number(process.argv[2]);
const have = Number(process.versions.node.split(".")[0]);
if (have < want) {
  console.error(`This needs Node ${want} or later; this is Node ${process.versions.node}.`);
  process.exit(1);
}
