import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Cosmetic UI changes can coexist. Room logic and word data must agree.
const version = createHash("sha256");
for (const file of [
  "src/game.ts",
  "src/levels.mjs",
  "src/room.ts",
  "src/session.mjs",
  "src/prompts.generated.ts",
  "public/words.txt",
])
  version.update(readFileSync(file));
export default {
  base: "./",
  define: {
    __ROOM_VERSION__: JSON.stringify(version.digest("hex").slice(0, 16)),
  },
};
