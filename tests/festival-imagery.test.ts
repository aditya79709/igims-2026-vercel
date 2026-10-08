import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { test } from "node:test";
import { eventCatalogue, eventCategories } from "../src/data/eventCatalogue.ts";

const root = new URL("../", import.meta.url);
const asset = (name: string) => new URL(`src/assets/festival-imagery/${name}.webp`, root);

async function verifyWebP(name: string, budget = 240_000) {
  const bytes = await readFile(asset(name));
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF", name);
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP", name);
  assert.ok(bytes.length > 500 && bytes.length < budget, `${name}: ${bytes.length} bytes`);
}

test("every catalogue event has valid responsive delivery images", async () => {
  for (const event of eventCatalogue) {
    await verifyWebP(`${event.id}-480`, 120_000);
    await verifyWebP(`${event.id}-960`);
  }
});

test("all selected worlds and highlight references resolve to existing images", async () => {
  const modules = await Promise.all(
    ["src/lib/programme-imagery.ts", "src/lib/event-artwork.ts"].map((path) =>
      readFile(new URL(path, root), "utf8"),
    ),
  );
  const names = new Set(modules.join("\n").match(/(?:world|event)-[a-z-]+/g));
  assert.ok(names.size >= 14);
  for (const name of names) {
    // Exclude the module's own import filename, not an image key.
    if (name === "event-artwork") continue;
    // Dense rangoli artwork retains more detail than photographic thumbnails.
    await verifyWebP(`${name}-480`, name === "world-art" ? 160_000 : 120_000);
    await verifyWebP(`${name}-960`, name === "world-art" ? 320_000 : 240_000);
  }
  for (const category of eventCategories) assert.match(modules[0], new RegExp(`${category}:`));
});

test("royal backdrop stays lightweight and original artwork remains recoverable", async () => {
  await verifyWebP("royal-veil-960", 90_000);
  await verifyWebP("royal-veil-1672", 200_000);
  assert.ok((await stat(new URL("src/assets/cerebrexia-royal-veil-source.png", root))).size > 0);
  assert.ok((await stat(new URL("src/assets/cerebrexia-avatar-royal.png", root))).size > 0);
});

test("real archive imagery is distinguished from illustrative programme scenes", async () => {
  const worlds = await readFile(new URL("src/lib/programme-imagery.ts", root), "utf8");
  for (const name of ["Cultural", "Pronites"]) {
    assert.match(worlds, new RegExp(`${name}: \\{[^}]*archive: true`, "s"));
  }
  for (const name of ["Academic", "Sports", "Workshops", "Informal", "Art", "Literary"]) {
    assert.match(worlds, new RegExp(`${name}: \\{[^}]*archive: false`, "s"));
  }
});
