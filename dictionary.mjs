import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const response = await fetch(
  "https://raw.githubusercontent.com/lorenbrichter/Words/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt",
);
if (!response.ok) throw Error("Dictionary download failed: " + response.status);
const raw = Buffer.from(await response.arrayBuffer());
if (
  createHash("sha256").update(raw).digest("hex") !==
  "b78af5ad2f66bed4e64fd48334af7d5620a91c45e7a578c084b9b72f9abcd5dd"
)
  throw Error("Dictionary mismatch");
writeFileSync("public/words.txt", raw);
console.log(raw.toString().trim().split("\n").length);
